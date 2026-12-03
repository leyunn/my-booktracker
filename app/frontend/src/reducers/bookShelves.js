import reduceBook from './reduceBook';

const HIDDEN_SHELVES = (id) => id === 1 || (id > 4 && id < 10);

export const visibleShelves = (shelves) => shelves.filter((n) => !HIDDEN_SHELVES(n.id)).sort((x, y) => x.id - y.id);

const updateShelf = (state, pos, fn) => (state[pos] ? state.map((shelf, i) => (i === pos ? fn(shelf) : shelf)) : state);

const bookShelvesReducer = (state = [], action) => {
  const { payload } = action;
  switch (action.type) {
    case 'LOAD_BOOKSHELVES':
      return visibleShelves(payload.bookshelves);
    case 'LOAD_BOOKS':
      return updateShelf(state, payload.pos, (shelf) => ({
        ...shelf, books: { load: true, data: payload.books.map(reduceBook) },
      }));
    case 'ADD_BOOK': {
      const shelf = state[payload.pos];
      if (!shelf) return state;
      const data = shelf.books && shelf.books.data;
      if (data && data.some((b) => b.id === payload.book.id)) return state;
      return updateShelf(state, payload.pos, () => ({
        ...shelf,
        books: data ? { ...shelf.books, data: [reduceBook(payload.book), ...data] } : shelf.books,
        volumeCount: (shelf.volumeCount || 0) + 1,
      }));
    }
    case 'DELETE_BOOK': {
      const shelf = state[payload.pos];
      if (!shelf) return state;
      const data = shelf.books && shelf.books.data;
      if (data && !data.some((b) => b.id === payload.id)) return state;
      return updateShelf(state, payload.pos, () => ({
        ...shelf,
        books: data ? { ...shelf.books, data: data.filter((b) => b.id !== payload.id) } : shelf.books,
        volumeCount: Math.max(0, (shelf.volumeCount || 0) - 1),
      }));
    }
    case 'CLEARSHELF':
      return updateShelf(state, payload.pos, (shelf) => ({ ...shelf, books: { load: true, data: [] }, volumeCount: 0 }));
    case 'LOGOUT':
      return [];
    default:
      return state;
  }
};

export default bookShelvesReducer;
