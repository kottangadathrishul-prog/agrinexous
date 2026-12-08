const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { getStore } = require('./db');
const { createAuthRouter } = require('./routes/auth');
const { createCropsRouter } = require('./routes/crops');
const { createMarketRouter } = require('./routes/market');

function createApp(customStore) {
  const store = customStore || getStore();
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'Agrinexous',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(store));
  app.use('/api', createCropsRouter(store));
  app.use('/api', createMarketRouter(store));

  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

module.exports = {
  createApp,
};
