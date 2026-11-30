import config from '../../../config'
import { tasklist, namedTask } from './tasklistBuilder'
import { postponeOrRefuse } from './tasks/postponement'
import bassAddress from './tasks/bassAddress'
import curfewAddress from './tasks/ca/curfewAddress'
import riskManagement from './tasks/riskManagement'
import victimLiaison from './tasks/victimLiaison'
import curfewHours from './tasks/curfewHours'
import additionalConditions from './tasks/additionalConditions'
import reportingInstructions from './tasks/reportingInstructions'
import * as proposedAddress from './tasks/proposedAddress'
import submitAddressReview from './tasks/ca/submitAddressReview'
import submitBassReview from './tasks/ca/submitBassReview'
import * as submitToDm from './tasks/ca/submitToDm'
import refuseHdc from './tasks/ca/refuseHdc'
import informOffenderTask from './tasks/ca/informOffenderTask'
import * as createLicence from './tasks/createLicence'
import finalChecks from './tasks/finalChecks'
import resubmitToDm from './tasks/ca/resubmitToDm'

const caBlocked = (errorCode) => () => ({ task: 'caBlockedTask', errorCode })
const eligibilityTask = namedTask('eligibilityTask')
const eligibilitySummaryTask = namedTask('eligibilitySummaryTask')

// remove once comNotAllocatedBlockEnabled feature flag is removed
export const getTasksForBlocked = (errorCode) => tasklist({}, [[eligibilityTask], [informOffenderTask], [caBlocked(errorCode)]])

export const getCaTasksEligibility = ({ decisions, tasks, allowedTransition, errorCode = null }) => {
    const { optedOut, eligible, bassReferralNeeded, addressUnsuitable } = decisions
    const { eligibility, optOut } = tasks

    const eligibilityDone = eligibility === 'DONE'
    const optOutUnstarted = optOut === 'UNSTARTED'
    const optOutRefused = optOut === 'DONE' && !optedOut

    const context = { decisions, tasks, allowedTransition }

    const eligibleForBassReview = optOutRefused && bassReferralNeeded && allowedTransition !== 'caToDmRefusal'
    const eligibleForAddressReview = optOutRefused && !bassReferralNeeded && allowedTransition !== 'caToDmRefusal'
    const eligibleForHandover = eligibleForBassReview || eligibleForAddressReview
    const { comNotAllocatedBlockEnabled } = config

    return tasklist(context, [
      [eligibilityTask],
      [
        informOffenderTask,
        comNotAllocatedBlockEnabled &&
          ((eligibilityDone && errorCode && !optedOut) || (eligibilityDone && optOutUnstarted && !optedOut)),
      ],
      [informOffenderTask, !comNotAllocatedBlockEnabled && eligibilityDone && optOutUnstarted && !optedOut],
      [curfewAddress, eligible],
      [riskManagement.edit, addressUnsuitable],
      [submitToDm.refusal, allowedTransition === 'caToDmRefusal'],
      [submitBassReview, comNotAllocatedBlockEnabled && eligibleForBassReview && !errorCode],
      [submitBassReview, !comNotAllocatedBlockEnabled && eligibleForBassReview],
      [submitAddressReview, comNotAllocatedBlockEnabled && eligibleForAddressReview && !errorCode],
      [submitAddressReview, !comNotAllocatedBlockEnabled && eligibleForAddressReview],
      [caBlocked(errorCode), comNotAllocatedBlockEnabled && eligibleForHandover && errorCode],
    ])
  }

