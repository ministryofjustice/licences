import type { Router, RequestHandler } from 'express'
/**
 * @typedef {import("../../data/warningClient").WarningClient} WarningClient
 */
import moment from 'moment'
import { asyncMiddleware, authorisationMiddleware } from '../../utils/middleware'
import logger from '../../../log'

/**
 *  @param {WarningClient} warningsClient
 */
export default (warningsClient) => (router: Router, audited: RequestHandler) => {
  router.use(authorisationMiddleware)

  router.get(
    '/outstanding',
    asyncMiddleware(async (req, res) => {
      const results = await warningsClient.getOutstandingWarnings()
      const warnings = results.map((warning) => ({
        ...warning,
        timestamp: moment(warning.timestamp).format('dddd Do MMMM HH:mm:ss'),
      }))
      return res.render('admin/warnings/listOutstanding', { warnings, heading: 'Outstanding Warnings' })
    })
  )

  router.post(
    '/acknowledge',
    audited,
    asyncMiddleware(async (req, res) => {
      const { bookingId } = req.body
      logger.info(`Acknowledging warnings for these bookings: [${bookingId}]`)
      const count = await warningsClient.acknowledgeWarnings(bookingId)
      logger.info(`Acknowledged ${count} warnings`)
      return res.redirect('/admin/warnings/outstanding')
    })
  )

  router.get(
    '/acknowledged',
    asyncMiddleware(async (req, res) => {
      const results = await warningsClient.getAcknowledgedWarnings()
      const warnings = results.map((warning) => ({
        ...warning,
        timestamp: moment(warning.timestamp).format('dddd Do MMMM HH:mm:ss'),
      }))
      return res.render('admin/warnings/listAcknowledged', { warnings, heading: 'Acknowledged Warnings' })
    })
  )

  return router
}
