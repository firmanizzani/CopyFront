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

function parseName(raw, label = "Nama") {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  check(
    name.length > 0 && name.length <= 120,
    `${label} wajib diisi, maksimal 120 karakter.`,
  );
  return name;
}

function parseCategory(raw) {
  if (raw === undefined || raw === null || raw === "") return "Layanan";
  const category = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  check(
    category.length > 0 && category.length <= 60,
    "Kategori maksimal 60 karakter.",
  );
  return category;
}

function parseNote(raw, max = 300) {
  if (raw === undefined || raw === null) return "";
  check(typeof raw === "string" && raw.trim().length <= max, `Catatan maksimal ${max} karakter.`);
  return raw.trim();
}

const defaultPics = [
  "/assets/images/items/fotokopi-a4.jpg",
  "/assets/images/items/print-hitam-putih.jpg",
  "/assets/images/items/print-warna.jpg",
  "/assets/images/items/scan-dokumen.jpg",
  "/assets/images/items/jilid-spiral.jpg",
  "/assets/images/items/laminating.jpg",
  "/assets/images/items/pulpen-hitam.jpg",
  "/assets/images/items/kertas-a4.jpg",
  "/assets/images/items/cetak-foto.jpg",
];

function parsePic(raw) {
  const pic =
    raw === undefined || raw === null || raw === ""
      ? defaultPics[0]
      : number(raw, 8)
        ? defaultPics[raw]
        : raw;
  check(
    typeof pic === "string" &&
      ((pic.length < 220000 &&
        /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(pic)) ||
        /^\/assets\/images\/items\/[a-z0-9-]+\.(png|jpe?g|webp)$/i.test(pic)),
    "Gambar tidak valid.",
  );
  return pic;
}

function parseRef(raw) {
  if (raw === undefined || raw === "") return randomUUID();
  check(typeof raw === "string" && uuidPattern.test(raw));
  return raw;
}

function parseOptionalStockId(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  return parseId(raw);
}

async function assertChanged(c, table, id, r, hasVersion) {
  if (r.rowCount) return r.rows[0];
  if (hasVersion) {
    const exists = await c.query(`SELECT 1 FROM ${table} WHERE id=$1`, [id]);
    if (exists.rowCount) check(false, conflict, 409);
  }
  check(false, notFound, 404);
}

async function assertUniqueName(c, table, name, excludeId = null, label = "Nama") {
  const r = excludeId
    ? await c.query(
        `SELECT 1 FROM ${table} WHERE lower(btrim(name))=lower($1) AND id<>$2`,
        [name, excludeId],
      )
    : await c.query(
        `SELECT 1 FROM ${table} WHERE lower(btrim(name))=lower($1)`,
        [name],
      );
  check(!r.rowCount, `${label} sudah digunakan.`, 409);
}

async function assertStockExists(c, stockId) {
  if (stockId === null) return;
  const r = await c.query("SELECT 1 FROM stock WHERE id=$1", [stockId]);
  check(r.rowCount, "Barang stok yang dipilih tidak ditemukan.", 400);
}

async function getShop(c) {
  const shop = (await c.query("SELECT * FROM shop WHERE id=1")).rows[0];
  check(shop, notFound, 404);
  return { shop: shop.name, version: shop.version };
}

async function updateShop(c, d) {
  const name = parseName(d.name, "Nama toko");
  const version = parseOptionalVersion(d.version);
  const r =
    version === null
      ? await c.query(
          "UPDATE shop SET name=$1,version=version+1 WHERE id=1 RETURNING id,name,version",
          [name],
        )
      : await c.query(
          "UPDATE shop SET name=$1,version=version+1 WHERE id=1 AND version=$2 RETURNING id,name,version",
          [name, version],
        );
  return assertChanged(c, "shop", 1, r, version !== null);
}

