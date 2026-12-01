import type { Router } from 'express'

import { asyncMiddleware, authorisationMiddleware } from '../../utils/middleware'
import { HdcService } from '../../services/hdc/hdcService'
import { Pageable } from '../../@types/hdcApiImport'

const logger = require('../../../log')

async function getCSVReport(hdcService: HdcService,pageable: Pageable, res,
                            licenceVersionId?: number,
                            bookingId?: number,
                            errorSource?: string,
                            success?: boolean,
                            migrationTrigger?: string,
                            prisonerNumber?: string) {

  let currentPageNumber = 0

  const logs = await hdcService.getMigrationLogs(
    licenceVersionId ? Number(licenceVersionId) : undefined,
    bookingId ? Number(bookingId) : undefined,
    errorSource ? errorSource as string : undefined,
    success,
    migrationTrigger ? migrationTrigger as string : undefined,
    prisonerNumber ? prisonerNumber as string : undefined,
    {page: currentPageNumber, size: 100, sort: pageable.sort}
  )

  const {totalPages} = logs

  const allContent = [...logs.content]

  currentPageNumber += 1

  while (currentPageNumber < totalPages) {
    // eslint-disable-next-line no-await-in-loop
    const pageResult = await hdcService.getMigrationLogs(
      licenceVersionId ? Number(licenceVersionId) : undefined,
      bookingId ? Number(bookingId) : undefined,
      errorSource ? errorSource as string : undefined,
      success,
      migrationTrigger ? migrationTrigger as string : undefined,
      prisonerNumber ? prisonerNumber as string : undefined,
      {page: currentPageNumber, size: 500, sort: pageable.sort}
    )
    allContent.push(...pageResult.content)
    currentPageNumber += 1
  }

  const records = await hdcService.getMigrationLogsCsv(allContent)
  res.contentType('text/csv')
  res.set('Content-Disposition', `attachment;filename=migration-logs.csv`)
  return res.send(records)
}

async function getFailedReport(hdcService: HdcService, res) {
  const logs = await hdcService.getFailedReport()
  const records = await hdcService.getFailedReportCsv(logs)
  res.contentType('text/csv')
  res.set('Content-Disposition', `attachment;filename=migration-failed-report.csv`)
  return res.send(records)
}

export = (hdcService: HdcService) => (router: Router) => {
    router.use(authorisationMiddleware)

    router.get(
        '/hdcToCvlMigration',
        asyncMiddleware(async (req, res) => {
             return res.render('admin/migrateToCvl/main')
        })
    )

    router.get(
        '/licence/:migrateBookingId/migrate',
        asyncMiddleware(async (req, res) => {
            logger.info(`Migrating a licence, booking id : '${req.params.migrateBookingId}'`)
            const bookingId = Number(req.params.migrateBookingId)
            try {
                await hdcService.migrateSingleLicenceToCvl(bookingId)
                return res.render('admin/migrateToCvl/licenceMigrated', {bookingId})
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : 'Unknown error'
                logger.error({ err: error }, 'Migration failed')
                return res.render('admin/migrateToCvl/licenceMigrationFailed', { bookingId, message })
            }
        })
    )

    router.get(
        '/batch',
        asyncMiddleware(async (req, res) => {
               try {
                   await hdcService.migrateBatchToCvl()
                   return res.render('admin/migrateToCvl/batchStarted')
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : 'Unknown error'

                logger.error({ err: error }, 'Migration failed before timeout')

                return res.render('admin/migrateToCvl/batchFailed', { message })
            }
        })
    )

    router.get(
        '/licence/:licenceId/preview',
        asyncMiddleware(async (req, res) => {
            const licenceId = Number(req.params.licenceId)

            try {
                const preview = await hdcService.migrateSingleLicenceToCvlPreview(licenceId)

                return res.json(preview)
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : 'Unknown error'

                logger.error({ err: error }, 'Preview migration failed')

                return res.status(500).json({ message })
            }
        }),
    )

    router.get(
        '/migration-logs',
        asyncMiddleware(async (req, res) => {

          const query = Object.fromEntries(
            Object.entries(req.query).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]),
          )

          const { licenceVersionId, bookingId, errorSource, migrationTrigger,prisonerNumber, success, page, size, sort } = query

            const pageable: Pageable = {
                page: page ? Number(page) : 0,
                size: size ? Number(size) : 50,
            }
            if (sort) {
                pageable.sort = Array.isArray(sort) ? (sort as string[]) : [sort as string]
            }
            let successFilter : boolean | undefined
            if (success === 'true') {
                successFilter = true
            } else if (success === 'false') {
                successFilter = false
            }

            if (req.query.format === 'csv') {
              if (req.query.type === 'failed') {
                return getFailedReport(hdcService, res);
              }

              return getCSVReport(hdcService, pageable, res);
            }


            const logs = await hdcService.getMigrationLogs(
                licenceVersionId ? Number(licenceVersionId) : undefined,
                bookingId ? Number(bookingId) : undefined,
                errorSource ? errorSource as string : undefined,
                successFilter,
                migrationTrigger ? migrationTrigger as string : undefined,
                prisonerNumber ? prisonerNumber as string : undefined,
                pageable
            )

            return res.render('admin/migrateToCvl/migrationLogs', {
                logs,
                licenceVersionId,
                bookingId,
                errorSource,
                migrationTrigger,
                prisonerNumber,
                success,
                page,
                size,
                sort,
            })
        })
    )

    router.get(
        '/retry/:logId/:retryValue',
        asyncMiddleware(async (req, res) => {

            const logId = Number(req.params.logId)
            const retryValue = req.params.retryValue === 'true'

            await hdcService.setMigrationLogRetry(logId, retryValue)

            return res.redirect(
                `/admin/migrateToCvl/migration-logs#log-${logId}`
            )
        })
    )

    return router
}
