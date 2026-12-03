const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const tripsRouter = require('./routes/trips');
const aiRouter = require('./routes/ai');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', app: 'AI Travel Planner API' }));
app.use('/api/trips', tripsRouter);
app.use('/api/ai', aiRouter);

app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.get('/{*splat}', (_req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html')));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    error: process.env.NODE_ENV === 'production' ? 'Server error. Please try again.' : err.message
  });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`AI Travel Planner running at http://localhost:${port}`));