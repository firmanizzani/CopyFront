const express = require("express");
const {
  withClient,
  parseId,
  parseAfter,
  listRestocks,
  createRestock,
  cancelRestock,
  deleteRestock,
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
      listRestocks(c, {
        after,
        status: typeof req.query.status === "string" ? req.query.status : "",
      }),
    );
    return res.json(items);
  })
  .post(...jsonPayload, requireAuth, async (req, res) => {
    const { created, row } = await withClient(
      (c) => createRestock(c, req.body),
      { tx: true },
    );
    return res.status(created ? 201 : 200).json(row);
  })
  .all(methodNotAllowed("GET, POST"));

router
  .route("/:id/cancel")
  .patch(...jsonPayload, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const item = await withClient((c) => cancelRestock(c, id, req.body), {
      tx: true,
    });
    return res.json(item);
  })
  .all(methodNotAllowed("PATCH"));

router
  .route("/:id")
  .delete(requireSameOrigin, requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    const result = await withClient((c) => deleteRestock(c, id), { tx: true });
    return res.json(result);
  })
  .all(methodNotAllowed("DELETE"));

module.exports = router;
