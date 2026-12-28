const express = require("express");
const path = require("node:path");
const { withClient } = require("../database/db");
const { securityHeaders, methodNotAllowed } = require("./middleware/security");
const authRouter = require("./routes/auth");
const shopRouter = require("./routes/shop");
const productsRouter = require("./routes/products");
const stockRouter = require("./routes/stock");
const restocksRouter = require("./routes/restocks");
const expensesRouter = require("./routes/expenses");
const salesRouter = require("./routes/sales");
const reportsRouter = require("./routes/reports");

const app = express();
app.disable("x-powered-by");
app.use(securityHeaders);

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

app
  .route("/api/health")
  .get(async (req, res) => {
    let database = "terputus";
    try {
      await withClient((c) => c.query("SELECT 1"));
      database = "terhubung";
    } catch {
      database = "terputus";
    }
    return res.status(database === "terhubung" ? 200 : 503).json({
      ok: database === "terhubung",
      database,
    });
  })
  .all(methodNotAllowed("GET"));

app.use("/api/auth", authRouter);
app.use("/api/shop", shopRouter);
app.use("/api/products", productsRouter);
app.use("/api/stock", stockRouter);
app.use("/api/restocks", restocksRouter);
app.use("/api/expenses", expensesRouter);
app.use("/api/sales", salesRouter);
app.use("/api/reports", reportsRouter);

// Vercel serves public/ through its CDN. The standalone Express server serves it locally.
if (!process.env.VERCEL) {
  app.get("/toko.html", (req, res) => res.redirect(302, "/pages/toko.html"));
  app.use(express.static(path.join(__dirname, "../public")));
}

app.use((req, res) =>
  res.status(404).json({ error: "Alamat tidak ditemukan." }),
);

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.httpStatus)
    return res.status(err.httpStatus).json({ error: err.message });
  if (err.status === 413)
    return res.status(413).json({ error: "Data terlalu besar." });
  if (err.status >= 400 && err.status < 500)
    return res
      .status(err.status)
      .json({ error: "Format permintaan tidak valid." });
  console.error("CopyFront", err.code || "server error");
  return res
    .status(500)
    .json({ error: "Periksa koneksi Neon dan jalankan database/schema.sql." });
});

module.exports = app;
