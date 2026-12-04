import request from 'supertest'
import { mockAudit } from '../mockClients'
import { appSetup, testFormPageGets } from '../supertestSetup'
import type { LicenceRecord } from '../../server/services/licenceService'

import { createPrisonerServiceStub, createLicenceServiceStub, createSignInServiceStub, createHdcServiceStub, createNomisPushServiceStub, createAuditServiceStub } from '../mockServices'

import standardRouter from '../../server/routes/routeWorkers/standardRouter'
import createRoute from '../../server/routes/bassReferral'
import * as formConfig from '../../server/routes/config/bassReferral'
import NullTokenVerifier from '../../server/authentication/tokenverifier/NullTokenVerifier'

describe('/hdc/bassReferral', () => {
  describe('CA', () => {
    describe('bass referral routes', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence = jest.fn().mockReturnValue({
        licence: {},
        stage: 'ELIGIBILITY',
      })

      const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

      const routes = [
        { url: '/hdc/bassReferral/bassRequest/1', content: 'Does the offender have a preferred CAS2 area' },
        { url: '/hdc/bassReferral/bassOffer/1', content: 'CAS2 address' },
        { url: '/hdc/bassReferral/rejected/1', content: 'CAS2 area rejected' },
        { url: '/hdc/bassReferral/unsuitable/1', content: 'Unsuitable for CAS2' },
        { url: '/hdc/bassReferral/bassWithdrawn/1', content: 'CAS2 withdrawn' },
      ]

      testFormPageGets(app, routes, licenceService)
    })

    describe('POST /hdc/bassReferral/:form/:bookingId', () => {
      const routes = [
        {
          url: '/hdc/bassReferral/bassRequest/1',
          body: { bookingId: 1 },
          form: 'bassRequest',
          nextPath: '/hdc/taskList/1',
          user: 'caUser',
        },
        {
          url: '/hdc/bassReferral/bassOffer/1',
          body: { bookingId: 1, bassAccepted: 'Yes' },
          form: 'bassOffer',
          nextPath: '/hdc/taskList/1',
          user: 'caUser',
        },
        {
          url: '/hdc/bassReferral/approvedPremisesAddress/1',
          body: { bookingId: 1, approvedPremisesRequiredYesNo: 'Yes' },
          form: 'approvedPremisesAddress',
          nextPath: '/hdc/taskList/1',
          user: 'caUser',
        },
      ]

      routes.forEach((route) => {
        test(`renders the correct path '${route.nextPath}' page`, () => {
          const licenceService = createLicenceServiceStub()
          const app = createApp({ licenceServiceStub: licenceService }, route.user)
          licenceService.update = jest.fn().mockReturnValue({
            bassReferral: { bassOffer: {} },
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
                licenceSection: 'bassReferral',
                formName: route.form,
                postRelease: false,
              })

              expect(res.header.location).toBe(route.nextPath)
            })
        })

        test(`publishes the hdc address event when the CA saves the CAS2 offer`, async () => {
          const licenceService = createLicenceServiceStub()
          licenceService.update.mockResolvedValue({
            bassReferral: { bassOffer: { bassAccepted: route.body.bassAccepted } },
          })
          const hdcService = createHdcServiceStub()
          licenceService.getLicence.mockResolvedValue({
            id: 123,
            stage: route.form === 'bassOffer' ? 'DECIDED' : 'ELIGIBILITY',
            licence: { bassReferral: {} },
          } as LicenceRecord)
          const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

          await request(app).post(route.url).send(route.body).expect(302)

          if (route.form === 'bassOffer') {
            expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
              eventType: 'HDC_ADDRESS_SUBMITTED',
              bookingId: 1,
              licenceId: 123,
              nomsNumber: 'A1234AA',
              triggeredBy: 'CA_USER_TEST',
              reason: 'CA_USER_TEST submitted a CAS2 address in HDC',
            })
          } else {
            expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
          }
        })

        test(`does not publish the hdc address event for an invalid CAS2 submission`, async () => {
          if (route.form !== 'bassOffer') return

          const licenceService = createLicenceServiceStub()
          licenceService.update.mockResolvedValue({
            bassReferral: { bassOffer: { bassAccepted: 'Yes' } },
          })
          licenceService.validateForm.mockReturnValue({ bassAccepted: 'Select an option' })
          const hdcService = createHdcServiceStub()
          const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

          await request(app).post(route.url).send(route.body).expect(302).expect('Location', route.url)

          expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
        })

        test(`does not publish the CAS2 address event before post approval`, async () => {
          if (route.form !== 'bassOffer') return

          const licenceService = createLicenceServiceStub()
          licenceService.getLicence.mockResolvedValue({
            id: 123,
            stage: 'ELIGIBILITY',
            licence: { bassReferral: {} },
          } as LicenceRecord)
          licenceService.update.mockResolvedValue({
            bassReferral: { bassOffer: { bassAccepted: 'Yes' } },
          })
          const hdcService = createHdcServiceStub()
          const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

          await request(app).post(route.url).send(route.body).expect(302)

          expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
        })

        test(`publishes hdc address event when the CA saves an approved premises address`, async () => {
          const licenceService = createLicenceServiceStub()
          licenceService.update.mockResolvedValue({
            bassReferral: { bassAreaCheck: { approvedPremisesRequiredYesNo: route.body.approvedPremisesRequiredYesNo } },
          })
          const hdcService = createHdcServiceStub()
          licenceService.getLicence.mockResolvedValue({ id: 123, licence: {} } as LicenceRecord)
          const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

          await request(app).post(route.url).send(route.body).expect(302)

          if (route.form === 'approvedPremisesAddress') {
            expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
              eventType: 'HDC_ADDRESS_SUBMITTED',
              bookingId: 1,
              licenceId: 123,
              nomsNumber: 'A1234AA',
              triggeredBy: 'CA_USER_TEST',
              reason: 'CA_USER_TEST submitted an approved premises address in HDC',
            })
          } else {
            expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
          }
        })

        test(`does not publish the hdc address event for an invalid approved premises submission`, async () => {
          if (route.form !== 'approvedPremisesAddress') return

          const licenceService = createLicenceServiceStub()
          licenceService.update.mockResolvedValue({
            bassReferral: { bassAreaCheck: { approvedPremisesRequiredYesNo: route.body.approvedPremisesRequiredYesNo } },
          })
          licenceService.validateForm.mockReturnValue({ approvedPremisesAddress: 'Enter an address' })
          const hdcService = createHdcServiceStub()
          const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

          await request(app).post(route.url).send(route.body).expect(302).expect('Location', route.url)

          expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
        })

        test('throws an error if logged in as dm', async () => {
          if (route.form === 'approvedPremisesAddress') return
          const licenceService = createLicenceServiceStub()
          const app = createApp({ licenceServiceStub: licenceService }, 'dmUser')

          await request(app).post(route.url).send(route.body).expect(403)
        })

        test('throws an error if logged in as ro', async () => {
          if (route.form === 'approvedPremisesAddress') return

          const licenceService = createLicenceServiceStub()
          const app = createApp({ licenceServiceStub: licenceService }, 'roUser')

          await request(app).post(route.url).send(route.body).expect(403)
        })
      })
    })

    test.each(['Unsuitable', 'Unavailable'])(
      'does not publish the CAS2 address event when the CAS2 offer is %s',
      async (bassAccepted) => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({
          id: 123,
          stage: 'DECIDED',
          licence: { bassReferral: {} },
        } as LicenceRecord)
        licenceService.update.mockResolvedValue({
          bassReferral: { bassOffer: { bassAccepted } },
        })
        const hdcService = createHdcServiceStub()
        const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

        await request(app)
          .post('/hdc/bassReferral/bassOffer/1')
          .send({ bookingId: 1, bassAccepted })
          .expect(302)

        expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
      }
    )

    describe('GET /hdc/bassReferral/bassRequest/1', () => {
      const licenceService = createLicenceServiceStub()
      const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
      test(`Additional Information text box to be present`, () => {
        return request(app)
          .get('/hdc/bassReferral/bassRequest/1')
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            expect(res.text).toContain('Additional information')
            expect(res.text).toContain('textarea')
          })
      })
    })

    test(`bassReferral/bassRequest/1 renders "Additional information" text content`, () => {
      const licenceService = createLicenceServiceStub()

      licenceService.getLicence.mockResolvedValue({
        licence: {
          bassReferral: {
            bassRequest: {
              additionalInformation: 'info about Bass address',
            },
          },
        },
      } as any)

      const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
      return request(app)
        .get('/hdc/bassReferral/bassRequest/1')
        .expect(200)
        .expect('Content-Type', /html/)
        .expect((res) => {
          expect(res.text).toContain('info about Bass address')
        })
    })

    describe('GET /hdc/bassReferral/bassAreaCheck/1', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({
        licence: {
          bassReferral: {
            bassRequest: {},
          },
        },
      } as any)

      const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
      test(`Additional Information section heading should not be displayed`, () => {
        return request(app)
          .get('/hdc/bassReferral/bassAreaCheck/1')
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            expect(res.text).not.toContain('Additional information')
          })
      })
    })

    describe('GET /hdc/bassReferral/bassAreaCheck/1', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({
        licence: {
          bassReferral: {
            bassRequest: {
              additionalInformation: 'info about Bass address',
            },
          },
        },
      } as any)

      const app = createApp({ licenceServiceStub: licenceService }, 'roUser')
      test(`Additional Information text to be present as a view only`, () => {
        return request(app)
          .get('/hdc/bassReferral/bassAreaCheck/1')
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            expect(res.text).toContain('Additional information')
          })
      })
    })

    describe('POST /hdc/bassReferral/rejected/:bookingId', () => {
      test('rejects the bass request', () => {
        const licenceService = createLicenceServiceStub()
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        licenceService.rejectBass = jest.fn().mockReturnValue({
          bassReferral: { bassOffer: {} },
        })
        return request(app)
          .post('/hdc/bassReferral/rejected/1')
          .send({ enterAlternative: 'Yes' })
          .expect(302)
          .expect((res) => {
            expect(licenceService.rejectBass).toHaveBeenCalled()
            expect(licenceService.rejectBass).toHaveBeenCalledWith({ key: 'value' }, '1', 'Yes', 'area')

            expect(res.header.location).toBe('/hdc/bassReferral/bassRequest/rejected/1')
          })
      })
    })

    describe('POST /hdc/bassReferral/unsuitable/:bookingId', () => {
      test('rejects the bass request', () => {
        const licenceService = createLicenceServiceStub()
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        licenceService.rejectBass = jest.fn().mockReturnValue({
          bassReferral: { bassOffer: {} },
        })
        return request(app)
          .post('/hdc/bassReferral/unsuitable/1')
          .send({ enterAlternative: 'Yes' })
          .expect(302)
          .expect((res) => {
            expect(licenceService.rejectBass).toHaveBeenCalled()
            expect(licenceService.rejectBass).toHaveBeenCalledWith({ key: 'value' }, '1', 'Yes', 'offender')

            expect(res.header.location).toBe('/hdc/bassReferral/bassRequest/unsuitable/1')
          })
      })
    })

    describe('POST /hdc/bassReferral/bassOffer/withdraw/:bookingId', () => {
      test('withdraws the bass request', () => {
        const licenceService = createLicenceServiceStub()
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        licenceService.withdrawBass = jest.fn().mockReturnValue({
          bassReferral: { bassOffer: {} },
        })
        return request(app)
          .post('/hdc/bassReferral/bassOffer/withdraw/1')
          .send({ withdrawalType: 'Offer' })
          .expect(302)
          .expect((res) => {
            expect(licenceService.withdrawBass).toHaveBeenCalled()
            expect(licenceService.withdrawBass).toHaveBeenCalledWith({ key: 'value' }, '1', 'Offer')

            expect(res.header.location).toBe('/hdc/bassReferral/bassWithdrawn/1')
          })
      })

      test.each(['offer', 'request'])(
        'publishes an address withdrawn event when the CAS2 %s is withdrawn with an address',
        async (withdrawalType) => {
          const licenceService = createLicenceServiceStub()
          licenceService.getLicence.mockResolvedValue({
            id: 123,
            licence: {
              bassReferral: {
                bassOffer: {
                  bassAccepted: 'Yes',
                  addressLine1: '123 Test Street',
                  addressTown: 'Test Town',
                  postCode: 'AB1 2CD',
                },
              },
            },
          } as LicenceRecord)
          const hdcService = createHdcServiceStub()
          const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

          await request(app)
            .post('/hdc/bassReferral/bassOffer/withdraw/1')
            .send({ withdrawalType })
            .expect(302)

          expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
            eventType: 'ADDRESS_WITHDRAWN',
            bookingId: 1,
            licenceId: 123,
            nomsNumber: 'A1234AA',
            triggeredBy: 'CA_USER_TEST',
            reason: 'CA_USER_TEST withdrew the CAS2 address in HDC',
          })
        }
      )

      test('does not publish an event when the CAS2 request has no address', async () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({
          id: 123,
          licence: {
            bassReferral: {
              bassOffer: {
                bassAccepted: 'Yes',
              },
            },
          },
        } as LicenceRecord)
        const hdcService = createHdcServiceStub()
        const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

        await request(app)
          .post('/hdc/bassReferral/bassOffer/withdraw/1')
          .send({ withdrawalType: 'request' })
          .expect(302)

        expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
      })
    })

    describe('POST /hdc/bassReferral/bassOffer/reinstate/:bookingId', () => {
      test('reinstates the bass request', () => {
        const licenceService = createLicenceServiceStub()
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        licenceService.reinstateBass = jest.fn().mockReturnValue({
          bassReferral: { bassOffer: {} },
        })
        return request(app)
          .post('/hdc/bassReferral/bassOffer/reinstate/1')
          .expect(302)
          .expect((res) => {
            expect(licenceService.reinstateBass).toHaveBeenCalled()
            expect(licenceService.reinstateBass).toHaveBeenCalledWith({ key: 'value' }, '1')

            expect(res.header.location).toBe('/hdc/taskList/1')
          })
      })
    })

    describe('approvedPremisesChoice', () => {
      test('GET /hdc/bassReferral/approvedPremisesChoice/:bookingId', () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({
          licenceId: 1,
          licence: {
            proposedAddress: { optOut: { decision: 'Yes' } },
          },
        } as any)
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')
        return request(app)
          .get('/hdc/bassReferral/approvedPremisesChoice/1')
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            expect(res.text).toContain('Does the offender need to be sent to approved premises?')
          })
      })

      test(`should push optout status to nomis`, () => {
        const eventService = createNomisPushServiceStub()
        const hdcService = createHdcServiceStub()
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({ id: 1, licence: {} } as LicenceRecord)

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
          .post('/hdc/bassReferral/approvedPremisesChoice/1')
          .send({ decision: 'OptOut' })
          .expect(302)
          .expect(() => {
            expect(eventService.pushStatus).toHaveBeenCalled()
            expect(eventService.pushStatus).toHaveBeenCalledWith({
              bookingId: '1',
              data: { type: 'optOut', status: 'Yes', cvlEventReason: 'CA_USER_TEST opted out of HDC after COM added an approved CAS2 premises' },
              username: 'CA_USER_TEST',
              licenceId: 1,
              offenderNo: 'A1234AA',
            })
          })
      })

      test('POST /hdc/bassReferral/approvedPremisesChoice/:bookingId with ApprovedPremises', () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({
          id: 1,
          licence: {},
        } as any)
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

        return request(app)
          .post('/hdc/bassReferral/approvedPremisesChoice/1')
          .send({ decision: 'ApprovedPremises' })
          .expect(302)
          .expect((res) => {
            expect(licenceService.updateSection).toHaveBeenCalledWith('proposedAddress', '1', {
              optOut: { decision: 'No' },
            })
            expect(licenceService.updateSection).toHaveBeenCalledWith('bassReferral', '1', {
              approvedPremises: { required: 'Yes' },
            })
            expect(res.header.location).toBe('/hdc/bassReferral/approvedPremisesAddress/1')
          })
      })

      test('POST approvedPremisesChoice with ApprovedPremises posts opt in event when previously opted out', () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({
          id: 1,
          licence: { proposedAddress: { optOut: { decision: 'Yes' } } },
        } as any)
        const hdcService = createHdcServiceStub()
        const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

        return request(app)
          .post('/hdc/bassReferral/approvedPremisesChoice/1')
          .send({ decision: 'ApprovedPremises' })
          .expect(302)
          .expect(() => {
            expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
              eventType: 'OPT_IN',
              bookingId: 1,
              licenceId: 1,
              nomsNumber: 'A1234AA',
              triggeredBy: 'CA_USER_TEST',
              reason: 'CA_USER_TEST opted in to HDC after COM added an approved CAS2 premises'
            })
            expect(hdcService.postCvlEvent).not.toHaveBeenCalledWith(expect.objectContaining({ eventType: 'OPT_OUT' }))
          })
      })

      test('POST approvedPremisesChoice with ApprovedPremises posts opt in event when already opted in', () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({
          id: 1,
          licence: { proposedAddress: { optOut: { decision: 'No' } } },
        } as any)
        const hdcService = createHdcServiceStub()
        const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'caUser')

        return request(app)
          .post('/hdc/bassReferral/approvedPremisesChoice/1')
          .send({ decision: 'ApprovedPremises' })
          .expect(302)
          .expect(() => {
            expect(hdcService.postCvlEvent).toHaveBeenCalledTimes(1)
          })
      })
    })
  })

  describe('RO', () => {
    describe('bass referral routes', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence = jest.fn().mockReturnValue({
        licence: {},
        stage: 'PROCESSING_RO',
      })

      const app = createApp({ licenceServiceStub: licenceService }, 'roUser')

      const routes = [{ url: '/hdc/bassReferral/bassAreaCheck/1', content: 'CAS2 area check' }]

      testFormPageGets(app, routes, licenceService)
    })

    describe('POST /hdc/bassReferral/:form/:bookingId', () => {
      const routes = [
        {
          url: '/hdc/bassReferral/bassAreaCheck/1',
          body: { bookingId: 1 },
          form: 'bassAreaCheck',
          nextPath: '/hdc/taskList/1',
          user: 'roUser',
        },
        {
          url: '/hdc/bassReferral/approvedPremisesAddress/1',
          body: { bookingId: 1, approvedPremisesRequiredYesNo: 'Yes' },
          form: 'approvedPremisesAddress',
          nextPath: '/hdc/taskList/1',
          user: 'roUser',
        },
      ]

      routes.forEach((route) => {
        test(`renders the correct path '${route.nextPath}' page`, () => {
          const licenceService = createLicenceServiceStub()
          licenceService.update = jest.fn().mockReturnValue({
            bassReferral: { bassAreaCheck: {} },
          })
          const app = createApp({ licenceServiceStub: licenceService }, route.user)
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
                licenceSection: 'bassReferral',
                formName: route.form,
                postRelease: false,
              })

              expect(res.header.location).toBe(route.nextPath)
            })
        })

        test(`publishes hdc address event when the COM saves an approved premises address`, async () => {
          const licenceService = createLicenceServiceStub()
          licenceService.update.mockResolvedValue({
            bassReferral: { bassAreaCheck: { approvedPremisesRequiredYesNo: route.body.approvedPremisesRequiredYesNo } },
          })
          const hdcService = createHdcServiceStub()
          licenceService.getLicence.mockResolvedValue({ id: 123, licence: {} } as LicenceRecord)
          const app = createApp({ licenceServiceStub: licenceService, hdcServiceStub: hdcService }, 'roUser')

          await request(app).post(route.url).send(route.body).expect(302)

          if (route.form === 'approvedPremisesAddress') {
            expect(hdcService.postCvlEvent).toHaveBeenCalledWith({
              eventType: 'HDC_ADDRESS_SUBMITTED',
              bookingId: 1,
              licenceId: 123,
              nomsNumber: 'A1234AA',
              triggeredBy: 'RO_USER',
              reason: 'RO_USER submitted an approved premises address in HDC',
            })
          } else {
            expect(hdcService.postCvlEvent).not.toHaveBeenCalled()
          }
        })

        test(`does not publish the hdc address event for an invalid approved premises submission`, async () => {
          if (route.form !== 'approvedPremisesAddress') return

          const licenceService = createLicenceServiceStub()
          licenceService.update.mockResolvedValue({
            bassReferral: { bassAreaCheck: { approvedPremisesRequiredYesNo: route.body.approvedPremisesRequiredYesNo } },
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

        test('throws an error if logged in as ca', async () => {
          if (route.form === 'approvedPremisesAddress') return

          const licenceService = createLicenceServiceStub()
          const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

          await request(app).post(route.url).send(route.body).expect(403)
        })
      })
    })
  })
})

function createApp({ licenceServiceStub, eventServiceStub = null, hdcServiceStub = null}, user, config = {}) {
  const auditService = createAuditServiceStub()
  const prisonerService = createPrisonerServiceStub()
  const licenceService = licenceServiceStub || createLicenceServiceStub()
  const hdcService = hdcServiceStub || createHdcServiceStub()
  const signInService = createSignInServiceStub()
  const eventService = eventServiceStub || createNomisPushServiceStub()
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

  return appSetup(route, user, '/hdc/bassReferral')
}