async function listProducts(c, { after = 0, q = "", category = "" } = {}) {
  const clauses = ["id>$1"];
  const params = [after];
  if (q && typeof q === "string" && q.trim()) {
    params.push(`%${q.trim()}%`);
    clauses.push(`name ILIKE $${params.length}`);
  }
  if (category && typeof category === "string" && category.trim()) {
    params.push(category.trim());
    clauses.push(`lower(category)=lower($${params.length})`);
  }
  return (
    await c.query(
      `SELECT * FROM products WHERE ${clauses.join(" AND ")} ORDER BY id LIMIT 10`,
      params,
    )
  ).rows;
}

async function getProduct(c, id) {
  const row = (await c.query("SELECT * FROM products WHERE id=$1", [id]))
    .rows[0];
  check(row, notFound, 404);
  return row;
}

async function createProduct(c, d) {
  const name = parseName(d.name, "Nama produk");
  const category = parseCategory(d.category);
  const pic = parsePic(d.pic);
  const stockId = parseOptionalStockId(d.stock_id);
  check(number(d.price), "Harga produk tidak valid.");
  await assertUniqueName(c, "products", name, null, "Nama produk");
  await assertStockExists(c, stockId);
  return (
    await c.query(
      "INSERT INTO products(name,category,price,pic,stock_id) VALUES ($1,$2,$3,$4,$5) RETURNING *",
      [name, category, d.price, JSON.stringify(pic), stockId],
    )
  ).rows[0];
}

async function updateProduct(c, id, d) {
  const name = parseName(d.name, "Nama produk");
  const category = parseCategory(d.category);
  const pic = parsePic(d.pic);
  const stockId = parseOptionalStockId(d.stock_id);
  check(number(d.price), "Harga produk tidak valid.");
  const version = parseOptionalVersion(d.version);
  await assertUniqueName(c, "products", name, id, "Nama produk");
  await assertStockExists(c, stockId);
  const args = [name, category, d.price, JSON.stringify(pic), stockId, id];
  const r =
    version === null
      ? await c.query(
          "UPDATE products SET name=$1,category=$2,price=$3,pic=$4,stock_id=$5,version=version+1 WHERE id=$6 RETURNING *",
          args,
        )
      : await c.query(
          "UPDATE products SET name=$1,category=$2,price=$3,pic=$4,stock_id=$5,version=version+1 WHERE id=$6 AND version=$7 RETURNING *",
          [...args, version],
        );
  return assertChanged(c, "products", id, r, version !== null);
}

async function deleteProduct(c, id, rawVersion) {
  const version = parseOptionalVersion(rawVersion);
  const r =
    version === null
      ? await c.query("DELETE FROM products WHERE id=$1 RETURNING id", [id])
      : await c.query(
          "DELETE FROM products WHERE id=$1 AND version=$2 RETURNING id",
          [id, version],
        );
  const row = await assertChanged(c, "products", id, r, version !== null);
  return { ok: true, id: row.id };
}

async function listStock(c, { status = "", q = "" } = {}) {
  const clauses = [];
  const params = [];
  if (q && typeof q === "string" && q.trim()) {
    params.push(`%${q.trim()}%`);
    clauses.push(`name ILIKE $${params.length}`);
  }
  if (status === "out") clauses.push("qty=0");
  else if (status === "low") clauses.push("qty>0 AND qty<=min_qty");
  else if (status === "alert") clauses.push("qty<=min_qty");
  else if (status === "ok") clauses.push("qty>min_qty");
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return (await c.query(`SELECT * FROM stock ${where} ORDER BY id`, params))
    .rows;
}

async function getStock(c, id) {
  const row = (await c.query("SELECT * FROM stock WHERE id=$1", [id]))
    .rows[0];
  check(row, notFound, 404);
  return row;
}

async function createStock(c, d) {
  const name = parseName(d.name, "Nama barang");
  const minQty = d.min_qty === undefined ? 10 : d.min_qty;
  const pic = parsePic(d.pic);
  check(number(d.qty), "Jumlah stok tidak valid.");
  check(number(minQty), "Batas stok minimum tidak valid.");
  await assertUniqueName(c, "stock", name, null, "Nama barang stok");
  return (
    await c.query(
      "INSERT INTO stock(name,qty,min_qty,pic) VALUES ($1,$2,$3,$4) RETURNING *",
      [name, d.qty, minQty, JSON.stringify(pic)],
    )
  ).rows[0];
}

