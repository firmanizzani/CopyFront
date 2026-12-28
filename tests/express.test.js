const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const store = require("../database/store");

let server, base;

before(async () => {
  delete process.env.DATABASE_URL;
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});

after(() => server.close());

const send = (pathname, method, body, extra = {}) =>
  fetch(base + pathname, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      "X-CopyFront": "1",
      ...extra,
    },
    ...(body !== undefined ? { body } : {}),
  });

test("Express exposes only the public frontend with security headers", async () => {
  const r = await fetch(base + "/");
  assert.match(await r.text(), /CopyFront/);
  assert.equal(r.headers.get("x-powered-by"), null);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.equal(r.headers.get("referrer-policy"), "no-referrer");
  assert.match(r.headers.get("content-security-policy"), /default-src 'self'/);
  assert.equal((await fetch(base + "/database/schema.sql")).status, 404);
  assert.equal((await fetch(base + "/src/app.js")).status, 404);
});

test("Health check reports database status and REST endpoints fail closed without DB", async () => {
  const health = await fetch(base + "/api/health");
  assert.equal(health.status, 503);
  assert.deepEqual(await health.json(), { ok: false, database: "terputus" });

  for (const pathname of [
    "/api/shop",
    "/api/products",
    "/api/stock",
    "/api/stock/low",
    "/api/restocks",
    "/api/expenses",
    "/api/sales",
    "/api/reports",
  ]) {
    const r = await fetch(base + pathname);
    assert.equal(r.status, 503, pathname);
    assert.match(r.headers.get("cache-control"), /no-store/);
  }
  assert.equal((await send("/api/products/1", "DELETE")).status, 503);
  assert.equal((await send("/api/stock/1", "DELETE")).status, 503);
  assert.equal((await send("/api/restocks/1", "DELETE")).status, 503);
  assert.equal((await send("/api/restocks/1/cancel", "PATCH", "{}")).status, 503);
  assert.equal((await send("/api/expenses/1", "DELETE")).status, 503);
  assert.equal((await send("/api/sales/1", "DELETE")).status, 503);
  assert.equal((await send("/api/sales/1/cancel", "PATCH", "{}")).status, 503);
});

test("Enforces REST HTTP methods with 405 and Allow headers", async () => {
  const cases = [
    ["/api/health", "POST", "GET"],
    ["/api/products", "DELETE", "GET, POST"],
    ["/api/products/1", "POST", "GET, PUT, DELETE"],
    ["/api/stock", "PUT", "GET, POST"],
    ["/api/stock/low", "POST", "GET"],
    ["/api/stock/1", "PATCH", "GET, PUT, DELETE"],
    ["/api/restocks", "DELETE", "GET, POST"],
    ["/api/restocks/1/cancel", "POST", "PATCH"],
    ["/api/restocks/1", "GET", "DELETE"],
    ["/api/expenses", "DELETE", "GET, POST"],
    ["/api/expenses/1", "POST", "GET, PUT, DELETE"],
    ["/api/sales", "DELETE", "GET, POST"],
    ["/api/sales/1/cancel", "POST", "PATCH"],
    ["/api/sales/1", "POST", "GET, PATCH, PUT, DELETE"],
    ["/api/reports", "POST", "GET"],
    ["/api/shop", "DELETE", "GET, PUT"],
    ["/api/auth/login", "GET", "POST"],
    ["/api/auth/logout", "GET", "POST"],
  ];
  for (const [pathname, method, allow] of cases) {
    const r = await fetch(base + pathname, { method });
    assert.equal(r.status, 405, `${method} ${pathname}`);
    assert.equal(r.headers.get("allow"), allow, `${method} ${pathname}`);
  }
});

