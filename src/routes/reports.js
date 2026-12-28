const express = require("express");
const { withClient, getReports } = require("../../database/store");
const { requireAuth, methodNotAllowed } = require("../middleware/security");

const router = express.Router();

router
  .route("/")
  .get(requireAuth, async (req, res) => {
    const data = await withClient((c) => getReports(c));
    return res.json(data);
  })
  .all(methodNotAllowed("GET"));

module.exports = router;
