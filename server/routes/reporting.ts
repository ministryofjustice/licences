import type { Router, RequestHandler } from 'express'
import { asyncMiddleware } from '../utils/middleware'
import createStandardRoutes from './routeWorkers/standard'
import * as formConfig from './config/reporting'
import { getPathFor } from '../utils/routes'
import { getIn, isEmpty } from '../utils/functionalHelpers'

export default ({ licenceService }) =>
  (router: Router, audited: RequestHandler) => {
    const sectionName = 'reporting'
    const standard = createStandardRoutes({ formConfig, licenceService, sectionName })

    function get(req, res) {
      const { bookingId, action } = req.params
      const errorObject = req.flash('errors')[0] || {}
      const userInput = req.flash('userInput')[0] || {}
      const { nextPath } = formConfig.reportingInstructions
      const rawData = getIn(res.locals.licence, ['licence', 'reporting', 'reportingInstructions']) || {}
      const data = Object.keys(userInput).length ? userInput : licenceService.addSplitDateFields(rawData, formConfig.reportingInstructions.fields)
      const viewData = { bookingId, data, nextPath, errorObject, action }

      res.render('reporting/reportingInstructions', viewData)
    }

    async function post(req, res) {
      const { bookingId, action } = req.params
      const formName = 'reportingInstructions'
      const nextPath = getPathFor({ data: req.body, config: formConfig[formName], action })

      const formData = licenceService.getFormResponse(formConfig[formName].fields, req.body)

      if (formConfig[formName].validate) {
        const errors = standard.validationErrors(formData, formName, res)

        if (!isEmpty(errors)) {
          req.flash('errors', errors)
          req.flash('userInput', req.body)
          const actionPath = action ? `${action}/` : ''
          return res.redirect(`/hdc/reporting/${formName}/${actionPath}${bookingId}`)
        }
      }

      await licenceService.update({
        bookingId,
        originalLicence: res.locals.licence,
        config: formConfig[formName],
        userInput: req.body,
        licenceSection: sectionName,
        formName,
        postRelease: res.locals.postRelease,
      })

      return res.redirect(`${nextPath}${bookingId}`)
    }

    router.get('/reportingInstructions/:bookingId', asyncMiddleware(get))
    router.post('/reportingInstructions/:bookingId', audited, asyncMiddleware(post))

    router.get('/reportingInstructions/:action/:bookingId', asyncMiddleware(get))
    router.post('/reportingInstructions/:action/:bookingId', audited, asyncMiddleware(post))

    router.get('/:formName/:action/:bookingId', asyncMiddleware(standard.get))
    router.post('/:formName/:action/:bookingId', audited, asyncMiddleware(standard.post))

    router.get('/:formName/:bookingId', asyncMiddleware(standard.get))
    router.post('/:formName/:bookingId', audited, asyncMiddleware(standard.post))

    return router
  }
