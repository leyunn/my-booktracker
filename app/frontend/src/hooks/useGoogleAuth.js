import { useGoogleLogin } from '@react-oauth/google';

export const GOOGLE_CLIENT_ID = import.meta.env.REACT_APP_GOOGLE_CLIENT_ID;

if (!GOOGLE_CLIENT_ID) {
  console.error('REACT_APP_GOOGLE_CLIENT_ID is not set; Google login will not work.');
}

// Returns the same shape react-google-login did, so existing handlers keep working.
const useGoogleAuth = ({ onSuccess, onFailure, scope = '' }) =>
  useGoogleLogin({
    scope: `openid email profile ${scope}`.trim(),
    onSuccess: async (token) => {
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${token.access_token}` },
        });
        if (!res.ok) throw new Error('Failed to load Google profile');
        const profile = await res.json();
        onSuccess({
          profileObj: { name: profile.name, email: profile.email, imageUrl: profile.picture },
          tokenObj: { access_token: token.access_token },
        });
      } catch (err) {
        onFailure({ error: err.message });
      }
    },
    onError: (err) => onFailure({ error: err.error_description || err.error || 'Google login failed' }),
    onNonOAuthError: (err) => onFailure({ error: err.type === 'popup_closed' ? 'Login popup closed' : 'Google login failed' }),
  });

export default useGoogleAuth;
