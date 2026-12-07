const sessions = new Map();
const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;

function issueToken() {
  const token = require("node:crypto").randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + SESSION_LIFETIME_MS);
  return token;
}

function revokeToken(token) {
  sessions.delete(token);
}

function requireAdmin(req, res, next) {
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const expiresAt = sessions.get(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    sessions.delete(token);
    return res.status(401).json({ error: "Administrator sign-in required." });
  }
  req.adminToken = token;
  next();
}

module.exports = { issueToken, revokeToken, requireAdmin };
