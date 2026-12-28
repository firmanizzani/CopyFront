const { Pool } = require("pg");

let pool;

function check(ok, error = "Data tidak valid.", status = 400) {
  if (!ok) throw Object.assign(new Error(error), { httpStatus: status });
}

function connect() {
  check(
    process.env.DATABASE_URL && process.env.ADMIN_PASSWORD?.length >= 8,
    "Lengkapi DATABASE_URL dan ADMIN_PASSWORD (minimal 8 karakter) di server.",
    503,
  );
  pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  return pool.connect();
}

async function withClient(fn, { tx = false } = {}) {
  let c;
  try {
    c = await connect();
    if (tx) await c.query("BEGIN");
    const result = await fn(c);
    if (tx) await c.query("COMMIT");
    return result;
  } catch (e) {
    if (c && tx) await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c?.release();
  }
}

module.exports = { check, connect, withClient };
