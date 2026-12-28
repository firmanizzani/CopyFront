const express = require("express");
const { randomBytes, timingSafeEqual } = require("node:crypto");
const { check, withClient } = require("../../database/db");
const {
  hash,
  sessionKey,
  jsonPayload,
  requireSameOrigin,
  requireAuth,
  setSessionCookie,
  methodNotAllowed,
} = require("../middleware/security");

const router = express.Router();

router
  .route("/login")
  .post(...jsonPayload, async (req, res) => {
    const token = await withClient(async (c) => {
      const client = hash(
        (process.env.VERCEL && req.headers["x-vercel-forwarded-for"]) ||
          req.socket?.remoteAddress ||
          "local",
      ).toString("hex");
      await c.query("DELETE FROM cf_attempts WHERE expires<=now()");
      const tries = await c.query(
        "INSERT INTO cf_attempts VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(client) DO UPDATE SET attempts=cf_attempts.attempts+1 RETURNING attempts",
        [client],
      );
      check(
        tries.rows[0].attempts <= 10,
        "Terlalu banyak percobaan. Coba lagi dalam 10 menit.",
        429,
      );
      check(
        typeof req.body.password === "string" &&
          timingSafeEqual(
            hash(req.body.password),
            hash(process.env.ADMIN_PASSWORD),
          ),
        "Kata sandi salah.",
        401,
      );
      await c.query("DELETE FROM cf_attempts WHERE client=$1", [client]);
      await c.query("DELETE FROM cf_sessions WHERE expires<=now()");
      const t = randomBytes(32).toString("hex");
      await c.query(
        "INSERT INTO cf_sessions VALUES ($1,now()+interval '8 hours')",
        [sessionKey(t)],
      );
      return t;
    });
    setSessionCookie(req, res, token, 28800);
    return res.json({ ok: true });
  })
  .all(methodNotAllowed("POST"));

router
  .route("/logout")
  .post(requireSameOrigin, requireAuth, async (req, res) => {
    await withClient((c) =>
      c.query("DELETE FROM cf_sessions WHERE token_hash=$1", [
        sessionKey(req.sessionToken),
      ]),
    );
    setSessionCookie(req, res, "", 0);
    return res.json({ ok: true });
  })
  .all(methodNotAllowed("POST"));

module.exports = router;
