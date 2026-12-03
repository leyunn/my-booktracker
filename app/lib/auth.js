const axios = require('axios');

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();

const verifyToken = async (token) => {
  const hit = cache.get(token);
  if (hit && hit.expiresAt > Date.now()) return hit.email;

  const { data } = await axios.get(`${process.env.GOOGLE_OAUTH_BASE || 'https://oauth2.googleapis.com'}/tokeninfo`, {
    params: { access_token: token },
  });
  // Without the audience check, a token minted for any other Google app would be accepted.
  if (data.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error('wrong audience');
  if (!data.email || data.email_verified === 'false') throw new Error('no verified email');

  const ttl = Math.min(CACHE_TTL_MS, Number(data.expires_in) * 1000 || 0);
  cache.set(token, { email: data.email, expiresAt: Date.now() + ttl });
  return data.email;
};

const requireAuth = async (req, res, next) => {
  const match = /^Bearer (.+)$/.exec(req.get('Authorization') || '');
  if (!match) return res.status(401).send('Missing access token');
  try {
    req.token = match[1];
    req.email = await verifyToken(req.token);
    next();
  } catch (err) {
    res.status(401).send('Invalid access token');
  }
};

const clearAuthCache = () => cache.clear();

module.exports = { requireAuth, clearAuthCache };
