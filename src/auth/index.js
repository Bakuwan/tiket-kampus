import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { sendError } from '../http-errors.js';
import { verifyPassword } from './password.js';
import { createSessionStore, tokenPattern } from './session-store.js';

const invalidCredentials = 'Email atau kata sandi belum valid. Periksa kembali isian Anda.';

function readCookie(header, name) {
  const prefix = `${name}=`;
  return header?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length);
}

export function createAuth(db, { secureCookie = true } = {}) {
  const sessions = createSessionStore(db);
  const cookieName = secureCookie ? '__Host-tiketkampus' : 'tiketkampus';
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: secureCookie, path: '/' };
  const setCookie = (res, { token, maxAge }) => res.cookie(cookieName, token, { ...cookieOptions, maxAge });

  async function authenticate(req, res, next) {
    res.set('Cache-Control', 'no-store');
    req.authSession = await sessions.find(readCookie(req.headers.cookie, cookieName));
    req.user = req.authSession?.user;
    res.locals.csrfToken = req.authSession?.csrfToken;
    res.locals.profile = req.authSession?.profile ?? undefined;
    next();
  }

  function csrfProtection(req, res, next) {
    const expected = req.authSession?.csrfToken;
    const supplied = req.body?._csrf;
    if (!expected || typeof supplied !== 'string' || !tokenPattern.test(supplied)
      || !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))) {
      return sendError(req, res, 403, { json: { error: 'invalid_csrf_token' }, code: 'invalid_csrf_token' });
    }
    next();
  }

  const router = Router();
  router.get('/login', authenticate, async (req, res) => {
    if (req.user) return res.redirect(302, '/tickets');
    if (!req.authSession) {
      const session = await sessions.start();
      setCookie(res, session);
      res.locals.csrfToken = session.csrfToken;
    }
    res.render('auth/login', { values: {}, errors: {} });
  });

  router.post('/login', authenticate, (req, res, next) => {
    if (req.user) return res.redirect(303, '/tickets');
    next();
  }, csrfProtection, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    const failed = () => res.status(422).render('auth/login', {
      values: { email: email.slice(0, 254) }, errors: { form: invalidCredentials },
    });

    if (!email || email.length > 254 || email.includes('\0')
      || typeof password !== 'string' || !password || password.length > 256) return failed();
    const { rows: [user] } = await db.query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
    if (!await verifyPassword(password, user?.password_hash)) return failed();

    const session = await sessions.signIn(req.authSession.token, user.id);
    if (!session) return res.redirect(303, '/login');
    setCookie(res, session);
    res.redirect(303, '/tickets');
  });

  router.post('/logout', authenticate, (req, res, next) => {
    if (!req.user) return res.redirect(303, '/login');
    next();
  }, csrfProtection, async (req, res) => {
    await sessions.end(req.authSession.token);
    res.clearCookie(cookieName, cookieOptions);
    res.redirect(303, '/login');
  });
  return { router, authenticate, csrfProtection };
}