test("Rejects missing headers and cross-origin write requests", async () => {
  assert.equal(
    (await send("/api/products", "POST", "{}", { "X-CopyFront": "" })).status,
    403,
  );
  assert.equal(
    (await send("/api/products/1", "PUT", "{}", { Origin: "https://example.org" }))
      .status,
    403,
  );
  assert.equal(
    (await send("/api/products/1", "DELETE", undefined, { "X-CopyFront": "" }))
      .status,
    403,
  );
  assert.equal(
    (
      await send("/api/restocks/1/cancel", "PATCH", "{}", {
        Origin: "https://example.org",
      })
    ).status,
    403,
  );
});

test("Parses JSON, rejects arrays, and enforces a body limit before dispatch", async () => {
  assert.equal((await send("/api/products", "POST", "{")).status, 400);
  assert.equal((await send("/api/products", "POST", "[]")).status, 400);
  assert.equal(
    (
      await send(
        "/api/products",
        "POST",
        JSON.stringify({ pic: "a".repeat(270000) }),
      )
    ).status,
    413,
  );
  assert.equal((await send("/api/products", "POST", "{}")).status, 503);
  assert.equal((await send("/api/auth/login", "POST", "{}")).status, 503);
});

test("Public landing and shop pages are organized with working local assets", async () => {
  const landing = await (await fetch(base + "/")).text();
  assert.match(landing, /href="\/pages\/toko\.html"/);
  assert.match(landing, /class="model"/);
  assert.doesNotMatch(landing, /api\.js|app\.js|\/api\//);

  const shop = await (await fetch(base + "/pages/toko.html")).text();
  assert.match(shop, /\/css\/toko\.css/);
  assert.match(shop, /\/js\/api\.js/);
  assert.match(shop, /\/js\/app\.js/);

  const legacyRedirect = await fetch(base + "/toko.html", {
    redirect: "manual",
  });
  assert.equal(legacyRedirect.status, 302);
  assert.equal(legacyRedirect.headers.get("location"), "/pages/toko.html");

  const refs = [
    ...[...landing.matchAll(/(?:src|href)="(\/[^"#]+)"/g)].map((m) => m[1]),
    ...[...shop.matchAll(/(?:src|href)="(\/[^"#]+)"/g)].map((m) => m[1]),
    "/assets/images/Kasir-Navy.png",
    "/assets/images/printer.png",
    "/assets/images/items/fotokopi-a4.jpg",
    "/assets/images/items/print-hitam-putih.jpg",
    "/assets/images/items/print-warna.jpg",
    "/assets/images/items/scan-dokumen.jpg",
    "/assets/images/items/jilid-spiral.jpg",
    "/assets/images/items/laminating.jpg",
    "/assets/images/items/cetak-foto.jpg",
    "/assets/images/items/pulpen-hitam.jpg",
    "/assets/images/items/kertas-a4.jpg",
    "/assets/images/items/pensil-2b.jpg",
    "/assets/images/items/rautan-putar.jpg",
    "/assets/images/items/penghapus-putih.jpg",
    "/assets/images/items/buku-tulis.jpg",
    "/assets/images/items/gunting-kertas.jpg",
    "/assets/images/items/stabilo-kuning.jpg",
    "/assets/images/items/spidol-biru.jpg",
    "/assets/images/items/kertas-f4.jpg",
    "/assets/images/items/map-plastik.jpg",
    "/assets/images/items/stapler.jpg",
    "/assets/images/items/isi-staples.jpg",
    "/assets/images/items/lem-stick.jpg",
    "/assets/images/items/amplop-putih.jpg",
    "/assets/images/items/toner-printer.jpg",
    "/assets/fonts/font.woff2",
    "/assets/fonts/italic.ttf",
  ];
  for (const asset of new Set(refs)) {
    const r = await fetch(base + asset, { method: "HEAD" });
    assert.equal(r.status, 200, asset);
  }
});

test("Store CRUD, duplicate check, restock, and cancellation helpers work atomically", async () => {
  assert.equal(store.parseId("42"), 42);
  assert.throws(() => store.parseId("0"), { httpStatus: 400 });
  assert.throws(() => store.parseId("abc"), { httpStatus: 400 });

  const calls = [];
  const fake = (responses) => ({
    async query(sql, params) {
      calls.push({ sql, params });
      return responses.shift();
    },
  });

  const created = await store.createProduct(
    fake([
      { rowCount: 0, rows: [] },
      {
        rows: [
          {
            id: 10,
            name: "Print A3",
            category: "Layanan",
            price: 3000,
            pic: 1,
            stock_id: null,
            version: 1,
          },
        ],
      },
    ]),
    { name: " Print A3 ", category: "Layanan", price: 3000, pic: 1 },
  );
  assert.equal(created.id, 10);

  await assert.rejects(
    store.createProduct(fake([{ rowCount: 1, rows: [{}] }]), {
      name: "Print A3",
      price: 3000,
      pic: 1,
    }),
    { httpStatus: 409 },
  );

  const deleted = await store.deleteProduct(
    fake([{ rowCount: 1, rows: [{ id: 10 }] }]),
    10,
    "1",
  );
  assert.deepEqual(deleted, { ok: true, id: 10 });

  await assert.rejects(
    store.deleteProduct(
      fake([{ rowCount: 0, rows: [] }, { rowCount: 1 }]),
      10,
      "1",
    ),
    { httpStatus: 409 },
  );

  const restocked = await store.createRestock(
    fake([
      { rowCount: 0, rows: [] },
      { rows: [{ id: 2, name: "Kertas A4", qty: 5 }] },
      { rowCount: 1, rows: [] },
      {
        rows: [
          {
            id: 3,
            stock_id: 2,
            stock_name: "Kertas A4",
            qty: 10,
            note: "Supplier",
            status: "selesai",
            cancel_reason: "",
            t: 1,
          },
        ],
      },
    ]),
    { stock_id: 2, qty: 10, note: "Supplier" },
  );
  assert.equal(restocked.created, true);
  assert.equal(restocked.row.qty, 10);

  const canceledRestock = await store.cancelRestock(
    fake([
      { rows: [{ id: 3, stock_id: 2, qty: 10, status: "selesai" }] },
      { rows: [{ id: 2, qty: 15 }] },
      { rowCount: 1, rows: [] },
      { rows: [{ id: 3, status: "dibatalkan", cancel_reason: "Salah input" }] },
    ]),
    3,
    { reason: "Salah input" },
  );
  assert.equal(canceledRestock.status, "dibatalkan");

  const canceledSale = await store.cancelSale(
    fake([
      {
        rows: [
          {
            id: 7,
            state: 3,
            items: [{ id: 7, name: "Pulpen", price: 3500, q: 2, stock_id: 3 }],
          },
        ],
      },
      { rowCount: 1, rows: [] },
      { rows: [{ id: 7, state: 4, cancel_reason: "Batal beli" }] },
    ]),
    7,
    { reason: "Batal beli" },
  );
  assert.equal(canceledSale.state, 4);

  const updatedExpense = await store.updateExpense(
    fake([
      { rowCount: 1, rows: [{ id: 5, name: "Tinta", total: 50000, t: 1 }] },
    ]),
    5,
    { name: "Tinta", total: 50000 },
  );
  assert.equal(updatedExpense.total, 50000);

  const deletedExpense = await store.deleteExpense(
    fake([{ rowCount: 1, rows: [{ id: 5 }] }]),
    5,
  );
  assert.deepEqual(deletedExpense, { ok: true, id: 5 });

  const deletedSale = await store.deleteSale(
    fake([
      { rows: [{ id: 8, state: 3, items: [] }] },
      { rowCount: 1, rows: [] },
    ]),
    8,
  );
  assert.deepEqual(deletedSale, { ok: true, id: 8 });

  assert.ok(calls.some((c) => c.sql.includes("UPDATE stock SET qty=qty+$1")));
  assert.ok(calls.some((c) => c.sql.includes("UPDATE stock SET qty=qty-$1")));
});
