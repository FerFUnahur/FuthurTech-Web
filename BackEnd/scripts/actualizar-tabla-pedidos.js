const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const { DataTypes } = require('sequelize');
const sequelize = require('../src/config/database');
const { Order } = require('../src/models');

const COLUMNAS = {
  // Datos de entrega
  deliveryMethod: { type: DataTypes.STRING(10), allowNull: true },
  recipientName: { type: DataTypes.STRING(100), allowNull: true },
  phone: { type: DataTypes.STRING(20), allowNull: true },
  dni: { type: DataTypes.STRING(10), allowNull: true },
  address: { type: DataTypes.STRING(200), allowNull: true },
  city: { type: DataTypes.STRING(100), allowNull: true },
  province: { type: DataTypes.STRING(40), allowNull: true },
  postalCode: { type: DataTypes.STRING(10), allowNull: true },
  notes: { type: DataTypes.STRING(500), allowNull: true },
  // Forma de pago y descuento
  paymentMethod: { type: DataTypes.STRING(15), allowNull: true, defaultValue: 'sipago' },
  subtotal: { type: DataTypes.FLOAT, allowNull: true },
  discount: { type: DataTypes.FLOAT, allowNull: true, defaultValue: 0 },
  discountCode: { type: DataTypes.STRING(30), allowNull: true },
};

async function main() {
  const qi = sequelize.getQueryInterface();
  const tabla = Order.getTableName();
  const existentes = await qi.describeTable(tabla);

  for (const [nombre, definicion] of Object.entries(COLUMNAS)) {
    if (existentes[nombre]) {
      console.log(`- ${nombre}: ya existe`);
    } else {
      await qi.addColumn(tabla, nombre, definicion);
      console.log(`+ ${nombre}: agregada`);
    }
  }
  console.log('\nListo. Ya podés levantar el servidor.');
}

main()
  .catch((err) => {
    console.error(`\nError: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());