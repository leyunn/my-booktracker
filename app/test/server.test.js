const nock = require('nock');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.GOOGLE_CLIENT_ID = 'test-client';
const { createApp } = require('../index');
const { clearAuthCache } = require('../lib/auth');
const { UserModel } = require('../routes/db');

const OAUTH = 'https://oauth2.googleapis.com';
const BOOKS = 'https://www.googleapis.com';
const TOKENS = {
  ann: { aud: 'test-client', email: 'ann@example.com', email_verified: 'true', expires_in: '3600' },
  bob: { aud: 'test-client', email: 'bob@example.com', email_verified: 'true', expires_in: '3600' },
  other: { aud: 'someone-else', email: 'ann@example.com', email_verified: 'true', expires_in: '3600' },
};

let mongod;
let app;

const mockTokeninfo = () => nock(OAUTH).persist().get('/tokeninfo').query(true).reply(function () {
  const info = TOKENS[new URL(this.req.path, OAUTH).searchParams.get('access_token')];
  return info ? [200, info] : [400, { error: 'invalid_token' }];
});
const as = (token) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
  nock.disableNetConnect();
  nock.enableNetConnect('127.0.0.1');
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
  nock.enableNetConnect();
});
beforeEach(async () => {
  nock.cleanAll();
  clearAuthCache();
  mockTokeninfo();
  await UserModel.deleteMany({});
});

describe('auth', () => {
  test.each([
    ['no header', {}],
    ['unknown token', as('bogus')],
    ['token for another app', as('other')],
  ])('rejects %s with 401', async (_, headers) => {
    await request(app).get('/db/me').set(headers).expect(401);
    await request(app).get('/api/shelves').set(headers).expect(401);
  });

  test('old email-in-URL routes no longer exist', async () => {
    await UserModel.create({ mail: 'ann@example.com', name: 'Ann' });
    const res = await request(app).post('/db/cleardata/ann@example.com');
    expect(res.status).not.toBe(200);
  });
});

describe('/db', () => {
  test('signup, read profile, rename', async () => {
    await request(app).get('/db/me').set(as('ann')).expect(404);
    await request(app).post('/db/signup').set(as('ann')).send({ name: 'Ann' }).expect(200);
    await request(app).post('/db/signup').set(as('ann')).send({ name: 'Ann' }).expect(403);
    await request(app).put('/db/me/name').set(as('ann')).send({ name: 'Annie' }).expect(204);
    const { body } = await request(app).get('/db/me').set(as('ann')).expect(200);
    expect(body).toEqual({ name: 'Annie', mail: 'ann@example.com' });
  });

  test('users only see and change their own data', async () => {
    await UserModel.create({ mail: 'ann@example.com', name: 'Ann' });
    await UserModel.create({ mail: 'bob@example.com', name: 'Bob' });
    await request(app).put('/db/books/b1/review').set(as('ann')).send({ review: 'great' }).expect(204);
    await request(app).delete('/db/me/books').set(as('bob')).expect(204);
    const { body } = await request(app).get('/db/books/b1').set(as('ann')).expect(200);
    expect(body.review).toBe('great');
    await request(app).get('/db/books/b1').set(as('bob')).expect(204);
  });

  test('book data round-trips', async () => {
    await UserModel.create({ mail: 'ann@example.com', name: 'Ann' });
    const notes = [{ time: '2026-12-01', content: 'chapter 1' }];
    await request(app).put('/db/books/b1/rating').set(as('ann')).send({ rating: 4 }).expect(204);
    await request(app).put('/db/books/b1/page').set(as('ann')).send({ page: 120 }).expect(204);
    await request(app).put('/db/books/b1/notes').set(as('ann')).send({ notes }).expect(204);
    await request(app).put('/db/me/homebook').set(as('ann')).send({ id: 'b1' }).expect(204);
    const { body } = await request(app).get('/db/books/b1').set(as('ann')).expect(200);
    expect(body).toMatchObject({ id: 'b1', rating: 4, pagenow: 120, notes });
    expect((await request(app).get('/db/me').set(as('ann'))).body.homebook).toBe('b1');
    await request(app).delete('/db/books/b1/review').set(as('ann')).expect(204);
    await request(app).delete('/db/me/homebook').set(as('ann')).expect(204);
    expect((await request(app).get('/db/me').set(as('ann'))).body.homebook).toBeFalsy();
  });

  test.each([
    ['rating', { rating: 9 }],
    ['rating', { rating: 'x' }],
    ['page', { page: -1 }],
    ['review', { review: 'x'.repeat(20001) }],
    ['notes', { notes: 'not-an-array' }],
    ['notes', { notes: [{ time: 1, content: {} }] }],
  ])('rejects invalid %s with 400', async (field, body) => {
    await UserModel.create({ mail: 'ann@example.com', name: 'Ann' });
    await request(app).put(`/db/books/b1/${field}`).set(as('ann')).send(body).expect(400);
  });

  test('rejects invalid names and book ids', async () => {
    await request(app).post('/db/signup').set(as('ann')).send({ name: '' }).expect(400);
    await UserModel.create({ mail: 'ann@example.com', name: 'Ann' });
    await request(app).put('/db/me/homebook').set(as('ann')).send({ id: { $gt: '' } }).expect(400);
  });
});

