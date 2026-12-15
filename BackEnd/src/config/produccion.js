const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');

const CARPETA_FRONT = path.join(__dirname, '..', '..', '..', 'FrontEnd', 'dist');
const INDEX_FRONT = path.join(CARPETA_FRONT, 'index.html');

function seguridadHttp(app) {
  app.disable('x-powered-by');
  const proxy = process.env.TRUST_PROXY;
  if (proxy) app.set('trust proxy', /^\d+$/.test(proxy) ? Number(proxy) : proxy);

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'blob:', 'https:'], 
        'frame-src': ["'self'", 'https:'],           
        'upgrade-insecure-requests': null,          
      },
    },
  }));
}

function servirFrontend(app) {
  app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

  if (!fs.existsSync(INDEX_FRONT)) {
    console.log('No hay build del front (FrontEnd/dist): solo se sirve la API');
    return;
  }

  app.use(express.static(CARPETA_FRONT, {
    index: false,
    setHeaders: (res, archivo) => {
      if (archivo.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(INDEX_FRONT);
  });
}

module.exports = { seguridadHttp, servirFrontend };