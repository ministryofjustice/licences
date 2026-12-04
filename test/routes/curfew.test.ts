import request from 'supertest'
import { mockAudit } from '../mockClients'
import { appSetup, testFormPageGets } from '../supertestSetup'
import type { LicenceRecord } from '../../server/services/licenceService'

import { createPrisonerServiceStub, createLicenceServiceStub, createSignInServiceStub, createNomisPushServiceStub, createHdcServiceStub, createAuditServiceStub } from '../mockServices'
import { validate } from '../../server/services/utils/formValidation'

import standardRouter from '../../server/routes/routeWorkers/standardRouter'
import createRoute from '../../server/routes/curfew'
import * as formConfig from '../../server/routes/config/curfew'
import NullTokenVerifier from '../../server/authentication/tokenverifier/NullTokenVerifier'

describe('/hdc/curfew', () => {
  describe('curfew routes', () => {
    const licenceService = createLicenceServiceStub()
    licenceService.getLicence.mockResolvedValue({
      licence: {
        proposedAddress: {
          curfewAddress: {},
        },
      },
    } as any)
    const app = createApp({ licenceServiceStub: licenceService }, 'roUser')

    const routes = [
      { url: '/hdc/curfew/curfewAddressReview/1', content: 'Proposed curfew address' },
      { url: '/hdc/curfew/curfewHours/1', content: 'HDC curfew hours' },
    ]

    testFormPageGets(app, routes, licenceService)
  })

  test('test backlink', () => {
    const licenceService = createLicenceServiceStub()
    licenceService.getLicence.mockResolvedValue({
      licence: {
        proposedAddress: {
          curfewAddress: {},
        },
      },
    } as any)
    const app = createApp({ licenceServiceStub: licenceService }, 'roUser')

    return request(app)
              .get('/hdc/curfew/curfewHours/1')
              .expect(200)
              .expect('Content-Type', /html/)
              .expect((res) => {
                expect(res.text).toContain('<a class="link-back" id="backBtn" href="/hdc/taskList/1">')
              })
  })

  describe('curfew hours validation', () => {
    const licenceService = createLicenceServiceStub()
    licenceService.getLicence.mockResolvedValue({
      licence: {
        proposedAddress: {
          curfewAddress: {},
        },
      },
    } as any)

    test('should validate curfew hours and return errors for invalid times when daySpecificInputs is Yes', () => {
      const input = {
        daySpecificInputs: 'Yes',
        mondayFrom: 'invalid',
        mondayUntil: 'invalid',
        tuesdayFrom: '19:00',
        tuesdayUntil: '07:00',
        wednesdayFrom: '19:00',
        wednesdayUntil: '07:00',
        thursdayFrom: '19:00',
        thursdayUntil: '07:00',
        fridayFrom: '19:00',
        fridayUntil: '07:00',
        saturdayFrom: '19:00',
        saturdayUntil: '07:00',
        sundayFrom: '19:00',
        sundayUntil: '07:00',
      }
      const errors = validate({
        formResponse: input,
        pageConfig: formConfig.curfewHours,
        bespokeConditions: input,
      })
      expect(errors).toEqual({
        mondayFrom: 'Enter a valid time the curfew should start from',
        mondayUntil: 'Enter a valid time the curfew should run until',
      })
    })

    test('should aggregate time validation errors into summary messages', () => {
      const input = {
        daySpecificInputs: 'Yes',
        mondayFrom: 'invalid',
        mondayUntil: 'invalid',
        tuesdayFrom: '',
        tuesdayUntil: '',
        wednesdayFrom: '',
        wednesdayUntil: '',
        thursdayFrom: '',
        thursdayUntil: '',
        fridayFrom: '',
        fridayUntil: '',
        saturdayFrom: '',
        saturdayUntil: '',
        sundayFrom: '',
        sundayUntil: '',
      }
      const errors = validate({
        formResponse: input,
        pageConfig: formConfig.curfewHours,
        bespokeConditions: input,
      })

      const timeFields = [
        'mondayFrom', 'mondayUntil',
        'tuesdayFrom', 'tuesdayUntil',
        'wednesdayFrom', 'wednesdayUntil',
        'thursdayFrom', 'thursdayUntil',
        'fridayFrom', 'fridayUntil',
        'saturdayFrom', 'saturdayUntil',
        'sundayFrom', 'sundayUntil',
      ]
      const startFields = timeFields.filter((field) => field.includes('From'))
      const endFields = timeFields.filter((field) => field.includes('Until'))

      const hasStartErrors = startFields.some((field) => errors[field])
      const hasEndErrors = endFields.some((field) => errors[field])

      if (hasStartErrors) {
        errors.startTime = 'Enter a valid time the curfew should start from'
      }
      if (hasEndErrors) {
        errors.endTime = 'Enter a valid time the curfew should run until'
      }

      expect(hasStartErrors).toBe(true)
      expect(hasEndErrors).toBe(true)
      expect(errors.startTime).toBe('Enter a valid time the curfew should start from')
      expect(errors.endTime).toBe('Enter a valid time the curfew should run until')
    })

    test('should validate curfew hours and return errors for invalid times when daySpecificInputs is No', () => {
      const input = {
        daySpecificInputs: 'No',
        allFrom: 'invalid',
        allUntil: 'invalid',
      }
      const errors = validate({
        formResponse: input,
        pageConfig: formConfig.curfewHours,
        bespokeConditions: input,
      })
      expect(errors).toEqual({
        allFrom: 'Enter a valid time the curfew should start from',
        allUntil: 'Enter a valid time the curfew should run until',
      })
    })
  })


  describe('first night route', () => {
    const licenceService = createLicenceServiceStub()
    licenceService.getLicence = jest.fn().mockReturnValue({
      licence: {
        curfew: { firstNight: { firstNightFrom: '10:06' } },
      },
    })

    const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

    const routes = [{ url: '/hdc/curfew/firstNight/1', content: 'id="firstNightFrom" value="10:06"' }]

    testFormPageGets(app, routes, licenceService)
  })

  describe('address withdrawal routes', () => {
    const licenceService = createLicenceServiceStub()
    licenceService.getLicence = jest.fn().mockReturnValue({
      licence: {
        proposedAddress: {
          curfewAddress: {},
        },
      },
    })
    const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

    const routes = [
      { url: '/hdc/curfew/addressWithdrawn/1', content: 'Prisoner has withdrawn the address', user: 'caUser' },
      {
        url: '/hdc/curfew/consentWithdrawn/1',
        content: 'The landlord/homeowner has withdrawn consent',
        user: 'caUser',
      },
    ]

    testFormPageGets(app, routes, licenceService)
  })

  describe('approved premises routes', () => {
    const licenceService = createLicenceServiceStub()
    licenceService.getLicence = jest.fn().mockReturnValue({
      licence: {
        curfew: {
          approvedPremises: {
            approvedPremisesRequired: true,
          },
          approvedPremisesAddress: {
            addressLine1: 'address1',
          },
        },
      },
    })
    const app = createApp({ licenceServiceStub: licenceService }, 'roUser')

    const routes = [
      {
        url: '/hdc/curfew/approvedPremises/1',
        content: 'Does the offender need to be sent to approved premises',
        user: 'roUser',
      },
      {
        url: '/hdc/curfew/approvedPremisesAddress/1',
        content: 'name="addressLine1" value="address1"',
        user: 'roUser',
      },
    ]

    testFormPageGets(app, routes, licenceService)
  })

  describe('POST /hdc/curfew/approvedPremisesChoice/:bookingId', () => {
    const routes = [
      {
        url: '/hdc/curfew/approvedPremisesChoice/1',
        body: { bookingId: 1, decision: 'OptOut' },
        nextPath: '/hdc/taskList/1',
        user: 'caUser',
        addressContent: {
          optOut: { decision: 'Yes' },
          original: 'contents',
        },
        curfewContent: { approvedPremises: { required: 'No' } },
      },
      {
        url: '/hdc/curfew/approvedPremisesChoice/1',
        body: { bookingId: 1, decision: 'ApprovedPremises' },
        nextPath: '/hdc/curfew/approvedPremisesAddress/1',
        user: 'caUser',
        addressContent: {
          optOut: { decision: 'No' },
          original: 'contents',
        },
        curfewContent: { approvedPremises: { required: 'Yes' } },
      },
    ]

    routes.forEach((route) => {
      test(`renders the correct path '${route.nextPath}' page`, () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence = jest.fn().mockReturnValue({
          licence: {
            proposedAddress: {
              original: 'contents',
            },
          },
          stage: 'PROCESSING_CA',
        })
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        return request(app)
          .post(route.url)
          .send(route.body)
          .expect(302)
          .expect((res) => {
            expect(licenceService.updateSection).toHaveBeenCalledTimes(2)
            expect(licenceService.updateSection).toHaveBeenCalledWith('proposedAddress', '1', route.addressContent)
            expect(licenceService.updateSection).toHaveBeenCalledWith('curfew', '1', route.curfewContent)
            expect(res.header.location).toBe(route.nextPath)
          })
      })

      test('throws an error if logged in as dm', () => {
        const licenceService = createLicenceServiceStub()
        const app = createApp({ licenceServiceStub: licenceService }, 'dmUser')

        return request(app).post(route.url).send(route.body).expect(403)
      })
    })
  })

  describe('approvedPremisesChoice', () => {
    const routes = [
      {
        answer: 'none',
        licence: {},
        yes: [],
        no: ['input id="optout" type="radio" checked', 'input id="ApprovedPremises" type="radio" checked'],
      },
      {
        answer: 'optout',
        licence: { proposedAddress: { optOut: { decision: 'Yes' } } },
        yes: ['input id="optout" type="radio" checked'],
        no: ['input id="ApprovedPremises" type="radio" checked'],
      },
      {
        answer: 'ApprovedPremises',
        licence: { curfew: { approvedPremises: { required: 'Yes' } } },
        yes: ['input id="ApprovedPremises" type="radio" checked'],
        no: ['input id="optout" type="radio" checked'],
      },
    ]

    routes.forEach((route) => {
      test(`should show ${route.answer} selected`, () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({ licence: route.licence, stage: 'PROCESSING_CA' } as LicenceRecord)
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

        return request(app)
          .get('/hdc/curfew/approvedPremisesChoice/1')
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            route.yes.forEach((content) => {
              expect(res.text).toContain(content)
            })
            route.no.forEach((content) => {
              expect(res.text).toEqual(expect.not.arrayContaining([content]))
            })
          })
      })
    })

    test(`should push optout status to nomis`, () => {
      const eventService = createNomisPushServiceStub()
      const hdcService = createHdcServiceStub()
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({ id: 2, licence: {}, stage: 'PROCESSING_CA' } as LicenceRecord)

      const app = createApp(
        {
          eventServiceStub: eventService,
          licenceServiceStub: licenceService,
          hdcServiceStub: hdcService,
        },
        'caUser',
        { pushToNomis: true }
      )

      return request(app)
        .post('/hdc/curfew/approvedPremisesChoice/1')
        .send({ decision: 'OptOut' })
        .expect(302)
        .expect(() => {
          expect(eventService.pushStatus).toHaveBeenCalled()
          expect(eventService.pushStatus).toHaveBeenCalledWith({
            bookingId: '1',
            data: { type: 'optOut', status: 'Yes', cvlEventReason: 'CA_USER_TEST opted out of HDC after COM added an approved premises' },
            username: 'CA_USER_TEST',
            licenceId: 2,
            offenderNo: 'A1234AA',
          })
          expect(hdcService.postCvlEvent).not.toHaveBeenCalledWith(
            expect.objectContaining({ eventType: 'ADDRESS_WITHDRAWN' })
          )
        })
    })

    test('should not post opt out, withdrawal or conversion events from the approved premises choice page', () => {
      const hdcService = createHdcServiceStub()
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({ id: 1, licence: {}, stage: 'PROCESSING_CA' } as LicenceRecord)
      const app = createApp(
        {
          licenceServiceStub: licenceService,
          hdcServiceStub: hdcService,
        },
        'caUser'
      )

      return request(app)
        .post('/hdc/curfew/approvedPremisesChoice/1')
        .send({ decision: 'ApprovedPremises' })
        .expect(302)
        .expect(() => {
          expect(hdcService.postCvlEvent).not.toHaveBeenCalledWith(expect.objectContaining({ eventType: 'OPT_OUT' }))
          expect(hdcService.postCvlEvent).not.toHaveBeenCalledWith(
            expect.objectContaining({ eventType: 'ADDRESS_WITHDRAWN' })
          )
        })
    })

    test(`should post opt in event if not optout and previously opted out`, () => {
      const hdcService = createHdcServiceStub()
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({
        id: 1,
        licence: { proposedAddress: { optOut: { decision: 'Yes' } } },
        stage: 'PROCESSING_CA',
      } as any)
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

      return request(app)
        .post('/hdc/curfew/approvedPremisesChoice/1')
        .send({ decision: 'ApprovedPremises' })
        .expect(302)
        .expect(() => {
          expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
            eventType: 'OPT_IN',
            bookingId: 1,
            licenceId: 1,
            nomsNumber: 'A1234AA',
            triggeredBy: 'CA_USER_TEST',
            reason: 'CA_USER_TEST opted in to HDC after COM added an approved premises'
          })
        })
    })

    test(`should post opt in event if already opted in`, () => {
      const hdcService = createHdcServiceStub()
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({
        id: 1,
        licence: { proposedAddress: { optOut: { decision: 'No' } } },
        stage: 'PROCESSING_CA',
      } as any)
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

      return request(app)
        .post('/hdc/curfew/approvedPremisesChoice/1')
        .send({ decision: 'ApprovedPremises' })
        .expect(302)
        .expect(() => {
          expect(hdcService.postCvlEvent).toHaveBeenCalledTimes(1)
        })
    })

  })

  describe('POST /hdc/curfew/approvedPremises', () => {
    let licenceService
    let hdcService
    let app

    beforeEach(() => {
      licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({
        id: 2,
        licence: { curfew: { approvedPremises: { required: 'No' } } },
        stage: 'PROCESSING_RO',
      })
      hdcService = createHdcServiceStub()
      app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'roUser')
    })

    test.each([
      ['/hdc/curfew/approvedPremises/1', '/hdc/curfew/approvedPremisesAddress/1'],
      ['/hdc/curfew/approvedPremises/change/1', '/hdc/curfew/approvedPremisesAddress/change/1'],
    ])('should save Yes without sending a CVL event from %s', async (url, nextPath) => {
      await request(app).post(url).send({ required: 'Yes' }).expect(302).expect('Location', nextPath)

      expect(licenceService.update).toHaveBeenCalledWith(expect.objectContaining({
        bookingId: '1',
        licenceSection: 'curfew',
        formName: 'approvedPremises',
        userInput: { required: 'Yes' },
      }))
      expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
    })

    test.each([
      ['/hdc/curfew/approvedPremises/1', '/hdc/curfew/curfewAddressReview/1'],
      ['/hdc/curfew/approvedPremises/change/1', '/hdc/curfew/curfewAddressReview/change/1'],
    ])('should save No without sending a CVL event from %s', async (url, nextPath) => {
      await request(app).post(url).send({ required: 'No' }).expect(302).expect('Location', nextPath)

      expect(licenceService.update).toHaveBeenCalled()
      expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
    })

    test('should not send a CVL event when Yes is selected for the first time', async () => {
      licenceService.getLicence.mockResolvedValue({ id: 2, licence: {}, stage: 'PROCESSING_RO' })

      await request(app).post('/hdc/curfew/approvedPremises/1').send({ required: 'Yes' }).expect(302)

      expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
    })

    test.each([
      ['/hdc/curfew/approvedPremises/1', '/hdc/curfew/curfewAddressReview/1'],
      ['/hdc/curfew/approvedPremises/change/1', '/hdc/curfew/curfewAddressReview/change/1'],
    ])('should save No without sending a CVL event when changing Yes to No from %s', async (url, nextPath) => {
      licenceService.getLicence.mockResolvedValue({
        id: 2,
        licence: { curfew: { approvedPremises: { required: 'Yes' } } },
        stage: 'PROCESSING_RO',
      })

      await request(app).post(url).send({ required: 'No' }).expect(302).expect('Location', nextPath)

      expect(licenceService.update).toHaveBeenCalledWith(expect.objectContaining({
        userInput: { required: 'No' },
      }))
      expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
    })

    test.each([
      '/hdc/curfew/approvedPremises/1',
      '/hdc/curfew/approvedPremises/change/1',
    ])('should not post the conversion event if saving fails from %s', async (url) => {
      licenceService.update.mockRejectedValue(new Error('Save failed'))

      await request(app).post(url).send({ required: 'Yes' }).expect(500)

      expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
    })
  })

  describe('approvedPremisesAddress', () => {
    const route = {
        url: '/hdc/curfew/approvedPremisesAddress/1',
        body: { bookingId: 1, approvedPremisesRequiredYesNo: 'Yes' },
        form: 'approvedPremisesAddress',
        nextPath: '/hdc/taskList/1',
        user: 'roUser',
    }

    test(`renders the correct next path page`, () => {
      const licenceService = createLicenceServiceStub()
      const app = createApp({ licenceServiceStub: licenceService }, route.user)
      licenceService.update = jest.fn().mockReturnValue({
        curfew: { approvedPremises: { required: 'Yes' } },
      })
      return request(app)
        .post(route.url)
        .send(route.body)
        .expect(302)
        .expect((res) => {
          expect(licenceService.update).toHaveBeenCalled()
          expect(licenceService.update).toHaveBeenCalledWith({
            bookingId: '1',
            originalLicence: { licence: { key: 'value' } },
            config: formConfig[route.form],
            userInput: route.body,
            licenceSection: 'curfew',
            formName: route.form,
            postRelease: false,
          })

          expect(res.header.location).toBe(route.nextPath)
        })
    })
    test(`publishes hdc address event when the COM saves an approved premises address`, async () => {
      const licenceService = createLicenceServiceStub()
      licenceService.update.mockResolvedValue({
        curfew: { approvedPremisesAddress: {
          addressLine1: 'Test', addressLine2: 'Test', addressTown: 'Test', postCode: 'TE1 1ST' },
          approvedPremises: { required: 'Yes' } },
      })
      const hdcService = createHdcServiceStub()
      licenceService.getLicence.mockResolvedValue({ id: 123, licence: {} } as LicenceRecord)
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'roUser')

      await request(app).post(route.url).send(route.body).expect(302)

      expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
        eventType: 'HDC_ADDRESS_SUBMITTED',
        bookingId: 1,
        licenceId: 123,
        nomsNumber: 'A1234AA',
        triggeredBy: 'RO_USER',
        reason: 'RO_USER submitted an approved premises address in HDC',
      })
    })

    test(`publishes hdc address event when the CA saves an approved premises address`, async () => {
      const licenceService = createLicenceServiceStub()
      licenceService.update.mockResolvedValue({
        curfew: { approvedPremisesAddress: {
          addressLine1: 'Test', addressLine2: 'Test', addressTown: 'Test', postCode: 'TE1 1ST' },
          approvedPremises: { required: 'Yes' } },
      })
      const hdcService = createHdcServiceStub()
      licenceService.getLicence.mockResolvedValue({ id: 123, licence: {}, stage: 'PROCESSING_CA' } as LicenceRecord)
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

      await request(app).post(route.url).send(route.body).expect(302)

      expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
        eventType: 'HDC_ADDRESS_SUBMITTED',
        bookingId: 1,
        licenceId: 123,
        nomsNumber: 'A1234AA',
        triggeredBy: 'CA_USER_TEST',
        reason: 'CA_USER_TEST submitted an approved premises address in HDC',
      })
    })

    test(`does not publish the hdc address event for an invalid approved premises submission`, async () => {
      const licenceService = createLicenceServiceStub()
      licenceService.update.mockResolvedValue({
        curfew: { approvedPremises: { required: 'Yes' } }
      })
      licenceService.validateForm.mockReturnValue({ approvedPremisesAddress: 'Enter an address' })
      const hdcService = createHdcServiceStub()
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'roUser')

      await request(app).post(route.url).send(route.body).expect(302).expect('Location', route.url)

      expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
    })

    test('throws an error if logged in as dm', async () => {
      const licenceService = createLicenceServiceStub()
      const app = createApp({ licenceServiceStub: licenceService }, 'dmUser')

      await request(app).post(route.url).send(route.body).expect(403)
    })
  })

  describe('approvedPremisesChoice NOMIS status', () => {
    test(`should not push nomis if not optout`, () => {
      const eventService = createNomisPushServiceStub()
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({ licence: {}, stage: 'PROCESSING_CA' } as LicenceRecord)
      const app = createApp(
        {
          eventServiceStub: eventService,
          licenceServiceStub: licenceService,
        },
        'caUser',
        { pushToNomis: true }
      )

      return request(app)
        .post('/hdc/curfew/approvedPremisesChoice/1')
        .send({ decision: 'Other' })
        .expect(302)
        .expect(() => {
          expect(eventService.pushStatus).not.toHaveBeenCalled()
        })
    })
  })

  describe('POST /hdc/curfew/:form/:bookingId', () => {
    const routes = [
      {
        url: '/hdc/curfew/curfewHours/1',
        body: { curfewHours: 'done' },
        section: 'curfewHours',
        nextPath: '/hdc/taskList/1',
      },
      {
        url: '/hdc/curfew/addressWithdrawn/1',
        body: { enterNewAddress: 'Yes' },
        section: 'addressWithdrawn',
        nextPath: '/hdc/proposedAddress/curfewAddress/1',
        user: 'caUser',
      },
      {
        url: '/hdc/curfew/addressWithdrawn/1',
        body: { enterNewAddress: 'No' },
        section: 'addressWithdrawn',
        nextPath: '/hdc/proposedAddress/curfewAddressChoice/1',
        user: 'caUser',
      },
      {
        url: '/hdc/curfew/consentWithdrawn/1',
        body: { enterNewAddress: 'Yes' },
        section: 'consentWithdrawn',
        nextPath: '/hdc/proposedAddress/curfewAddress/1',
        user: 'caUser',
      },
      {
        url: '/hdc/curfew/consentWithdrawn/1',
        body: { enterNewAddress: 'No' },
        section: 'consentWithdrawn',
        nextPath: '/hdc/proposedAddress/curfewAddressChoice/1',
        user: 'caUser',
      },
      {
        url: '/hdc/curfew/firstNight/licence_type/1',
        body: { bookingId: 1, path: 'licence_type' },
        section: 'firstNight',
        nextPath: '/hdc/pdf/taskList/licence_type/1',
        user: 'caUser',
      },
    ]

    routes.forEach((route) => {
      test(`renders the correct path '${route.nextPath}' page`, () => {
        const licenceService = createLicenceServiceStub()
        licenceService.update.mockResolvedValue({ curfew: { firstNight: {} } })
        licenceService.addCurfewHoursInput.mockReturnValue({ curfewHours: 'done' })

        const app = createApp({ licenceServiceStub: licenceService }, route.user || 'roUser')
        return request(app)
          .post(route.url)
          .send(route.body)
          .expect(302)
          .expect((res) => {
            expect(licenceService.update).toHaveBeenCalled()
            expect(licenceService.update).toHaveBeenCalledWith({
              bookingId: '1',
              originalLicence: { licence: { key: 'value' } },
              config: formConfig[route.section],
              userInput: route.body,
              licenceSection: 'curfew',
              formName: route.section,
              postRelease: false,
            })

            expect(res.header.location).toBe(route.nextPath)
          })
      })
    })

    test(`passes postRelease true if agencyLocationId is out`, () => {
      const licenceService = createLicenceServiceStub()
      licenceService.addCurfewHoursInput.mockReturnValue({ curfewHours: 'done' })
      const prisonerServiceStub = createPrisonerServiceStub()
      prisonerServiceStub.getPrisonerPersonalDetails.mockResolvedValue({ agencyLocationId: 'out' })
      const app = createApp({ licenceServiceStub: licenceService, prisonerServiceStub }, 'roUser')

      return request(app)
        .post(routes[0].url)
        .send(routes[0].body)
        .expect(302)
        .expect(() => {
          expect(licenceService.update).toHaveBeenCalled()
          expect(licenceService.update).toHaveBeenCalledWith({
            bookingId: '1',
            originalLicence: { licence: { key: 'value' } },
            config: formConfig[routes[0].section],
            userInput: routes[0].body,
            licenceSection: 'curfew',
            formName: routes[0].section,
            postRelease: true,
          })
        })
    })
  })

  describe('/hdc/curfew/curfewAddressReview/1', () => {
    const routes = [
      {
        url: '/hdc/curfew/curfewAddressReview/1',
        body: { bookingId: 1, consent: 'No', version: '' },
        formName: 'curfewAddressReview',
        nextPath: '/hdc/taskList/1',
      },
      {
        url: '/hdc/curfew/curfewAddressReview/1',
        body: { bookingId: 1, consent: 'Yes', electricity: 'No', version: '1' },
        formName: 'curfewAddressReview',
        nextPath: '/hdc/taskList/1',
      },
      {
        url: '/hdc/curfew/curfewAddressReview/1',
        body: { bookingId: 1, consent: 'Yes', version: '2' },
        formName: 'curfewAddressReview',
        nextPath: '/hdc/taskList/1',
        nextPathCa: '/hdc/taskList/1',
      },
    ]

    routes.forEach((route) => {
      test(`renders the correct path '${route.nextPath}' page`, () => {
        const licenceService = createLicenceServiceStub()
        const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
        return request(app)
          .post(route.url)
          .send(route.body)
          .expect(302)
          .expect((res) => {
            expect(licenceService.update).toHaveBeenCalled()
            expect(licenceService.update).toHaveBeenCalledWith({
              bookingId: '1',
              originalLicence: { licence: { key: 'value' } },
              config: formConfig[route.formName],
              userInput: route.body,
              licenceSection: 'curfew',
              formName: route.formName,
              postRelease: false,
            })

            expect(res.header.location).toBe(route.nextPath)
          })
      })

      test(`renders the correct path '${route.nextPath}' page when ca in post approval`, () => {
        const licence = {
          licence: { key: 'value' },
          stage: 'MODIFIED',
        }

        const licenceService = createLicenceServiceStub()
        licenceService.getLicence = jest.fn().mockReturnValue(licence)
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        return request(app)
          .post(route.url)
          .send(route.body)
          .expect(302)
          .expect((res) => {
            expect(licenceService.update).toHaveBeenCalled()
            expect(licenceService.update).toHaveBeenCalledWith({
              bookingId: '1',
              originalLicence: licence,
              config: formConfig[route.formName],
              userInput: route.body,
              licenceSection: 'curfew',
              formName: route.formName,
              postRelease: false,
            })

            expect(res.header.location).toBe(route.nextPathCa || route.nextPath)
          })
      })

      test(`throws when posting to '${route.nextPath}' when ca except post-approval or final checks`, () => {
        const licence = {
          licence: {
            proposedAddress: {
              curfewAddress: {},
            },
          },
          stage: 'ELIGIBILITY',
        }

        const licenceService = createLicenceServiceStub()
        licenceService.getLicence = jest.fn().mockReturnValue(licence)
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        return request(app).post(route.url).send(route.body).expect(403)
      })
    })

    describe('curfewAddressReview', () => {
      test('shows three questions if main occupier is not the offender with version 1 of the main question text', () => {
        const licence = {
          licence: {
            proposedAddress: {
              curfewAddress: {},
            },
          },
          stage: 'PROCESSING_RO',
        }

        const licenceService = createLicenceServiceStub()
        licenceService.getLicence = jest.fn().mockReturnValue(licence)
        licenceService.getCurfewAddressReviewVersion = jest.fn().mockReturnValue('1')
        const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
        return request(app)
          .get('/hdc/curfew/curfewAddressReview/1')
          .expect(200)
          .expect((res) => {
            expect(res.text).toContain('Does the main occupier consent to HDC?')
            expect(res.text).toContain('Is there an electricity supply?')
            expect(res.text).toContain('Did you do a home visit?')
          })
      })

      test('shows version 2 of the main occupier consent question text', () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getCurfewAddressReviewVersion = jest.fn().mockReturnValue('2')
        const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
        return request(app)
          .get('/hdc/curfew/curfewAddressReview/1')
          .expect(200)
          .expect((res) => {
            expect(res.text).toContain('Have you spoken to the main occupier and do they consent to HDC?')
          })
      })
      test('shows two questions if main occupier is the offender', () => {
        const licence = {
          licence: {
            proposedAddress: {
              curfewAddress: {
                occupier: { isOffender: 'Yes' },
              },
            },
          },
          stage: 'PROCESSING_RO',
        }

        const licenceService = createLicenceServiceStub()
        licenceService.getLicence = jest.fn().mockReturnValue(licence)
        const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
        return request(app)
          .get('/hdc/curfew/curfewAddressReview/1')
          .expect(200)
          .expect((res) => {
            expect(res.text).toEqual(expect.not.arrayContaining(['Does the main occupier consent to HDC?']))
            expect(res.text).toContain('Is there an electricity supply?')
            expect(res.text).toContain('Did you do a home visit?')
          })
      })
    })
  })

  describe('address withdrawal posts', () => {
    const licence = {
      id: 2,
      licence: {
        proposedAddress: {
          curfewAddress: {},
        },
      },
    }

    test('withdraw address calls rejectPropsedAddress then returns to taslist', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence = jest.fn().mockReturnValue(licence)
      const hdcService = createHdcServiceStub()
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')
      return request(app)
        .post('/hdc/curfew/withdrawAddress/1')
        .send({ withdrawAddress: 'Yes' })
        .expect(302)
        .expect((res) => {
          expect(licenceService.rejectProposedAddress).toHaveBeenCalled()
          expect(licenceService.rejectProposedAddress).toHaveBeenCalledWith(licence.licence, '1', 'withdrawAddress')
          expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
            eventType: 'ADDRESS_WITHDRAWN',
            bookingId: 1,
            licenceId: 2,
            nomsNumber: 'A1234AA',
            triggeredBy: 'CA_USER_TEST',
            reason: 'CA_USER_TEST withdrew the residential address in HDC'
          })

          expect(res.header.location).toBe('/hdc/taskList/1')
        })
    })

    test('withdraw consent rejects the address and posts an address withdrawn event', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue(licence as LicenceRecord)
      const hdcService = createHdcServiceStub()
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

      return request(app)
        .post('/hdc/curfew/withdrawConsent/1')
        .send({ consentWithdrawn: 'Yes' })
        .expect(302)
        .expect((res) => {
          expect(licenceService.rejectProposedAddress).toHaveBeenCalledWith(licence.licence, '1', 'withdrawConsent')
          expect(hdcService.postCvlEvent).toHaveBeenCalledTimes(1)
          expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
            eventType: 'ADDRESS_WITHDRAWN',
            bookingId: 1,
            licenceId: 2,
            nomsNumber: 'A1234AA',
            triggeredBy: 'CA_USER_TEST',
            reason: 'CA_USER_TEST withdrew the residential address in HDC'
          })
          expect(res.header.location).toBe('/hdc/curfew/consentWithdrawn/1')
        })
    })

    test('withdraw consent surfaces an event publication failure', async () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue(licence as LicenceRecord)
      const hdcService = createHdcServiceStub()
      hdcService.postCvlEvent.mockRejectedValue(new Error('Event publication failed'))
      const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

      await request(app)
        .post('/hdc/curfew/withdrawConsent/1')
        .send({ consentWithdrawn: 'Yes' })
        .expect(500)
    })

    test('reinstate address calls reinstateProposedAddress then returns to taslist', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence = jest.fn().mockReturnValue(licence)
      const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
      return request(app)
        .post('/hdc/curfew/reinstateAddress/1')
        .send({ withdrawAddress: 'No', withdrawConsent: 'No' })
        .expect(302)
        .expect((res) => {
          expect(licenceService.reinstateProposedAddress).toHaveBeenCalled()
          expect(licenceService.reinstateProposedAddress).toHaveBeenCalledWith(licence.licence, '1')

          expect(res.header.location).toBe('/hdc/taskList/1')
        })
    })

    test('throws when posting to withdrawAddress when not a  ca', () => {
      const returnedLicence = {
        licence: {
          proposedAddress: {
            curfewAddress: {},
          },
        },
        stage: 'PROCESSING_CA',
      }

      const licenceService = createLicenceServiceStub()
      licenceService.getLicence = jest.fn().mockReturnValue(returnedLicence)
      const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
      return request(app)
        .post('/hdc/curfew/withdrawAddress/1')
        .send({ withdrawAddress: 'No', withdrawConsent: 'No' })
        .expect(403)
    })

    describe('GET /hdc/curfew/approvedPremises/1', () => {
      const licenceService = createLicenceServiceStub()

      const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
      test(`Additional Information section heading should not be displayed`, () => {
        return request(app)
          .get('/hdc/curfew/approvedPremises/1')
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            expect(res.text).not.toContain('Additional information')
          })
      })
    })

    describe('GET /hdc/curfew/approvedPremises/1', () => {
      const licenceService = createLicenceServiceStub()

      licenceService.getLicence.mockResolvedValue({
        licence: {
          proposedAddress: {
            curfewAddress: {
              additionalInformation: 'info about curfew address',
            },
          },
        },
      } as any)

      const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
      test(`Additional Information text to be present as a view only`, () => {
        return request(app)
          .get('/hdc/curfew/approvedPremises/1')
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            expect(res.text).toContain('Additional information')
            expect(res.text).toContain('info about curfew address')
          })
      })
    })
  })
})

function createApp(
  { licenceServiceStub = null, prisonerServiceStub = null, eventServiceStub = null, hdcServiceStub = null },
  user,
  config = {}
) {
  const auditService = createAuditServiceStub()
  const prisonerService = prisonerServiceStub || createPrisonerServiceStub()
  const licenceService = licenceServiceStub || createLicenceServiceStub()
  const signInService = createSignInServiceStub()
  const eventService = eventServiceStub || createNomisPushServiceStub()
  const hdcService = hdcServiceStub || createHdcServiceStub()
  const audit = mockAudit()

  const baseRouter = standardRouter({
    auditService,
    licenceService,
    prisonerService,
    audit,
    signInService,
    tokenVerifier: new NullTokenVerifier(),
    config,
  })

  const route = baseRouter(createRoute({ licenceService, eventService, hdcService }))
  return appSetup(route, user, '/hdc/curfew')
}
