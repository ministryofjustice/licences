import LduService from '../../server/services/lduService'
import { DeliusClient } from '../../server/data/deliusClient'
import { ActiveLduClient } from '../../server/data/activeLduClient'

jest.mock('../../server/data/deliusClient')
jest.mock('../../server/data/activeLduClient')

const deliusClient = new DeliusClient(null) as jest.Mocked<DeliusClient>
const activeLduClient = new ActiveLduClient(undefined) as jest.Mocked<ActiveLduClient>

const probationAreaCode = 'Test1'
const activeLdus = ['ABC1234', 'DEF345']
let lduService: LduService

describe('lduService', () => {
  beforeEach(async () => {
    lduService = new LduService(deliusClient, activeLduClient)
    deliusClient.getAllProbationAreas.mockResolvedValue([
      { code: 'ABC123', description: 'desc-1' },
      { code: 'DEF345', description: 'desc-2' },
    ])
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('getAllProbationAreas', () => {
    it('Should return an array of Probation areas', async () => {
      await lduService.getAllProbationAreas()
      expect(deliusClient.getAllProbationAreas).toHaveBeenCalled()
    })

    it('Should sort probation areas by description in alpha order', async () => {
      const result = await lduService.getAllProbationAreas()
      expect(result).toEqual([
        { code: 'ABC123', description: 'desc-1' },
        { code: 'DEF345', description: 'desc-2' },
      ])
      expect(result).not.toEqual([
        { code: 'DEF345', description: 'desc-2' },
        { code: 'ABC123', description: 'desc-1' },
      ])
    })
  })

  describe('getProbationArea', () => {
    it(`Should return all the LDUs from Delius for London and cross match with those in active_local_delivery_units table in DB.
    Those that cross-matchs will have a 'active = true' status`, async () => {
      deliusClient.getProbationArea.mockResolvedValue({
        code: 'Lon',
        description: 'London',
        localAdminUnits: [
          { code: 'ham', description: 'Hampstead' },
          { code: 'wtl', description: 'Waterloo' },
          { code: 'pic', description: 'Picadilly' },
        ],
      })

      deliusClient.getAllProbationAreas.mockResolvedValue([{ code: 'Lon', description: 'London' }])
      activeLduClient.allActiveLdusInArea.mockResolvedValue([{ code: 'ham' }, { code: 'pic' }])

      const result = await lduService.getProbationArea('Lon')

      expect(result).toEqual({
        code: 'Lon',
        description: 'London',
        ldus: [
          { code: 'ham', description: 'Hampstead', active: true },
          { code: 'pic', description: 'Picadilly', active: true },
          { code: 'wtl', description: 'Waterloo', active: false },
        ],
      })
    })

    it('Should remove duplicate ldus and only show the first description', async () => {
      deliusClient.getProbationArea.mockResolvedValue({
        code: 'Lon',
        description: 'London',
        localAdminUnits: [
          { code: 'ham', description: 'Hampstead' },
          { code: 'pic', description: 'Picadilly' },
          { code: 'ham', description: 'Hampstead2' },
          { code: 'pic', description: 'Picadilly2' },
          { code: 'wtl', description: 'Waterloo2' },
          { code: 'pic', description: 'Picadilly' },
          { code: 'ham', description: 'Hampstead2' },
          { code: 'pic', description: 'Picadilly2' },
          { code: 'wtl', description: 'Waterloo' },
        ],
      })

      deliusClient.getAllProbationAreas.mockResolvedValue([{ code: 'Lon', description: 'London' }])
      activeLduClient.allActiveLdusInArea.mockResolvedValue([{ code: 'ham' }, { code: 'pic' }])

      const result = await lduService.getProbationArea('Lon')

      expect(result).toEqual({
        code: 'Lon',
        description: 'London',
        ldus: [
          { code: 'ham', description: 'Hampstead', active: true },
          { code: 'pic', description: 'Picadilly', active: true },
          { code: 'wtl', description: 'Waterloo', active: false },
        ],
      })
    })
  })

  describe('updateActiveLdus', () => {
    it('Should call the activeLduClient to persist the new LDUs', async () => {
      await lduService.updateActiveLdus(probationAreaCode, activeLdus)

      expect(activeLduClient.updateActiveLdu).toHaveBeenCalledWith(probationAreaCode, activeLdus)
    })
  })
})