async function updateStock(c, id, d) {
  const name = parseName(d.name, "Nama barang");
  const minQty = d.min_qty === undefined ? 10 : d.min_qty;
  const pic = parsePic(d.pic);
  check(number(d.qty), "Jumlah stok tidak valid.");
  check(number(minQty), "Batas stok minimum tidak valid.");
  const version = parseOptionalVersion(d.version);
  await assertUniqueName(c, "stock", name, id, "Nama barang stok");
  const r =
    version === null
      ? await c.query(
          "UPDATE stock SET name=$1,qty=$2,min_qty=$3,pic=$4,version=version+1 WHERE id=$5 RETURNING *",
          [name, d.qty, minQty, JSON.stringify(pic), id],
        )
      : await c.query(
          "UPDATE stock SET name=$1,qty=$2,min_qty=$3,pic=$4,version=version+1 WHERE id=$5 AND version=$6 RETURNING *",
          [name, d.qty, minQty, JSON.stringify(pic), id, version],
        );
  return assertChanged(c, "stock", id, r, version !== null);
}

async function deleteStock(c, id, rawVersion) {
  const version = parseOptionalVersion(rawVersion);
  const r =
    version === null
      ? await c.query("DELETE FROM stock WHERE id=$1 RETURNING id", [id])
      : await c.query(
          "DELETE FROM stock WHERE id=$1 AND version=$2 RETURNING id",
          [id, version],
        );
  const row = await assertChanged(c, "stock", id, r, version !== null);
  return { ok: true, id: row.id };
}

async function listRestocks(c, { after = 0, status = "" } = {}) {
  const clauses = ["id>$1"];
  const params = [after];
  if (["selesai", "dibatalkan"].includes(status)) {
    params.push(status);
    clauses.push(`status=$${params.length}`);
  }
  return (
    await c.query(
      `SELECT id,stock_id,stock_name,qty,note,status,cancel_reason,(extract(epoch FROM created_at)*1000)::float8 AS t,(extract(epoch FROM canceled_at)*1000)::float8 AS canceled_t FROM restocks WHERE ${clauses.join(" AND ")} ORDER BY id LIMIT 200`,
      params,
    )
  ).rows;
}

async function createRestock(c, d) {
  const stockId = parseId(d.stock_id);
  const qty = d.qty;
  const note = parseNote(d.note);
  const ref = parseRef(d.ref);
  check(number(qty, 999999) && qty > 0, "Jumlah restock harus minimal 1.");
  const existing = await c.query(
    "SELECT id,stock_id,stock_name,qty,note,status,cancel_reason,(extract(epoch FROM created_at)*1000)::float8 AS t FROM restocks WHERE ref=$1",
    [ref],
  );
  if (existing.rowCount) return { created: false, row: existing.rows[0] };
  const stockRow = (
    await c.query(
      "SELECT id,name,qty FROM stock WHERE id=$1 FOR UPDATE",
      [stockId],
    )
  ).rows[0];
  check(stockRow, "Barang stok tidak ditemukan.", 404);
  check(stockRow.qty + qty <= 999999999, "Total stok melebihi batas.");
  await c.query(
    "UPDATE stock SET qty=qty+$1,version=version+1 WHERE id=$2",
    [qty, stockId],
  );
  const r = await c.query(
    "INSERT INTO restocks(ref,stock_id,stock_name,qty,note) VALUES($1,$2,$3,$4,$5) RETURNING id,stock_id,stock_name,qty,note,status,cancel_reason,(extract(epoch FROM created_at)*1000)::float8 AS t",
    [ref, stockId, stockRow.name, qty, note],
  );
  return { created: true, row: r.rows[0] };
}

