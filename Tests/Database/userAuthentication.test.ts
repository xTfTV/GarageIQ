import type Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { UserRepository } from '../../src/main/Database Connection/Repositories/UserRepository'

import { createTestDatabase, initializeTestSchema } from '../Helpers/testDatabase'

let database: Database.Database
let repository: UserRepository

const testUser = {
  username: 'garageiq_auth',
  email: 'auth@example.com',
  firstName: 'Garage',
  lastName: 'Tester',
  dob: '2000-06-15',
  password: 'GarageIQPassword123!'
}

beforeEach(async () => {
  database = createTestDatabase()
  initializeTestSchema(database)

  repository = new UserRepository(database)

  await repository.register(testUser)
})

afterEach(() => {
  if (database?.open) {
    database.close()
  }
})

describe('GarageIQ User Authentication', () => {
  it('TC-01: Authenticates using a valid username', async () => {
    const user = await repository.authenticate({
      usernameOrEmail: testUser.username,
      password: testUser.password
    })

    expect(user.username).toBe(testUser.username)
    expect(user.email).toBe(testUser.email)
    expect(user.userId).toBeGreaterThan(0)
  })

  it('TC-02: Authenticates using a valid email', async () => {
    const user = await repository.authenticate({
      usernameOrEmail: testUser.email,
      password: testUser.password
    })

    expect(user.username).toBe(testUser.username)
  })

  it('TC-03: Rejects an incorrect password', async () => {
    await expect(
      repository.authenticate({
        usernameOrEmail: testUser.username,
        password: 'WrongPassword123!'
      })
    ).rejects.toThrow('Invalid Password')
  })

  it('TC-04: Rejects an unknown username', async () => {
    await expect(
      repository.authenticate({
        usernameOrEmail: 'unknown_user',
        password: testUser.password
      })
    ).rejects.toThrow('Invalid Username/Email')
  })

  it('TC-05: Rejects empty credentials', async () => {
    await expect(
      repository.authenticate({
        usernameOrEmail: '',
        password: ''
      })
    ).rejects.toThrow('Invalid username/email or password')
  })

  it('TC-06: Rejects a disabled account', async () => {
    database
      .prepare(
        `
      UPDATE Users
      SET LogicalCancel = 1
      WHERE UserName = ?
    `
      )
      .run(testUser.username)

    await expect(
      repository.authenticate({
        usernameOrEmail: testUser.username,
        password: testUser.password
      })
    ).rejects.toThrow('Invalid Username/Email')
  })

  it('TC-07: Does not return password hashes', async () => {
    const user = await repository.authenticate({
      usernameOrEmail: testUser.username,
      password: testUser.password
    })

    expect(user).not.toHaveProperty('password')
    expect(user).not.toHaveProperty('Password')
  })

  it('TC-08: Supports case-insensitive username lookup', async () => {
    const user = await repository.authenticate({
      usernameOrEmail: testUser.username.toUpperCase(),
      password: testUser.password
    })

    expect(user.username).toBe(testUser.username)
  })

  it('TC-09: Rejects malformed stored password hashes', async () => {
    database
      .prepare(
        `
      UPDATE Users
      SET Password = ?
      WHERE UserName = ?
    `
      )
      .run('invalid-hash', testUser.username)

    await expect(
      repository.authenticate({
        usernameOrEmail: testUser.username,
        password: testUser.password
      })
    ).rejects.toThrow('Invalid Password')
  })

  it('TC-10: Authenticates the correct account with multiple users', async () => {
    await repository.register({
      ...testUser,
      username: 'second_account',
      email: 'second@example.com',
      password: 'SecondAccountPassword123!'
    })

    const user = await repository.authenticate({
      usernameOrEmail: 'second_account',
      password: 'SecondAccountPassword123!'
    })

    expect(user.username).toBe('second_account')
    expect(user.email).toBe('second@example.com')

    await expect(
      repository.authenticate({
        usernameOrEmail: testUser.username,
        password: 'SecondAccountPassword123!'
      })
    ).rejects.toThrow()
  })
})
