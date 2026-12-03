import reduceBook from './reduceBook';

const EMPTY = [[], [], []];

const defaultShelvesReducer = (state = EMPTY, action) => {
  const { payload } = action;
  const replace = (pos, books) => state.map((shelf, i) => (i === pos ? books : shelf));
  switch (action.type) {
    case 'LOAD_DEFAULTSHELVES':
      return replace(payload.id, payload.books.map(reduceBook));
    case 'ADD_BOOK_DEFAULT':
      if (state[payload.id].some((b) => b.id === payload.book.id)) return state;
      return replace(payload.id, [reduceBook(payload.book), ...state[payload.id]]);
    case 'DELETE_BOOK_DEFAULT':
      return replace(payload.pos, state[payload.pos].filter((b) => b.id !== payload.id));
    case 'CLEARSHELF':
      // Bookshelf positions 1 ("To read") and 2 ("Reading now") map to default shelves 1 and 0.
      if (payload.pos === 1) return replace(1, []);
      if (payload.pos === 2) return replace(0, []);
      return state;
    case 'LOGOUT':
      return EMPTY;
    default:
      return state;
  }
};

export default defaultShelvesReducer;
