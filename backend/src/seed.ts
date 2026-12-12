import bcrypt from 'bcryptjs';
import { loadConfig } from './config';
import { openDatabase } from './db/database';
import { createEventRepository } from './repositories/eventRepository';
import { createUserRepository } from './repositories/userRepository';
import type { Category } from './schemas/event';

/**
 * Creates an admin account, a demo user and sample events. Safe to run repeatedly:
 * existing users and event codes are left untouched.
 *
 *   npm run seed
 *   ADMIN_EMAIL=me@x.com ADMIN_PASSWORD=... npm run seed
 */
try {
  process.loadEnvFile();
} catch {
  /* optional */
}

const config = loadConfig();
const db = openDatabase(config.databasePath);
const users = createUserRepository(db);
const events = createEventRepository(db);

const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@example.com').toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@12345';

if (!users.findByEmail(adminEmail)) {
  users.create({ name: 'Admin', email: adminEmail, passwordHash: bcrypt.hashSync(adminPassword, 10), role: 'admin' });
  console.log(`Created admin  ${adminEmail} / ${adminPassword}`);
}
if (!users.findByEmail('demo@example.com')) {
  users.create({ name: 'Demo User', email: 'demo@example.com', passwordHash: bcrypt.hashSync('Demo@12345', 10), role: 'user' });
  console.log('Created user   demo@example.com / Demo@12345');
}

const day = 24 * 3600 * 1000;
const at = (days: number, hour: number) => {
  const d = new Date(Date.now() + days * day);
  d.setUTCHours(hour, 30, 0, 0);
  return d.toISOString();
};

const samples: { code: string; name: string; venue: string; category: Category; days: number; hour: number; price: number; seats: number }[] = [
  { code: 'CON-ARJ-01', name: 'Arijit Singh Live in Concert', venue: 'Narendra Modi Stadium, Ahmedabad', category: 'concert', days: 12, hour: 13, price: 2499, seats: 500 },
  { code: 'CON-JAZ-02', name: 'Blue Note Jazz Evening', venue: 'Rivers Edge Amphitheatre, Ahmedabad', category: 'concert', days: 5, hour: 14, price: 899, seats: 120 },
  { code: 'CNF-DEV-01', name: 'Gujarat DevSummit 2027', venue: 'Mahatma Mandir, Gandhinagar', category: 'conference', days: 30, hour: 3, price: 3500, seats: 300 },
  { code: 'CNF-AI-02', name: 'Applied AI Builders Meetup', venue: 'IIM Ahmedabad Auditorium', category: 'conference', days: 9, hour: 12, price: 499, seats: 80 },
  { code: 'SPT-IPL-01', name: 'T20 League: Titans vs Royals', venue: 'Narendra Modi Stadium, Ahmedabad', category: 'sports', days: 18, hour: 14, price: 1800, seats: 1000 },
  { code: 'SPT-KAB-02', name: 'Pro Kabaddi Fan Night', venue: 'EKA Arena, Ahmedabad', category: 'sports', days: 7, hour: 13, price: 600, seats: 8 },
  { code: 'THR-HAM-01', name: 'Hamlet (English, Live)', venue: 'Tagore Hall, Ahmedabad', category: 'theatre', days: 14, hour: 13, price: 700, seats: 150 },
  { code: 'THR-MUS-02', name: 'The Kutch Musical', venue: 'Sardar Patel Auditorium', category: 'theatre', days: 21, hour: 14, price: 1200, seats: 200 },
  { code: 'WRK-POT-01', name: 'Wheel-Throwing Pottery Workshop', venue: 'Kanoria Centre for Arts', category: 'workshop', days: 4, hour: 5, price: 1500, seats: 15 },
  { code: 'FST-KIT-01', name: 'International Kite Festival Evening', venue: 'Sabarmati Riverfront', category: 'festival', days: 40, hour: 11, price: 250, seats: 2000 },
];

let added = 0;
for (const s of samples) {
  if (events.findByCode(s.code)) continue;
  events.insert({ code: s.code, name: s.name, venue: s.venue, category: s.category, date: at(s.days, s.hour), price: s.price, seatsAvailable: s.seats });
  added += 1;
}
console.log(`Seeded ${added} new event(s).`);
db.close();
