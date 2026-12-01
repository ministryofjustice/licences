import type { Router } from 'express'
import { authorisationMiddleware } from '../../utils/middleware'
import config from '../../config'

const { links } = config

export default () => (router: Router) => {
  router.use(authorisationMiddleware)

  router.get('/', (req, res) => {
    return res.render('admin/index', {
      exitUrl: links.exitUrl,
      showExitUrl: req.user && req.user.isPrisonUser,
    })
  })

  return router
}
