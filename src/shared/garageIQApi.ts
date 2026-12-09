import type { Vehicle, ServiceType } from '../main/Database Connection/Types/entities'

export const IPC_CHANNELS = {
  VEHICLES_BY_USER: 'garageiq:vehicles:by-user',
  VEHICLE_BY_ID: 'garageiq:vehicles:by-id',
  SERVICE_TYPES_ALL: 'garageiq:service-types:all',
  SERVICE_TYPE_BY_ID: 'garageiq:service-types:by-id',
  DATABASE_HEALTH: 'garageiq:database:health',
  USERS_HAS_ACCOUNT: 'garageiq:users:has-account',
  USERS_REGISTER: 'garageiq:users:register',
  AUTH_LOGIN: 'garageiq:auth:login',
  AUTH_GET_SESSION: 'garageiq:auth:get-session',
  AUTH_LOGOUT: 'garageiq:auth:logout'
} as const

export interface DatabaseHealth {
  connected: boolean
  schemaVersion: number
  foreignKeyEnabled: boolean
}

export interface GarageIQApi {
  vehicles: {
    getByUserId(userId: number): Promise<Vehicle[]>
    getById(vehicleId: number, userId: number): Promise<Vehicle | null>
  }

  serviceTypes: {
    getAllActive(): Promise<ServiceType[]>
    getById(serviceTypeId: number): Promise<ServiceType | null>
  }

  database: {
    checkHealth(): Promise<DatabaseHealth>
  }

  users: {
    hasLocalAccount(): Promise<boolean>
    register(input: RegisterUserRequest): Promise<RegisteredUser>
  }

  auth: {
    login: (input: LoginRequest) => Promise<AuthenticatedUser>
    getSession: () => Promise<AuthenticatedUser | null>
    logout: () => Promise<void>
  }
}

export interface RegisterUserRequest {
  username: string
  email: string
  firstName: string
  lastName: string
  dob: string
  password: string
}

export interface RegisteredUser {
  userId: number
  usernamer: number
  email: string
  firstName: string
  lastName: string
}

export interface LoginRequest {
  usernameOrEmail: string
  password: string
}

export interface AuthenticatedUser {
  userId: number
  username: string
  email: string
  firstName: string
  lastName: string
}
