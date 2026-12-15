require('dotenv').config();

if (!process.env.JWT_SECRET) {
  throw new Error('Falta JWT_SECRET en BackEnd/.env');
}
const production = process.env.NODE_ENV === 'production';
const resetRequested = process.argv.includes('--seed') || process.argv.includes('--force');
if (production && resetRequested) {
  throw new Error('--seed y --force están deshabilitados en producción');
}

const express = require('express');
const cors = require('cors');
const sequelize = require('./src/config/database');
const { seguridadHttp, servirFrontend } = require('./src/config/produccion');
const { servirUploads } = require('./src/config/uploads');
require('./src/models/index');
const { sincronizarOrdenesPendientes } = require('./src/services/sipago.service');
const { sendPendingEmails } = require('./src/services/mail.service');

const app = express();
seguridadHttp(app);
const PORT = process.env.PORT || 3001;

app.use(cors(process.env.CORS_ORIGIN ? { origin: process.env.CORS_ORIGIN } : {}));
// SiPago puede mandar los avisos como application/vnd.api+json.
app.use(express.json({ limit: '100kb', type: ['application/json', 'application/vnd.api+json'] }));

app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/users', require('./src/routes/userRoutes'));
app.use('/api/categories', require('./src/routes/categoryRoutes'));
app.use('/api/products', require('./src/routes/productRoutes'));
app.use('/api/orders', require('./src/routes/orderRoutes'));
app.use('/api/courses', require('./src/routes/courseRoutes'));
app.use('/api/courses', require('./src/routes/moduleRoutes'));
app.use('/api', require('./src/routes/lessonRoutes'));
app.use('/api', require('./src/routes/enrollmentRoutes'));
app.use('/api/certificates', require('./src/routes/certificateRoutes'));
app.use('/api/webhooks', require('./src/routes/webhookRoutes'));
app.use('/api/contact', require('./src/routes/contactRoutes'));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
servirUploads(app);
servirFrontend(app);

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error(error);
  res.status(error.status && error.status < 500 ? error.status : 500).json({ error: 'Error interno' });
});

if (process.argv.includes('--seed')) {
  require('./src/seeders/seed')().then(() => {
    console.log('Seed completado');
    process.exit(0);
  });
} else {
  sequelize.sync({ force: process.argv.includes('--force') }).then(() => {
    console.log('Base de datos sincronizada');
    setInterval(() => sincronizarOrdenesPendientes().catch(console.error), 5 * 60 * 1000);
    setInterval(() => sendPendingEmails().catch(console.error), 30 * 1000);
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  });
}