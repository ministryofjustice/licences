import R from 'ramda'

import { Fail, Success, Result } from '../utils/Result'
import { RoService } from './roService'
import { StaffDetails } from '../data/deliusClient'
import { LicenceClient } from '../data/licenceClient'
import { DeliusIds } from '../data/licenceClientTypes'

const logger = require('../../log')
const { isEmpty } = require('../utils/functionalHelpers')

const validateDeliusIds = (deliusIds: DeliusIds[]): Result<DeliusIds[], string> =>
  !Array.isArray(deliusIds) || deliusIds.length < 1 || isEmpty(deliusIds[0].staffIdentifier)
    ? Fail('Delius username not found for current user')
    : Success(deliusIds)

const getDeliusId = (deliusIds: DeliusIds[]): Result<DeliusIds, string> =>
  deliusIds.length > 1 ? Fail('Multiple Delius usernames found for current user') : Success(deliusIds[0])

function neededForRole(prisoner, role) {
  const interestedStatuses = {
    RO: [
      { stage: 'PROCESSING_RO' },
      { stage: 'PROCESSING_CA' },
      { stage: 'APPROVAL' },
      { stage: 'DECIDED' },
      { stage: 'MODIFIED' },
      { stage: 'MODIFIED_APPROVAL' },
    ],
    DM: [
      { stage: 'PROCESSING_CA', status: 'Postponed' },
      { stage: 'APPROVAL' },
      { stage: 'DECIDED' },
      { stage: 'MODIFIED' },
      { stage: 'MODIFIED_APPROVAL' },
    ],
  }

  if (!interestedStatuses[role]) {
    return true
  }

  const includedStage = interestedStatuses[role].find((config) => prisoner.stage === config.stage)

  if (!includedStage) {
    return false
  }

  if (includedStage.status) {
    return includedStage.status === prisoner.status
  }

  return true
}

export default class CaseListService {
  constructor(
    private readonly nomisClientBuilder,
    private readonly roService: RoService,
    private readonly licenceClient: LicenceClient,
    private readonly caseListFormatter
  ) {}

  private async getCaseList(username, role, token): Promise<{ hdcEligible: any[]; message?: string }> {
    switch (role) {
      case 'READONLY':
      case 'CA':
      case 'DM':
        return this.getPrisonCaseList(token)

      case 'RO':
        return this.getROCaseList(username, token)

      default:
        throw Error(`Illegal state: unrecognised role ${role}`)
    }
  }

  private async getPrisonCaseList(token) {
    const hdcEligible = await this.nomisClientBuilder(token).getHdcEligiblePrisoners()
    return { hdcEligible }
  }

  /**
   * Assume username is assigned to an RO.  Look up this user in the local db (staff_ids table) and take the staff identifier.
   * Alternatively if a unique staff identifier cannot be found in this db, ask Delius for a staff identifier.
   */
  private async getROCaseList(username, token) {
    const idsFromLocalDB = await this.getIdsFromDb(username)
    const ids = await idsFromLocalDB.orRecoverAsync(() => this.getIdsFromDelius(username))
    const offenders = await ids.mapAsync(this.getOffendersForIds(token))
    return offenders.match(R.identity, (message) => ({ hdcEligible: [], message }))
  }

  private async getIdsFromDb(username: string): Promise<Result<DeliusIds, string>> {
    const deliusIds = await this.licenceClient.getDeliusIds(username)
    return validateDeliusIds(deliusIds).flatMap(getDeliusId)
  }

  private async getIdsFromDelius(username: string): Promise<Result<DeliusIds, string>> {
    const staffDetailsResult = await this.getStaffDetailsFromDelius(username)

    return staffDetailsResult.flatMap(({ staffId }) =>
      isEmpty(staffId)
        ? Fail(`Delius did not supply a staff identifier for username ${username}`)
        : Success({ staffIdentifier: staffId })
    )
  }

  private async getStaffDetailsFromDelius(username: string): Promise<Result<StaffDetails, string>> {
    const staffDetails = await this.roService.getStaffByUsername(username)

    return isEmpty(staffDetails)
      ? Fail(`Staff details not found in Delius for username: ${username}`)
      : Success(staffDetails)
  }

  private getOffendersForIds(token: string) {
    return async ({ staffIdentifier }: DeliusIds): Promise<{ hdcEligible: any[] }> => {
      const offenders = await this.roService.getROPrisonersForStaffIdentifier(staffIdentifier, token)

      const hdcEligible = (offenders || []).filter(R.path(['sentenceDetail', 'homeDetentionCurfewEligibilityDate']))
      return { hdcEligible }
    }
  }

  async getHdcCaseList(token, username, role, tab = 'active') {
    try {
      const { hdcEligible, message } = await this.getCaseList(username, role, token)

      if (isEmpty(hdcEligible)) {
        logger.info('No hdc eligible prisoners')
        return { hdcEligible: [], message: message || 'No HDC cases' }
      }

      const formattedCaseList = await this.caseListFormatter.formatCaseList(hdcEligible, role)
      const formatted = formattedCaseList.filter(
        (prisoner) => neededForRole(prisoner, role) && prisoner.activeCase === (tab === 'active')
      )

      return { hdcEligible: formatted }
    } catch (error) {
      // @ts-ignore
      logger.error({ stack: error.stack }, 'Error during getHdcCaseList: ')
      throw error
    }
  }
}
