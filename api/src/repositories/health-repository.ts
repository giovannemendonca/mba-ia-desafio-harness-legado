import type { PrismaClient } from '@prisma/client'

export interface HealthRepository {
  ping(): Promise<unknown>
}

export class PrismaHealthRepository implements HealthRepository {
  constructor(private db: PrismaClient) {}

  ping() {
    return this.db.$queryRaw`SELECT 1`
  }
}
