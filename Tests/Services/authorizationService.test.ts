import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { AuthService } from '../../src/main/Services/AuthService'
import { AuthorizationService } from '../../src/main/Services/AuthorizationService'

import type { PublicUser } from '../../src/main/Database Connection/Repositories/UserRepository'

const userOne: PublicUser = {
  userId: 1,
  username: 'user_one',
  email: 'user1@example.com',
  firstName: 'User',
  lastName: 'One'
}

const userTwo: PublicUser = {
  userId: 2,
  username: 'user_two',
  email: 'user2@example.com',
  firstName: 'User',
  lastName: 'Two'
}

let database: Database.Database
let authService: AuthService
let authorization: AuthorizationService

function createAuthService(user: PublicUser): AuthService {
  return new AuthService({
    authenticate: async (): Promise<PublicUser> => {
      return { ...user }
    }
  })
}

async function signIn(service: AuthService): Promise<void> {
  await service.login({
    usernameOrEmail: 'test',
    password: 'TestPassword123!'
  })
}

beforeEach(() => {
  database = new Database(':memory:')

  database.exec(`
    CREATE TABLE Vehicles (
      VehicleId INTEGER PRIMARY KEY,
      UserId INTEGER NOT NULL,
      LogicalCancel INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE MaintenanceRecord (
      MaintenanceRecordId INTEGER PRIMARY KEY,
      VehicleId INTEGER NOT NULL,
      UserId INTEGER NOT NULL,
      LogicalCancel INTEGER NOT NULL DEFAULT 0
    );

    INSERT INTO Vehicles (
      VehicleId, UserId, LogicalCancel
    ) VALUES
      (101, 1, 0),
      (202, 2, 0),
      (303, 1, 1);

    INSERT INTO MaintenanceRecord (
      MaintenanceRecordId,
      VehicleId,
      UserId,
      LogicalCancel
    ) VALUES
      (1001, 101, 1, 0),
      (2002, 202, 2, 0),
      (3003, 101, 1, 1),
      (4004, 202, 1, 0);
  `)

  authService = createAuthService(userOne)

  authorization = new AuthorizationService(authService, database)
})

afterEach(() => {
  if (database.open) {
    database.close()
  }
})

describe('GarageIQ Authorization', () => {
  it('TC-01: Rejects access without login', () => {
    expect(() => authorization.requireUserId()).toThrow('Authentication required')
  })

  it('TC-02: Returns the authenticated UserId', async () => {
    await signIn(authService)

    expect(authorization.requireUserId()).toBe(1)
  })

  it('TC-03: Rejects another user ID', async () => {
    await signIn(authService)

    expect(() => authorization.requireSameUserId(2)).toThrow('Access Denied')

    expect(authorization.requireSameUserId(1)).toBe(1)
  })

  it('TC-04: Allows access to an owned vehicle', async () => {
    await signIn(authService)

    expect(authorization.requireVehicleOwnership(101)).toBe(1)
  })

  it('TC-05: Rejects another user vehicle', async () => {
    await signIn(authService)

    expect(() => authorization.requireVehicleOwnership(202)).toThrow('Access Denied')
  })

  it('TC-06: Rejects logically deleted vehicles', async () => {
    await signIn(authService)

    expect(() => authorization.requireVehicleOwnership(303)).toThrow('Access Denied')
  })

  it('TC-07: Allows owned maintenance records', async () => {
    await signIn(authService)

    expect(authorization.requireMaintenanceOwnership(1001)).toBe(1)
  })

  it('TC-08: Rejects another user maintenance record', async () => {
    await signIn(authService)

    expect(() => authorization.requireMaintenanceOwnership(2002)).toThrow('Access Denied')
  })

  it('TC-09: Rejects logically deleted records', async () => {
    await signIn(authService)

    expect(() => authorization.requireMaintenanceOwnership(3003)).toThrow('Access Denied')
  })

  it('TC-10: Rejects records linked to another user vehicle', async () => {
    await signIn(authService)

    expect(() => authorization.requireMaintenanceOwnership(4004)).toThrow('Access Denied')
  })

  it('TC-11: Rejects invalid vehicle IDs', async () => {
    await signIn(authService)

    expect(() => authorization.requireVehicleOwnership(-1)).toThrow('Access Denied')

    expect(() => authorization.requireVehicleOwnership(0)).toThrow('Access Denied')
  })

  it('TC-12: Revokes access after logout', async () => {
    await signIn(authService)

    expect(authorization.requireVehicleOwnership(101)).toBe(1)

    authService.logout()

    expect(() => authorization.requireVehicleOwnership(101)).toThrow('Authentication required')
  })

  it('TC-13: Enforces ownership after switching accounts', async () => {
    await signIn(authService)

    authService.logout()

    const secondSession = createAuthService(userTwo)

    const secondAuthorization = new AuthorizationService(secondSession, database)

    await signIn(secondSession)

    expect(secondAuthorization.requireVehicleOwnership(202)).toBe(2)

    expect(() => secondAuthorization.requireVehicleOwnership(101)).toThrow('Access Denied')
  })
})
