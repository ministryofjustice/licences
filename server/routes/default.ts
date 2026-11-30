import type { Router } from 'express'
import { isAdminRole } from '../authentication/roles'

export default () => (router: Router) => {
  router.get('/', (req, res) => {
    if (req.user && isAdminRole(req.user.role)) {
      return res.redirect('/admin/')
    }
    return res.redirect('/caseList/active')
  })

  return router
}
