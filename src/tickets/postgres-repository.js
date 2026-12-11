import { requireActor, requireRole } from './validation.js';

const columns = 't.id, t.reporter_id, u.name AS reporter_name, t.title, t.category, t.location, t.description, t.status, t.created_at';

function scope(user) {
  const actor = requireActor(user);
  return {
    clause: actor.role === 'admin' ? 'u.unit_id = $1' : 't.reporter_id = $1 AND u.unit_id = $2',
    params: actor.role === 'admin' ? [actor.unit_id] : [actor.id, actor.unit_id],
  };
}

export function createPostgresTicketRepository(db) {
  async function queryById(text, params) {
    try {
      return (await db.query(text, params)).rows[0] ?? null;
    } catch (error) {
      if (error.code === '22P02' || error.code === '22003') return null;
      throw error;
    }
  }
  return {
    async list({ actor, status }) {
      const { clause, params } = scope(actor);
      let filter = '';
      if (status !== undefined) {
        params.push(status);
        filter = ` AND t.status = $${params.length}`;
      }
      const result = await db.query(
        `SELECT ${columns} FROM tickets t JOIN users u ON u.id = t.reporter_id
         WHERE ${clause}${filter} ORDER BY t.created_at DESC, t.id DESC`, params,
      );
      return result.rows;
    },
    async findById({ actor, id }) {
      const { clause, params } = scope(actor);
      params.push(id);
      return queryById(
        `SELECT ${columns} FROM tickets t JOIN users u ON u.id = t.reporter_id
         WHERE ${clause} AND t.id = $${params.length}`, params,
      );
    },
    async create({ actor: user, values }) {
      const actor = requireRole(user, 'member');
      const result = await db.query(
        `INSERT INTO tickets (reporter_id, title, category, location, description, status, created_at)
         SELECT u.id, $3, $4, $5, $6, 'open', CURRENT_TIMESTAMP
         FROM users u WHERE u.id = $1 AND u.unit_id = $2 AND u.role = 'member'
         RETURNING id, reporter_id, title, category, location, description, status, created_at`,
        [actor.id, actor.unit_id, values.title, values.category, values.location, values.description],
      );
      return result.rows[0] ?? null;
    },
    async updateStatus({ actor: user, id, from, to }) {
      const actor = requireRole(user, 'admin');
      return queryById(
        `UPDATE tickets t SET status = $4 FROM users u
         WHERE u.id = t.reporter_id AND u.unit_id = $1 AND t.id = $2 AND t.status = $3
         RETURNING ${columns}`, [actor.unit_id, id, from, to],
      );
    },
  };
}
