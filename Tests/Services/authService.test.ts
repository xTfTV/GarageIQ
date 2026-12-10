import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthService } from '../../src/main/Services/AuthService'

import type {
  LoginUserInput,
  PublicUser
} from '../../src/main/Database Connection/Repositories/UserRepository'

const testUser: PublicUser = {
  userId: 1,
  username: 'garageiq_test',
  email: 'garageiq.test@example.com',
  firstName: 'Garage',
  lastName: 'Tester'
}

const validCredentials: LoginUserInput = {
  usernameOrEmail: 'garageiq_test',
  password: 'GarageIQTestPassword123!'
}

function createAuthenticator(): {
  authenticate: ReturnType<typeof vi.fn<(input: LoginUserInput) => Promise<PublicUser>>>
} {
  return {
    authenticate: vi.fn(async (input: LoginUserInput): Promise<PublicUser> => {
      if (
        (input.usernameOrEmail === testUser.username || input.usernameOrEmail === testUser.email) &&
        input.password === validCredentials.password
      ) {
        return { ...testUser }
      }

      throw new Error('Invalid username/email or password')
    })
  }
}

function createPersistence(): {
  save: ReturnType<typeof vi.fn<(user: PublicUser) => Promise<void>>>
  restore: ReturnType<typeof vi.fn<() => Promise<PublicUser | null>>>
  clear: ReturnType<typeof vi.fn<() => Promise<void>>>
} {
  let savedUser: PublicUser | null = null

  return {
    save: vi.fn(async (user: PublicUser): Promise<void> => {
      savedUser = { ...user }
    }),

    restore: vi.fn(async (): Promise<PublicUser | null> => {
      return savedUser ? { ...savedUser } : null
    }),

    clear: vi.fn(async (): Promise<void> => {
      savedUser = null
    })
  }
}

let authenticator: ReturnType<typeof createAuthenticator>
let authService: AuthService

beforeEach(() => {
  authenticator = createAuthenticator()
  authService = new AuthService(authenticator)
})

describe('GarageIQ Authentication Session Management', () => {
  it('TC-01: Starts without an authenticated session', () => {
    expect(authService.isAuthenticated()).toBe(false)
    expect(authService.getSession()).toBeNull()
  })

  it('TC-02: Creates a session after successful login', async () => {
    const user = await authService.login(validCredentials)

    expect(user).toEqual(testUser)
    expect(authService.isAuthenticated()).toBe(true)
    expect(authService.getSession()).toEqual(testUser)

    expect(authenticator.authenticate).toHaveBeenCalledWith(validCredentials)
  })

  it('TC-03: Supports login using email', async () => {
    const user = await authService.login({
      usernameOrEmail: testUser.email,
      password: validCredentials.password
    })

    expect(user.email).toBe(testUser.email)
    expect(authService.isAuthenticated()).toBe(true)
  })

  it('TC-04: Rejects invalid credentials without creating a session', async () => {
    await expect(
      authService.login({
        usernameOrEmail: testUser.username,
        password: 'IncorrectPassword123!'
      })
    ).rejects.toThrow('Invalid username/email or password')

    expect(authService.isAuthenticated()).toBe(false)
    expect(authService.getSession()).toBeNull()
  })

  it('TC-05: Returns the authenticated UserId', async () => {
    await authService.login(validCredentials)

    expect(authService.requireUserId()).toBe(testUser.userId)
    expect(authService.getRequiredUser()).toEqual(testUser)
  })

  it('TC-06: Blocks authenticated operations without a session', () => {
    expect(() => authService.requireUserId()).toThrow('Authentication required')

    expect(() => authService.getRequiredUser()).toThrow('Authentication required')
  })

  it('TC-07: Clears the session after logout', async () => {
    await authService.login(validCredentials)

    authService.logout()

    expect(authService.isAuthenticated()).toBe(false)
    expect(authService.getSession()).toBeNull()

    expect(() => authService.requireUserId()).toThrow('Authentication required')
  })

  it('TC-08: Requires logout before switching accounts', async () => {
    await authService.login(validCredentials)

    await expect(
      authService.login({
        usernameOrEmail: 'another_user',
        password: 'AnotherPassword123!'
      })
    ).rejects.toThrow('Log out before signing into another account')

    expect(authService.getSession()).toEqual(testUser)
    expect(authenticator.authenticate).toHaveBeenCalledTimes(1)
  })

  it('TC-09: Allows login again after logout', async () => {
    await authService.login(validCredentials)

    authService.logout()

    const user = await authService.login(validCredentials)

    expect(user).toEqual(testUser)
    expect(authService.isAuthenticated()).toBe(true)
  })

  it('TC-10: Does not expose passwords or password hashes', async () => {
    const user = await authService.login(validCredentials)
    const session = authService.getSession()

    expect(user).not.toHaveProperty('password')
    expect(user).not.toHaveProperty('Password')

    expect(session).not.toHaveProperty('password')
    expect(session).not.toHaveProperty('Password')
  })

  it('TC-11: Prevents external mutation of session data', async () => {
    await authService.login(validCredentials)

    const session = authService.getSession()

    if (!session) {
      throw new Error('Expected an authenticated session')
    }

    session.username = 'modified_username'
    session.userId = 999

    expect(authService.getSession()).toEqual(testUser)
    expect(authService.requireUserId()).toBe(1)
  })
})

