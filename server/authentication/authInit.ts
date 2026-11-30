import { isApplicationRole } from './roles'
import logger from '../../log'
import type UserService from '../services/userService'
import type { AuditClient } from '../data/audit'

export default function authInit(userService: UserService, audit: AuditClient) {
  const getUser = async (token, expiresIn, username) => {
    const userProfile = await userService.getUserProfile(token, username)

    if (!isApplicationRole(userProfile.role)) {
      throw new Error('Login error - no acceptable role')
    }

    const { staffId, lastName, username: userUsername } = userProfile as { staffId?: string; lastName?: string, username?: string }
    const userDetail = staffId || userUsername || lastName || 'no user id'
    audit.record('LOGIN', userDetail)

    return {
      token,
      expiresIn,
      ...userProfile,
    }
  }

  const init = async (accessToken, refreshToken, params, profile, done) => {
    try {
      const user = await getUser(accessToken, params.expires_in, params.user_name)
      return done(null, user)
    } catch (error: any) {
      logger.error({ stack: error.stack }, `Sign in error for user: '${params.user_name}'`)
      return done(null, false, { message: 'A system error occurred; please try again later' })
    }
  }

  return { init }
}
