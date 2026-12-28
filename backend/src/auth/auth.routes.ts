import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { HttpError, unauthorized } from '../http/errors.ts';
import { parse } from '../http/validate.ts';
import type { AuthService } from './auth.service.ts';

const signInSchema = z.object({
  username: z.string({ error: 'Username is required' }).min(1, 'Username is required'),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

export function createAuthRoutes(auth: AuthService): Router {
  const router = Router();

  const limitFailedSignIns = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: () => {
      throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts. Try again in 15 minutes');
    },
  });

  router.post('/login', limitFailedSignIns, (req, res) => {
    const { username, password } = parse(signInSchema, req.body);
    res.json({ data: auth.signIn(username, password) });
  });

  return router;
}

export function requireAuth(auth: AuthService): RequestHandler {
  return (req, _res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw unauthorized('Sign in to continue');
    auth.verify(token);
    next();
  };
}
