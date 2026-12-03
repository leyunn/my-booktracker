import useGoogleAuth from '../hooks/useGoogleAuth';

// Plain function: CRA's resetMocks would clear a jest.fn implementation.
jest.mock('@react-oauth/google', () => ({ useGoogleLogin: (config) => config }));

const setup = (scope) => {
  const onSuccess = jest.fn();
  const onFailure = jest.fn();
  const config = useGoogleAuth({ onSuccess, onFailure, scope });
  return { config, onSuccess, onFailure };
};

afterEach(() => { delete global.fetch; });

test('requests profile scopes plus any extra scope', () => {
  expect(setup().config.scope).toBe('openid email profile');
  expect(setup('https://www.googleapis.com/auth/books').config.scope)
    .toBe('openid email profile https://www.googleapis.com/auth/books');
});

test('maps token and profile to the legacy response shape', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ name: 'Ann', email: 'ann@example.com', picture: 'pic.png' }),
  });
  const { config, onSuccess, onFailure } = setup();
  await config.onSuccess({ access_token: 'tok' });

  expect(global.fetch).toHaveBeenCalledWith(
    'https://www.googleapis.com/oauth2/v3/userinfo',
    { headers: { Authorization: 'Bearer tok' } },
  );
  expect(onSuccess).toHaveBeenCalledWith({
    profileObj: { name: 'Ann', email: 'ann@example.com', imageUrl: 'pic.png' },
    tokenObj: { access_token: 'tok' },
  });
  expect(onFailure).not.toHaveBeenCalled();
});

test('reports failure when the profile request fails', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false });
  const { config, onSuccess, onFailure } = setup();
  await config.onSuccess({ access_token: 'tok' });
  expect(onSuccess).not.toHaveBeenCalled();
  expect(onFailure).toHaveBeenCalledWith({ error: 'Failed to load Google profile' });
});

test('reports OAuth and popup errors', () => {
  const { config, onFailure } = setup();
  config.onError({ error: 'access_denied', error_description: 'User denied' });
  expect(onFailure).toHaveBeenLastCalledWith({ error: 'User denied' });
  config.onNonOAuthError({ type: 'popup_closed' });
  expect(onFailure).toHaveBeenLastCalledWith({ error: 'Login popup closed' });
});
