const express = require("express");
const {
  withClient,
  parseId,
  listStock,
  getStock,
  createStock,
  updateStock,
  deleteStock,
} = require("../../database/store");
const {
  jsonPayload,
  requireSameOrigin,
  requireAuth,
  methodNotAllowed,
} = require("../middleware/security");

const router = express.Router();

router
  .route("/low")
  .get(requireAuth, async (req, res) => {
    const items = await withClient((c) => listStock(c, { status: "alert" }));
    return res.json(items);
  })
  .all(methodNotAllowed("GET"));

router
  .route("/")
  .get(requireAuth, async (req, res) => {
    const items = await withClient((c) =>
      listStock(c, {
        status: typeof req.query.status === "string" ? req.query.status : "",
        q: typeof req.query.q === "string" ? req.query.q : "",
      }),
    );
    return res.json(items);
  })
  .post(...jsonPayload, requireAuth, async (req, res) => {
    const item = await withClient((c) => createStock(c, req.body), {
      tx: true,
    });
    return res.status(201).json(item);
  })
  .all(methodNotAllowed("GET, POST"));

router
  .route("/:id")
  .get(requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => getStock(c, id));
    return res.json(item);
  })
  .put(...jsonPayload, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => updateStock(c, id, req.body), {
      tx: true,
    });
    return res.json(item);
  })
  .delete(requireSameOrigin, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const result = await withClient(
      (c) => deleteStock(c, id, req.query.version),
      { tx: true },
    );
    return res.json(result);
  })
  .all(methodNotAllowed("GET, PUT, DELETE"));

module.exports = router;
