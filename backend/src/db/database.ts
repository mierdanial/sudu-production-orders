import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type SqliteDatabase = Database.Database;

const SCHEMA = fs.readFileSync(path.join(import.meta.dirname, 'schema.sql'), 'utf8');

/** Opens (creating if needed) the database. Pass ':memory:' for an isolated test database. */
export function openDatabase(filename: string): SqliteDatabase {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });

  const database = new Database(filename);
  database.pragma('journal_mode = WAL'); // readers do not block the writer
  database.exec(SCHEMA);
  return database;
}
