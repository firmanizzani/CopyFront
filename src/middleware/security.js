const express = require("express");
const { createHash } = require("node:crypto");
const { check, withClient } = require("../../database/db");

const hash = (s) => createHash("sha256").update(s).digest();
const sessionKey = (t) =>
  hash(t + ":" + process.env.ADMIN_PASSWORD).toString("hex");

const jsonBody = express.json({ limit: "256kb" });

const CSP =
  "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

function securityHeaders(req, res, next) {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": CSP,
  });
  next();
}

function isSameHost(req) {
  const origin = req.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.get("host");
  } catch {
    return false;
  }
}

function requireSameOrigin(req, res, next) {
  if (req.get("x-copyfront") !== "1" || !isSameHost(req))
    return res.status(403).json({ error: "Permintaan ditolak." });
  next();
}

function requireJson(req, res, next) {
  if (
    !req.is("application/json") ||
    req.get("x-copyfront") !== "1" ||
    !isSameHost(req)
  )
    return res.status(403).json({ error: "Permintaan ditolak." });
  next();
}

function requireJsonObject(req, res, next) {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
    return res.status(400).json({ error: "Data tidak valid." });
  next();
}

const jsonPayload = [requireJson, jsonBody, requireJsonObject];

function getSessionToken(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)cf_session=([a-f0-9]{64})/)?.[1];
}

function setSessionCookie(req, res, value, ageSeconds) {
  res.cookie("cf_session", value, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: ageSeconds * 1000,
    secure:
      Boolean(process.env.VERCEL) ||
      req.secure ||
      req.get("x-forwarded-proto") === "https",
  });
}

async function requireAuth(req, res, next) {
  const token = getSessionToken(req);
  await withClient(async (c) => {
    check(
      token &&
        (
          await c.query(
            "SELECT 1 FROM cf_sessions WHERE token_hash=$1 AND expires>now()",
            [sessionKey(token)],
          )
        ).rowCount,
      "Silakan masuk kembali.",
      401,
    );
  });
  req.sessionToken = token;
  next();
}

function methodNotAllowed(methods) {
  return (req, res) =>
    res
      .set("Allow", methods)
      .status(405)
      .json({ error: "Metode tidak tersedia." });
}

module.exports = {
  hash,
  sessionKey,
  securityHeaders,
  requireSameOrigin,
  requireJson,
  requireJsonObject,
  jsonPayload,
  getSessionToken,
  setSessionCookie,
  requireAuth,
  methodNotAllowed,
};
