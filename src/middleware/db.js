const mongoose = require('mongoose');
const config = require('../config');

let pending;

// On Vercel only app.js runs (not server.js), so connect on the first request and reuse it.
async function connectDb(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      pending = pending || mongoose.connect(config.mongoUri);
      await pending;
    }
    next();
  } catch (err) {
    pending = undefined;
    next(err);
  }
}

module.exports = connectDb;