async function cancelRestock(c, id, d = {}) {
  const reason = parseNote(d.reason ?? d.cancel_reason);
  const row = (
    await c.query("SELECT * FROM restocks WHERE id=$1 FOR UPDATE", [id])
  ).rows[0];
  check(row, notFound, 404);
  check(row.status === "selesai", "Restock sudah dibatalkan.", 409);
  if (row.stock_id) {
    const stockRow = (
      await c.query("SELECT id,qty FROM stock WHERE id=$1 FOR UPDATE", [
        row.stock_id,
      ])
    ).rows[0];
    if (stockRow) {
      check(
        stockRow.qty >= row.qty,
        "Stok saat ini tidak cukup untuk membatalkan restock.",
        409,
      );
      await c.query(
        "UPDATE stock SET qty=qty-$1,version=version+1 WHERE id=$2",
        [row.qty, row.stock_id],
      );
    }
  }
  const updated = (
    await c.query(
      "UPDATE restocks SET status='dibatalkan',cancel_reason=$1,canceled_at=now() WHERE id=$2 RETURNING id,stock_id,stock_name,qty,note,status,cancel_reason,(extract(epoch FROM created_at)*1000)::float8 AS t,(extract(epoch FROM canceled_at)*1000)::float8 AS canceled_t",
      [reason, id],
    )
  ).rows[0];
  return updated;
}

async function deleteRestock(c, id) {
  const row = (
    await c.query("SELECT * FROM restocks WHERE id=$1 FOR UPDATE", [id])
  ).rows[0];
  check(row, notFound, 404);
  if (row.status === "selesai" && row.stock_id) {
    const stockRow = (
      await c.query("SELECT id,qty FROM stock WHERE id=$1 FOR UPDATE", [
        row.stock_id,
      ])
    ).rows[0];
    if (stockRow) {
      check(
        stockRow.qty >= row.qty,
        "Stok saat ini tidak cukup untuk menghapus riwayat restock aktif.",
        409,
      );
      await c.query(
        "UPDATE stock SET qty=qty-$1,version=version+1 WHERE id=$2",
        [row.qty, row.stock_id],
      );
    }
  }
  await c.query("DELETE FROM restocks WHERE id=$1", [id]);
  return { ok: true, id };
}

async function listExpenses(c, after = 0) {
  return (
    await c.query(
      "SELECT id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t FROM expenses WHERE id>$1 ORDER BY id LIMIT 500",
      [after],
    )
  ).rows;
}

async function getExpense(c, id) {
  const row = (
    await c.query(
      "SELECT id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t FROM expenses WHERE id=$1",
      [id],
    )
  ).rows[0];
  check(row, notFound, 404);
  return row;
}

async function createExpense(c, d) {
  const name = parseName(d.name, "Keterangan pengeluaran");
  const ref = parseRef(d.ref);
  check(number(d.total), "Jumlah pengeluaran tidak valid.");
  return (
    await c.query(
      "INSERT INTO expenses(name,total,ref) VALUES($1,$2,$3) ON CONFLICT(ref) DO UPDATE SET ref=excluded.ref RETURNING id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t",
      [name, d.total, ref],
    )
  ).rows[0];
}

async function updateExpense(c, id, d) {
  const name = parseName(d.name, "Keterangan pengeluaran");
  check(number(d.total), "Jumlah pengeluaran tidak valid.");
  const r = await c.query(
    "UPDATE expenses SET name=$1,total=$2 WHERE id=$3 RETURNING id,name,total,(extract(epoch FROM created_at)*1000)::float8 AS t",
    [name, d.total, id],
  );
  return assertChanged(c, "expenses", id, r, false);
}

async function deleteExpense(c, id) {
  const r = await c.query("DELETE FROM expenses WHERE id=$1 RETURNING id", [
    id,
  ]);
  const row = await assertChanged(c, "expenses", id, r, false);
  return { ok: true, id: row.id };
}

