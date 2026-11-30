import SignInService from '../server/authentication/signInService'
import { ConditionsServiceFactory, ConditionsService } from '../server/services/conditionsService'
import PrisonerService from '../server/services/prisonerService'
import PdfService from '../server/services/pdfService'
import AuditService from '../server/services/audit/auditService'

export const createSignInServiceStub = () =>
  ({
    signIn: jest.fn(),
    refresh: jest.fn(),
    getClientCredentialsTokens: jest.fn().mockReturnValue('system-token'),
  }) as unknown as jest.Mocked<SignInService>

export const createLicenceServiceStub = () => ({
  getLicence: jest.fn().mockReturnValue({ licence: { key: 'value' } }),
  getRiskVersion: jest.fn(),
  getCurfewAddressReviewVersion: jest.fn(),
  getPostponeVersion: jest.fn(),
  getFormResponse: jest.fn(),
  update: jest.fn(),
  updateSection: jest.fn(),
  updateLicenceConditions: jest.fn(),
  deleteLicenceCondition: jest.fn(),
  markForHandover: jest.fn(),
  createLicence: jest.fn(),
  updateAddress: jest.fn(),
  updateAddresses: jest.fn(),
  getEligibilityErrors: jest.fn(),
  addAddress: jest.fn(),
  addSplitDateFields: jest.fn((arg) => arg),
  removeDecision: jest.fn().mockReturnValue({}),
  validateForm: jest.fn().mockReturnValue({}),
  validateFormGroup: jest.fn().mockReturnValue({}),
  rejectProposedAddress: jest.fn().mockReturnValue({}),
  reinstateProposedAddress: jest.fn().mockReturnValue({}),
  createLicenceFromFlatInput: jest.fn().mockReturnValue({}),
  addCurfewHoursInput: jest.fn().mockReturnValue({}),
  rejectBass: jest.fn(),
  withdrawBass: jest.fn(),
  reinstateBass: jest.fn(),
  resetLicence: jest.fn(),
  setAdditionalConditionsVersion: jest.fn(),
  setLicenceCompletionDestination: jest.fn(),
})

export const createLduServiceStub = () => ({
  getAllProbationAreas: jest.fn().mockReturnValue([]),
  getLdusForProbationArea: jest.fn().mockReturnValue([]),
  updateActiveLdus: jest.fn().mockReturnValue(null),
  getProbationArea: jest.fn(),
})

export const createConditionsServiceStub = () =>
  ({
    getStandardConditions: jest.fn(),
    getAdditionalConditions: jest.fn(),
    formatConditionInputs: jest.fn(),
    populateLicenceWithConditions: jest.fn().mockReturnValue({}),
    getNonStandardConditions: jest.fn(),
    getFullTextForApprovedConditions: jest.fn(),
    createConditionsObjectForLicence: jest.fn(),
  }) as unknown as jest.Mocked<ConditionsService>

export const createConditionsServiceFactoryStub = () =>
  ({
    forVersion: jest.fn(),
    forLicence: jest.fn(),
    getNewVersion: jest.fn(),
    getVersion: jest.fn(),
  }) as unknown as jest.Mocked<ConditionsServiceFactory>

export const createPrisonerServiceStub = () =>
  ({
  getOrganisationContactDetails: jest.fn(),
  getEstablishment: jest.fn(),
  getEstablishmentForPrisoner: jest.fn().mockReturnValue(''),
  getPrisonerDetails: jest.fn().mockReturnValue({}),
  getPrisonerImage: jest.fn().mockReturnValue({ image: 'image' }),
  getPrisonerPersonalDetails: jest.fn().mockReturnValue({ offenderNo: 'A1234AA', firstName: 'fn', lastName: 'ln', dateOfBirth: '1980-01-01' }),
  getDestinations: jest.fn(),
  getDestinationForRole: jest.fn(),
  }) as unknown as { [K in keyof PrisonerService]: jest.Mock } & PrisonerService

export const createPdfServiceStub = () =>
  ({
    getPdfLicenceData: jest.fn(),
    checkAndTakeSnapshot: jest.fn(),
    getPdf: jest.fn(),
    generatePdf: jest.fn(),
    updateLicenceType: jest.fn(),
  }) as unknown as jest.Mocked<PdfService>

export const createFormServiceStub = () => ({
  generatePdf: jest.fn(),
})

export const createUserAdminServiceStub = () => ({
  getRoUsers: jest.fn(),
  getRoUser: jest.fn(),
  getRoUserByDeliusId: jest.fn().mockReturnValue({}),
  updateRoUser: jest.fn(),
  addRoUser: jest.fn(),
  findRoUsers: jest.fn(),
  verifyUserDetails: jest.fn(),
})

export const createWarningsClientStub = () => ({
  raiseWarning: jest.fn(),
  acknowledgeWarnings: jest.fn(),
  getOutstandingWarnings: () => jest.fn(),
  getAcknowledgedWarnings: () => jest.fn(),
})

export const createNotificationServiceStub = () => ({
  notify: jest.fn(),
  getNotificationData: jest.fn(),
})

export const caseListServiceStub = {
  getHdcCaseList: jest.fn().mockReturnValue([]),
}

export const createNomisPushServiceStub = () => ({
  pushStatus: jest.fn(),
  pushChecksPassed: jest.fn(),
  resetHDC: jest.fn(),
})

export const createCaServiceStub = {
  getReasonForNotContinuing: jest.fn().mockReturnValue([]),
}

export const createHdcServiceStub = () => ({
    getBespokeConditions: jest.fn(),
    compareConditions: jest.fn(),
    compareLicenceConditions: jest.fn(),
    migrateSingleLicenceToCvl: jest.fn(),
    migrateBatchToCvl: jest.fn(),
    setMigrationLogRetry: jest.fn(),
    migrateSingleLicenceToCvlPreview: jest.fn(),
    getMigrationLogs: jest.fn(),
    postCvlEvent: jest.fn(),
})

export const createRoServiceStub = () => ({
    getLatestSentences: jest.fn(),
    getStaffByStaffIdentifier: jest.fn(),
    getStaffByUsername: jest.fn(),
    getROPrisonersForStaffIdentifier: jest.fn(),
    findResponsibleOfficer: jest.fn(),
    findResponsibleOfficerByOffenderNo: jest.fn(),
    isEarlyAdopter: jest.fn(),
})

export const createAuditServiceStub = () =>
  ({
    logPageViewAttempt: jest.fn(),
    logPageViewSuccess: jest.fn(),
    logPageViewFailure: jest.fn(),
    logCaseListView: jest.fn(),
    logComUsersSearchEvent: jest.fn(),
  }) as unknown as jest.Mocked<AuditService>
