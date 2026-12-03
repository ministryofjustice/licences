import logger from '../../log'
import { getIn, selectFirst } from '../utils/functionalHelpers'
import { statusValues, statusReasonValues } from './config/approvalStatuses'
import { nomisPushError } from '../utils/errors'
import type nomisClientBuilderFn from '../data/nomisClientBuilder'
import type SignInService from '../authentication/signInService'
import type { HdcService } from './hdc/hdcService'


interface ApprovalData {
  type: string
  status: string
  reason?: string | string[]
  cvlEventReason?: string
}

interface PushStatusArgs {
  bookingId: string
  data: ApprovalData
  username: string
  licenceId: number
  offenderNo: string
}

interface PushChecksPassedArgs {
  bookingId: string
  passed: boolean
  username: string
  licenceId: number
  offenderNo: string
}

export default class EventService {
  constructor(
    private readonly nomisClientBuilder: typeof nomisClientBuilderFn,
    private readonly signInService: SignInService,
    private readonly hdcService: HdcService
  ) {}

  async pushStatus({ bookingId, data, username, licenceId, offenderNo }: PushStatusArgs) {
    const approvalStatus = getApprovalStatus(data)

    if (!approvalStatus) {
      logger.info('No approval status to push to nomis')
      return null
    }
    const shouldPostCvlEvent = data.reason ? hasCvlEventType(statusReasonValues, data) : hasCvlEventType(statusValues, data)
    const systemToken = await this.signInService.getClientCredentialsTokens(username)
    const nomisClient = this.nomisClientBuilder(systemToken)

    logger.info({ approvalStatus }, 'Pushing approval status to nomis')
    try {
      if (shouldPostCvlEvent) {
        const { cvlEventType, cvlEventReason } = getCvlEventData(data)
        await this.hdcService.postCvlEvent({
          eventType: cvlEventType,
          bookingId: parseInt(bookingId, 10),
          licenceId,
          nomsNumber: offenderNo,
          triggeredBy: username,
          reason: cvlEventReason
        })
      }
      return await nomisClient.putApprovalStatus(bookingId, approvalStatus)
    } catch (error: any) {
      if (error.status === 409) {
        logger.error(`409 CONFLICT when posting approval status for booking id: ${bookingId}`)
        throw nomisPushError('Approval Status')
      }
      throw error
    }
  }

  async pushChecksPassed({ bookingId, passed, username, licenceId, offenderNo }: PushChecksPassedArgs) {
    const systemToken = await this.signInService.getClientCredentialsTokens(username)
    const nomisClient = this.nomisClientBuilder(systemToken)

    logger.info(`Pushing checks passed=${passed} to nomis for bookingId: ${bookingId}`)
    try {
       if (passed) {
        await this.hdcService.postCvlEvent({
          eventType: 'ELIGIBLE',
          bookingId: parseInt(bookingId, 10),
          licenceId,
          nomsNumber: offenderNo,
          triggeredBy: username,
          reason: `${username} passed eligibility checks for HDC`
        })
      }
      return await nomisClient.putChecksPassed({ bookingId, passed })
    } catch (error: any) {
      if (error.status === 409) {
        logger.error(`409 CONFLICT when posting checks passed for booking id: ${bookingId}`)
        throw nomisPushError('Checks Done')
      }
      throw error
    }
  }

  async resetHDC(bookingId: number, username: string, licenceId: number, offenderNo: string) {
    const systemToken = await this.signInService.getClientCredentialsTokens(username)
    const nomisClient = this.nomisClientBuilder(systemToken)

    logger.info(`Resetting checks passed to null for bookingId: ${bookingId}`)
    try {
      await this.hdcService.postCvlEvent({
          eventType: 'RESET',
          bookingId,
          licenceId,
          nomsNumber: offenderNo,
          triggeredBy: username,
          reason: `${username} reset HDC case for bookingId: ${bookingId}`
        })
      return await nomisClient.resetHDC(bookingId)
    } catch (error: any) {
      if (error.status === 409) {
        logger.error(`409 CONFLICT when deleting checks passed for booking id: ${bookingId}`)
        throw nomisPushError('Checks passed could not be deleted')
      }
      throw error
    }
  }
}

function hasCvlEventType(approvalStatuses, data: ApprovalData) {
  const eventReason = selectFirst(data.reason)
  const eventData = eventReason ? approvalStatuses[data.type][data.status][eventReason] : approvalStatuses[data.type][data.status]
  return eventData.some((obj) => Object.keys(obj).some((key) => key === 'cvlEventType'))
}

function getCvlEventData({ type, status, reason, cvlEventReason }: ApprovalData) {
  const ineligibleReason = type === 'excluded' || type === 'exceptionalCircumstances' ? 'ineligible for HDC' : null
  const eventReason = selectFirst(reason)
  return {
    cvlEventType: eventReason ? statusReasonValues[type][status][eventReason][1].cvlEventType : statusValues[type][status][1].cvlEventType,
    cvlEventReason: ineligibleReason || cvlEventReason || eventReason
  }
}

function getApprovalStatus({ type, status, reason }: ApprovalData) {
  const approvalStatus = reason ? getIn(statusReasonValues, [type, status, selectFirst(reason)]) : getIn(statusValues, [type, status])
  if (!approvalStatus) return null
  return approvalStatus[0]
}
