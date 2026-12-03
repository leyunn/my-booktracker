const mongoose = require('mongoose');
const router = require('express').Router();
const { requireAuth } = require('../lib/auth');

const { Schema } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, maxlength: 100 },
  mail: { type: String, required: true, unique: true },
  homebook: String,
  books: [{
    id: { type: String, required: true },
    review: String,
    pagenow: Number,
    rating: Number,
    notes: [{ time: String, content: String }],
  }],
});

const UserModel = mongoose.models.User || mongoose.model('User', userSchema);

const MAX_TEXT = 20000;
const MAX_NOTES = 500;
const BOOK_ID = /^[\w-]+$/;

const isName = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 100;
const isText = (v) => typeof v === 'string' && v.length <= MAX_TEXT;
const isNotes = (v) => Array.isArray(v) && v.length <= MAX_NOTES
  && v.every((n) => n && isText(n.time) && isText(n.content));

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server is having some trouble.');
  }
};

const findBook = (user, id) => {
  let book = user.books.find((b) => b.id === id);
  if (!book) {
    user.books.push({ id });
    book = user.books[user.books.length - 1];
  }
  return book;
};

router.use(requireAuth);

const withUser = (fn) => handle(async (req, res) => {
  const user = await UserModel.findOne({ mail: req.email });
  if (!user) return res.status(404).send("You haven't signed up yet.");
  await fn(req, res, user);
});

const withBook = (fn) => withUser(async (req, res, user) => {
  if (!BOOK_ID.test(req.params.id)) return res.status(400).send('Invalid book id');
  await fn(req, res, user, findBook(user, req.params.id));
});

router.post('/signup', handle(async (req, res) => {
  const { name } = req.body || {};
  if (!isName(name)) return res.status(400).send('Invalid name');
  if (await UserModel.exists({ mail: req.email })) return res.status(403).send('User exist.');
  await UserModel.create({ mail: req.email, name: name.trim() });
  res.sendStatus(200);
}));

router.get('/me', withUser(async (req, res, user) => {
  res.send({ name: user.name, mail: user.mail, homebook: user.homebook });
}));

router.put('/me/name', withUser(async (req, res, user) => {
  const { name } = req.body || {};
  if (!isName(name)) return res.status(400).send('Invalid name');
  user.name = name.trim();
  await user.save();
  res.sendStatus(204);
}));

router.delete('/me/books', withUser(async (req, res, user) => {
  user.books = [];
  await user.save();
  res.sendStatus(204);
}));

router.put('/me/homebook', withUser(async (req, res, user) => {
  const { id } = req.body || {};
  if (typeof id !== 'string' || !BOOK_ID.test(id)) return res.status(400).send('Invalid book id');
  user.homebook = id;
  await user.save();
  res.sendStatus(204);
}));

router.delete('/me/homebook', withUser(async (req, res, user) => {
  user.homebook = null;
  await user.save();
  res.sendStatus(204);
}));

router.get('/books/:id', withUser(async (req, res, user) => {
  const book = user.books.find((b) => b.id === req.params.id);
  if (!book) return res.sendStatus(204);
  res.send(book);
}));

router.put('/books/:id/rating', withBook(async (req, res, user, book) => {
  const rating = Number((req.body || {}).rating);
  if (!Number.isInteger(rating) || rating < 0 || rating > 5) return res.status(400).send('Invalid rating');
  book.rating = rating;
  await user.save();
  res.sendStatus(204);
}));

router.put('/books/:id/page', withBook(async (req, res, user, book) => {
  const page = Number((req.body || {}).page);
  if (!Number.isInteger(page) || page < 0) return res.status(400).send('Invalid page');
  book.pagenow = page;
  await user.save();
  res.sendStatus(204);
}));

router.put('/books/:id/review', withBook(async (req, res, user, book) => {
  const { review } = req.body || {};
  if (!isText(review)) return res.status(400).send('Invalid review');
  book.review = review;
  await user.save();
  res.sendStatus(204);
}));

router.delete('/books/:id/review', withBook(async (req, res, user, book) => {
  book.review = null;
  await user.save();
  res.sendStatus(204);
}));

router.put('/books/:id/notes', withBook(async (req, res, user, book) => {
  const { notes } = req.body || {};
  if (!isNotes(notes)) return res.status(400).send('Invalid notes');
  book.notes = notes.map(({ time, content }) => ({ time, content }));
  await user.save();
  res.sendStatus(204);
}));

module.exports = router;
module.exports.UserModel = UserModel;
