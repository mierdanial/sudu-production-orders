import { createApp } from './app.ts';
import { createClock } from './clock.ts';
import { loadConfig, loadEnvFile } from './config.ts';
import { openDatabase } from './db/database.ts';

loadEnvFile();
const config = loadConfig();
const database = openDatabase(config.databasePath);
const app = createApp({ config, database, clock: createClock(config.factoryTimeZone) });

const server = app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${config.port}`);
});

function shutDown() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
