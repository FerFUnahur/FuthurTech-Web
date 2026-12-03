const { Sequelize } = require('sequelize');
const path = require('path');

let sequelize;

if (process.env.DATABASE_URL) {
  const usarSsl = process.env.DB_SSL === 'true';
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    logging: false,
    dialectOptions: usarSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
    pool: { max: 10, min: 0, idle: 10000 },
  });
} else {
  if (process.env.NODE_ENV === 'production') {
    console.warn('ATENCIÓN: producción sin DATABASE_URL, se usa SQLite local');
  }
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: process.env.SQLITE_PATH || path.join(__dirname, '..', '..', 'database.sqlite'),
    logging: false,
  });
}

module.exports = sequelize;