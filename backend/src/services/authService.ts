import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { conflict, unauthenticated } from '../errors';
import { toPublicUser, type PublicUser, type Role, type UserRepository } from '../repositories/userRepository';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface TokenPayload {
  sub: number;
  role: Role;
}

const TOKEN_TTL = '8h';
const BCRYPT_ROUNDS = 10;

/** Registration, login and token handling. */
export function createAuthService(users: UserRepository, jwtSecret: string) {
  const issueToken = (id: number, role: Role) =>
    jwt.sign({ role }, jwtSecret, { subject: String(id), expiresIn: TOKEN_TTL });

  return {
    async register(input: { name: string; email: string; password: string }): Promise<AuthResult> {
      const email = input.email.trim().toLowerCase();
      if (users.findByEmail(email)) throw conflict('EMAIL_TAKEN', 'An account with this email already exists');
      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
      // Role is always 'user' here: admins are created out-of-band (seed script), never via the API.
      const user = users.create({ name: input.name.trim(), email, passwordHash, role: 'user' });
      return { user: toPublicUser(user), token: issueToken(user.id, user.role) };
    },

    async login(input: { email: string; password: string }): Promise<AuthResult> {
      const user = users.findByEmail(input.email.trim().toLowerCase());
      // Same message for "no such user" and "wrong password" so emails cannot be probed.
      const ok = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
      if (!user || !ok) throw unauthenticated('Invalid email or password');
      return { user: toPublicUser(user), token: issueToken(user.id, user.role) };
    },

    /** Returns the user id inside a valid token, or throws 401. */
    verifyToken(token: string): number {
      try {
        const payload = jwt.verify(token, jwtSecret);
        const id = Number((payload as jwt.JwtPayload).sub);
        if (!Number.isInteger(id)) throw new Error('bad subject');
        return id;
      } catch {
        throw unauthenticated('Invalid or expired token');
      }
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
