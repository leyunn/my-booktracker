import MockAdapter from 'axios-mock-adapter';
import { render, act } from '@testing-library/react';
import { client, request, setAuthToken } from '../lib/apiClient';
import useApi from '../hooks/useApi';
import useDB from '../hooks/useDB';

let mock;
beforeEach(() => { mock = new MockAdapter(client); setAuthToken(null); });
afterEach(() => mock.restore());

const renderHook = (hook) => {
  const result = {};
  const Probe = () => { Object.assign(result, hook()); return null; };
  render(<Probe />);
  return result;
};
const lastRequest = () => mock.history.get.concat(mock.history.post, mock.history.put, mock.history.delete).pop();

describe('apiClient', () => {
  test('adds the stored token as a Bearer header', async () => {
    setAuthToken('tok');
    mock.onGet('/x').reply(200, 'ok');
    expect(await request({ url: '/x' })).toEqual({ data: 'ok', status: 200 });
    expect(mock.history.get[0].headers.Authorization).toBe('Bearer tok');
  });

  test('sends no Authorization header when logged out', async () => {
    mock.onGet('/x').reply(200);
    await request({ url: '/x' });
    expect(mock.history.get[0].headers.Authorization).toBeUndefined();
  });

  test('returns the error status instead of throwing', async () => {
    mock.onGet('/x').reply(404, 'nope');
    expect((await request({ url: '/x' })).status).toBe(404);
  });

  test('returns an empty status on network failure', async () => {
    mock.onGet('/x').networkError();
    expect(await request({ url: '/x' })).toEqual({ status: '', data: undefined });
  });
});

describe('useDB', () => {
  const db = useDB();
  beforeEach(() => { setAuthToken('tok'); mock.onAny().reply(204); });

  test.each([
    ['loginDB', [], 'get', '/db/me', undefined],
    ['renameDB', [{ mail: 'x', name: 'Ann' }], 'put', '/db/me/name', { name: 'Ann' }],
    ['cleardataDB', [{ mail: 'x' }], 'delete', '/db/me/books', undefined],
    ['setHomebookDB', [{ id: 'b1' }], 'put', '/db/me/homebook', { id: 'b1' }],
    ['removeHomebookDB', ['x'], 'delete', '/db/me/homebook', undefined],
    ['getbookDB', [{ id: 'b1' }], 'get', '/db/books/b1', undefined],
    ['ratebookDB', [{ id: 'b1', rating: 3 }], 'put', '/db/books/b1/rating', { rating: 3 }],
    ['updatepageDB', [{ id: 'b1', page: 7 }], 'put', '/db/books/b1/page', { page: 7 }],
    ['updatereviewDB', [{ id: 'b1', review: 'r' }], 'put', '/db/books/b1/review', { review: 'r' }],
    ['deletereviewDB', [{ id: 'b1' }], 'delete', '/db/books/b1/review', undefined],
    ['updatenotesDB', [{ id: 'b1', notes: [{ time: 't', content: 'c' }] }], 'put', '/db/books/b1/notes', { notes: [{ time: 't', content: 'c' }] }],
  ])('%s calls %s %s', async (fn, args, method, url, body) => {
    const { status } = await db[fn](...args);
    expect(status).toBe(204);
    const req = mock.history[method][0];
    expect(req.url).toBe(url);
    expect(req.headers.Authorization).toBe('Bearer tok');
    expect(req.data === undefined ? undefined : JSON.parse(req.data)).toEqual(body);
  });

  test('never puts the email in the URL', async () => {
    await db.renameDB({ mail: 'ann@example.com', name: 'Ann' });
    expect(lastRequest().url).not.toContain('ann@example.com');
  });

  test('signup uses the token it is given', async () => {
    setAuthToken(null);
    await db.signupDB({ name: 'Ann', token: 'fresh' });
    expect(mock.history.post[0].headers.Authorization).toBe('Bearer fresh');
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ name: 'Ann' });
  });

  test('encodes book ids', async () => {
    await db.getbookDB({ id: 'a/b?c' });
    expect(mock.history.get[0].url).toBe('/db/books/a%2Fb%3Fc');
  });
});

describe('useApi', () => {
  test('searchAll pages by 40 and stores results', async () => {
    mock.onGet('/api/search').reply(200, { data: [{ id: 'v1' }], total: 41 });
    const api = renderHook(useApi);
    await act(() => api.searchAll({ keyword: 'dune', page: 2 }));
    expect(mock.history.get[0].params).toEqual({ q: 'dune', startIndex: 40 });
    expect(api.searchdata).toEqual({ data: [{ id: 'v1' }], status: 200, total: 41 });
  });

  test('searchAll records the failure status', async () => {
    mock.onGet('/api/search').reply(429);
    const api = renderHook(useApi);
    await act(() => api.searchAll({ keyword: 'dune', page: 1 }));
    expect(api.searchdata.status).toBe(429);
    expect(api.searchdata.total).toBe(0);
  });

  test('shelf calls send the given token in a header', async () => {
    mock.onAny().reply(200, []);
    const api = renderHook(useApi);
    expect(await api.addBook(2, 'v1', 'tok')).toBe(200);
    expect(await api.removeBook(2, 'v1', 'tok')).toBe(200);
    expect(await api.clearShelf(2, 'tok')).toBe(200);
    expect(await api.moveBook(3, 2, 'v1', 'tok')).toBe(200);
    const { data2, status2 } = await api.getMyBooks('tok');
    expect([data2, status2]).toEqual([[], 200]);

    const all = [...mock.history.post, ...mock.history.delete, ...mock.history.get];
    expect(all.map((r) => `${r.method} ${r.url}`)).toEqual([
      'post /api/shelves/2/volumes/v1',
      'post /api/shelves/3/volumes/v1/move',
      'delete /api/shelves/2/volumes/v1',
      'delete /api/shelves/2/volumes',
      'get /api/shelves',
    ]);
    all.forEach((r) => expect(r.headers.Authorization).toBe('Bearer tok'));
    expect(JSON.parse(mock.history.post[1].data)).toEqual({ to: '2' });
    all.forEach((r) => expect(r.url).not.toContain('tok'));
  });
});
