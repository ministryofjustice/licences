import { continueBtn } from '../utils/actions'

export const getLabel = ({ decisions }) => {
    const { optedOut } = decisions
    return optedOut ? 'Submission unavailable - Offender has opted out of HDC' : 'Ready to submit for refusal'
  }

export const getCaAction = ({ decisions }) => {
    const { optedOut } = decisions
    if (!optedOut) {
      return continueBtn('/hdc/send/refusal/')
    }
    return null
  }
