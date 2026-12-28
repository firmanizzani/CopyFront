const express = require("express");
const {
  withClient,
  parseId,
  parseAfter,
  listSales,
  getSale,
  createSale,
  updateSaleStatus,
  cancelSale,
  deleteSale,
} = require("../../database/store");
const {
  jsonPayload,
  requireSameOrigin,
  requireAuth,
  methodNotAllowed,
} = require("../middleware/security");

const router = express.Router();

router
  .route("/")
  .get(requireAuth, async (req, res) => {
    const after = parseAfter(req.query.after);
    const items = await withClient((c) =>
      listSales(c, {
        after,
        state: typeof req.query.state === "string" ? req.query.state : "",
        q: typeof req.query.q === "string" ? req.query.q : "",
      }),
    );
    return res.json(items);
  })
  .post(...jsonPayload, requireAuth, async (req, res) => {
    const { created, row } = await withClient((c) => createSale(c, req.body), {
      tx: true,
    });
    return res.status(created ? 201 : 200).json(row);
  })
  .all(methodNotAllowed("GET, POST"));

router
  .route("/:id/cancel")
  .patch(...jsonPayload, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => cancelSale(c, id, req.body), {
      tx: true,
    });
    return res.json(item);
  })
  .all(methodNotAllowed("PATCH"));

router
  .route("/:id")
  .get(requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => getSale(c, id));
    return res.json(item);
  })
  .patch(...jsonPayload, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => updateSaleStatus(c, id, req.body), {
      tx: true,
    });
    return res.json(item);
  })
  .put(...jsonPayload, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => updateSaleStatus(c, id, req.body), {
      tx: true,
    });
    return res.json(item);
  })
  .delete(requireSameOrigin, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const result = await withClient((c) => deleteSale(c, id), { tx: true });
    return res.json(result);
  })
  .all(methodNotAllowed("GET, PATCH, PUT, DELETE"));

module.exports = router;
