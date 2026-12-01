import type { Router, RequestHandler } from 'express'
/**
 * @typedef {import("../../services/licenceSearchService").default} LicenceSearchService
 */
import { asyncMiddleware, authorisationMiddleware } from '../../utils/middleware'
import logger from '../../../log'
import { firstItem } from '../../utils/functionalHelpers'

/**
 *  @param {LicenceSearchService} licenceSearchService
 */
export default (licenceSearchService) => (router: Router, audited: RequestHandler) => {
  router.use(authorisationMiddleware)

  router.get(
    '/',
    asyncMiddleware(async (req, res) => {
      const errors = firstItem(req.flash('errors')) || {}
      return res.render('admin/licences/search', { errors })
    })
  )

  router.post(
    '/',
    audited,
    asyncMiddleware(async (req, res) => {
      const { id } = req.body
      logger.info(`Searching for licence with identifier: [${id}]`)
      const licenceId = await licenceSearchService.findForId(req.user.username, id)
      if (licenceId) {
        return res.redirect(`/admin/licences/${licenceId}`)
      }
      req.flash('errors', { id: `Could not find licence with identifier: '${id || ''}'` })
      return res.redirect('/admin/licenceSearch')
    })
  )

  return router
}
