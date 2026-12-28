const { randomUUID } = require("node:crypto");
const { check, connect, withClient } = require("./db");

const notFound = "Data tidak ditemukan.";
const conflict = "Data sudah berubah. Muat ulang halaman dan periksa kembali.";
const uuidPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const number = (n, max = 999999999) =>
  Number.isInteger(n) && n >= 0 && n <= max;

function parseId(raw) {
  const s = String(raw ?? "");
  check(/^[1-9]\d*$/.test(s), "ID tidak valid.", 400);
  const n = Number(s);
  check(Number.isSafeInteger(n) && n <= 2147483647, "ID tidak valid.", 400);
  return n;
}

function parseAfter(raw) {
  if (raw === undefined || raw === "") return 0;
  const s = String(raw);
  check(/^\d+$/.test(s), "Parameter after tidak valid.", 400);
  const n = Number(s);
  check(number(n, 2147483647), "Parameter after tidak valid.", 400);
  return n;
}

function parseOptionalVersion(raw, max = 999999999) {
  if (raw === undefined || raw === null || raw === "") return null;
  const n = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
  check(number(n, max), "Versi data tidak valid.", 400);
  return n;
}

function parseName(raw) {
  const name = typeof raw === "string" ? raw.trim() : "";
  check(
    name.length > 0 && name.length <= 120,
    "Nama wajib diisi, maksimal 120 karakter.",
  );
  return name;
}

function parsePic(raw) {
  const pic = raw === undefined ? 0 : raw;
  check(
    number(pic, 8) ||
      (typeof pic === "string" &&
        pic.length < 220000 &&
        /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(pic)),
    "Gambar produk tidak valid.",
  );
  return pic;
}

function parseRef(raw) {
  if (raw === undefined || raw === "") return randomUUID();
  check(typeof raw === "string" && uuidPattern.test(raw));
  return raw;
}

async function assertChanged(c, table, id, r, hasVersion) {
  if (r.rowCount) return r.rows[0];
  if (hasVersion) {
    const exists = await c.query(`SELECT 1 FROM ${table} WHERE id=$1`, [id]);
    if (exists.rowCount) check(false, conflict, 409);
  }
  check(false, notFound, 404);
}

async function getShop(c) {
  const shop = (await c.query("SELECT * FROM cf_shop WHERE id=1")).rows[0];
  check(shop, notFound, 404);
  return { shop: shop.name, version: shop.version };
}

async function updateShop(c, d) {
  const name = parseName(d.name);
  const version = parseOptionalVersion(d.version);
  const r =
    version === null
      ? await c.query(
          "UPDATE cf_shop SET name=$1,version=version+1 WHERE id=1 RETURNING id,name,version",
          [name],
        )
      : await c.query(
          "UPDATE cf_shop SET name=$1,version=version+1 WHERE id=1 AND version=$2 RETURNING id,name,version",
          [name, version],
        );
  return assertChanged(c, "cf_shop", 1, r, version !== null);
}

async function listProducts(c, after = 0) {
  return (
    await c.query(
      "SELECT * FROM cf_products WHERE id>$1 ORDER BY id LIMIT 10",
      [after],
    )
  ).rows;
}

async function getProduct(c, id) {
  const row = (await c.query("SELECT * FROM cf_products WHERE id=$1", [id]))
    .rows[0];
  check(row, notFound, 404);
  return row;
}

async function createProduct(c, d) {
  const name = parseName(d.name);
  const pic = parsePic(d.pic);
  check(number(d.price), "Harga produk tidak valid.");
  return (
    await c.query(
      "INSERT INTO cf_products(name,price,pic) VALUES ($1,$2,$3) RETURNING *",
      [name, d.price, JSON.stringify(pic)],
    )
  ).rows[0];
}

