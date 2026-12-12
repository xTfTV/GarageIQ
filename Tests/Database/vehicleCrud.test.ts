import type Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  VehicleRepository,
  type CreateVehicleInput
} from '../../src/main/Database Connection/Repositories/VehicleRepository'

import { createTestDatabase, initializeTestSchema, insertTestUser } from '../Helpers/testDatabase'

let database: Database.Database
let repository: VehicleRepository
let userId: number

const testVehicle: CreateVehicleInput = {
  vehicleYear: 2021,
  make: 'Nissan',
  model: 'Rogue Sport',
  trim: 'S',
  vin: 'JN1BJ1AV1MW123456',
  licensePlate: 'ABC123',
  color: 'Black',
  mileage: 55000,
  purchaseDate: '2021-06-15'
}

beforeEach(() => {
  database = createTestDatabase()
  initializeTestSchema(database)

  userId = insertTestUser(database)
  repository = new VehicleRepository(database)
})

afterEach(() => {
  if (database?.open) {
    database.close()
  }
})

describe('GarageIQ Vehicle CRUD', () => {
  it('TC-01: Creates a vehicle', () => {
    const vehicleId = repository.create(userId, testVehicle)

    expect(vehicleId).toBeGreaterThan(0)

    const vehicle = database
      .prepare(
        `
      SELECT *
      FROM Vehicles
      WHERE VehicleId = ?
    `
      )
      .get(vehicleId) as {
      UserId: number
      Make: string
      Model: string
      LogicalCancel: number
    }

    expect(vehicle.UserId).toBe(userId)
    expect(vehicle.Make).toBe('Nissan')
    expect(vehicle.Model).toBe('Rogue Sport')
    expect(vehicle.LogicalCancel).toBe(0)
  })

  it('TC-02: Retrieves an owned vehicle', () => {
    const vehicleId = repository.create(userId, testVehicle)

    const vehicle = repository.findById(vehicleId, userId)

    expect(vehicle).toBeDefined()
  })

  it('TC-03: Retrieves all vehicles for a user', () => {
    repository.create(userId, testVehicle)

    repository.create(userId, {
      ...testVehicle,
      vehicleYear: 2024,
      make: 'Toyota',
      model: 'Camry',
      vin: '4T1G11AK5RU123456'
    })

    const vehicles = repository.findByUserId(userId)

    expect(vehicles).toHaveLength(2)
  })

  it('TC-04: Updates an existing vehicle', () => {
    const vehicleId = repository.create(userId, testVehicle)

    const updated = repository.update(vehicleId, userId, {
      ...testVehicle,
      mileage: 60000,
      color: 'Silver'
    })

    expect(updated).toBe(true)

    const vehicle = database
      .prepare(
        `
      SELECT Mileage, Color
      FROM Vehicles
      WHERE VehicleId = ?
    `
      )
      .get(vehicleId) as {
      Mileage: number
      Color: string
    }

    expect(vehicle.Mileage).toBe(60000)
    expect(vehicle.Color).toBe('Silver')
  })

  it('TC-05: Logically deletes a vehicle', () => {
    const vehicleId = repository.create(userId, testVehicle)

    const deleted = repository.logicalDelete(vehicleId, userId)

    expect(deleted).toBe(true)

    const vehicle = database
      .prepare(
        `
      SELECT LogicalCancel
      FROM Vehicles
      WHERE VehicleId = ?
    `
      )
      .get(vehicleId) as {
      LogicalCancel: number
    }

    expect(vehicle.LogicalCancel).toBe(1)
  })

  it('TC-06: Excludes logically deleted vehicles', () => {
    const vehicleId = repository.create(userId, testVehicle)

    repository.logicalDelete(vehicleId, userId)

    expect(repository.findByUserId(userId)).toHaveLength(0)
    expect(repository.findById(vehicleId, userId)).toBeFalsy()
  })

  it('TC-07: Prevents updating another user vehicle', () => {
    const vehicleId = repository.create(userId, testVehicle)

    const otherUserId = userId + 100

    const updated = repository.update(vehicleId, otherUserId, {
      ...testVehicle,
      mileage: 999999
    })

    expect(updated).toBe(false)

    const vehicle = database
      .prepare(
        `
      SELECT Mileage
      FROM Vehicles
      WHERE VehicleId = ?
    `
      )
      .get(vehicleId) as {
      Mileage: number
    }

    expect(vehicle.Mileage).toBe(55000)
  })

  it('TC-08: Prevents deleting another user vehicle', () => {
    const vehicleId = repository.create(userId, testVehicle)

    const deleted = repository.logicalDelete(vehicleId, userId + 100)

    expect(deleted).toBe(false)

    const vehicle = database
      .prepare(
        `
      SELECT LogicalCancel
      FROM Vehicles
      WHERE VehicleId = ?
    `
      )
      .get(vehicleId) as {
      LogicalCancel: number
    }

    expect(vehicle.LogicalCancel).toBe(0)
  })

  it('TC-09: Prevents updating a deleted vehicle', () => {
    const vehicleId = repository.create(userId, testVehicle)

    repository.logicalDelete(vehicleId, userId)

    const updated = repository.update(vehicleId, userId, {
      ...testVehicle,
      mileage: 70000
    })

    expect(updated).toBe(false)
  })

  it('TC-10: Does not physically delete vehicle records', () => {
    const vehicleId = repository.create(userId, testVehicle)

    repository.logicalDelete(vehicleId, userId)

    const result = database
      .prepare(
        `
      SELECT COUNT(*) AS Total
      FROM Vehicles
      WHERE VehicleId = ?
    `
      )
      .get(vehicleId) as { Total: number }

    expect(result.Total).toBe(1)
  })
})
