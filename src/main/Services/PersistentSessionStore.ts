import { app, safeStorage } from 'electron'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import type Database from 'better-sqlite3'
import { getDatabase } from '../Database Connection/connection'
import type { PublicUser } from '../Database Connection/Repositories/UserRepository'

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 100 // 30 Days
const SESSION_FILE = 'session.enc'

interface SessionRow {
  UserId: number
  UserName: string
  Email: string
  FirstName: string
  LastName: string
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export class PersistentSessionStore {
  private readonly database: Database.Database
  private readonly sessionPath: string
  private activeToken: string | null = null

  constructor(database: Database.Database = getDatabase()) {
    this.database = database

    this.sessionPath = path.join(app.getPath('userData'), 'GarageIQAuth', SESSION_FILE)
  }

  private async encryptionAvailable(): Promise<boolean> {
    const available = await safeStorage.isAsyncEncryptionAvailable()

    if (!available) {
      return false
    }

    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
      return false
    }
    return true
  }

  private async readSavedToken(): Promise<string | null> {
    if (!(await this.encryptionAvailable())) {
      return null
    }

    let encrypted: Buffer

    try {
      encrypted = await fs.readFile(this.sessionPath)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null
      }

      throw error
    }

    try {
      const decrypted = await safeStorage.decryptStringAsync(encrypted)

      const token = decrypted.result

      if (!/^[0-9a-f]{64}$/.test(token)) {
        return null
      }

      if (decrypted.shouldReEncrypt) {
        const updated = await safeStorage.encryptStringAsync(token)

        await fs.writeFile(this.sessionPath, updated, { mode: 0o600 })
      }

      return token
    } catch {
      return null
    }
  }

  async save(user: PublicUser): Promise<void> {
    if (!(await this.encryptionAvailable())) {
      throw new Error('Secure session storage unavailable')
    }

    const token = randomBytes(32).toString('hex')
    const tokenHash = hashToken(token)

    const now = Date.now()
    const expiresAt = now + SESSION_DURATION_MS

    const encrypted = await safeStorage.encryptStringAsync(token)

    const directory = path.dirname(this.sessionPath)

    await fs.mkdir(directory, { recursive: true, mode: 0o700 })

    const temporaryPath = path.join(directory, `${SESSION_FILE}.${randomUUID()}.tmp`)

    try {
      await fs.writeFile(temporaryPath, encrypted, { mode: 0o600, flag: 'wx' })

      const transaction = this.database.transaction(() => {
        this.database
          .prepare(
            `
                    DELETE FROM AuthSessions
                    WHERE ExpiresAt <= ?
                `
          )
          .run(now)

        this.database
          .prepare(
            `
                    DELETE FROM AuthSessions
                    WHERE UserId = ? 
                `
          )
          .run(user.userId)

        this.database
          .prepare(
            `
                    INSERT INTO AuthSessions (UserId, TokenHash, CreatedAt, ExpiresAt)
                    VALUES (?,?,?,?)
                `
          )
          .run(user.userId, tokenHash, now, expiresAt)
      })

      transaction()

      await fs.rename(temporaryPath, this.sessionPath)
    } finally {
      await fs.rm(temporaryPath, { force: true })
    }
  }

  async restore(): Promise<PublicUser | null> {
    const token = await this.readSavedToken()

    if (!token) {
      return null
    }

    const user = this.database
      .prepare(
        `
            SELECT u.UserId, u.UserName, u.Email, u.FirstName, u.LastName 
            FROM AuthSessions AS s 
            INNER JOIN Users AS u
                ON u.UserId = s.UserId
            WHERE s.TokenHash = ?
                AND s.ExpiresAt > ?
                AND u.LogicalCancel = 0
            LIMIT 1
        `
      )
      .get(hashToken(token), Date.now()) as SessionRow | undefined

    if (!user) {
      await this.clear()
      return null
    }

    this.activeToken = token

    return {
      userId: user.UserId,
      username: user.UserName,
      email: user.Email,
      firstName: user.FirstName,
      lastName: user.LastName
    }
  }

  async clear(): Promise<void> {
    let token = this.activeToken

    if (!token) {
      token = await this.readSavedToken()
    }

    if (token) {
      this.database
        .prepare(
          `
            DELETE FROM AuthSessions
            WHERE TokenHash = ?
        `
        )
        .run(hashToken(token))
    }

    this.activeToken = null

    await fs.rm(this.sessionPath, { force: true })
  }
}
