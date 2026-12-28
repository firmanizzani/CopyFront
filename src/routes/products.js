const express = require("express");
const {
  withClient,
  parseId,
  parseAfter,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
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
      listProducts(c, {
        after,
        q: typeof req.query.q === "string" ? req.query.q : "",
        category:
          typeof req.query.category === "string" ? req.query.category : "",
      }),
    );
    return res.json(items);
  })
  .post(...jsonPayload, requireAuth, async (req, res) => {
    const item = await withClient((c) => createProduct(c, req.body), {
      tx: true,
    });
    return res.status(201).json(item);
  })
  .all(methodNotAllowed("GET, POST"));

router
  .route("/:id")
  .get(requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => getProduct(c, id));
    return res.json(item);
  })
  .put(...jsonPayload, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => updateProduct(c, id, req.body), {
      tx: true,
    });
    return res.json(item);
  })
  .delete(requireSameOrigin, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const result = await withClient(
      (c) => deleteProduct(c, id, req.query.version),
      { tx: true },
    );
    return res.json(result);
  })
  .all(methodNotAllowed("GET, PUT, DELETE"));

module.exports = router;
