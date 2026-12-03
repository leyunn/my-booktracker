const INITIAL = { id: 0, pos: 0, volumeCount: 0 };

const currentShelfReducer = (state = INITIAL, action) => {
  switch (action.type) {
    case 'SET_CURRENT_SHELF':
      return { ...action.payload.shelf, pos: action.payload.pos };
    case 'LOGOUT':
      return INITIAL;
    default:
      return state;
  }
};

export default currentShelfReducer;
