export const consideration = {
    licenceSection: 'consideration',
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
      decisions: [
        {
          discriminator: 'decision',
          No: {
            path: '/hdc/taskList/',
          },
          Yes: {
            path: '/hdc/approval/release/',
          },
        },
      ],
    },
  }

export const release = {
    licenceSection: 'release',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
      {
        decisionMaker: {
          responseType: 'optionalString',
        },
      },
      {
        reasonForDecision: {
          responseType: 'optionalString',
        },
      },
      {
        notedComments: {
          conditionallyActive: { confiscationOrder: true },
          dependentOn: 'decision',
          predicate: 'Yes',
          responseType: 'requiredStringIf_decision_Yes',
          validationMessage: 'Add a comment',
        },
      },
      {
        reason: {
          dependentOn: 'decision',
          predicate: 'No',
          responseType: 'requiredSelectionIf_decision_No',
          validationMessage: 'Select a reason',
        },
      },
    ],
    nomisPush: {
      status: ['approval', 'release', 'decision'],
      reason: ['approval', 'release', 'reason'],
    },
    nextPath: {
      path: '/hdc/send/decided/',
    },
  }

export const refuseReason = {
    licenceSection: 'release',
    validate: true,
    fields: [
      {
        decision: {
          responseType: 'requiredYesNo',
          validationMessage: 'Select yes or no',
        },
      },
      {
        reason: {
          responseType: 'selection',
          validationMessage: 'Select a reason',
        },
      },
    ],
    nomisPush: {
      status: ['approval', 'release', 'decision'],
      reason: ['approval', 'release', 'reason'],
    },
    nextPath: {
      path: '/hdc/send/decided/',
    },
    saveSection: ['approval', 'release'],
  }