async function listSales(c, { after = 0, state = "", q = "" } = {}) {
  const clauses = ["id>$1"];
  const params = [after];
  if (state !== "" && state !== undefined && /^\d$/.test(String(state))) {
    const s = Number(state);
    check(number(s, 4), "Filter status tidak valid.");
    params.push(s);
    clauses.push(`state=$${params.length}`);
  }
  if (q && typeof q === "string" && q.trim()) {
    params.push(`%${q.trim()}%`);
    clauses.push(`name ILIKE $${params.length}`);
  }
  return (
    await c.query(
      `SELECT id,name,method,state,items,total::float8,cancel_reason,(extract(epoch FROM created_at)*1000)::float8 AS t,(extract(epoch FROM canceled_at)*1000)::float8 AS canceled_t FROM sales WHERE ${clauses.join(" AND ")} ORDER BY id LIMIT 50`,
      params,
    )
  ).rows;
}

async function getSale(c, id) {
  const row = (
    await c.query(
      "SELECT id,name,method,state,items,total::float8,cancel_reason,(extract(epoch FROM created_at)*1000)::float8 AS t,(extract(epoch FROM canceled_at)*1000)::float8 AS canceled_t FROM sales WHERE id=$1",
      [id],
    )
  ).rows[0];
  check(row, notFound, 404);
  return row;
}

async function createSale(c, d) {
  const name = parseName(d.name, "Nama pelanggan");
  const ref = parseRef(d.ref);
  const state = d.state === undefined ? 3 : d.state;
  check(
    [0, 3].includes(state) && ["QRIS", "Tunai", "Transfer"].includes(d.method),
  );
  check(
    Array.isArray(d.items) && d.items.length > 0 && d.items.length <= 100,
    "Pilih 1 hingga 100 jenis produk.",
  );
  const existing = await c.query("SELECT id FROM sales WHERE ref=$1", [ref]);
  if (existing.rowCount) return { created: false, row: existing.rows[0] };
  const ids = d.items.map((p) => p?.id);
  check(ids.every((n) => number(n)) && new Set(ids).size === ids.length);
  const { rows } = await c.query(
    "SELECT id, name, price, version, stock_id FROM products WHERE id=ANY($1::int[]) FOR SHARE",
    [ids],
  );
  let total = 0;
  const stockNeeds = new Map();
  const items = d.items.map(({ id, q, version }) => {
    const p = rows.find((x) => x.id === id);
    check(
      p && (version === undefined || p.version === version),
      "Produk berubah. Muat ulang dan cek harga terbaru.",
      409,
    );
    check(number(q, 999999) && q > 0);
    total += p.price * q;
    if (p.stock_id) {
      stockNeeds.set(p.stock_id, (stockNeeds.get(p.stock_id) || 0) + q);
    }
    return { id, name: p.name, price: p.price, q, stock_id: p.stock_id || null };
  });
  check(
    Number.isSafeInteger(total) && (d.total === undefined || d.total === total),
    "Periksa total transaksi.",
  );
  if (stockNeeds.size) {
    const stockIds = [...stockNeeds.keys()].sort((a, b) => a - b);
    const { rows: stockRows } = await c.query(
      "SELECT id,name,qty FROM stock WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE",
      [stockIds],
    );
    for (const [sid, need] of stockNeeds.entries()) {
      const s = stockRows.find((x) => x.id === sid);
      if (!s) continue;
      check(
        s.qty >= need,
        `Stok ${s.name} tidak cukup (tersisa ${s.qty}, butuh ${need}).`,
        400,
      );
      await c.query(
        "UPDATE stock SET qty=qty-$1,version=version+1 WHERE id=$2",
        [need, sid],
      );
    }
  }
  const r = await c.query(
    "INSERT INTO sales(name,method,state,total,items,ref) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(ref) DO UPDATE SET ref=excluded.ref RETURNING id",
    [name, d.method, state, total, JSON.stringify(items), ref],
  );
  return { created: true, row: r.rows[0] };
}

