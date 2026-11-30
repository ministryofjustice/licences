import authInit from '../../server/authentication/authInit'
import UserService from '../../server/services/userService'
import { AuditClient } from '../../server/data/audit'

jest.mock('../../server/services/userService')
jest.mock('../../server/data/audit')

describe('strategiesTest', () => {
  let service: ReturnType<typeof authInit>
  let done: jest.Mock
  let userService: jest.Mocked<UserService>
  let audit: jest.Mocked<AuditClient>

  beforeEach(() => {
    userService = new UserService(undefined, undefined, undefined) as jest.Mocked<UserService>
    audit = new AuditClient(undefined) as jest.Mocked<AuditClient>
    service = authInit(userService, audit)
    done = jest.fn()
    userService.getUserProfile.mockResolvedValue({ name: 'someone', role: 'CA', staffId: 'sid' } as any)
  })

  describe('init', () => {
    test('should get the user profile from user service', async () => {
      await service.init('t', null, { expires_in: '1200', user_name: 'un' }, {}, done)
      expect(userService.getUserProfile).toHaveBeenCalledWith('t', 'un')
    })

    test('should audit the login', async () => {
      await service.init('t', null, { expires_in: '1200', user_name: 'un' }, {}, done)
      expect(audit.record).toHaveBeenCalledWith('LOGIN', 'sid')
    })

    test('should call done if there is an error obtaining user', async () => {
      userService.getUserProfile.mockRejectedValue({})
      await service.init('t', null, { expires_in: '1200', user_name: 'un' }, {}, done)
      expect(done).toHaveBeenCalledWith(null, false, { message: 'A system error occurred; please try again later' })
    })
  })
})
