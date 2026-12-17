const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const { DataTypes } = require('sequelize');
const sequelize = require('../src/config/database');
const { Order, Email, User } = require('../src/models');

const texto = (largo) => ({ type: DataTypes.STRING(largo), allowNull: true });

const COLUMNAS_PEDIDOS = {
  // Datos de entrega
  deliveryMethod: texto(10),
  recipientName: texto(100),
  phone: texto(20),
  dni: texto(10),
  address: texto(200),
  city: texto(100),
  province: texto(40),
  postalCode: texto(10),
  notes: texto(500),
  // Forma de pago y descuento
  paymentMethod: { type: DataTypes.STRING(15), allowNull: true, defaultValue: 'sipago' },
  subtotal: { type: DataTypes.FLOAT, allowNull: true },
  discount: { type: DataTypes.FLOAT, allowNull: true, defaultValue: 0 },
  discountCode: texto(30),
  // Datos de facturación
  billingName: texto(100),
  billingDocType: texto(4),
  billingDocNumber: texto(11),
  billingTaxCondition: texto(25),
  billingAddress: texto(200),
  billingCity: texto(100),
  billingProvince: texto(40),
  billingPostalCode: texto(10),
  billingEmail: texto(150),
};

const COLUMNAS_USUARIOS = {
  phone: texto(20),
};

const COLUMNAS_MAILS = {
  attachment: texto(20),
  orderId: { type: DataTypes.INTEGER, allowNull: true },
};

async function agregarColumnas(qi, modelo, columnas) {
  const tabla = modelo.getTableName();
  const existentes = await qi.describeTable(tabla);
  console.log(`\nTabla ${tabla}:`);
  for (const [nombre, definicion] of Object.entries(columnas)) {
    if (existentes[nombre]) {
      console.log(`- ${nombre}: ya existe`);
    } else {
      await qi.addColumn(tabla, nombre, definicion);
      console.log(`+ ${nombre}: agregada`);
    }
  }
}

async function main() {
  const qi = sequelize.getQueryInterface();
  await agregarColumnas(qi, Order, COLUMNAS_PEDIDOS);
  await agregarColumnas(qi, Email, COLUMNAS_MAILS);
  await agregarColumnas(qi, User, COLUMNAS_USUARIOS);
  console.log('\nListo. Reiniciá el servidor para que tome los cambios.');
}

main()
  .catch((err) => {
    console.error(`\nError: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());