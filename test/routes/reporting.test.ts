import request from 'supertest'
import { mockAudit } from '../mockClients'
import { appSetup } from '../supertestSetup'
import NullTokenVerifier from '../../server/authentication/tokenverifier/NullTokenVerifier'
import { createPrisonerServiceStub, createLicenceServiceStub, createSignInServiceStub, createAuditServiceStub } from '../mockServices'
import { validate } from '../../server/services/utils/formValidation'
import standardRouter from '../../server/routes/routeWorkers/standardRouter'
import createRoute from '../../server/routes/reporting'
import * as formConfig from '../../server/routes/config/reporting'
import type { LicenceRecord } from '../../server/services/licenceService'

describe('/hdc/reporting', () => {
  describe('routes', () => {
    const routes = [
      { url: '/hdc/reporting/reportingInstructions/1', content: 'Reporting instructions' },
      { url: '/hdc/reporting/reportingDate/1', content: 'Enter reporting date and time' },
    ]

    routes.forEach((route) => {
      test(`renders the ${route.url} page`, () => {
        const licenceService = createLicenceServiceStub()
        const app = createApp({ licenceServiceStub: licenceService }, 'roUser')

        return request(app)
          .get(route.url)
          .expect(200)
          .expect('Content-Type', /html/)
          .expect((res) => {
            expect(res.text).toContain(route.content)
          })
      })
    })
  })

  describe('POST /hdc/reporting/reportingInstructions/:bookingId', () => {
    const routes = [
      {
        url: '/hdc/reporting/reportingInstructions/1',
        body: { bookingId: 1 },
        section: 'reportingInstructions',
        targetForm: 'reportingInstructions',
        nextPath: '/hdc/taskList/1',
      },
      {
        url: '/hdc/reporting/reportingDate/1',
        body: { bookingId: 1 },
        section: 'reportingDate',
        targetForm: 'reportingInstructions',
        nextPath: '/hdc/pdf/taskList/1',
      },
    ]

    routes.forEach((route) => {
      test(`renders the correct path '${route.nextPath}' page`, () => {
        const licenceService = createLicenceServiceStub()
        licenceService.update.mockResolvedValue({ reporting: { [route.section]: {} } })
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
              config: formConfig[route.section],
              userInput: route.body,
              licenceSection: 'reporting',
              formName: route.targetForm,
              postRelease: false,
            })

            expect(res.header.location).toBe(route.nextPath)
          })
      })

      test(`renders the correct path '${route.nextPath}' page when ca in post approval`, () => {
        const licenceService = createLicenceServiceStub()
        licenceService.update.mockResolvedValue({ reporting: { [route.section]: {} } })
        licenceService.getLicence.mockResolvedValue({ stage: 'DECIDED', licence: { key: 'value' } } as unknown as LicenceRecord)
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

        return request(app)
          .post(route.url)
          .send(route.body)
          .expect(302)
          .expect((res) => {
            expect(licenceService.update).toHaveBeenCalled()
            expect(licenceService.update).toHaveBeenCalledWith({
              bookingId: '1',
              originalLicence: { licence: { key: 'value' }, stage: 'DECIDED' },
              config: formConfig[route.section],
              userInput: route.body,
              licenceSection: 'reporting',
              formName: route.targetForm,
              postRelease: false,
            })

            expect(res.header.location).toBe(route.nextPath)
          })
      })

      test(`throws when posting to '${route.nextPath}' when ca in non-post approval`, () => {
        const licenceService = createLicenceServiceStub()
        licenceService.getLicence.mockResolvedValue({ stage: 'PROCESSING_RO', licence: { key: 'value' } } as unknown as LicenceRecord)
        const app = createApp({ licenceServiceStub: licenceService }, 'caUser')

        return request(app).post(route.url).send(route.body).expect(403)
      })
    })
  })

  describe('reporting instructions validation', () => {
      const licenceService = createLicenceServiceStub()
      licenceService.getLicence.mockResolvedValue({
        licence: {
          reporting: {
            reportingInstructions: {},
          },
        },
      } as any)

      test('should validate reporting data and return errors when present', () => {
        const input = {
          name: '',
          organisation: '',
          buildingAndStreet1: '',
          buildingAndStreet2: '',
          townOrCity: '',
          postcode: '',
          telephone: '',
          reportingDate: '',
          reportingTime: '',
        }
        const errors = validate({
          formResponse: input,
          pageConfig: formConfig.reportingInstructions,
          bespokeConditions: [],
        })
        expect(errors).toEqual({
          name: 'Enter a name',
          organisation: 'Enter a CRC/NPS organisation name',
          buildingAndStreet1: 'Enter a building or street',
          townOrCity: 'Enter a town or city',
          postcode: 'Enter a postcode in the right format',
          telephone: 'Enter a telephone number',
          reportingDate: 'Enter a date',
          reportingTime: 'Enter a time',
        })
      })
    })
})

function createApp({ licenceServiceStub }, user) {
  const auditService = createAuditServiceStub()
  const prisonerService = createPrisonerServiceStub()
  const licenceService = licenceServiceStub || createLicenceServiceStub()
  const signInService = createSignInServiceStub()
  const audit = mockAudit()

  const baseRouter = standardRouter({
    auditService,
    licenceService,
    prisonerService,
    audit,
    signInService,
    tokenVerifier: new NullTokenVerifier(),
    config: null,
  })
  const route = baseRouter(createRoute({ licenceService }))

  return appSetup(route, user, '/hdc/reporting')
}
