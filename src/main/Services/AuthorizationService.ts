import type Database from 'better-sqlite3'
import type { AuthService } from './AuthService'

export class AuthorizationService {
  constructor(
    private readonly authService: AuthService,
    private readonly database: Database.Database
  ) {}

  requireUserId(): number {
    return this.authService.requireUserId()
  }

  requireSameUserId(requestedUserId: number): number {
    const authenticatedUserId = this.requireUserId()

    if (requestedUserId !== authenticatedUserId) {
      throw new Error('Access Denied')
    }

    return authenticatedUserId
  }

  requireVehicleOwnership(vehicleId: number): number {
    const userId = this.requireUserId()

    if (!Number.isSafeInteger(vehicleId) || vehicleId <= 0) {
      throw new Error('Access Denied')
    }

    const vehicle = this.database
      .prepare(
        `
            SELECT VehicleId
            FROM Vehicles
            WHERE VehicleId = ? 
                AND UserId = ?
                AND LogicalCancel = 0
            LIMIT 1
        `
      )
      .get(vehicleId, userId)

    if (!vehicle) {
      throw new Error('Access Denied')
    }

    return userId
  }

  requireMaintenanceOwnership(maintenanceRecordId: number): number {
    const userId = this.requireUserId()

    if (!Number.isSafeInteger(maintenanceRecordId) || maintenanceRecordId <= 0) {
      throw new Error('Access Denied')
    }

    const record = this.database
      .prepare(
        `
            SELECT mr.MaintenanceRecordId
            FROM MaintenanceRecord AS mr
            INNER JOIN Vehicles AS v
                ON v.VehicleId = mr.VehicleId
            WHERE mr.MaintenanceRecordId = ?
                AND mr.UserId = ?
                AND v.UserId = ?
                AND mr.LogicalCancel = 0
                AND v.LogicalCancel = 0
            LIMIT 1
        `
      )
      .get(maintenanceRecordId, userId, userId)

    if (!record) {
      throw new Error('Access Denied')
    }

    return userId
  }
}
