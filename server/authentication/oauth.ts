import config from '../config'

const generate = (clientId: string, clientSecret: string) => {
  const token = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  return `Basic ${token}`
}

export const generateOauthClientToken = () => generate(config.apis.auth.apiClientId, config.apis.auth.apiClientSecret)

export const generateAdminOauthClientToken = () =>
  generate(config.apis.auth.admin.apiClientId, config.apis.auth.admin.apiClientSecret)