async function updateProduct(c, id, d) {
  const name = parseName(d.name);
  const pic = parsePic(d.pic);
  check(number(d.price), "Harga produk tidak valid.");
  const version = parseOptionalVersion(d.version);
  const args = [name, d.price, JSON.stringify(pic), id];
  const r =
    version === null
      ? await c.query(
          "UPDATE cf_products SET name=$1,price=$2,pic=$3,version=version+1 WHERE id=$4 RETURNING *",
          args,
        )
      : await c.query(
          "UPDATE cf_products SET name=$1,price=$2,pic=$3,version=version+1 WHERE id=$4 AND version=$5 RETURNING *",
          [...args, version],
        );
  return assertChanged(c, "cf_products", id, r, version !== null);
}

async function deleteProduct(c, id, rawVersion) {
  const version = parseOptionalVersion(rawVersion);
  const r =
    version === null
      ? await c.query("DELETE FROM cf_products WHERE id=$1 RETURNING id", [id])
      : await c.query(
          "DELETE FROM cf_products WHERE id=$1 AND version=$2 RETURNING id",
          [id, version],
        );
  const row = await assertChanged(c, "cf_products", id, r, version !== null);
  return { ok: true, id: row.id };
}

async function listStock(c) {
  return (await c.query("SELECT * FROM cf_stock ORDER BY id")).rows;
}

async function getStock(c, id) {
  const row = (await c.query("SELECT * FROM cf_stock WHERE id=$1", [id]))
    .rows[0];
  check(row, notFound, 404);
  return row;
}

async function createStock(c, d) {
  const name = parseName(d.name);
  check(number(d.qty), "Jumlah stok tidak valid.");
  return (
    await c.query(
      "INSERT INTO cf_stock(name,qty) VALUES ($1,$2) RETURNING *",
      [name, d.qty],
    )
  ).rows[0];
}

async function updateStock(c, id, d) {
  const name = parseName(d.name);
  check(number(d.qty), "Jumlah stok tidak valid.");
  const version = parseOptionalVersion(d.version);
  const r =
    version === null
      ? await c.query(
          "UPDATE cf_stock SET name=$1,qty=$2,version=version+1 WHERE id=$3 RETURNING *",
          [name, d.qty, id],
        )
      : await c.query(
          "UPDATE cf_stock SET name=$1,qty=$2,version=version+1 WHERE id=$3 AND version=$4 RETURNING *",
          [name, d.qty, id, version],
        );
  return assertChanged(c, "cf_stock", id, r, version !== null);
}

async function deleteStock(c, id, rawVersion) {
  const version = parseOptionalVersion(rawVersion);
  const r =
    version === null
      ? await c.query("DELETE FROM cf_stock WHERE id=$1 RETURNING id", [id])
      : await c.query(
          "DELETE FROM cf_stock WHERE id=$1 AND version=$2 RETURNING id",
          [id, version],
        );
  const row = await assertChanged(c, "cf_stock", id, r, version !== null);
  return { ok: true, id: row.id };
}

async function listExpenses(c, after = 0) {
  return (
    await c.query(
      "SELECT id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t FROM cf_expenses WHERE id>$1 ORDER BY id LIMIT 500",
      [after],
    )
  ).rows;
}

async function getExpense(c, id) {
  const row = (
    await c.query(
      "SELECT id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t FROM cf_expenses WHERE id=$1",
      [id],
    )
  ).rows[0];
  check(row, notFound, 404);
  return row;
}

async function createExpense(c, d) {
  const name = parseName(d.name);
  const ref = parseRef(d.ref);
  check(number(d.total), "Jumlah pengeluaran tidak valid.");
  return (
    await c.query(
      "INSERT INTO cf_expenses(name,total,ref) VALUES($1,$2,$3) ON CONFLICT(ref) DO UPDATE SET ref=excluded.ref RETURNING id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t",
      [name, d.total, ref],
    )
  ).rows[0];
}

async function updateExpense(c, id, d) {
  const name = parseName(d.name);
  check(number(d.total), "Jumlah pengeluaran tidak valid.");
  const r = await c.query(
    "UPDATE cf_expenses SET name=$1,total=$2 WHERE id=$3 RETURNING id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t",
    [name, d.total, id],
  );
  return assertChanged(c, "cf_expenses", id, r, false);
}

