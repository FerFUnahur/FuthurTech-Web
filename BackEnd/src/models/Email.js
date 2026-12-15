const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Cola de correos: se guardan primero y se envian despues, con reintentos.
const Email = sequelize.define('Email', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  recipient: { type: DataTypes.STRING, allowNull: false },
  replyTo: { type: DataTypes.STRING, allowNull: true },
  subject: { type: DataTypes.STRING, allowNull: false },
  body: { type: DataTypes.TEXT, allowNull: false },
  attempts: { type: DataTypes.INTEGER, defaultValue: 0 },
  nextAttemptAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  sentAt: { type: DataTypes.DATE, allowNull: true },
  attachment: { type: DataTypes.STRING(20), allowNull: true },
  orderId: { type: DataTypes.INTEGER, allowNull: true },
}, { timestamps: true });

module.exports = Email;