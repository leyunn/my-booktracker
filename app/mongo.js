const mongoose = require('mongoose');

const connect = () => {
  mongoose.connection.on('error', (err) => console.error('Mongo connection error:', err.message));
  mongoose.connection.once('open', () => console.log('Mongo database connected!'));
  return mongoose.connect(process.env.MONGO_URL);
};

module.exports = { connect };
