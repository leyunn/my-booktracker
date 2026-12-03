import axios from 'axios';

export const client = axios.create();
let authToken = null;

export const setAuthToken = (token) => { authToken = token || null; };

client.interceptors.request.use((config) => {
  if (authToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

// Callers expect {data, status} and never a thrown error; status is "" on network failure.
export const request = (config) => client(config)
  .then(({ data, status }) => ({ data, status }))
  .catch((err) => ({ status: err.response ? err.response.status : '', data: err.response }));

export const withToken = (token) => (token ? { headers: { Authorization: `Bearer ${token}` } } : {});
