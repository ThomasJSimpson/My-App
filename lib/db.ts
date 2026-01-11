import Database from 'better-sqlite3';
import path from 'path';

// Use a singleton pattern to prevent multiple connections in dev mode
const globalForDb = global as unknown as { db: Database.Database };

// Database file path - assuming it's in the project root
const dbPath = path.join(process.cwd(), 'ciqual.db');

export const db = globalForDb.db || new Database(dbPath, { verbose: console.log });

if (process.env.NODE_ENV !== 'production') globalForDb.db = db;
