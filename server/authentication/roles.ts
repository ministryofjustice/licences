const adminRole = 'BATCHLOAD'

const roleMap = new Map()
  .set('NOMIS_BATCHLOAD', adminRole)
  .set('LICENCE_READONLY', 'READONLY')
  .set('LICENCE_CA', 'CA')
  .set('LICENCE_RO', 'RO')
  .set('LICENCE_DM', 'DM')

const authServiceRoles = [...roleMap.keys()]
const applicationRoles = [...roleMap.values()]

export const applicationRoleForAuthServiceRole = (authServiceRole: string) => roleMap.get(authServiceRole)
export const isAuthServiceRole = (role: string) => authServiceRoles.includes(role)
export const isApplicationRole = (role: string) => applicationRoles.includes(role)
export const isAdminRole = (role: string) => adminRole === role
