import { createApp } from '../src/app';
import { loadConfig } from '../src/config';
import { openDatabase } from '../src/db/database';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = createApp({
  db,
  jwtSecret: config.jwtSecret,
  corsOrigin: config.corsOrigin,
});

export default app;
