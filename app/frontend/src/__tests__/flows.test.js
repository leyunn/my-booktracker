import MockAdapter from 'axios-mock-adapter';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { client, setAuthToken } from '../lib/apiClient';
import { renderWithStore } from '../testUtils';
import LogInForm from '../components/LogInForm';
import SettingBox from '../components/SettingBox';
import ConfirmBox from '../components/ComfirmBox';
import { lopen, login, sbopen, copen, savedbinfo, setcurrentbook } from '../actions';

const mockGoogleResponse = {
  profileObj: { name: 'Ann', email: 'ann@example.com', imageUrl: 'pic.png' },
  tokenObj: { access_token: 'tok' },
};
// Plain functions: CRA's resetMocks would clear jest.fn implementations in the factory.
jest.mock('../hooks/useGoogleAuth', () => ({
  __esModule: true,
  GOOGLE_CLIENT_ID: 'test-client',
  default: ({ onSuccess }) => () => onSuccess(mockGoogleResponse),
}));

let mock;
beforeAll(() => {
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));
});
beforeEach(() => { mock = new MockAdapter(client); setAuthToken(null); localStorage.clear(); });
afterEach(() => mock.restore());

const shelfList = [0, 2, 3, 4, 7, 8, 11].map((id) => ({ id, title: `S${id}`, volumeCount: 1 }));

describe('login flow', () => {
  test('loads profile and shelves, then logs in', async () => {
    mock.onGet('/db/me').reply(200, { name: 'Ann', mail: 'ann@example.com' });
    mock.onGet('/api/shelves').reply(200, shelfList);
    mock.onGet(/\/api\/shelves\/\d+\/volumes/).reply((cfg) => [200, [{ id: `book-${cfg.url.split('/')[3]}` }]]);

    const { store } = renderWithStore(<LogInForm />, [lopen(true)]);
    fireEvent.click(screen.getByText('Login with your Google Account'));

    await waitFor(() => expect(store.getState().logIn).toBe(true));
    const s = store.getState();
    expect(s.userData).toMatchObject({ name: 'Ann', token: 'tok', logo: 'pic.png' });
    expect(s.defaultshelves.map((shelf) => shelf[0].id)).toEqual(['book-3', 'book-2', 'book-8']);
    expect(s.bookshelves.map((shelf) => shelf.id)).toEqual([0, 2, 3, 4, 11]);
    expect(s.currentshelf).toMatchObject({ id: 0, pos: 0 });
    expect(mock.history.get[0].headers.Authorization).toBe('Bearer tok');
    expect(localStorage.getItem('user')).toBe('exist');
  });

  test('tells a new user to sign up', async () => {
    mock.onGet('/db/me').reply(404);
    const { store } = renderWithStore(<LogInForm />, [lopen(true)]);
    fireEvent.click(screen.getByText('Login with your Google Account'));
    expect(await screen.findByText("You haven't signed up yet.")).toBeInTheDocument();
    expect(store.getState().logIn).toBe(false);
  });

  test('reports a Google Books failure', async () => {
    mock.onGet('/db/me').reply(200, { name: 'Ann' });
    mock.onGet('/api/shelves').reply(502);
    const { store } = renderWithStore(<LogInForm />, [lopen(true)]);
    fireEvent.click(screen.getByText('Login with your Google Account'));
    expect(await screen.findByText(/google book error/)).toBeInTheDocument();
    expect(store.getState().logIn).toBe(false);
  });

  test('re-login while logged in only refreshes the token', async () => {
    const { store } = renderWithStore(<LogInForm />, [login({ name: 'Ann', token: 'old' }), lopen(3)]);
    fireEvent.click(screen.getByText('Login with your Google Account'));
    await waitFor(() => expect(store.getState().userData.token).toBe('tok'));
    expect(mock.history.get).toHaveLength(0);
  });
});

describe('settings', () => {
  const openSettings = () => renderWithStore(<SettingBox />, [login({ name: 'Ann', token: 'tok' }), sbopen()]);
  const rename = (name) => {
    fireEvent.change(screen.getByPlaceholderText('name'), { target: { value: name } });
    fireEvent.click(screen.getByText('Change'));
  };

  test('rename saves to the server and the store', async () => {
    mock.onPut('/db/me/name').reply(204);
    const { store } = openSettings();
    rename('Annie');
    await waitFor(() => expect(store.getState().userData.name).toBe('Annie'));
    expect(JSON.parse(mock.history.put[0].data)).toEqual({ name: 'Annie' });
  });

  test('failed rename keeps the old name', async () => {
    mock.onPut('/db/me/name').reply(500);
    const { store } = openSettings();
    rename('Annie');
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().userData.name).toBe('Ann');
  });
});

describe('confirm actions', () => {
  const setup = (title) => renderWithStore(<ConfirmBox />, [
    login({ name: 'Ann', token: 'tok' }),
    setcurrentbook({ id: 'b1' }),
    savedbinfo({ id: 'b1', db: { rating: 3, pagenow: 5, review: 'old', notes: [{ time: 't', content: 'c' }] } }),
    copen(title),
  ]);

  test('delete review clears it on the server and in the store', async () => {
    mock.onDelete('/db/books/b1/review').reply(204);
    const { store } = setup('delete this review');
    fireEvent.click(screen.getByText('Yes'));
    await waitFor(() => expect(store.getState().booksInfo[0].db.review).toBeNull());
  });

  test('clear all data wipes notes and reviews', async () => {
    mock.onDelete('/db/me/books').reply(204);
    const { store } = setup('clear all data (notes/reviews)');
    fireEvent.click(screen.getByText('Yes'));
    await waitFor(() => expect(store.getState().booksInfo[0].db).toEqual({ rating: 0, review: '', notes: [], pagenow: 0 }));
  });

  test('failed clear keeps the data', async () => {
    mock.onDelete('/db/me/books').reply(500);
    const { store } = setup('clear all data (notes/reviews)');
    fireEvent.click(screen.getByText('Yes'));
    await waitFor(() => expect(mock.history.delete).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().booksInfo[0].db.review).toBe('old');
  });
});
