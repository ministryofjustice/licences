import type { Router, RequestHandler } from 'express'
import * as formConfig from './config/eligibility'
import { asyncMiddleware } from '../utils/middleware'
import { getIn } from '../utils/functionalHelpers'
import createStandardRoutes from './routeWorkers/standard'

export default ({ licenceService, eventService }) =>
  (router: Router, audited: RequestHandler, config) => {
    const standard = createStandardRoutes({
      formConfig,
      licenceService,
      sectionName: 'eligibility',
      eventService,
      config,
    })

    const checksPassedCallback = async ({ req, res, bookingId, updatedLicence }) => {
      if (getIn(config, ['pushToNomis'])) {
        const notExcluded = getIn(updatedLicence, ['eligibility', 'excluded', 'decision']) === 'No'
        const notUnsuitable = getIn(updatedLicence, ['eligibility', 'suitability', 'decision']) === 'No'
        if (notExcluded && notUnsuitable) {
          await eventService.pushChecksPassed({
            bookingId,
            passed: true,
            username: req.user.username,
            licenceId: res.locals.licence.id,
            offenderNo: res.locals.prisoner.offenderNo
          })
        }
      }
    }

    router.post(
      '/suitability/:bookingId',
      audited,
      asyncMiddleware(standard.callbackPost('suitability', checksPassedCallback))
    )

    router.get('/:formName/:bookingId', asyncMiddleware(standard.get))
    router.post('/:formName/:bookingId', audited, asyncMiddleware(standard.post))

    return router
  }
