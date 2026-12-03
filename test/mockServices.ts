import SignInService from '../server/authentication/signInService'
import { LicenceService } from '../server/services/licenceService'
import LduService from '../server/services/lduService'
import { ConditionsServiceFactory, ConditionsService } from '../server/services/conditionsService'
import PrisonerService from '../server/services/prisonerService'
import PdfService from '../server/services/pdfService'
import FormService from '../server/services/formService'
import UserAdminService from '../server/services/userAdminService'
import { WarningClient } from '../server/data/warningClient'
import NotificationService from '../server/services/notifications/notificationService'
import EventService from '../server/services/eventService'
import { HdcService } from '../server/services/hdc/hdcService'
import { RoService } from '../server/services/roService'
import AuditService from '../server/services/audit/auditService'
import CaseListService from '../server/services/caseListService'
import CaService from '../server/services/caService'
import type { LicenceRecord } from '../server/services/licenceService'

jest.mock('../server/authentication/signInService')
jest.mock('../server/services/licenceService')
jest.mock('../server/services/lduService')
jest.mock('../server/services/conditionsService')
jest.mock('../server/services/prisonerService')
jest.mock('../server/services/pdfService')
jest.mock('../server/services/formService')
jest.mock('../server/services/userAdminService')
jest.mock('../server/data/warningClient')
jest.mock('../server/services/notifications/notificationService')
jest.mock('../server/services/eventService')
jest.mock('../server/services/hdc/hdcService')
jest.mock('../server/services/roService')
jest.mock('../server/services/audit/auditService')
jest.mock('../server/services/caseListService')
jest.mock('../server/services/caService')

export const createSignInServiceStub = () => {
  const service = new SignInService(undefined) as jest.Mocked<SignInService>
  service.getClientCredentialsTokens.mockResolvedValue('system-token')
  return service
}

export const createLicenceServiceStub = () => {
  const service = new LicenceService(undefined) as jest.Mocked<LicenceService>
  service.getLicence.mockResolvedValue({ licence: { key: 'value' } } as unknown as LicenceRecord)
  service.addSplitDateFields.mockImplementation((arg) => arg)
  service.removeDecision.mockReturnValue({} as any)
  service.validateForm.mockReturnValue({} as any)
  service.validateFormGroup.mockReturnValue({} as any)
  service.rejectProposedAddress.mockReturnValue({} as any)
  service.reinstateProposedAddress.mockReturnValue({} as any)
  service.createLicenceFromFlatInput.mockReturnValue({} as any)
  service.addCurfewHoursInput.mockReturnValue({} as any)
  // a class property rather than a prototype method, so jest does not mock it
  service.getFormResponse = jest.fn()
  return service
}

export const createLduServiceStub = () => {
  const service = new LduService(undefined, undefined) as jest.Mocked<LduService>
  service.getAllProbationAreas.mockResolvedValue([])
  service.updateActiveLdus.mockResolvedValue(null)
  return service
}

export const createConditionsServiceStub = () => {
  const service = new ConditionsService(undefined) as jest.Mocked<ConditionsService>
  service.populateLicenceWithConditions.mockReturnValue({} as any)
  return service
}

export const createConditionsServiceFactoryStub = () =>
  new ConditionsServiceFactory() as jest.Mocked<ConditionsServiceFactory>

export const createPrisonerServiceStub = () => {
  const service = new PrisonerService(undefined, undefined, undefined) as jest.Mocked<PrisonerService>
  service.getEstablishmentForPrisoner.mockResolvedValue('' as any)
  service.getPrisonerDetails.mockResolvedValue({} as any)
  service.getPrisonerImage.mockResolvedValue({ image: 'image' } as any)
  service.getPrisonerPersonalDetails.mockResolvedValue({
    offenderNo: 'A1234AA',
    firstName: 'fn',
    lastName: 'ln',
    dateOfBirth: '1980-01-01',
  } as any)
  return service
}

export const createPdfServiceStub = () =>
  new PdfService(undefined, undefined, undefined, undefined, undefined, undefined) as jest.Mocked<PdfService>

export const createFormServiceStub = () => new FormService(undefined, undefined, undefined) as jest.Mocked<FormService>

export const createUserAdminServiceStub = () =>
  new UserAdminService(undefined, undefined, undefined) as jest.Mocked<UserAdminService>

export const createWarningsClientStub = () => new WarningClient(undefined) as jest.Mocked<WarningClient>

export const createNotificationServiceStub = () =>
  new NotificationService(undefined, undefined, undefined, undefined, undefined) as jest.Mocked<NotificationService>

export const createCaseListServiceStub = () => {
  const service = new CaseListService(undefined, undefined, undefined, undefined) as jest.Mocked<CaseListService>
  service.getHdcCaseList.mockResolvedValue({ hdcEligible: [] })
  return service
}

export const createNomisPushServiceStub = () =>
  new EventService(undefined, undefined, undefined) as jest.Mocked<EventService>

export const createCaServiceStub = () => {
  const service = new CaService(undefined, undefined) as jest.Mocked<CaService>
  service.getReasonForNotContinuing.mockResolvedValue(null)
  return service
}

export const createHdcServiceStub = () => new HdcService(undefined, undefined, undefined) as jest.Mocked<HdcService>

export const createRoServiceStub = () => new RoService(undefined, undefined) as jest.Mocked<RoService>

export const createAuditServiceStub = () => new AuditService(undefined) as jest.Mocked<AuditService>
