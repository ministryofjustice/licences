import type { Request, Response, NextFunction } from 'express'
import logger from '../../log'

export default function ensureHttps(req: Request, res: Response, next: NextFunction) {
  if (req.secure) {
    return next()
  }
  const redirectUrl = `https://${req.hostname}${req.url}`
  logger.info(`Redirecting to ${redirectUrl}`)

  return res.redirect(redirectUrl)
}
