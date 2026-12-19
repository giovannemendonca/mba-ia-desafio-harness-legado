import { CountRow, StatsRepository } from '../repositories/stats-repository'

export class StatsService {
  constructor(private stats: StatsRepository) {}

  async summary() {
    const [statusRows, categoryRows, priorityRows] = await Promise.all([
      this.stats.countByStatus(),
      this.stats.countByCategory(),
      this.stats.countByPriority(),
    ])
    return {
      byStatus: fill(statusRows, { open: 0, in_progress: 0, resolved: 0 }),
      byCategory: fill(categoryRows, { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 }),
      byPriority: fill(priorityRows, { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 }),
    }
  }
}

function fill(rows: CountRow[], base: Record<string, number>) {
  const result: Record<string, number> = { ...base }
  for (const row of rows) {
    result[row.key ?? 'untriaged'] = row.count
  }
  return result
}
