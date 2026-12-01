import type { Router, RequestHandler } from 'express'
import { asyncMiddleware } from '../utils/middleware'
import createStandardRoutes from './routeWorkers/standard'
import * as formConfig from './config/victim'

export default ({ licenceService }) =>
  (router: Router, audited: RequestHandler) => {
    const standard = createStandardRoutes({ formConfig, licenceService, sectionName: 'victim' })

    router.get('/:formName/:bookingId', asyncMiddleware(standard.get))
    router.post('/:formName/:bookingId', audited, asyncMiddleware(standard.post))

    router.get('/:formName/:action/:bookingId', asyncMiddleware(standard.get))
    router.post('/:formName/:action/:bookingId', audited, asyncMiddleware(standard.post))

    return router
  }
