const byDate = (x, y) => (x.time < y.time ? -1 : x.time > y.time ? 1 : 0);

const upsert = (state, id, fields) => (state.some((b) => b.id === id)
  ? state.map((b) => (b.id === id ? { ...b, ...fields } : b))
  : [...state, { id, ...fields }]);

const updateDb = (state, id, fn) => state.map((b) => (b.id === id && b.db ? { ...b, db: fn(b.db) } : b));

const updateNotes = (state, id, fn) => updateDb(state, id, (db) => ({ ...db, notes: fn(db.notes || []) }));

const booksInfoReducer = (state = [], action) => {
  const { payload } = action;
  switch (action.type) {
    case 'SAVE_IMAGE':
      return upsert(state, payload.id, { image: payload.image });
    case 'SAVE_DESCRIPTION':
      return upsert(state, payload.id, { description: payload.description });
    case 'SAVE_DB_INFO':
      return upsert(state, payload.id, { db: payload.db });
    case 'SAVE_RATING':
      return updateDb(state, payload.id, (db) => ({ ...db, rating: payload.rating }));
    case 'SAVE_PAGENOW':
      return updateDb(state, payload.id, (db) => ({ ...db, pagenow: payload.pagenow }));
    case 'SAVE_REVIEW':
      return updateDb(state, payload.id, (db) => ({ ...db, review: payload.review }));
    case 'UPDATE_NOTE':
      return updateNotes(state, payload.id, (notes) => notes
        .map((n, i) => (i === payload.notepos ? { time: payload.time, content: payload.content } : n))
        .sort(byDate));
    case 'DELETE_NOTE':
      return updateNotes(state, payload.id, (notes) => notes.filter((n, i) => i !== payload.notepos));
    case 'VALIDATE_NOTE':
      return updateNotes(state, payload.id, (notes) => {
        const exists = notes.some((n) => n.time === payload.date);
        if (!payload.content) return notes.filter((n) => n.time !== payload.date);
        if (exists) return notes.map((n) => (n.time === payload.date ? { ...n, content: payload.content } : n));
        return [...notes, { time: payload.date, content: payload.content }].sort(byDate);
      });
    case 'CLEARDATA':
      return state.map((b) => ({ ...b, db: { rating: 0, review: '', notes: [], pagenow: 0 } }));
    case 'LOGOUT':
      return [];
    default:
      return state;
  }
};

export default booksInfoReducer;
