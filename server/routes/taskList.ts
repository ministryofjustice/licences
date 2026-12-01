import type { Router } from 'express'
import path from 'path'
import type PrisonerService from '../services/prisonerService'
import CaService from '../services/caService'
import { asyncMiddleware } from '../utils/middleware'
import getLicenceStatus from '../services/licence/licenceStatus'
import { getStatusLabel } from '../services/licence/licenceStatusLabels'

import { isEmpty } from '../utils/functionalHelpers'
import { getCaTaskLists, getTaskLists, getAllTaskLists } from './viewModels/taskListModels'
import logger from '../../log'
import { getTasksForBlocked } from './viewModels/taskLists/caTasks'
import { LicenceStage } from '../data/licenceTypes'
import { LicenceService } from '../services/licenceService'
import config from '../config'
import {RoService} from '../services/roService';
import {HdcService} from '../services/hdc/hdcService';

const { APPROVAL, DECIDED, ELIGIBILITY, MODIFIED, MODIFIED_APPROVAL, PROCESSING_CA, PROCESSING_RO } = LicenceStage

const READ_WRITE = 'RW'
const READ_ONLY = 'R'
const NONE = 'NONE'

const determineAccessLevel = (licence, postRelease, role) => {
  const stage = licence && licence.stage

  if (postRelease) {
    return role === 'RO' ? READ_WRITE : NONE
  }

  switch (role) {
    case 'READONLY': {
      return stage ? READ_ONLY : NONE
    }

    case 'DM':
      switch (stage) {
        case APPROVAL:
          return READ_WRITE

        case DECIDED:
        case MODIFIED:
        case MODIFIED_APPROVAL:
          return READ_ONLY

        default:
          return NONE
      }

    case 'CA':
      if (isEmpty(licence)) return READ_WRITE

      switch (stage) {
        case ELIGIBILITY:
        case PROCESSING_CA:
        case DECIDED:
        case MODIFIED:
        case MODIFIED_APPROVAL:
          return READ_WRITE

        default:
          return READ_ONLY
      }

    case 'RO':
      if (isEmpty(licence)) return READ_WRITE

      switch (stage) {
        case PROCESSING_RO:
          return READ_WRITE

        case ELIGIBILITY:
        case PROCESSING_CA:
        case APPROVAL:
        case DECIDED:
        case MODIFIED:
        case MODIFIED_APPROVAL:
          return READ_ONLY

        default:
          return NONE
      }

    default:
      return NONE
  }
}

