import type { NextFunction, Request, Response } from 'express';
import { forbidden, unauthenticated } from '../errors';
import type { AuthService } from '../services/authService';
import type { PublicUser, UserRepository } from '../repositories/userRepository';
import { toPublicUser } from '../repositories/userRepository';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}

/** Reads "Authorization: Bearer <jwt>", loads the user fresh from the DB and attaches it to req.user. */
export function authenticate(auth: AuthService, users: UserRepository) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return next(unauthenticated());
    try {
      const record = users.findById(auth.verifyToken(token));
      if (!record) return next(unauthenticated('Account no longer exists'));
      req.user = toPublicUser(record);
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Must run after authenticate(). */
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') return next(forbidden('Admin access required'));
  next();
}
