// Tipos do chamado usados pelo front. Copia dos valores de api/src/domain/ticket.ts:
// o front nao importa nada de api/ (regra G8).
export type TicketStatus = 'open' | 'in_progress' | 'resolved'
export type TicketCategory = 'billing' | 'technical' | 'account' | 'other'
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TriageStatus = 'pending' | 'done' | 'failed'
