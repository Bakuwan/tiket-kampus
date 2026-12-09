import { TicketError } from './errors.js';
import { NEXT_STATUS, isStatus, requireActor, requireRole, validateId, validateTicket } from './validation.js';

export function createTicketService(repository) {
  return {
    async list(user, filter) {
      const actor = requireActor(user);
      let status;
      if (actor.role === 'admin' && filter !== undefined && filter !== '') {
        if (!isStatus(filter)) throw new TicketError(422, 'invalid_input', { status: 'invalid' });
        status = filter;
      }
      return repository.list({ actor, status });
    },
    async get(user, ticketId) {
      const actor = requireActor(user);
      const id = validateId(ticketId);
      const ticket = await repository.findById({ actor, id });
      if (!ticket) throw new TicketError(404, 'not_found');
      return ticket;
    },
    async create(user, input) {
      const actor = requireRole(user, 'member');
      const values = validateTicket(input);
      const ticket = await repository.create({ actor, values });
      if (!ticket) throw new TicketError(403, 'forbidden');
      return ticket;
    },
    async changeStatus(user, ticketId, status) {
      const actor = requireRole(user, 'admin');
      const id = validateId(ticketId);
      const ticket = await repository.findById({ actor, id });
      if (!ticket) throw new TicketError(404, 'not_found');
      if (!isStatus(status)) throw new TicketError(422, 'invalid_input', { status: 'invalid' });
      if (NEXT_STATUS[ticket.status] !== status) throw new TicketError(409, 'invalid_transition');
      const updated = await repository.updateStatus({ actor, id, from: ticket.status, to: status });
      if (!updated) throw new TicketError(409, 'ticket_changed');
      return updated;
    },
  };
}
