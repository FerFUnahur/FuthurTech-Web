const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Order = sequelize.define('Order', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  total: { type: DataTypes.FLOAT, allowNull: false },
  status: {
    type: DataTypes.ENUM('pendiente', 'pagado', 'enviado', 'entregado', 'cancelado', 'revision'),
    defaultValue: 'pendiente',
  },
  providerOrderId: { type: DataTypes.STRING, allowNull: true, unique: true },
  paymentId: { type: DataTypes.STRING, allowNull: true },
  paidAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true });

module.exports = Order;