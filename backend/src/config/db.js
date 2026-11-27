import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

const useSsl =
  env.nodeEnv === 'production' ||
  env.databaseUrl.includes('supabase.co') ||
  env.databaseUrl.includes('sslmode=require');

export const pool = new Pool({
  connectionString: env.databaseUrl || undefined,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Execute a parameterized SQL query.
 */
export async function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Acquire a client from the pool for transactions.
 */
export async function getClient() {
  return pool.connect();
}

/**
 * Verify database connectivity.
 */
export async function testConnection() {
  await pool.query('SELECT 1');
}
