import allReducers from '../reducers';
import * as a from '../actions';

// Frozen state makes any in-place mutation throw, which is how stale-UI bugs show up in Redux.
const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(deepFreeze);
  }
  return o;
};
const init = () => allReducers(undefined, { type: '@@INIT' });
const run = (state, ...actions) => actions.reduce((s, act) => allReducers(deepFreeze(s), act), state);
const book = (id, extra = {}) => ({ id, volumeInfo: { title: `T${id}`, authors: ['A'], pageCount: 100, extra: 'dropped', ...extra } });
const shelves = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 7 }, { id: 8 }, { id: 11 }];

describe('auth and user', () => {
  test('login, refresh token, rename', () => {
    const s = run(init(), a.login({ name: 'Ann', token: 't1' }), a.refresh('t2'), a.rename('Annie'));
    expect(s.logIn).toBe(true);
    expect(s.userData).toEqual({ name: 'Annie', token: 't2' });
  });

  test('logout clears every piece of the previous user\'s data', () => {
    const s = run(init(),
      a.login({ name: 'Ann', token: 't1' }),
      a.loadBookshelves(shelves),
      a.loadDefaultshelves({ id: 0, books: [book('b1')] }),
      a.sethomebook({ id: 'b1' }),
      a.savedbinfo({ id: 'b1', db: { notes: [{ time: '2026-01-01', content: 'secret' }] } }),
      a.setcurrentbook({ id: 'b1' }),
      a.logout());
    const fresh = init();
    expect(s.logIn).toBe(false);
    expect(s.userData).toEqual({});
    ['bookshelves', 'defaultshelves', 'booksInfo', 'homeBook', 'currentBook', 'currentshelf']
      .forEach((key) => expect(s[key]).toEqual(fresh[key]));
  });

  test('logout keeps device preferences', () => {
    const s = run(init(), a.setremember(false), a.addsearchHistory('dune'), a.login({}), a.logout());
    expect(s.rememberme).toBe(false);
    expect(s.searchHistory).toEqual(['dune']);
  });
});

describe('modals', () => {
  test.each([
    ['logInModal', a.lopen(), a.lclose()],
    ['signUpModal', a.sopen(), a.sclose()],
    ['aboutModal', a.aopen(), a.aclose()],
    ['bookDetailModal', a.bopen(), a.bclose()],
    ['searchResultModal', a.sropen(), a.srclose()],
    ['notesBoxModal', a.nbopen(), a.nbclose()],
    ['revieweditorModal', a.reopen(), a.reclose()],
    ['settingModal', a.sbopen(), a.sbclose()],
  ])('%s opens and closes', (key, open, close) => {
    const isOpen = (v) => (v && typeof v === 'object' ? v.open : v);
    const opened = run(init(), open);
    expect(isOpen(opened[key])).toBeTruthy();
    expect(isOpen(run(opened, close)[key])).toBeFalsy();
  });

  test('confirm modal keeps its title on close', () => {
    const s = run(init(), a.copen('log out'), a.cclose());
    expect(s.confirmModal).toEqual({ open: false, title: 'log out' });
  });
});

describe('bookshelves', () => {
  test('load drops Google system shelves and sorts by id', () => {
    const s = run(init(), a.loadBookshelves([...shelves].reverse()));
    expect(s.bookshelves.map((x) => x.id)).toEqual([0, 2, 3, 4, 11]);
  });

  test('load, add, delete, clear books without mutating state', () => {
    let s = run(init(), a.loadBookshelves([{ id: 2, volumeCount: 1 }]), a.loadbooks({ pos: 0, books: [book('b1')] }));
    expect(s.bookshelves[0].books.data[0].volumeInfo).not.toHaveProperty('extra');

    s = run(s, a.addbook({ pos: 0, book: book('b2') }));
    expect(s.bookshelves[0].books.data.map((b) => b.id)).toEqual(['b2', 'b1']);
    expect(s.bookshelves[0].volumeCount).toBe(2);

    expect(run(s, a.addbook({ pos: 0, book: book('b2') }))).toBe(s);

    s = run(s, a.deletebook({ pos: 0, id: 'b1' }));
    expect(s.bookshelves[0].books.data.map((b) => b.id)).toEqual(['b2']);
    expect(s.bookshelves[0].volumeCount).toBe(1);

    s = run(s, a.clearshelf(0));
    expect(s.bookshelves[0]).toMatchObject({ volumeCount: 0, books: { load: true, data: [] } });
  });

  test('default shelves add, dedupe, delete, clear', () => {
    let s = run(init(), a.loadBookshelves([{ id: 2 }, { id: 3 }]), a.loadDefaultshelves({ id: 1, books: [book('b1')] }));
    s = run(s, a.addDefaultBook({ id: 1, book: book('b2') }), a.addDefaultBook({ id: 1, book: book('b2') }));
    expect(s.defaultshelves[1].map((b) => b.id)).toEqual(['b2', 'b1']);
    s = run(s, a.deleteDefaultBook({ pos: 1, id: 'b1' }));
    expect(s.defaultshelves[1].map((b) => b.id)).toEqual(['b2']);
    expect(run(s, a.clearshelf(1)).defaultshelves[1]).toEqual([]);
  });

  test('setting the current shelf does not modify the shelf in the store', () => {
    let s = run(init(), a.loadBookshelves([{ id: 2, volumeCount: 0 }]));
    s = run(s, a.setcurrentshelf({ shelf: s.bookshelves[0], pos: 0 }));
    expect(s.currentshelf).toEqual({ id: 2, volumeCount: 0, pos: 0 });
    expect(s.bookshelves[0]).not.toHaveProperty('pos');
  });
});

