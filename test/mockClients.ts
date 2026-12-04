import { AuditClient } from '../server/data/audit'

jest.mock('../server/data/audit')

export type AuditMock = jest.Mocked<AuditClient>

export const mockAudit = (): AuditMock => new AuditClient(undefined) as AuditMock
