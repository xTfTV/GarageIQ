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
  authenticate: (input: LoginUserInput) => Promise<PublicUser>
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
