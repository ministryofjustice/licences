import moment from 'moment'
import config from '../../config'

const {
  pdf: {
    forms: { formsFileDateFormat },
  },
} = config

function curfewAddressCheckFormFileName(prisoner) {
  const fileDate = moment().format(formsFileDateFormat)

  const first = prisoner.firstName || ''
  const last = prisoner.lastName || ''
  const offenderNo = prisoner.offenderNo || ''

  const elements = [offenderNo, first, last, fileDate]

  const filename = elements.filter(Boolean).join(' ')

  return `HDC report ${filename}.pdf`
}

export { curfewAddressCheckFormFileName }