async function deleteExpense(c, id) {
  const r = await c.query("DELETE FROM cf_expenses WHERE id=$1 RETURNING id", [
    id,
  ]);
  const row = await assertChanged(c, "cf_expenses", id, r, false);
  return { ok: true, id: row.id };
}

async function listSales(c, after = 0) {
  return (
    await c.query(
      "SELECT id,name,method,state,items,total::float8,(extract(epoch FROM created_at)*1000)::float8 AS t FROM cf_sales WHERE id>$1 ORDER BY id LIMIT 50",
      [after],
    )
  ).rows;
}

async function getSale(c, id) {
  const row = (
    await c.query(
      "SELECT id,name,method,state,items,total::float8,(extract(epoch FROM created_at)*1000)::float8 AS t FROM cf_sales WHERE id=$1",
      [id],
    )
  ).rows[0];
  check(row, notFound, 404);
  return row;
}

async function createSale(c, d) {
  const name = parseName(d.name);
  const ref = parseRef(d.ref);
  check(
    [0, 3].includes(d.state) && ["QRIS", "Tunai", "Transfer"].includes(d.method),
  );
  check(
    Array.isArray(d.items) && d.items.length > 0 && d.items.length <= 100,
    "Pilih 1 hingga 100 jenis produk.",
  );
  const existing = await c.query("SELECT id FROM cf_sales WHERE ref=$1", [ref]);
  if (existing.rowCount) return { created: false, row: existing.rows[0] };
  const ids = d.items.map((p) => p?.id);
  check(ids.every((n) => number(n)) && new Set(ids).size === ids.length);
  const { rows } = await c.query(
    "SELECT id, name, price, version FROM cf_products WHERE id=ANY($1::int[]) FOR SHARE",
    [ids],
  );
  let total = 0;
  const items = d.items.map(({ id, q, version }) => {
    const p = rows.find((x) => x.id === id);
    check(
      p && (version === undefined || p.version === version),
      "Produk berubah. Muat ulang dan cek harga terbaru.",
      409,
    );
    check(number(q, 999999) && q > 0);
    total += p.price * q;
    return { id, name: p.name, price: p.price, q };
  });
  check(
    Number.isSafeInteger(total) && (d.total === undefined || d.total === total),
    "Periksa total transaksi.",
  );
  const r = await c.query(
    "INSERT INTO cf_sales(name,method,state,total,items,ref) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(ref) DO UPDATE SET ref=excluded.ref RETURNING id",
    [name, d.method, d.state, total, JSON.stringify(items), ref],
  );
  return { created: true, row: r.rows[0] };
}

async function updateSaleStatus(c, id, d) {
  check(number(d.state, 3), "Status pesanan tidak valid.");
  const version = parseOptionalVersion(d.version, 2);
  const r =
    version === null
      ? await c.query(
          "UPDATE cf_sales SET state=$1 WHERE id=$2 RETURNING id,state",
          [d.state, id],
        )
      : await c.query(
          "UPDATE cf_sales SET state=$1 WHERE id=$2 AND state=$3 RETURNING id,state",
          [d.state, id, version],
        );
  return assertChanged(c, "cf_sales", id, r, version !== null);
}

async function deleteSale(c, id) {
  const r = await c.query("DELETE FROM cf_sales WHERE id=$1 RETURNING id", [
    id,
  ]);
  const row = await assertChanged(c, "cf_sales", id, r, false);
  return { ok: true, id: row.id };
}

module.exports = {
  check,
  connect,
  withClient,
  parseId,
  parseAfter,
  getShop,
  updateShop,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  listStock,
  getStock,
  createStock,
  updateStock,
  deleteStock,
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
  listSales,
  getSale,
  createSale,
  updateSaleStatus,
  deleteSale,
};
