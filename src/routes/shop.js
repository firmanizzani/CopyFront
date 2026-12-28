const express = require("express");
const { withClient, getShop, updateShop } = require("../../database/store");
const {
  jsonPayload,
  requireAuth,
  methodNotAllowed,
} = require("../middleware/security");

const router = express.Router();

router
  .route("/")
  .get(requireAuth, async (req, res) => {
    const shop = await withClient((c) => getShop(c));
    return res.json(shop);
  })
  .put(...jsonPayload, requireAuth, async (req, res) => {
    const shop = await withClient((c) => updateShop(c, req.body), { tx: true });
    return res.json(shop);
  })
  .all(methodNotAllowed("GET, PUT"));

module.exports = router;
