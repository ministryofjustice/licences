import { tasklist } from './tasklistBuilder'
import riskManagement from './tasks/riskManagement'
import curfewHours from './tasks/curfewHours'
import additionalConditions from './tasks/additionalConditions'
import reportingInstructions from './tasks/reportingInstructions'
import * as proposedAddress from './tasks/proposedAddress'
import victimLiaison from './tasks/victimLiaison'
import bassArea from './tasks/ro/bassArea'
import submitToCa from './tasks/ro/submitToCa'
import createCurfewAddressForm from './tasks/ro/createCurfewAddressForm'

export const getRoTasks = ({ decisions, tasks, allowedTransition }) => {
    const {
      bassReferralNeeded,
      addressUnsuitable,
      curfewAddressRejected,
      addressReviewFailed,
      bassAreaNotSuitable,
      approvedPremisesRequired,
      useCvlForLicenceCreation,
    } = decisions

    const addressRejectedInRiskPhase = curfewAddressRejected && addressUnsuitable
    const addressRejectedInReviewPhase = curfewAddressRejected && addressReviewFailed

    const validAddress = !curfewAddressRejected && !bassAreaNotSuitable
    const context = { decisions, tasks, allowedTransition }

    return tasklist(context, [
      [bassArea, bassReferralNeeded],
      [proposedAddress.ro, (!bassReferralNeeded && !curfewAddressRejected) || addressRejectedInReviewPhase],
      [riskManagement.ro, !approvedPremisesRequired && (validAddress || addressRejectedInRiskPhase)],
      [victimLiaison.ro, validAddress],
      [curfewHours.ro, validAddress && !useCvlForLicenceCreation],
      [additionalConditions.ro, validAddress && !useCvlForLicenceCreation],
      [reportingInstructions.ro, validAddress && !useCvlForLicenceCreation],
      [createCurfewAddressForm],
      [submitToCa],
    ])
  }