describe('GarageIQ Persistent Authentication', () => {
  it('TC-12: Saves the authenticated session', async () => {
    const persistence = createPersistence()
    const service = new AuthService(createAuthenticator(), persistence)

    await service.login(validCredentials)

    expect(persistence.save).toHaveBeenCalledWith(testUser)
    expect(service.isAuthenticated()).toBe(true)
  })

  it('TC-13: Restores a saved session after restart', async () => {
    const persistence = createPersistence()

    const firstInstance = new AuthService(createAuthenticator(), persistence)

    await firstInstance.login(validCredentials)

    const restartedInstance = new AuthService(createAuthenticator(), persistence)

    expect(restartedInstance.isAuthenticated()).toBe(false)

    const restoredUser = await restartedInstance.restoreSession()

    expect(restoredUser).toEqual(testUser)
    expect(restartedInstance.isAuthenticated()).toBe(true)
  })

  it('TC-14: Returns null when no saved session exists', async () => {
    const persistence = createPersistence()

    const service = new AuthService(createAuthenticator(), persistence)

    const result = await service.restoreSession()

    expect(result).toBeNull()
    expect(service.isAuthenticated()).toBe(false)
  })

  it('TC-15: Deletes the saved session after logout', async () => {
    const persistence = createPersistence()
    const service = new AuthService(createAuthenticator(), persistence)

    await service.login(validCredentials)

    await service.logoutPersistent()

    expect(service.isAuthenticated()).toBe(false)
    expect(persistence.clear).toHaveBeenCalledOnce()

    const restartedInstance = new AuthService(createAuthenticator(), persistence)

    expect(await restartedInstance.restoreSession()).toBeNull()
  })

  it('TC-16: Continues with an in-memory session if saving fails', async () => {
    const persistence = createPersistence()

    persistence.save.mockRejectedValueOnce(new Error('Secure storage unavailable'))

    const service = new AuthService(createAuthenticator(), persistence)

    const user = await service.login(validCredentials)

    expect(user).toEqual(testUser)
    expect(service.isAuthenticated()).toBe(true)
    expect(persistence.clear).toHaveBeenCalledOnce()
  })

  it('TC-17: Never passes a password to persistent storage', async () => {
    const persistence = createPersistence()
    const service = new AuthService(createAuthenticator(), persistence)

    await service.login(validCredentials)

    const savedUser = persistence.save.mock.calls[0][0]

    expect(savedUser).not.toHaveProperty('password')
    expect(savedUser).not.toHaveProperty('Password')
    expect(savedUser).toEqual(testUser)
  })
})
