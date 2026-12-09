import type { LoginUserInput, PublicUser } from '../Database Connection/Repositories/UserRepository'

interface Authenticator {
  authenticate(input: LoginUserInput): Promise<PublicUser>
}

export class AuthService {
  private currentUser: PublicUser | null = null

  constructor(private readonly authenticator: Authenticator) {}

  async login(input: LoginUserInput): Promise<PublicUser> {
    if (this.currentUser) {
      throw new Error('Log out before signing into another account')
    }

    const user = await this.authenticator.authenticate(input)

    this.currentUser = {
      userId: user.userId,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName
    }

    return this.getRequiredUser()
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
}
