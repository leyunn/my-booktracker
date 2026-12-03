const INITIAL = { id: null };

const homeBookReducer = (state = INITIAL, action) => {
  switch (action.type) {
    case 'SET_HOMEBOOK':
      return action.payload.book;
    case 'LOGOUT':
      return INITIAL;
    default:
      return state;
  }
};

export default homeBookReducer;
