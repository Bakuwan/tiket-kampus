import { createHash, randomBytes } from 'node:crypto';

const hash = (token) => createHash('sha256').update(token).digest();
const newToken = () => randomBytes(32).toString('base64url');
const anonymousSeconds = 15 * 60;
const authenticatedSeconds = 8 * 60 * 60;

export const tokenPattern = /^[a-zA-Z0-9_-]{43}$/;

export function createSessionStore(db) {
  return {
    async find(token) {
      if (!token || !tokenPattern.test(token)) return null;
      const { rows: [row] } = await db.query(
        `SELECT s.csrf_token, u.id, u.unit_id, u.role, u.name, un.name AS unit_name
         FROM sessions s LEFT JOIN users u ON u.id = s.user_id
         LEFT JOIN units un ON un.id = u.unit_id
         WHERE s.token_hash = $1 AND s.expires_at > CURRENT_TIMESTAMP`,
        [hash(token)],
      );
      return row ? {
        token,
        csrfToken: row.csrf_token,
        user: row.id === null ? null : { id: row.id, unit_id: row.unit_id, role: row.role },
        profile: row.id === null ? null : { name: row.name, unit_name: row.unit_name },
      } : null;
    },

    async start() {
      const token = newToken();
      const csrfToken = newToken();
      await db.query('DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP');
      await db.query(
        `INSERT INTO sessions (token_hash, csrf_token, expires_at)
         VALUES ($1, $2, CURRENT_TIMESTAMP + make_interval(secs => $3))`,
        [hash(token), csrfToken, anonymousSeconds],
      );
      return { token, csrfToken, maxAge: anonymousSeconds * 1000 };
    },

    async signIn(previousToken, userId) {
      const token = newToken();
      const result = await db.query(
        `UPDATE sessions SET token_hash = $2, csrf_token = $3, user_id = $4,
          expires_at = CURRENT_TIMESTAMP + make_interval(secs => $5)
         WHERE token_hash = $1 AND user_id IS NULL AND expires_at > CURRENT_TIMESTAMP`,
        [hash(previousToken), hash(token), newToken(), userId, authenticatedSeconds],
      );
      return result.rowCount === 1 ? { token, maxAge: authenticatedSeconds * 1000 } : null;
    },

    async end(token) {
      await db.query('DELETE FROM sessions WHERE token_hash = $1', [hash(token)]);
    },
  };
}
