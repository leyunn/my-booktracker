const router = require('express').Router();
const axios = require('axios');
const { requireAuth } = require('../lib/auth');
const { sendUpstreamError } = require('../lib/errors');

// Overridable so end-to-end tests can point at a fake Google.
const BOOKS = `${process.env.GOOGLE_BOOKS_BASE || 'https://www.googleapis.com'}/books/v1`;
const PAGE_SIZE = 40;
const ID = /^[\w-]+$/;

const google = (req) => axios.create({
  baseURL: BOOKS,
  headers: { Authorization: `Bearer ${req.token}` },
});

const validIds = (...ids) => ids.every((id) => ID.test(String(id)));

// Anonymous requests share Google's global quota, which is routinely exhausted.
const keyParam = () => (process.env.GOOGLE_BOOKS_API_KEY ? { key: process.env.GOOGLE_BOOKS_API_KEY } : {});

router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const startIndex = Number.parseInt(req.query.startIndex, 10) || 0;
  if (!q) return res.status(400).send('Missing search keyword');
  if (startIndex < 0) return res.status(400).send('Invalid startIndex');
  try {
    const { data } = await axios.get(`${BOOKS}/volumes`, { params: { q, maxResults: PAGE_SIZE, startIndex, ...keyParam() } });
    res.send({ data: data.items || [], total: data.totalItems || 0 });
  } catch (err) {
    sendUpstreamError(res, err);
  }
});

router.get('/volumes/:id', async (req, res) => {
  if (!validIds(req.params.id)) return res.status(400).send('Invalid id');
  try {
    const { data } = await axios.get(`${BOOKS}/volumes/${req.params.id}`, { params: keyParam() });
    res.send(data);
  } catch (err) {
    sendUpstreamError(res, err);
  }
});

router.use(requireAuth);

router.get('/shelves', async (req, res) => {
  try {
    const { data } = await google(req).get('/mylibrary/bookshelves');
    res.send(data.items || []);
  } catch (err) {
    sendUpstreamError(res, err);
  }
});

router.get('/shelves/:shelf/volumes', async (req, res) => {
  if (!validIds(req.params.shelf)) return res.status(400).send('Invalid shelf');
  try {
    const { data } = await google(req).get(`/mylibrary/bookshelves/${req.params.shelf}/volumes`);
    res.send(data.items || []);
  } catch (err) {
    sendUpstreamError(res, err);
  }
});

router.post('/shelves/:shelf/volumes/:volume', async (req, res) => {
  const { shelf, volume } = req.params;
  if (!validIds(shelf, volume)) return res.status(400).send('Invalid id');
  try {
    await google(req).post(`/mylibrary/bookshelves/${shelf}/addVolume`, null, { params: { volumeId: volume } });
    res.sendStatus(204);
  } catch (err) {
    sendUpstreamError(res, err);
  }
});

router.delete('/shelves/:shelf/volumes/:volume', async (req, res) => {
  const { shelf, volume } = req.params;
  if (!validIds(shelf, volume)) return res.status(400).send('Invalid id');
  try {
    await google(req).post(`/mylibrary/bookshelves/${shelf}/removeVolume`, null, { params: { volumeId: volume } });
    res.sendStatus(204);
  } catch (err) {
    sendUpstreamError(res, err);
  }
});

router.post('/shelves/:shelf/volumes/:volume/move', async (req, res) => {
  const { shelf: from, volume } = req.params;
  const to = req.body && req.body.to;
  if (!validIds(from, volume, to)) return res.status(400).send('Invalid id');
  const api = google(req);
  try {
    await api.post(`/mylibrary/bookshelves/${to}/addVolume`, null, { params: { volumeId: volume } });
  } catch (err) {
    return sendUpstreamError(res, err);
  }
  try {
    await api.post(`/mylibrary/bookshelves/${from}/removeVolume`, null, { params: { volumeId: volume } });
    res.sendStatus(204);
  } catch (err) {
    // Undo the add so a half-finished move doesn't leave the book on both shelves.
    await api.post(`/mylibrary/bookshelves/${to}/removeVolume`, null, { params: { volumeId: volume } })
      .catch((rollbackErr) => console.error('Move rollback failed:', rollbackErr.message));
    sendUpstreamError(res, err);
  }
});

router.delete('/shelves/:shelf/volumes', async (req, res) => {
  if (!validIds(req.params.shelf)) return res.status(400).send('Invalid shelf');
  try {
    await google(req).post(`/mylibrary/bookshelves/${req.params.shelf}/clearVolumes`);
    res.sendStatus(204);
  } catch (err) {
    sendUpstreamError(res, err);
  }
});

module.exports = router;
