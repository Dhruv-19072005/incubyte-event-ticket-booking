import { createApp } from './app';
import { loadConfig } from './config';
import { openDatabase } from './db/database';

try {
  process.loadEnvFile(); // loads backend/.env when present
} catch {
  /* no .env file: rely on real environment variables */
}

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = createApp({ db, jwtSecret: config.jwtSecret, corsOrigin: config.corsOrigin });

app.listen(config.port, () => {
  console.log(`Event Ticket Booking API listening on http://localhost:${config.port}`);
});
