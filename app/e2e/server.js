// Boots the real Express app against an in-memory MongoDB and the fake Google.
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createFakeGoogle, CLIENT_ID } = require('./fakeGoogle');

const APP_PORT = Number(process.env.E2E_PORT || 9090);
const GOOGLE_PORT = APP_PORT + 1;

(async () => {
  await new Promise((r) => createFakeGoogle().listen(GOOGLE_PORT, r));
  Object.assign(process.env, {
    GOOGLE_CLIENT_ID: CLIENT_ID,
    GOOGLE_OAUTH_BASE: `http://127.0.0.1:${GOOGLE_PORT}`,
    GOOGLE_BOOKS_BASE: `http://127.0.0.1:${GOOGLE_PORT}`,
    RATE_LIMIT_PER_MIN: '10000',
  });
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const { createApp } = require('../index');
  const { UserModel } = require('../routes/db');
  const app = createApp();
  // Test-only reset hook; this file is never loaded in production.
  app.post('/__e2e/reset', async (req, res) => {
    await UserModel.deleteMany({});
    await fetch(`http://127.0.0.1:${GOOGLE_PORT}/__reset`, { method: 'POST' });
    res.sendStatus(204);
  });
  app.listen(APP_PORT, () => console.log(`e2e server on ${APP_PORT}`));
})();