async function restoreSaleStock(c, items) {
  if (!Array.isArray(items)) return;
  const restore = new Map();
  for (const item of items) {
    if (item?.stock_id && number(item.q, 999999) && item.q > 0) {
      restore.set(item.stock_id, (restore.get(item.stock_id) || 0) + item.q);
    }
  }
  for (const [sid, qty] of restore.entries()) {
    await c.query(
      "UPDATE stock SET qty=qty+$1,version=version+1 WHERE id=$2",
      [qty, sid],
    );
  }
}

async function updateSaleStatus(c, id, d) {
  check(number(d.state, 3), "Status pesanan tidak valid.");
  const version = parseOptionalVersion(d.version, 2);
  const r =
    version === null
      ? await c.query(
          "UPDATE sales SET state=$1 WHERE id=$2 AND state<>4 RETURNING id,state",
          [d.state, id],
        )
      : await c.query(
          "UPDATE sales SET state=$1 WHERE id=$2 AND state=$3 RETURNING id,state",
          [d.state, id, version],
        );
  return assertChanged(c, "sales", id, r, version !== null);
}

async function cancelSale(c, id, d = {}) {
  const reason = parseNote(d.reason ?? d.cancel_reason);
  const row = (
    await c.query("SELECT id,state,items FROM sales WHERE id=$1 FOR UPDATE", [
      id,
    ])
  ).rows[0];
  check(row, notFound, 404);
  check(row.state !== 4, "Transaksi sudah dibatalkan.", 409);
  await restoreSaleStock(c, row.items);
  return (
    await c.query(
      "UPDATE sales SET state=4,cancel_reason=$1,canceled_at=now() WHERE id=$2 RETURNING id,state,cancel_reason,(extract(epoch FROM canceled_at)*1000)::float8 AS canceled_t",
      [reason, id],
    )
  ).rows[0];
}

async function deleteSale(c, id) {
  const row = (
    await c.query("SELECT id,state,items FROM sales WHERE id=$1 FOR UPDATE", [
      id,
    ])
  ).rows[0];
  check(row, notFound, 404);
  if (row.state !== 4) await restoreSaleStock(c, row.items);
  await c.query("DELETE FROM sales WHERE id=$1", [id]);
  return { ok: true, id };
}

async function getReports(c) {
  const inv = await c.query(`
      SELECT
        (SELECT count(*)::int FROM products) AS total_products,
        (SELECT count(DISTINCT category)::int FROM products) AS total_categories,
        count(*)::int AS total_stock_items,
        coalesce(sum(qty),0)::float8 AS total_stock_units,
        count(*) FILTER (WHERE qty=0)::int AS out_of_stock,
        count(*) FILTER (WHERE qty>0 AND qty<=min_qty)::int AS low_stock
      FROM stock
    `);
  const sales = await c.query(`
      SELECT
        count(*) FILTER (WHERE state<>4)::int AS active_sales,
        count(*) FILTER (WHERE state=4)::int AS canceled_sales,
        coalesce(sum(total) FILTER (WHERE state<>4),0)::float8 AS total_revenue,
        coalesce((
          SELECT sum((item->>'q')::bigint)
          FROM sales s, jsonb_array_elements(s.items) item
          WHERE s.state<>4
        ),0)::float8 AS total_units_sold
      FROM sales
    `);
  const exp = await c.query(
    "SELECT coalesce(sum(total),0)::float8 AS total_expenses FROM expenses",
  );
  const inventory = inv.rows[0];
  const s = sales.rows[0];
  const totalExpenses = exp.rows[0].total_expenses;
  return {
    inventory,
    sales: {
      ...s,
      total_expenses: totalExpenses,
      net_cashflow: s.total_revenue - totalExpenses,
    },
  };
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
  listRestocks,
  createRestock,
  cancelRestock,
  deleteRestock,
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
  listSales,
  getSale,
  createSale,
  updateSaleStatus,
  cancelSale,
  deleteSale,
  getReports,
};
