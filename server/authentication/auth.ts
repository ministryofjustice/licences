import passport from 'passport'
import { Strategy as OauthStrategy } from 'passport-oauth2'
import querystring from 'querystring'
import strategies from './authInit'
import config from '../config'
import { generateOauthClientToken } from './oauth'
import type UserService from '../services/userService'
import type { AuditClient } from '../data/audit'

export const authenticationMiddleware = (signInService, tokenVerifier) => {
  return async (req, res, next) => {
    if (req.isAuthenticated() && (await tokenVerifier.verify(res.locals.user.token))) {
      const { role, username, token } = req.user
      if (role !== 'RO') {
        res.locals.token = token
        return next()
      }
      const systemToken = await signInService.getClientCredentialsTokens(username)
      res.locals.token = systemToken
      return next()
    }

    return req.logout(() => {
      const query = querystring.stringify({ returnTo: req.originalUrl })
      return res.redirect(`/login?${query}`)
    })
  }
}

passport.serializeUser((user, done) => {
  // Not used but required for Passport
  done(null, user)
})

passport.deserializeUser((user, done) => {
  // Not used but required for Passport
  done(null, user)
})

export const init = (userService: UserService, audit: AuditClient) => {
  passport.use(
    new OauthStrategy(
      {
        authorizationURL: `${config.apis.auth.authExternalUrl}/oauth/authorize`,
        tokenURL: `${config.apis.auth.url}/oauth/token`,
        clientID: config.apis.auth.apiClientId,
        clientSecret: config.apis.auth.apiClientSecret,
        callbackURL: `${config.domain}/login/callback`,
        state: true,
        customHeaders: { Authorization: generateOauthClientToken() },
      },
      strategies(userService, audit).init
    )
  )
}
