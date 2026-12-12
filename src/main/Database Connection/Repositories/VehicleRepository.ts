import type Database from 'better-sqlite3'
import { getDatabase } from '../connection'
import type { Vehicle } from '../Types/entities'
import { executeDatabaseOperation } from '../Utils/databaseErrors'

export interface CreateVehicleInput {
  vehicleYear: number
  make: string
  model: string
  trim?: string | null
  vin?: string | null
  licensePlate?: string | null
  color?: string | null
  mileage: number
  purchaseDate?: string | null
}

export interface UpdateVehicleInput {
  vehicleYear: number
  make: string
  model: string
  trim?: string | null
  vin?: string | null
  licensePlate?: string | null
  color?: string | null
  mileage: number
  purchaseDate?: string | null
}

export class VehicleRepository {
  constructor(private readonly database: Database.Database = getDatabase()) {}

  findByUserId(userId: number): Vehicle[] {
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new RangeError('A valid UserId is required')
    }

    return executeDatabaseOperation('find vehicles by user', () => {
      const statement = this.database.prepare(`
                SELECT 
                    VehicleId, UserId, VehicleYear, Make, Model, Trim, VIN,
                    LicensePlate, Color, Mileage, PurchaseDate, CreatedDate, 
                    ModifyDate, LogicalCancel
                FROM Vehicles
                WHERE UserId = ?
                    AND LogicalCancel = 0
                ORDER BY VehicleYear DESC, Make, Model
            `)

      return statement.all(userId) as Vehicle[]
    })
  }

  findById(vehicleId: number, userId: number): Vehicle | null {
    if (
      !Number.isSafeInteger(vehicleId) ||
      vehicleId <= 0 ||
      !Number.isSafeInteger(userId) ||
      userId <= 0
    ) {
      throw new RangeError('Valid VehicleId and UserId are required')
    }

    return executeDatabaseOperation('find vehicle by ID', () => {
      const statement = this.database.prepare(`
                SELECT 
                    VehicleId, UserId, VehicleYear, Make, Model, Trim, VIN,
                    LicensePlate, Color, Mileage, PurchaseDate, CreatedDate, 
                    ModifyDate, LogicalCancel
                FROM Vehicles
                WHERE UserId = ?
                    AND VehicleId = ?
                    AND LogicalCancel = 0
            `)
      return (statement.get(vehicleId, userId) as Vehicle | undefined) ?? null
    })
  }

  create(userId: number, input: CreateVehicleInput): number {
    const result = this.database
      .prepare(
        `
        INSERT INTO Vehicles 
          (UserId, VehicleYear, Make, Model, Trim, VIN, LicensePlate, Color, Mileage, PurchaseDate, LogicalCancel)
        VALUES
          (?,?,?,?,?,?,?,?,?,?,0)
      `
      )
      .run(
        userId,
        input.vehicleYear,
        input.make,
        input.model,
        input.trim ?? null,
        input.vin ?? null,
        input.licensePlate ?? null,
        input.color ?? null,
        input.mileage,
        input.purchaseDate ?? null
      )

    return Number(result.lastInsertRowid)
  }

  update(vehicleId: number, userId: number, input: UpdateVehicleInput): boolean {
    const result = this.database
      .prepare(
        `
        UPDATE Vehicles
        SET
          VehicleYear = ?,
          Make = ?,
          Model = ?,
          Trim = ?,
          VIN = ?,
          LicensePlate = ?,
          Color = ?,
          Mileage = ?,
          PurchaseDate = ?
        WHERE VehicleId = ?
          AND UserId = ?
          AND LogicalCancel = 0
      `
      )
      .run(
        input.vehicleYear,
        input.make,
        input.model,
        input.trim ?? null,
        input.vin ?? null,
        input.licensePlate ?? null,
        input.color ?? null,
        input.mileage,
        input.purchaseDate ?? null,
        vehicleId,
        userId
      )

    return result.changes > 0
  }

  logicalDelete(vehicleId: number, userId: number): boolean {
    const result = this.database
      .prepare(
        `
        UPDATE Vehicles
        SET LogicalCancel = 1
        WHERE VehicleId = ?
          AND UserId = ?
          AND LogicalCancel = 0
      `
      )
      .run(vehicleId, userId)

    return result.changes > 0
  }
}
