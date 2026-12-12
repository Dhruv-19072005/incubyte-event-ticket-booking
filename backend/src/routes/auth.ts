import { Router } from 'express';
import { z } from 'zod';
import type { RequestHandler } from 'express';
import type { AuthService } from '../services/authService';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().email('A valid email is required').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
});

export function authRoutes(auth: AuthService, requireAuth: RequestHandler) {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    try {
      res.status(201).json(await auth.register(registerSchema.parse(req.body)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      res.json(await auth.login(loginSchema.parse(req.body)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
