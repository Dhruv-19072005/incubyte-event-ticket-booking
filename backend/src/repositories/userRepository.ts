import type { DatabaseSync as Database } from 'node:sqlite';

export type Role = 'user' | 'admin';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

/** The shape that is safe to send to clients. */
export type PublicUser = Omit<UserRecord, 'passwordHash'>;

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
}

const toRecord = (r: UserRow): UserRecord => ({
  id: r.id,
  name: r.name,
  email: r.email,
  passwordHash: r.password_hash,
  role: r.role,
});

export const toPublicUser = ({ passwordHash: _omit, ...rest }: UserRecord): PublicUser => rest;

/** Data access for users. Contains SQL only, no business rules. */
export function createUserRepository(db: Database) {
  return {
    create(input: { name: string; email: string; passwordHash: string; role?: Role }): UserRecord {
      const info = db
        .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
        .run(input.name, input.email, input.passwordHash, input.role ?? 'user');
      return this.findById(Number(info.lastInsertRowid))!;
    },
    findById(id: number): UserRecord | undefined {
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
      return row && toRecord(row);
    },
    findByEmail(email: string): UserRecord | undefined {
      const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
      return row && toRecord(row);
    },
  };
}

export type UserRepository = ReturnType<typeof createUserRepository>;
