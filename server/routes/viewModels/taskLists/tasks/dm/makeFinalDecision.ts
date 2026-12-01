import { getStatusLabel } from '../../../../../services/licence/licenceStatusLabels'

const getLabel = (licenceStatus) => {
  const { statusLabel } = getStatusLabel(licenceStatus, 'DM')
  return statusLabel
}

export const standard = (licenceStatus) => {
    return {
      title: 'Final decision',
      label: getLabel(licenceStatus),
      action: {
        type: 'btn',
        href: '/hdc/approval/consideration/',
        text: 'Continue',
      },
    }
  }

export const refusal = (licenceStatus) => {
    return {
      title: 'Final decision',
      label: getLabel(licenceStatus),
      action: {
        type: 'btn',
        href: '/hdc/approval/refuseReason/',
        text: 'Refuse HDC',
      },
    }
  }

export const mandatoryCheck = (licenceStatus) => {
    return {
      title: 'Final decision',
      label: getLabel(licenceStatus),
      action: {
        type: 'btn',
        href: '/hdc/approval/mandatoryCheck/',
        text: 'Continue',
      },
    }
  }