export = (
  prisonerService: PrisonerService,
  licenceService: LicenceService,
  roService : RoService,
  hdcService : HdcService,
  audit,
  caService: CaService,
  signInService
) =>
  (router: Router) => {
    router.get(
      '/:bookingId',
      asyncMiddleware(async (req, res) => {
        const { bookingId } = req.params
        const prisonerInfo = await prisonerService.getPrisonerDetails(bookingId, res.locals.token)
        if (isEmpty(prisonerInfo)) {
          logger.info({ bookingId }, 'Prisoner not found for task list')
          return res.redirect('/caseList')
        }

        const postRelease = prisonerInfo.agencyLocationId
          ? prisonerInfo.agencyLocationId.toUpperCase() === 'OUT'
          : false
        const licence = await licenceService.getLicence(bookingId)
        const isEarlyAdopter = postRelease && await roService.isEarlyAdopter(prisonerInfo.offenderNo)
        const access = determineAccessLevel(licence, postRelease, req.user.role)

        if (access === NONE) {
          return res.redirect('/caseList/active')
        }

        if (access === READ_ONLY) {
          return res.redirect(`/hdc/review/licence/${bookingId}`)
        }

        const licenceStatus = getLicenceStatus(licence)
        const { statusLabel } = getStatusLabel(licenceStatus, req.user.role)

        const model = {
          licenceStatus,
          licenceVersion: licence ? licence.version : 0,
          approvedVersionDetails: licence ? licence.approvedVersionDetails : 0,
          statusLabel,
          prisonerInfo,
          bookingId,
          postApproval: licenceStatus.postApproval,
          isEarlyAdopter,
          licenceInCvl: licence?.licenceInCvl,
        }
        const { comNotAllocatedBlockEnabled } = config
        if (comNotAllocatedBlockEnabled) {
          if (req.user.role === 'CA') {
            const errorCode = await caService.getReasonForNotContinuing(bookingId, res.locals.token)
            return res.render('taskList/taskListBuilder', {
              ...model,
              taskListModel: getCaTaskLists(licenceStatus, errorCode),
              errors: [],
            })
          }
          const taskListModel = getTaskLists(req.user.role, postRelease, licenceStatus, licence || {}, isEarlyAdopter, config.hdcInCvlNationalRoleOut.isActive())
          return res.render('taskList/taskListBuilder', {
            ...model,
            taskListModel,
            errors: [],
          })
        }
        if (
          req.user.role === 'CA' &&
          licenceStatus.stage === 'ELIGIBILITY' &&
          licenceStatus.tasks.eligibility === 'DONE'
        ) {
          const errorCode = await caService.getReasonForNotContinuing(bookingId, res.locals.token)
          if (errorCode) {
            return res.render('taskList/taskListBuilder', {
              ...model,
              taskListModel: getTasksForBlocked(errorCode),
              errors: [],
            })
          }
        }

        logger.error("*getAllTaskLists*")
        const taskListModel = getAllTaskLists(req.user.role, postRelease, licenceStatus, licence || {}, isEarlyAdopter, config.hdcInCvlNationalRoleOut.isActive())

        return res.render('taskList/taskListBuilder', {
          ...model,
          taskListModel,
          errors: [],
        })
      }),
    )

    router.post(
      '/eligibilityStart',
      asyncMiddleware(async (req, res) => {
        const { bookingId, prisonNumber } = req.body

        const existingLicence = await licenceService.getLicence(bookingId)

        if (!existingLicence) {
          await licenceService.createLicence({ bookingId, prisonNumber })
          audit.record('LICENCE_RECORD_STARTED', req.user.username, { bookingId })
        }

        res.redirect(`/hdc/eligibility/excluded/${bookingId}`)
      })
    )

    async function createLicenceInHdc(bookingId, prisonNumber, req, res) {
      const existingLicence = await licenceService.getLicence(bookingId)
      logger.info(`Attempting to create licence in HDC for bookingId: ${bookingId}, prisonNumber: ${prisonNumber}, existingLicence: ${existingLicence}`)
      if (!existingLicence) {
        // Create new licence in HDC when no licence exists in system
        await licenceService.createLicence({
          bookingId,
          prisonNumber,
          data: {variedFromLicenceNotInSystem: true},
          stage: 'VARY',
        })
      }

      audit.record('VARY_NOMIS_LICENCE_CREATED', req.user.username, {bookingId})
      res.redirect(`/hdc/vary/evidence/${bookingId}`)
    }

    async function creatLicenceInCvl(bookingId, prisonNumber, req, res) {
      logger.info(`Attempting to migrate licence to CVL for bookingId: ${bookingId}, prisonNumber: ${prisonNumber}`)
      try {
        await hdcService.migrateSingleLicenceToCvl(bookingId)
        audit.record('VARY_LICENCE_IN_CVL_CREATED', req.user.username, {bookingId})
        res.redirect(`/hdc/vary/varyInCvl/${bookingId}`)
      } catch (error) {
        logger.error({
          bookingId,
          prisonNumber,
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        }, 'Error occurred while migrating licence to CVL')
        await createLicenceInHdc(bookingId, prisonNumber, req, res);
      }
    }

    router.post('/varyStart',
      asyncMiddleware(async (req, res) => {
        const { bookingId, prisonNumber } = req.body
        if (config.hdcInCvlNationalRoleOut.isActive() || await roService.isEarlyAdopter(prisonNumber)) {
          await creatLicenceInCvl(bookingId, prisonNumber, req, res);
        } else {
          await createLicenceInHdc(bookingId, prisonNumber, req, res);
        }
      })
    )

    router.get(
      '/image/:imageId',
      asyncMiddleware(async (req, res) => {
        const systemToken = await signInService.getClientCredentialsTokens()
        const prisonerImage = await prisonerService.getPrisonerImage(req.params.imageId, systemToken)

        if (!prisonerImage) {
          const placeHolder = path.join(process.cwd(), '/assets/images/no-photo.png')
          res.status(302)
          return res.sendFile(placeHolder)
        }
        res.contentType('image/jpeg')
        return res.send(prisonerImage)
      })
    )

    return router
  }
