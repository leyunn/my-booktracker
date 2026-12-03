const INITIAL = { bookID: null };

const currentBookReducer = (state = INITIAL, action) => {
  switch (action.type) {
    case 'SET_CURRENTBOOK':
      return action.payload.book;
    case 'LOGOUT':
      return INITIAL;
    default:
      return state;
  }
};

export default currentBookReducer;
