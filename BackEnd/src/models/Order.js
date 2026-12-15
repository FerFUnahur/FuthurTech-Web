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

  // Forma de pago y descuento
  paymentMethod: { type: DataTypes.STRING(15), allowNull: true, defaultValue: 'sipago' }, 
  subtotal: { type: DataTypes.FLOAT, allowNull: true },  
  discount: { type: DataTypes.FLOAT, allowNull: true, defaultValue: 0 },
  discountCode: { type: DataTypes.STRING(30), allowNull: true }, 

  deliveryMethod: { type: DataTypes.STRING(10), allowNull: true },
  recipientName: { type: DataTypes.STRING(100), allowNull: true },
  phone: { type: DataTypes.STRING(20), allowNull: true },
  dni: { type: DataTypes.STRING(10), allowNull: true },
  address: { type: DataTypes.STRING(200), allowNull: true },
  city: { type: DataTypes.STRING(100), allowNull: true },
  province: { type: DataTypes.STRING(40), allowNull: true },
  postalCode: { type: DataTypes.STRING(10), allowNull: true },
  notes: { type: DataTypes.STRING(500), allowNull: true },
  
  // Datos de facturación
  billingName: { type: DataTypes.STRING(100), allowNull: true },
  billingDocType: { type: DataTypes.STRING(4), allowNull: true },       // DNI, CUIT o CUIL
  billingDocNumber: { type: DataTypes.STRING(11), allowNull: true },
  billingTaxCondition: { type: DataTypes.STRING(25), allowNull: true }, // consumidor_final, monotributista, ...
  billingAddress: { type: DataTypes.STRING(200), allowNull: true },
  billingCity: { type: DataTypes.STRING(100), allowNull: true },
  billingProvince: { type: DataTypes.STRING(40), allowNull: true },
  billingPostalCode: { type: DataTypes.STRING(10), allowNull: true },
  billingEmail: { type: DataTypes.STRING(150), allowNull: true },
}, { timestamps: true });

module.exports = Order;