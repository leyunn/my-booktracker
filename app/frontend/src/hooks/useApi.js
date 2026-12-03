import { useState } from 'react';
import { request, withToken } from '../lib/apiClient';

const PAGE_SIZE = 40;
const enc = encodeURIComponent;

const useApi = () => {
  const [searchdata, setsearchdata] = useState({ data: [], status: 0 });

  const searchAll = async ({ keyword, page }) => {
    const { data, status } = await request({
      url: '/api/search',
      params: { q: keyword, startIndex: PAGE_SIZE * (page - 1) },
    });
    setsearchdata(status === 200
      ? { data: data.data, status, total: data.total }
      : { data, status, total: 0 });
  };

  const getDetail = (id) => request({ url: `/api/volumes/${enc(id)}` });

  const getMyBooks = async (token) => {
    const { data, status } = await request({ url: '/api/shelves', ...withToken(token) });
    return { data2: data, status2: status };
  };

  const getOneBookshelf = (id, token) =>
    request({ url: `/api/shelves/${enc(id)}/volumes`, ...withToken(token) });

  const addBook = async (shelf, volume, token) =>
    (await request({ method: 'post', url: `/api/shelves/${enc(shelf)}/volumes/${enc(volume)}`, ...withToken(token) })).status;

  const moveBook = async (from, to, volume, token) =>
    (await request({ method: 'post', url: `/api/shelves/${enc(from)}/volumes/${enc(volume)}/move`, data: { to: String(to) }, ...withToken(token) })).status;

  const removeBook = async (shelf, volume, token) =>
    (await request({ method: 'delete', url: `/api/shelves/${enc(shelf)}/volumes/${enc(volume)}`, ...withToken(token) })).status;

  const clearShelf = async (shelf, token) =>
    (await request({ method: 'delete', url: `/api/shelves/${enc(shelf)}/volumes`, ...withToken(token) })).status;

  return { searchAll, searchdata, getDetail, getMyBooks, getOneBookshelf, addBook, moveBook, removeBook, clearShelf };
};

export default useApi;
