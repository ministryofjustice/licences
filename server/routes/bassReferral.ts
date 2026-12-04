import { asyncMiddleware } from '../utils/middleware'
import createStandardRoutes from './routeWorkers/standard'
import * as formConfig from './config/bassReferral'
import { getIn, firstItem, mergeWithRight, isYes } from '../utils/functionalHelpers'
import recordList from '../services/utils/recordList'

export default ({ licenceService, eventService, hdcService }) =>
  (router, audited, pushToNomis) => {
    const standard = createStandardRoutes({
      formConfig,
      licenceService,
      sectionName: 'bassReferral',
      processingCallbacks: { bassOffer: postCas2AddressSubmitted, approvedPremisesAddress: postApprovedPremisesAddressSubmitted },
    })

    async function postCas2AddressSubmitted({ req, res, bookingId, updatedLicence }) {
      if (
        !res.locals.licenceStatus.postApproval ||
        getIn(updatedLicence, ['bassReferral', 'bassOffer', 'bassAccepted']) !== 'Yes'
      ) {
        return
      }

      const { id: licenceId } = res.locals.licence
      const { offenderNo } = res.locals.prisoner
      const { username } = req.user

      await hdcService.postCvlEvent({
        eventType: 'HDC_ADDRESS_SUBMITTED',
        bookingId: parseInt(bookingId, 10),
        licenceId,
        nomsNumber: offenderNo,
        triggeredBy: username,
        reason: `${username} submitted a CAS2 address in HDC`,
      })
    }

    async function postApprovedPremisesAddressSubmitted({ req, res, bookingId, updatedLicence }) {
      if (getIn(updatedLicence, ['bassReferral', 'bassAreaCheck', 'approvedPremisesRequiredYesNo']) !== 'Yes') return

      const { id: licenceId } = res.locals.licence
      const { offenderNo } = res.locals.prisoner
      const { username } = req.user

      await hdcService.postCvlEvent({
        eventType: 'HDC_ADDRESS_SUBMITTED',
        bookingId: parseInt(bookingId, 10),
        licenceId,
        nomsNumber: offenderNo,
        triggeredBy: username,
        reason: `${username} submitted an approved premises address in HDC`,
      })
    }

    router.post('/rejected/:bookingId', audited, asyncMiddleware(reject('area', 'rejected')))
    router.post('/unsuitable/:bookingId', audited, asyncMiddleware(reject('offender', 'unsuitable')))

    function reject(reason, type) {
      return async (req, res) => {
        const { bookingId } = req.params
        const { enterAlternative } = req.body
        const { licence } = res.locals.licence

        await licenceService.rejectBass(licence, bookingId, enterAlternative, reason)

        const nextPath = formConfig[type].nextPath.decisions[enterAlternative]
        return res.redirect(`${nextPath}${bookingId}`)
      }
    }

    router.get('/approvedPremisesChoice/:bookingId', asyncMiddleware(getChoice))
    function getChoice(req, res) {
      const { bookingId } = req.params
      const { licence } = res.locals
      const data = { decision: getApprovedPremisesChoice(getIn(licence, ['licence'])) }
      const viewData = { data, errorObject: {}, bookingId }

      return res.render('bassReferral/approvedPremisesChoice', viewData)
    }

    function getApprovedPremisesChoice(licence) {
      if (isYes(licence, ['proposedAddress', 'optOut', 'decision'])) {
        return 'OptOut'
      }

      if (isYes(licence, ['bassReferral', 'bassAreaCheck', 'approvedPremisesRequiredYesNo'])) {
        return 'ApprovedPremises'
      }

      return null
    }

    router.post(
      '/approvedPremisesChoice/:bookingId',
      audited,
      asyncMiddleware(async (req, res) => {
        const { bookingId } = req.params
        const { decision } = req.body
        const { licence, prisoner } = res.locals
        const { offenderNo } = prisoner
        const { id: licenceId } = licence
        const { username: userName } = req.user

        const bassReferral = getIn(licence, ['licence', 'bassReferral'])
        const newCurfew = mergeWithRight(bassReferral, approvedPremisesContents[decision])

        const isAnOptOut  =  decision === 'OptOut'
        const proposedAddress = getIn(licence, ['licence', 'proposedAddress'])

        const newProposedAddress = mergeWithRight(proposedAddress, proposedAddressContents[decision])

        await Promise.all([
          licenceService.updateSection('proposedAddress', bookingId, newProposedAddress),
          licenceService.updateSection('bassReferral', bookingId, newCurfew),
        ])


        if (isAnOptOut) {
          if (pushToNomis) {
            await eventService.pushStatus({
              bookingId,
              data: {type: 'optOut', status: 'Yes', cvlEventReason: `${userName} opted out of HDC after COM added an approved CAS2 premises`},
              username: userName,
              licenceId,
              offenderNo,
            })
          }
        } else {
          await hdcService.postCvlEvent({
            eventType: 'OPT_IN',
            bookingId: parseInt(bookingId, 10),
            licenceId,
            nomsNumber: offenderNo,
            triggeredBy: userName,
            reason: `${userName} opted in to HDC after COM added an approved CAS2 premises`
          })
        }

        const nextPath = formConfig.approvedPremisesChoice.nextPath[decision] || `/hdc/taskList/`
        return res.redirect(`${nextPath}${bookingId}`)
      })
    )

    const approvedPremisesContents = {
      OptOut: { approvedPremises: { required: 'No' } },
      ApprovedPremises: { approvedPremises: { required: 'Yes' } },
    }

    const proposedAddressContents = {
      OptOut: { optOut: { decision: 'Yes' } },
      ApprovedPremises: { optOut: { decision: 'No' } },
    }

    router.get(
      '/bassOffer/:bookingId',
      asyncMiddleware(async (req, res) => {
        const formName = 'bassOffer'
        const sectionName = 'bassReferral'

        const { bookingId, action } = req.params
        const { licenceStatus } = res.locals

        const { licenceSection, pageDataMap } = formConfig[formName]
        const dataPath = pageDataMap || ['licence', sectionName, licenceSection]

        const data = getIn(res.locals.licence, dataPath) || {}
        const withdrawnBass = licenceStatus.decisions.bassWithdrawn ? getBassRejections(res.locals.licence).last() : {}

        const errorObject = firstItem(req.flash('errors')) || {}

        const viewData = { bookingId, action, data, withdrawnBass, licenceStatus, errorObject }

        res.render('bassReferral/bassOffer', viewData)
      })
    )

    router.post(
      '/bassOffer/withdraw/:bookingId',
      audited,
      asyncMiddleware(async (req, res) => {
        const { bookingId } = req.params
        const { withdrawalType } = req.body
        const { licence, id: licenceId } = res.locals.licence
        const hasCas2Address = isCompleteCas2Address(licence)

        await licenceService.withdrawBass(licence, bookingId, withdrawalType)

        if (hasCas2Address) {
          const { offenderNo } = res.locals.prisoner
          const { username } = req.user

          await hdcService.postCvlEvent({
            eventType: 'ADDRESS_WITHDRAWN',
            bookingId: parseInt(bookingId, 10),
            licenceId,
            nomsNumber: offenderNo,
            triggeredBy: username,
            reason: `${username} withdrew the CAS2 address in HDC`,
          })
        }

        const nextPath = formConfig.bassOffer.nextPath.withdraw
        res.redirect(`${nextPath}${bookingId}`)
      })
    )

    router.post(
      '/bassOffer/reinstate/:bookingId',
      audited,
      asyncMiddleware(async (req, res) => {
        const { bookingId } = req.params
        const { licence } = res.locals.licence

        await licenceService.reinstateBass(licence, bookingId)

        const nextPath = formConfig.bassOffer.nextPath.reinstate
        res.redirect(`${nextPath}${bookingId}`)
      })
    )

    router.get('/:formName/:action/:bookingId', asyncMiddleware(standard.get))
    router.post('/:formName/:action/:bookingId', audited, asyncMiddleware(standard.post))

    router.get('/:formName/:bookingId', asyncMiddleware(standard.get))
    router.post('/:formName/:bookingId', audited, asyncMiddleware(standard.post))

    function getBassRejections(licence) {
      return recordList({ licence, path: ['licence', 'bassRejections'], allowEmpty: true })
    }

    function isCompleteCas2Address(licence) {
      const bassOffer = getIn(licence, ['bassReferral', 'bassOffer'])

      return (
        bassOffer?.bassAccepted === 'Yes' &&
        Boolean(bassOffer.addressLine1) &&
        Boolean(bassOffer.addressTown) &&
        Boolean(bassOffer.postCode)
      )
    }

    return router
  }