describe('/api', () => {
  test('search is public and proxies Google Books', async () => {
    nock(BOOKS).get('/books/v1/volumes').query({ q: 'dune', maxResults: '40', startIndex: '40' })
      .reply(200, { items: [{ id: 'v1' }], totalItems: 1 });
    const { body } = await request(app).get('/api/search').query({ q: 'dune', startIndex: 40 }).expect(200);
    expect(body).toEqual({ data: [{ id: 'v1' }], total: 1 });
  });

  test('sends the Books API key when configured', async () => {
    process.env.GOOGLE_BOOKS_API_KEY = 'k1';
    nock(BOOKS).get('/books/v1/volumes/v1').query({ key: 'k1' }).reply(200, { id: 'v1' });
    await request(app).get('/api/volumes/v1').expect(200);
    delete process.env.GOOGLE_BOOKS_API_KEY;
  });

  test('missing keyword is 400', async () => {
    await request(app).get('/api/search').expect(400);
  });

  test('forwards the token as a header, not in the URL', async () => {
    const scope = nock(BOOKS, { reqheaders: { authorization: 'Bearer ann' } })
      .get('/books/v1/mylibrary/bookshelves').reply(200, { items: [{ id: 3 }] });
    const { body } = await request(app).get('/api/shelves').set(as('ann')).expect(200);
    expect(body).toEqual([{ id: 3 }]);
    expect(scope.isDone()).toBe(true);
  });

  test('network failure returns 502 instead of crashing', async () => {
    nock(BOOKS).get('/books/v1/volumes/v1').replyWithError('ECONNRESET');
    await request(app).get('/api/volumes/v1').expect(502);
  });

  test('Google error status is passed through', async () => {
    nock(BOOKS).get('/books/v1/volumes/v1').reply(404, {});
    await request(app).get('/api/volumes/v1').expect(404);
  });

  test('move adds then removes', async () => {
    const add = nock(BOOKS).post('/books/v1/mylibrary/bookshelves/2/addVolume').query({ volumeId: 'v1' }).reply(200);
    const remove = nock(BOOKS).post('/books/v1/mylibrary/bookshelves/3/removeVolume').query({ volumeId: 'v1' }).reply(200);
    await request(app).post('/api/shelves/3/volumes/v1/move').set(as('ann')).send({ to: '2' }).expect(204);
    expect(add.isDone() && remove.isDone()).toBe(true);
  });

  test('move rolls back the add when the remove fails', async () => {
    nock(BOOKS).post('/books/v1/mylibrary/bookshelves/2/addVolume').query(true).reply(200);
    nock(BOOKS).post('/books/v1/mylibrary/bookshelves/3/removeVolume').query(true).reply(500);
    const rollback = nock(BOOKS).post('/books/v1/mylibrary/bookshelves/2/removeVolume').query({ volumeId: 'v1' }).reply(200);
    await request(app).post('/api/shelves/3/volumes/v1/move').set(as('ann')).send({ to: '2' }).expect(500);
    expect(rollback.isDone()).toBe(true);
  });

  test('rejects ids that are not plain Google ids', async () => {
    await request(app).delete('/api/shelves/3/volumes/v1%3Fx=1').set(as('ann')).expect(400);
  });
});

describe('server', () => {
  test('sets security headers', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['content-security-policy']).toContain('accounts.google.com');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('health reports db status', async () => {
    await request(app).get('/health').expect(200, { status: 'ok' });
  });
});