export const getCaTasksFinalChecks = ({ decisions, tasks, allowedTransition, errorCode = null }) => {
    const {
      addressUnsuitable,
      approvedPremisesRequired,
      bassAccepted,
      bassReferralNeeded,
      bassWithdrawn,
      curfewAddressApproved,
      optedOut,
      eligible,
      useCvlForLicenceCreation,
    } = decisions

    const { bassAreaCheck, optOut } = tasks
    const bassAreaChecked = bassAreaCheck === 'DONE'
    const bassExcluded = ['Unavailable', 'Unsuitable'].includes(bassAccepted)
    const bassChecksDone = bassReferralNeeded && bassAreaChecked && !bassWithdrawn && !bassExcluded
    const optOutRefused = optOut === 'DONE' && !optedOut

    const validAddress = approvedPremisesRequired || curfewAddressApproved || bassChecksDone
    const context = { decisions, tasks, allowedTransition }

    if (optedOut) {
      return tasklist(context, [
        [proposedAddress.ca.processing, !bassReferralNeeded && allowedTransition !== 'caToRo'],
        [curfewAddress, !bassReferralNeeded && allowedTransition === 'caToRo'],
        [bassAddress.ca.postApproval, bassReferralNeeded],
        [refuseHdc],
      ])
    }

    if (!eligible) {
      return tasklist(context, [[eligibilityTask], [informOffenderTask]])
    }

    const showRiskManagement =
      (!approvedPremisesRequired && curfewAddressApproved) ||
      addressUnsuitable ||
      (bassChecksDone && !approvedPremisesRequired)

    const eligibleForBassReview = optOutRefused && bassReferralNeeded && allowedTransition === 'caToRo'
    const eligibleForAddressReview = optOutRefused && !bassReferralNeeded && allowedTransition === 'caToRo'
    const eligibleForHandover = eligibleForBassReview || eligibleForAddressReview
    const { comNotAllocatedBlockEnabled } = config

    return tasklist(context, [
      [eligibilityTask],
      [proposedAddress.ca.processing, !bassReferralNeeded && allowedTransition !== 'caToRo'],
      [curfewAddress, !bassReferralNeeded && allowedTransition === 'caToRo'],
      [bassAddress.ca.postApproval, bassReferralNeeded],
      [riskManagement.edit, showRiskManagement],
      [victimLiaison.edit, validAddress],
      [curfewHours.edit, validAddress && !useCvlForLicenceCreation],
      [additionalConditions.edit, validAddress && !useCvlForLicenceCreation],
      [reportingInstructions.edit, validAddress && !useCvlForLicenceCreation],
      [finalChecks.review, validAddress],
      [postponeOrRefuse, validAddress],
      [refuseHdc],
      [submitToDm.approval, allowedTransition !== 'caToDmRefusal' && allowedTransition !== 'caToRo'],
      [submitToDm.refusal, allowedTransition === 'caToDmRefusal'],
      [submitAddressReview, comNotAllocatedBlockEnabled && eligibleForAddressReview && !errorCode],
      [submitAddressReview, !comNotAllocatedBlockEnabled && eligibleForAddressReview],
      [submitBassReview, comNotAllocatedBlockEnabled && eligibleForBassReview && !errorCode],
      [submitBassReview, !comNotAllocatedBlockEnabled && eligibleForBassReview],
      [caBlocked(errorCode), comNotAllocatedBlockEnabled && eligibleForHandover && errorCode],
    ])
  }

export const getCaTasksPostApproval = (stage) =>
    ({ decisions, tasks, allowedTransition }) => {
      const {
        addressUnsuitable,
        approvedPremisesRequired,
        bassAccepted,
        bassReferralNeeded,
        bassWithdrawn,
        curfewAddressApproved,
        dmRefused,
        optedOut,
        eligible,
        postponed,
        useCvlForLicenceCreation,
      } = decisions

      const { bassOffer, optOut } = tasks

      const bassExcluded = ['Unavailable', 'Unsuitable'].includes(bassAccepted)
      const bassOfferMade = bassReferralNeeded && bassOffer === 'DONE' && !bassWithdrawn && !bassExcluded
      const optOutRefused = optOut === 'DONE' && !optedOut

      const validAddress = approvedPremisesRequired || curfewAddressApproved || bassOfferMade

      const context = { decisions, tasks, stage, allowedTransition }

      if (!eligible) {
        return tasklist(context, [[eligibilitySummaryTask, validAddress], [informOffenderTask]])
      }

      const eligibleForBassReview = optOutRefused && bassReferralNeeded && allowedTransition === 'caToRo'
      const eligibleForAddressReview = optOutRefused && !bassReferralNeeded && allowedTransition === 'caToRo'

      return tasklist(context, [
        [eligibilitySummaryTask, validAddress],
        [curfewAddress, allowedTransition === 'caToRo'],
        [bassAddress.ca.standard, bassReferralNeeded && allowedTransition !== 'caToRo'],
        [proposedAddress.ca.postApproval, !bassReferralNeeded && allowedTransition !== 'caToRo'],
        [
          riskManagement.edit,
          !approvedPremisesRequired && (curfewAddressApproved || bassOfferMade || addressUnsuitable),
        ],
        [victimLiaison.edit, validAddress],
        [curfewHours.edit, validAddress && !useCvlForLicenceCreation],
        [additionalConditions.edit, validAddress && !useCvlForLicenceCreation],
        [reportingInstructions.edit, validAddress && !useCvlForLicenceCreation],
        [finalChecks.review, validAddress],
        [postponeOrRefuse, validAddress && !dmRefused],
        [refuseHdc, !dmRefused],
        [submitToDm.approval, allowedTransition === 'caToDm'],
        [submitToDm.refusal, allowedTransition === 'caToDmRefusal'],
        [submitBassReview, eligibleForBassReview],
        [submitAddressReview, eligibleForAddressReview],
        [resubmitToDm, !['caToDm', 'caToDmRefusal', 'caToRo'].includes(allowedTransition) && dmRefused !== undefined],
        [
          createLicence.ca,
          validAddress &&
            !['caToDm', 'caToDmRefusal', 'caToRo'].includes(allowedTransition) &&
            !dmRefused &&
            !postponed,
        ],
      ])
    }
