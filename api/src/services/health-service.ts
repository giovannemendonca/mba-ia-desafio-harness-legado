import { HealthRepository } from '../repositories/health-repository'

export class HealthService {
  constructor(private db: HealthRepository) {}

  async checkDatabase() {
    await this.db.ping()
  }
}
