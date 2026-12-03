require('dotenv-defaults').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const mongo = require('./mongo');

const BUILD_DIR = path.join(__dirname, 'frontend/build');

const createApp = () => {
  const app = express();
  app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
        frameSrc: ['https://accounts.google.com'],
        connectSrc: ["'self'", 'https://accounts.google.com', 'https://www.googleapis.com'],
        // Google Books serves thumbnails over plain http.
        imgSrc: ["'self'", 'data:', 'https:', 'http://books.google.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
      },
    },
    // The Google sign-in popup needs to post its result back to this window.
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  }));

  const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean);
  if (origins.length) app.use(cors({ origin: origins }));

  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).send({ status: dbUp ? 'ok' : 'db-down' });
  });

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_PER_MIN || 120),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });
  app.use('/api', limiter, require('./routes/api'));
  app.use('/db', limiter, require('./routes/db'));

  app.use(express.static(BUILD_DIR));
  app.get('/term-of-use', (req, res) => res.sendFile(path.join(__dirname, 'term-of-use.html')));
  app.get('/privacy-policy', (req, res) => res.sendFile(path.join(__dirname, 'privacy-policy.html')));
  app.get('*', (req, res) => res.sendFile('index.html', { root: BUILD_DIR }));

  return app;
};

if (require.main === module) {
  const missing = ['MONGO_URL', 'GOOGLE_CLIENT_ID'].filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
  mongo.connect();
  const port = process.env.PORT || 8080;
  createApp().listen(port, () => console.log(`Server listening at ${port}`));
}

module.exports = { createApp };
