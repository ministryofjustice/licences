import * as caSubmitApproval from './submitApproval'
import * as caSubmitRefusal from './submitRefusal'

const title = 'Submit to decision maker'

export const approval = ({ decisions, allowedTransition }) => ({
    title,
    label: caSubmitApproval.getLabel({ decisions, allowedTransition }),
    action: caSubmitApproval.getCaAction({ allowedTransition }),
  })

export const refusal = ({ decisions }) => ({
    title,
    label: caSubmitRefusal.getLabel({ decisions }),
    action: caSubmitRefusal.getCaAction({ decisions }),
  })
