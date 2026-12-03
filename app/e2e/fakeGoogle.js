// Stands in for Google's tokeninfo and Books APIs so e2e runs are deterministic and offline.
const express = require('express');

const CLIENT_ID = 'e2e-client';
const USERS = {
  'token-ann': { email: 'ann@example.com', name: 'Ann Reader' },
  'token-bob': { email: 'bob@example.com', name: 'Bob Reader' },
};
const SHELF_TITLES = {
  0: 'Favorites', 1: 'Purchased', 2: 'To read', 3: 'Reading now', 4: 'Have read',
  5: 'Reviewed', 6: 'Recently viewed', 7: 'My Google eBooks', 8: 'Books for you', 9: 'Browsing history',
};

const volume = (id, title, author, pageCount) => ({
  id,
  volumeInfo: {
    title,
    authors: [author],
    publishedDate: '2001-01-01',
    description: `${title} description`,
    pageCount,
    previewLink: `https://books.example/${id}`,
    imageLinks: {
      smallThumbnail: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==',
      thumbnail: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==',
    },
  },
});
const CATALOG = [
  volume('dune1', 'Dune', 'Frank Herbert', 412),
  volume('dune2', 'Dune Messiah', 'Frank Herbert', 256),
  volume('found1', 'Foundation', 'Isaac Asimov', 255),
  volume('hobbit1', 'The Hobbit', 'J. R. R. Tolkien', 310),
];

let shelves = {};
const reset = () => {
  shelves = {};
  Object.keys(USERS).forEach((t) => {
    shelves[t] = {};
    Object.keys(SHELF_TITLES).forEach((id) => { shelves[t][id] = []; });
  });
};
reset();

const userOf = (req) => {
  const token = (req.get('Authorization') || '').replace('Bearer ', '');
  return USERS[token] ? token : null;
};

const createFakeGoogle = () => {
  const app = express();

  app.post('/__reset', (req, res) => { reset(); res.sendStatus(204); });

  app.get('/tokeninfo', (req, res) => {
    const user = USERS[req.query.access_token];
    if (!user) return res.status(400).send({ error: 'invalid_token' });
    res.send({ aud: CLIENT_ID, email: user.email, email_verified: 'true', expires_in: '3600' });
  });

  app.get('/books/v1/volumes', (req, res) => {
    const q = String(req.query.q || '').toLowerCase();
    const hits = CATALOG.filter((v) => v.volumeInfo.title.toLowerCase().includes(q));
    const start = Number(req.query.startIndex) || 0;
    res.send({ totalItems: hits.length, items: hits.slice(start, start + 40) });
  });

  app.get('/books/v1/volumes/:id', (req, res) => {
    const v = CATALOG.find((b) => b.id === req.params.id);
    return v ? res.send(v) : res.sendStatus(404);
  });

  app.use('/books/v1/mylibrary', (req, res, next) => {
    req.user = userOf(req);
    return req.user ? next() : res.sendStatus(401);
  });

  app.get('/books/v1/mylibrary/bookshelves', (req, res) => {
    const mine = shelves[req.user];
    res.send({ items: Object.keys(SHELF_TITLES).map((id) => ({ id: Number(id), title: SHELF_TITLES[id], volumeCount: mine[id].length })) });
  });

  app.get('/books/v1/mylibrary/bookshelves/:id/volumes', (req, res) => {
    const ids = shelves[req.user][req.params.id] || [];
    res.send({ totalItems: ids.length, items: ids.map((id) => CATALOG.find((b) => b.id === id)) });
  });

  app.post('/books/v1/mylibrary/bookshelves/:id/:op', (req, res) => {
    const list = shelves[req.user][req.params.id];
    if (!list) return res.sendStatus(404);
    const { volumeId } = req.query;
    if (req.params.op === 'addVolume' && !list.includes(volumeId)) list.unshift(volumeId);
    else if (req.params.op === 'removeVolume') list.splice(0, list.length, ...list.filter((id) => id !== volumeId));
    else if (req.params.op === 'clearVolumes') list.length = 0;
    res.sendStatus(204);
  });

  return app;
};

module.exports = { createFakeGoogle, CLIENT_ID, USERS };
