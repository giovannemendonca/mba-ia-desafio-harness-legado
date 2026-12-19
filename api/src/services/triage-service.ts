import { AiSettings, classifyTicket } from '../integrations/ai-client'
import { TicketRepository } from '../repositories/ticket-repository'

// Triagem em segundo plano: classifica os chamados pendentes (usado pelo worker).
export class TriageService {
  constructor(
    private tickets: TicketRepository,
    private ai: AiSettings,
    private log: (message: string) => void,
  ) {}

  async runOnce(limit = 10) {
    const pending = await this.tickets.listPendingTriage(limit)
    for (const ticket of pending) {
      try {
        const result = await classifyTicket(ticket, this.ai)
        await this.tickets.update(ticket.id, { category: result.category, priority: result.priority, triageStatus: 'done' })
        this.log(`chamado ${ticket.id} triado: ${result.category}/${result.priority}`)
      } catch (err) {
        this.log(`falha na triagem do chamado ${ticket.id}: ${err instanceof Error ? err.message : String(err)}`)
        await this.tickets.update(ticket.id, { triageStatus: 'failed' })
      }
    }
  }
}