describe('booksInfo', () => {
  const withDb = (notes = []) => run(init(), a.savedbinfo({ id: 'b1', db: { rating: 0, pagenow: 0, review: '', notes } }));

  test('saves image, description and db info per book', () => {
    const s = run(init(), a.saveimage({ id: 'b1', image: 'i' }), a.savedescription({ id: 'b1', description: 'd' }));
    expect(s.booksInfo).toEqual([{ id: 'b1', image: 'i', description: 'd' }]);
  });

  test('updates rating, page and review', () => {
    const s = run(withDb(), a.saverating({ id: 'b1', rating: 4 }), a.savepagenow({ id: 'b1', pagenow: 9 }), a.savereview({ id: 'b1', review: 'r' }));
    expect(s.booksInfo[0].db).toMatchObject({ rating: 4, pagenow: 9, review: 'r' });
  });

  test('validatenote creates, edits, sorts and deletes empty notes', () => {
    let s = withDb([{ time: '2026-03-01', content: 'march' }]);
    s = run(s, a.validatenote({ id: 'b1', date: '2026-01-15', content: 'jan' }));
    expect(s.booksInfo[0].db.notes.map((n) => n.time)).toEqual(['2026-01-15', '2026-03-01']);
    s = run(s, a.validatenote({ id: 'b1', date: '2026-01-15', content: 'edited' }));
    expect(s.booksInfo[0].db.notes[0].content).toBe('edited');
    s = run(s, a.validatenote({ id: 'b1', date: '2026-01-15', content: '' }));
    expect(s.booksInfo[0].db.notes.map((n) => n.time)).toEqual(['2026-03-01']);
  });

  test('updatenote edits content or moves the date; deletenote removes', () => {
    let s = withDb([{ time: '2026-01-01', content: 'a' }, { time: '2026-02-01', content: 'b' }]);
    s = run(s, a.updatenote({ id: 'b1', notepos: 0, content: 'a2', time: '2026-01-01' }));
    expect(s.booksInfo[0].db.notes[0].content).toBe('a2');
    s = run(s, a.updatenote({ id: 'b1', notepos: 0, content: 'a3', time: '2026-03-01' }));
    expect(s.booksInfo[0].db.notes.map((n) => n.time)).toEqual(['2026-02-01', '2026-03-01']);
    s = run(s, a.deletenote({ id: 'b1', notepos: 0 }));
    expect(s.booksInfo[0].db.notes.map((n) => n.content)).toEqual(['a3']);
  });

  test('cleardata resets every book', () => {
    const s = run(withDb([{ time: 't', content: 'c' }]), a.cleardata());
    expect(s.booksInfo[0].db).toEqual({ rating: 0, review: '', notes: [], pagenow: 0 });
  });
});

describe('misc', () => {
  test('search history is unique', () => {
    expect(run(init(), a.addsearchHistory('x'), a.addsearchHistory('x'), a.addsearchHistory('y')).searchHistory).toEqual(['x', 'y']);
  });

  test('tab, keyword, homebook, current book', () => {
    const s = run(init(), a.setTab(2), a.setkeyword('dune'), a.sethomebook({ id: 'h' }), a.setcurrentbook({ id: 'c' }));
    expect([s.tab, s.keyword, s.homeBook, s.currentBook]).toEqual([2, 'dune', { id: 'h' }, { id: 'c' }]);
  });
});
