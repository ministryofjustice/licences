export const seriousOffence = {
    licenceSection: 'seriousOffence',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
    ],
    nextPath: {
      path: '/hdc/finalChecks/onRemand/',
    },
  }

export const onRemand = {
    licenceSection: 'onRemand',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
    ],
    nextPath: {
      path: '/hdc/finalChecks/confiscationOrder/',
    },
  }

export const confiscationOrder = {
    licenceSection: 'confiscationOrder',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
      {
        confiscationUnitConsulted: {
          dependentOn: 'decision',
          predicate: 'Yes',
          responseType: 'requiredYesNoIf_decision_Yes',
          validationMessage: 'Select yes or no',
        },
      },
      {
        comments: {
          dependentOn: 'decision',
          predicate: 'Yes',
          responseType: 'requiredStringIf_confiscationUnitConsulted_Yes',
          validationMessage: 'Provide details',
        },
      },
    ],
    nextPath: {
      path: '/hdc/finalChecks/undulyLenientSentence/',
    },
  }

export const undulyLenientSentence = {
    licenceSection: 'undulyLenientSentence',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
    ],
    nextPath: {
      path: '/hdc/finalChecks/segregation/',
    },
  }

export const segregation = {
    licenceSection: 'segregation',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
    ],
    nextPath: {
      path: '/hdc/taskList/',
    },
  }

export const postpone = {
    licenceSection: 'postpone',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
      {
        postponeReason: {
          dependentOn: 'decision',
          predicate: 'Yes',
          responseType: 'requiredStringIf_decision_Yes',
          validationMessage: 'Select a reason',
        },
      },
      {
        version: {
          responseType: 'optionalString',
        },
      },
    ],
    nomisPush: {
      status: ['finalChecks', 'postpone', 'decision'],
      reason: ['finalChecks', 'postpone', 'postponeReason'],
    },
    nextPath: {
      path: '/hdc/taskList/',
    },
  }

export const refuse = {
    pageDataMap: ['licence', 'finalChecks', 'refusal'],
    saveSection: ['finalChecks', 'refusal'],
    fields: [{ decision: {} }, { reason: {} }, { outOfTimeReasons: {} }],
    nextPath: {
      path: '/hdc/taskList/',
    },
  }
