import { Router } from 'express';
import { sendError } from '../http-errors.js';
import { TicketError } from './errors.js';
import { FIELD_LIMITS, NEXT_STATUS, STATUS_LABELS, requireActor, requireRole } from './validation.js';

export function createTicketRouter({ service, csrfProtection } = {}) {
  const router = Router();
  router.use((req, res, next) => {
    if (!req.user) return res.redirect(302, '/login');
    try {
      req.ticketActor = requireActor(req.user);
      next();
    } catch (error) {
      next(error);
    }
  });
  const memberOnly = (req, _res, next) => {
    try { requireRole(req.ticketActor, 'member'); next(); } catch (error) { next(error); }
  };
  const adminOnly = (req, _res, next) => {
    try { requireRole(req.ticketActor, 'admin'); next(); } catch (error) { next(error); }
  };
  const available = (_req, _res, next) => next(service ? undefined : new TicketError(503, 'tickets_unavailable'));
  const protectWrite = csrfProtection ?? ((_req, _res, next) => next(new TicketError(503, 'csrf_not_configured')));
  // Names are for display only. Authorization keeps using req.ticketActor (id, unit_id, role).
  const displayUser = (req) => req.ticketActor && { ...req.ticketActor, ...req.res.locals.profile };
  const locals = (req) => ({ user: displayUser(req), statusLabels: STATUS_LABELS, nextStatus: NEXT_STATUS });

  router.get('/new', memberOnly, (_req, res) => {
    res.render('member/new', { values: {}, errors: {}, fieldLimits: FIELD_LIMITS, ...locals(_req) });
  });
  router.get('/', available, async (req, res) => {
    try {
      const tickets = await service.list(req.ticketActor, req.query.status);
      res.render(`${req.ticketActor.role}/tickets`, { tickets, errors: {}, filter: req.query.status ?? '', ...locals(req) });
    } catch (error) {
      if (!(error instanceof TicketError) || error.status !== 422) throw error;
      res.status(422).render(`${req.ticketActor.role}/tickets`, { tickets: [], errors: error.fields, filter: '', ...locals(req) });
    }
  });
  router.post('/', memberOnly, available, protectWrite, async (req, res) => {
    try {
      const ticket = await service.create(req.ticketActor, req.body);
      res.redirect(303, `/tickets/${encodeURIComponent(ticket.id)}`);
    } catch (error) {
      if (!(error instanceof TicketError) || error.status !== 422) throw error;
      const values = {};
      for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
        values[field] = typeof req.body?.[field] === 'string' ? req.body[field].slice(0, limit) : '';
      }
      res.status(422).render('member/new', { values, errors: error.fields, fieldLimits: FIELD_LIMITS, ...locals(req) });
    }
  });
  router.get('/:id', available, async (req, res) => {
    const ticket = await service.get(req.ticketActor, req.params.id);
    res.render(`${req.ticketActor.role}/detail`, { ticket, errors: {}, ...locals(req) });
  });
  router.post('/:id/status', adminOnly, available, protectWrite, async (req, res) => {
    try {
      const ticket = await service.changeStatus(req.ticketActor, req.params.id, req.body?.status);
      res.redirect(303, `/tickets/${encodeURIComponent(ticket.id)}`);
    } catch (error) {
      if (!(error instanceof TicketError) || ![422, 409].includes(error.status)) throw error;
      const ticket = await service.get(req.ticketActor, req.params.id);
      res.status(error.status).render('admin/detail', {
        ticket, errors: { status: error.fields.status ?? error.code }, ...locals(req),
      });
    }
  });
  router.use((error, req, res, next) => {
    if (!(error instanceof TicketError)) return next(error);
    sendError(req, res, error.status, { json: { error: error.code }, code: error.code, user: displayUser(req) });
  });
  return router;
}
