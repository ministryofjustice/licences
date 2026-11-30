/** @type {any} */
const moment = require('moment-business-days')
const config = require('../config').default

const {
  notifications: { dueDateFormat, roNewCaseWorkingDays, roNewCaseTodayCutOff }
} = config

module.exports = {
  getRoCaseDueDate,
  getRoNewCaseDueDate,
}

const holidaysLocalName = 'holidaysLocale'

function getRoNewCaseDueDate() {
  return addRoWorkingDays(moment().locale(holidaysLocalName))
}

function getRoCaseDueDate(startMoment) {
  if (!moment.isMoment(startMoment)) {
    return null
  }

  return addRoWorkingDays(startMoment.locale(holidaysLocalName))
}

function addRoWorkingDays(startMoment) {
  const extraDaysAllowance = startMoment.hour() >= roNewCaseTodayCutOff ? 1 : 0
  return startMoment.businessAdd(roNewCaseWorkingDays + extraDaysAllowance).format(dueDateFormat)
}


// Use a custom locale to avoid conflict with other customisations of the en locale eg caseListFormatter.js
const holidaysLocale = holidaysLocalName
moment.defineLocale(holidaysLocale, {
  parentLocale: 'en',
  holidays: [
    '19-04-2019',
    '22-04-2019',
    '06-05-2019',
    '27-05-2019',
    '26-08-2019',
    '25-12-2019',
    '26-12-2019',
    '01-01-2020',
    '10-04-2020',
    '13-04-2020',
    '08-05-2020',
    '25-05-2020',
    '31-08-2020',
    '25-12-2020',
    '28-12-2020'
  ],
  holidayFormat: 'DD-MM-YYYY'
})
