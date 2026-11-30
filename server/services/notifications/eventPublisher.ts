import type { telemetry } from '@ministryofjustice/hmpps-azure-telemetry'
import type { AuditClient } from '../../data/audit'
import type { Destination } from '../../../types/licences'

const flattenDestination = (type: string, destination: Destination) =>
  Object.keys(destination).reduce((result, key) => ({ ...result, [`${type}_${key}`]: destination[key] }), {})

export default class EventPublisher {
  constructor(
    private readonly audit: AuditClient,
    private readonly telemetryClient: Pick<typeof telemetry, 'trackEvent'> | undefined
  ) {}

  async raiseCaseHandover({
    username,
    bookingId,
    transitionType,
    submissionTarget,
    source,
    target,
  }: {
    username: string
    bookingId: number
    transitionType: string
    submissionTarget: any
    source: Destination
    target: Destination
  }) {
    await this.audit.record('SEND', username, {
      bookingId,
      transitionType,
      submissionTarget,
      source,
      target,
    })

    if (this.telemetryClient) {
      await this.telemetryClient.trackEvent('CaseHandover', {
        bookingId,
        transitionType,
        ...flattenDestination('source', source),
        ...flattenDestination('target', target),
      })
    }
  }
}
