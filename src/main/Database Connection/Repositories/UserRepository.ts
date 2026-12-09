import Database from 'better-sqlite3'
import { getDatabase } from '../connection'
import { randomBytes, scrypt as scryptCallback } from 'node:crypto'
import { promisify } from 'node:util'
import { timingSafeEqual } from 'node:crypto'

const scrypt = promisify(scryptCallback)

export interface RegisterUserInput {
  username: string
  email: string
  firstName: string
  lastName: string
  dob: string
  password: string
}

export interface PublicUser {
  userId: number
  username: string
  email: string
  firstName: string
  lastName: string
}

export interface LoginUserInput {
  usernameOrEmail: string
  password: string
}

// Commenting for now as this is not needed yet
// interface UserRow {
//   UserId: number
//   UserName: string
//   Email: string
//   FirstName: string
//   LastName: string
// }

function validateRegistration(input: RegisterUserInput): void {
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(input.username)) {
    throw new Error('Username must contain 3-30 valid characters')
  }

  if (input.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    throw new Error('Enter a valid email address')
  }

  if (
    !input.firstName ||
    !input.lastName ||
    input.firstName.length > 255 ||
    input.lastName.length > 255
  ) {
    throw new Error('First Name or Last Name are either invalid or too long')
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dob)) {
    throw new Error('Enter a valid date of birth')
  }

  const [year, month, day] = input.dob.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getTime() > Date.now()
  ) {
    throw new Error('Enter a valid date of birth')
  }

  if (input.password.length < 12 || input.password.length > 255) {
    throw new Error('Password must be atleast 12 characters with a max of 255 characters allowed')
  }
}

const scryptAsync = promisify(scrypt)

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const parts = storedHash.split('$')

    if (parts.length !== 4 || parts[0] !== 'scrypt' || parts[1] !== 'v1') {
      return false
    }

    const saltHex = parts[2]
    const hashHex = parts[3]

    if (!/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{128}$/i.test(hashHex)) {
      return false
    }

    const salt = Buffer.from(saltHex, 'hex')
    const storedPasswordHash = Buffer.from(hashHex, 'hex')

    const derivedHash = (await scryptAsync(password, salt, storedPasswordHash.length)) as Buffer

    return timingSafeEqual(derivedHash, storedPasswordHash)
  } catch {
    return false
  }
}

export class UserRepository {
  constructor(private readonly database: Database.Database = getDatabase()) {}

  hasLocalAccount(): boolean {
    const result = this.database
      .prepare(
        `
            SELECT COUNT(*) AS Total
            FROM Users
            WHERE LogicalCancel = 0
        `
      )
      .get() as { Total: number }

    return result.Total > 0
  }

  async register(input: RegisterUserInput): Promise<PublicUser> {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new Error('Invalid registration request')
    }

    const fields: (keyof RegisterUserInput)[] = [
      'username',
      'email',
      'firstName',
      'lastName',
      'dob',
      'password'
    ]

    for (const field of fields) {
      if (typeof input[field] !== 'string') {
        throw new Error(`Invalid registration field: ${field}`)
      }
    }

    const normalized: RegisterUserInput = {
      username: input.username.trim(),
      email: input.email.trim().toLowerCase(),
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      dob: input.dob,
      password: input.password
    }

    validateRegistration(normalized)

    const existing = this.database
      .prepare(
        `
            SELECT UserId
            FROM Users
            WHERE LOWER(UserName) = LOWER(?)
                OR LOWER(Email) = LOWER(?)
            LIMIT 1
        `
      )
      .get(normalized.username, normalized.email)

    if (existing) {
      throw new Error('Username or email; is already registered')
    }

    const salt = randomBytes(16)
    const derived = (await scrypt(normalized.password, salt, 64)) as Buffer

    // Versioned hash format for future login verification
    const passwordHash = `scrypt$v1$${salt.toString('hex')}$${derived.toString('hex')}`

    const createUser = this.database.transaction(() => {
      // Prevent duplicate registration after an asynchronous

      const result = this.database
        .prepare(
          `
            INSERT INTO Users (
                UserName,
                Email,
                FirstName,
                LastName,
                DOB,
                Password,
                LogicalCancel
            )
            VALUES (?,?,?,?,?,?,0)
        `
        )
        .run(
          normalized.username,
          normalized.email,
          normalized.firstName,
          normalized.lastName,
          normalized.dob,
          passwordHash
        )
      return Number(result.lastInsertRowid)
    })

    const userId = createUser()

    return {
      userId,
      username: normalized.username,
      email: normalized.email,
      firstName: normalized.firstName,
      lastName: normalized.lastName
    }
  }

  async authenticate(input: LoginUserInput): Promise<PublicUser> {
    const usernameOrEmail = input.usernameOrEmail?.trim()
    const password = input.password

    if (!usernameOrEmail || typeof password !== 'string' || password.length === 0) {
      throw new Error('Invalid username/email or password')
    }

    interface UserRow {
      UserId: number
      UserName: string
      Email: string
      FirstName: string
      LastName: string
      Password: string
    }

    const user = this.database
      .prepare(
        `
            SELECT UserId, UserName, Email, FirstName, LastName, Password
            FROM Users
            WHERE LogicalCancel = 0 
                AND (
                    LOWER(UserName) = LOWER(?)
                    OR LOWER(Email) = LOWER(?)
                )
            LIMIT 1
        `
      )
      .get(usernameOrEmail, usernameOrEmail) as UserRow | undefined

    if (!user) {
      throw new Error('Invalid Username/Email')
    }

    const passwordValid = await verifyPassword(password, user.Password)

    if (!passwordValid) {
      throw new Error('Invalid Password')
    }

    return {
      userId: user.UserId,
      username: user.UserName,
      email: user.Email,
      firstName: user.FirstName,
      lastName: user.LastName
    }
  }
}
