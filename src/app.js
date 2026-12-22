const path = require('path');
const express = require('express');
const cors = require('cors');
const config = require('./config');
const connectDb = require('./middleware/db');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors({ origin: config.corsOrigins }));
app.use(express.json());
// Frontend. Locally Express serves it; on Vercel the public/ folder is served automatically.
app.use(express.static(path.join(__dirname, '..', 'public')));

// Vercel ignores express.static, so send the home page to the file its CDN serves.
app.get('/', (req, res) => res.redirect('/index.html'));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', connectDb);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/requests', require('./routes/requests'));

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
