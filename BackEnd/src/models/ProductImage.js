const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Fotos de un producto. La de position 0 es la principal (la que se ve en las cards).
const ProductImage = sequelize.define('ProductImage', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  productId: { type: DataTypes.INTEGER, allowNull: false },
  url: { type: DataTypes.STRING(300), allowNull: false },
  position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, { timestamps: true });

module.exports = ProductImage;
