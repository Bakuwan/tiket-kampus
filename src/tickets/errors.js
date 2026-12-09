export class TicketError extends Error {
  constructor(status, code, fields = {}) {
    super(code);
    this.name = 'TicketError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
