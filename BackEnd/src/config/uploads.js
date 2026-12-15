const path = require('path');
const fs = require('fs');
const express = require('express');

// Carpeta donde se guardan las fotos subidas. No va al repositorio (está en .gitignore).
const CARPETA_UPLOADS = process.env.UPLOADS_DIR || path.join(__dirname, '..', '..', 'uploads');
const CARPETA_PRODUCTOS = path.join(CARPETA_UPLOADS, 'productos');

function asegurarCarpetas() {
  fs.mkdirSync(CARPETA_PRODUCTOS, { recursive: true });
}

function servirUploads(app) {
  asegurarCarpetas();
  // Cada foto tiene un nombre único, así que el navegador la puede guardar en caché mucho tiempo
  app.use('/uploads', express.static(CARPETA_UPLOADS, {
    index: false,
    fallthrough: false,
    maxAge: '365d',
    immutable: true,
  }));
}

module.exports = { CARPETA_PRODUCTOS, asegurarCarpetas, servirUploads };
