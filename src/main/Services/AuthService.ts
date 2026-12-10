import type { LoginUserInput, PublicUser } from '../Database Connection/Repositories/UserRepository'

interface Authenticator {
  authenticate(input: LoginUserInput): Promise<PublicUser>
}

interface SessionPersistence {
  save(user: PublicUser): Promise<void>
  restore(): Promise<PublicUser | null>
  clear(): Promise<void>
}

export class AuthService {
  private currentUser: PublicUser | null = null

  constructor(
    private readonly authenticator: Authenticator,
    private readonly persistence?: SessionPersistence
  ) {}

  async login(input: LoginUserInput): Promise<PublicUser> {
    if (this.currentUser) {
      throw new Error('Log out before signing into another account')
    }

    const user = await this.authenticator.authenticate(input)

    const publicUser: PublicUser = {
      userId: user.userId,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName
    }

    if (this.persistence) {
      try {
        await this.persistence.save(publicUser)
      } catch {
        console.warn('Persistent login unavailable; using an in-memory session')

        try {
          await this.persistence.clear()
        } catch {
          console.warn('Unable to clear previous saved session')
        }
      }
    }

    this.currentUser = publicUser

    return this.getRequiredUser()
  }

  async restoreSession(): Promise<PublicUser | null> {
    if (this.currentUser) {
      return this.getSession()
    }

    if (!this.persistence) {
      return null
    }

    try {
      const user = await this.persistence.restore()

      if (!user) {
        return null
      }

      this.currentUser = {
        userId: user.userId,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName
      }

      return this.getRequiredUser()
    } catch (error) {
      console.error('Unable to restore the previous session: ', error)
      return null
    }
  }

  getSession(): PublicUser | null {
    return this.currentUser ? { ...this.currentUser } : null
  }

  isAuthenticated(): boolean {
    return this.currentUser !== null
  }

  requireUserId(): number {
    if (!this.currentUser) {
      throw new Error('Authentication required')
    }

    return this.currentUser.userId
  }

  getRequiredUser(): PublicUser {
    if (!this.currentUser) {
      throw new Error('Authentication required')
    }

    return { ...this.currentUser }
  }

  logout(): void {
    this.currentUser = null
  }

  async logoutPersistent(): Promise<void> {
    this.logout()

    if (this.persistence) {
      await this.persistence.clear()
    }
  }
}
