type HttpError = Error & { status?: number; type?: string }

export function unauthorisedError() {
  const error: HttpError = new Error('Unauthorised access')
  error.status = 401
  return error
}

export function forbiddenError() {
  const error: HttpError = new Error('Forbidden access')
  error.status = 403
  return error
}

export function nomisPushError(type: string) {
  const error: HttpError = new Error('Nomis Push Conflict')
  error.name = 'NomisPushConflict'
  error.type = type
  return error
}
