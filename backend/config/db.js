/**
 * PostgreSQL Database Configuration
 * Uses connection pooling via pg.Pool
 */

const { Pool } = require("pg");

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || "medibook",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
  max: 20,           // Maximum connections in pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// Log pool errors
pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

/**
 * Test the database connection
 */
async function testConnection() {
  const client = await pool.connect();
  try {
    const result = await client.query("SELECT NOW() AS current_time");
    console.log(`   DB Time: ${result.rows[0].current_time}`);
    return true;
  } finally {
    client.release();
  }
}

/**
 * Execute a query with optional parameters
 * @param {string} text - SQL query
 * @param {Array} params - Query parameters
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV === "development") {
      console.log(`[DB] query: ${text.substring(0, 60)}... | ${duration}ms | rows: ${result.rowCount}`);
    }
    return result;
  } catch (err) {
    console.error("[DB] Query error:", { text, params, error: err.message });
    throw err;
  }
}

/**
 * Get a client from the pool for transactions
 */
async function getClient() {
  return pool.connect();
}

/**
 * Execute a transaction with automatic rollback on error
 * @param {Function} callback - Receives client, executes queries, returns result
 */
async function transaction(callback) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, getClient, testConnection, transaction };
