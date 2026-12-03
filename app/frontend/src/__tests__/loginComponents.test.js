import { screen, fireEvent } from '@testing-library/react';
import { renderWithStore } from '../testUtils';
import LogInForm from '../components/LogInForm';
import SignInForm from '../components/SignInForm';
import ConfirmBox from '../components/ComfirmBox';
import { lopen, sopen, copen, login } from '../actions';

const mockGoogleLogin = jest.fn();
const mockGoogleLogout = jest.fn();
// Plain wrappers: CRA's resetMocks would clear jest.fn implementations in the factory.
jest.mock('@react-oauth/google', () => ({
  useGoogleLogin: () => () => mockGoogleLogin(),
  googleLogout: () => mockGoogleLogout(),
}));

beforeAll(() => {
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));
});

test('login button opens the Google popup', () => {
  renderWithStore(<LogInForm />, [lopen(true)]);
  fireEvent.click(screen.getByText('Login with your Google Account'));
  expect(mockGoogleLogin).toHaveBeenCalledTimes(1);
});

test('sign-up button opens the Google popup', () => {
  renderWithStore(<SignInForm />, [sopen()]);
  fireEvent.click(screen.getByText('Sign up with a Google account'));
  expect(mockGoogleLogin).toHaveBeenCalledTimes(1);
});

test('log out revokes the Google session and clears user state', () => {
  localStorage.setItem('user', 'exist');
  const { store } = renderWithStore(<ConfirmBox />, [
    login({ name: 'Ann', mail: 'ann@example.com', token: 'tok' }),
    copen('log out'),
  ]);
  fireEvent.click(screen.getByText('Log out'));

  expect(mockGoogleLogout).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem('user')).toBeNull();
  expect(store.getState().logIn).toBeFalsy();
  expect(store.getState().confirmModal.open).toBe(false);
});
