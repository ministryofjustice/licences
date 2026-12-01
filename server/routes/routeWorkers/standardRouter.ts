import express, { RequestHandler, Router } from 'express'
import { checkLicenceMiddleware, authorisationMiddleware, auditMiddleware } from '../../utils/middleware'
import { authenticationMiddleware } from '../../authentication/auth'
import { hmppsAuditMiddleware } from '../../middleware/hmppsAuditMiddleware'
import type PrisonerService from '../../services/prisonerService'
import type TokenVerifier from '../../authentication/tokenverifier/TokenVerifier'

export type Routes = (router: Router, audited: RequestHandler, config?: any) => Router

type StandardRouterArgs = {
  auditService: any
  licenceService: any
  prisonerService: PrisonerService
  audit: any
  signInService: any
  tokenVerifier: TokenVerifier
  config: any
}

export default ({ auditService, licenceService, prisonerService, audit, signInService, tokenVerifier, config }: StandardRouterArgs) => {
  return (routes: Routes, { auditKey = 'UPDATE_SECTION' } = {}) => {
    const router = express.Router()
    const auditMethod = auditMiddleware(audit, auditKey)

    router.use(authenticationMiddleware(signInService, tokenVerifier))
    router.use(checkLicenceMiddleware(licenceService, prisonerService))
    router.use(hmppsAuditMiddleware(auditService))
    router.param('bookingId', authorisationMiddleware)

    router.use((req, res, next) => {
      if (typeof req.csrfToken === 'function') {
        res.locals.csrfToken = req.csrfToken()
      }
      next()
    })

    return routes(router, auditMethod, config)
  }
}
