import { isAuthServiceRole, isApplicationRole, applicationRoleForAuthServiceRole } from '../authentication/roles'
import logger from '../../log'
import { getIn } from '../utils/functionalHelpers'
import { forenameToInitial } from '../utils/userProfile'
import type SignInService from '../authentication/signInService'
import type nomisClientBuilderFn from '../data/nomisClientBuilder'
import type manageUsersApiFn from '../data/manageUsersApi'

export interface SessionUser {
  token?: string
  username?: string
  authSource?: string
  role?: string
  activeCaseLoad?: { caseLoadId: string; currentlyActive?: boolean }
  activeCaseLoadId?: string
}

export default class UserService {
  constructor(
    private readonly nomisClientBuilder: typeof nomisClientBuilderFn,
    private readonly signInService: SignInService,
    private readonly manageUsersApi: typeof manageUsersApiFn
  ) {}

  async getUserProfile(token: string, username: string) {
    const nomisClient = this.nomisClientBuilder(token)

    const [profile, { roles, isPrisonUser }] = await Promise.all([
      this.manageUsersApi(token).getLoggedInUserInfo(),
      this.getAllRoles(token),
    ])

    logger.info(`User profile success - username: ${username}`)

    const caseLoads = await nomisClient.getUserCaseLoads()
    const activeCaseLoad = caseLoads.find((cl) => cl.currentlyActive)
    const activeCaseLoadId = getIn(activeCaseLoad, ['caseLoadId'])

    return {
      ...profile,
      username,
      roles,
      role: roles[0],
      isPrisonUser,
      activeCaseLoad,
      activeCaseLoadId,
      caseLoads,
      displayNameInitial: `${forenameToInitial(profile.name)}`,
    }
  }

  /** @returns the application roles granted to the holder of the supplied token */
  async getAllRoles(token: string): Promise<{ roles: string[]; isPrisonUser: boolean }> {
    const allRoles = await this.manageUsersApi(token).getUserRoles()

    const roles = allRoles
      .map((role) => role.roleCode)
      .filter(isAuthServiceRole)
      .map(applicationRoleForAuthServiceRole)

    const isPrisonUser = allRoles.some((role) => role.roleCode === 'PRISON')

    // CA,  DM and RO roles subsume READONLY role
    if (roles.includes('CA') || roles.includes('DM') || roles.includes('RO')) {
      return {
        roles: roles.filter((role) => role !== 'READONLY'),
        isPrisonUser,
      }
    }
    return { roles, isPrisonUser }
  }

  async setRole<U extends SessionUser>(newRole: string, user: U): Promise<U> {
    if (!isApplicationRole(newRole)) {
      return user
    }

    // eslint-disable-next-line no-param-reassign
    user.role = newRole
    return user
  }

  getAllCaseLoads(user: SessionUser, token: string) {
    // only call prisonApi if we have a nomis user
    if (user.authSource !== 'nomis') return []

    const nomisClient = this.nomisClientBuilder(token)
    return nomisClient.getUserCaseLoads()
  }

  async setActiveCaseLoad<U extends SessionUser>(id: string, user: U): Promise<U> {
    // set active caseload
    const systemToken = await this.signInService.getClientCredentialsTokens(user.username)
    const nomisSystemClient = this.nomisClientBuilder(systemToken)
    await nomisSystemClient.putActiveCaseLoad(id)

    // find active caseload
    const caseLoads = await nomisSystemClient.getUserCaseLoads()

    /* eslint-disable no-param-reassign */
    user.activeCaseLoad = caseLoads.find((cl) => cl.currentlyActive)
    user.activeCaseLoadId = getIn(user.activeCaseLoad, ['caseLoadId'])
    /* eslint-enable no-param-reassign */
    return user
  }
}
