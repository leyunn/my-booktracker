import { request, withToken } from '../lib/apiClient';

const enc = encodeURIComponent;

// The server identifies the user from the access token; the `mail` arguments callers still pass are ignored.
const useDB = () => ({
  loginDB: () => request({ url: '/db/me' }),
  signupDB: ({ name, token }) => request({ method: 'post', url: '/db/signup', data: { name }, ...withToken(token) }),
  renameDB: ({ name }) => request({ method: 'put', url: '/db/me/name', data: { name } }),
  cleardataDB: () => request({ method: 'delete', url: '/db/me/books' }),
  setHomebookDB: ({ id }) => request({ method: 'put', url: '/db/me/homebook', data: { id } }),
  removeHomebookDB: () => request({ method: 'delete', url: '/db/me/homebook' }),
  getbookDB: ({ id }) => request({ url: `/db/books/${enc(id)}` }),
  ratebookDB: ({ id, rating }) => request({ method: 'put', url: `/db/books/${enc(id)}/rating`, data: { rating } }),
  updatepageDB: ({ id, page }) => request({ method: 'put', url: `/db/books/${enc(id)}/page`, data: { page } }),
  updatereviewDB: ({ id, review }) => request({ method: 'put', url: `/db/books/${enc(id)}/review`, data: { review } }),
  deletereviewDB: ({ id }) => request({ method: 'delete', url: `/db/books/${enc(id)}/review` }),
  updatenotesDB: ({ id, notes }) => request({ method: 'put', url: `/db/books/${enc(id)}/notes`, data: { notes } }),
});

export default useDB;
