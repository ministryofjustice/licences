import { standardAction, viewEdit, view } from './utils/actions'

const getLabel = ({ curfewHours }) => (curfewHours === 'DONE' ? 'Confirmed' : 'Not completed')

const title = 'Curfew hours'

export default {
  edit: ({ tasks }) => {
    return {
      title,
      label: getLabel(tasks),
      action: viewEdit('/hdc/curfew/curfewHours/', 'curfew-hours'),
    }
  },
  view: ({ tasks }) => {
    return {
      title,
      label: getLabel(tasks),
      action: view('/hdc/review/curfewHours/'),
    }
  },
  ro: ({ tasks }) => {
    const { curfewHours } = tasks
    return {
      title,
      label: getLabel(tasks),
      action: standardAction(curfewHours, '/hdc/curfew/curfewHours/'),
    }
  },
}
