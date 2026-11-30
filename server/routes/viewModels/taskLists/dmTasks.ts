import { tasklist, namedTask } from './tasklistBuilder'
import bassAddress from './tasks/bassAddress'
import * as proposedAddress from './tasks/proposedAddress'
import riskManagement from './tasks/riskManagement'
import victimLiaison from './tasks/victimLiaison'
import curfewHours from './tasks/curfewHours'
import additionalConditions from './tasks/additionalConditions'
import reportingInstructions from './tasks/reportingInstructions'
import finalChecks from './tasks/finalChecks'
import * as makeFinalDecision from './tasks/dm/makeFinalDecision'
import returnToCa from './tasks/dm/returnToCa'

const eligibilitySummaryTask = namedTask('eligibilitySummaryTask')

const rejectedAddressTaskList = (licenceStatus) => {
  const { decisions } = licenceStatus
  const showRiskManagement = !(decisions.addressReviewFailed || decisions.addressWithdrawn)
  return tasklist(licenceStatus, [
    [eligibilitySummaryTask],
    [proposedAddress.dm.rejected],
    [riskManagement.view, showRiskManagement],
    [returnToCa],
    [makeFinalDecision.refusal],
  ])
}

const insufficientTimeStopTaskList = (licenceStatus) =>
  tasklist(licenceStatus, [[eligibilitySummaryTask], [makeFinalDecision.refusal]])

const standardTaskList = (licenceStatus) => {
  const {
    decisions: { approvedPremisesRequired, bassReferralNeeded, useCvlForLicenceCreation },
  } = licenceStatus
  return tasklist(licenceStatus, [
    [bassAddress.view, bassReferralNeeded],
    [proposedAddress.dm.view, !bassReferralNeeded],
    [riskManagement.view, !approvedPremisesRequired],
    [victimLiaison.view],
    [curfewHours.view, !useCvlForLicenceCreation],
    [additionalConditions.view, !useCvlForLicenceCreation],
    [reportingInstructions.view, !useCvlForLicenceCreation],
    [finalChecks.view],
    [returnToCa],
    [makeFinalDecision.standard],
  ])
}

const mandatoryCheckTaskList = (licenceStatus) => {
  const {
    decisions: { approvedPremisesRequired, bassReferralNeeded, useCvlForLicenceCreation },
  } = licenceStatus
  return tasklist(licenceStatus, [
    [bassAddress.view, bassReferralNeeded],
    [proposedAddress.dm.view, !bassReferralNeeded],
    [riskManagement.view, !approvedPremisesRequired],
    [victimLiaison.view],
    [curfewHours.view, !useCvlForLicenceCreation],
    [additionalConditions.view, !useCvlForLicenceCreation],
    [reportingInstructions.view, !useCvlForLicenceCreation],
    [finalChecks.view],
    [returnToCa],
    [makeFinalDecision.mandatoryCheck],
  ])
}

export default (licenceStatus) => {
  const {
    decisions: {
      addressWithdrawn,
      bassAccepted,
      curfewAddressRejected,
      insufficientTimeStop,
      showMandatoryAddressChecksNotCompletedWarning,
    },
  } = licenceStatus

  if (insufficientTimeStop) {
    return insufficientTimeStopTaskList(licenceStatus)
  }

  if (bassAccepted !== 'Yes' && (addressWithdrawn || curfewAddressRejected)) {
    return rejectedAddressTaskList(licenceStatus)
  }

  if (showMandatoryAddressChecksNotCompletedWarning) {
    return mandatoryCheckTaskList(licenceStatus)
  }

  return standardTaskList(licenceStatus)
}
