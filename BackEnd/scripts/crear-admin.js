const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const bcrypt = require('bcryptjs');
const sequelize = require('../src/config/database');
const { User } = require('../src/models');
const { preguntar, pedirClaveNueva, cerrarConsola } = require('./consola');

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function main() {
  await sequelize.sync(); 

  const adminExistente = await User.findOne({ where: { role: 'admin' } });
  if (adminExistente) {
    throw new Error(`Ya existe un administrador (${adminExistente.email}). Solo puede haber uno. ` +
      'Si perdiste la clave, usá: node scripts/resetear-clave.js');
  }

  console.log('\n=== Crear administrador de FuthurTech ===\n');

  const name = await preguntar('Nombre (3 a 50 caracteres): ');
  if (name.length < 3 || name.length > 50) throw new Error('El nombre debe tener entre 3 y 50 caracteres');

  const email = (await preguntar('Email: ')).toLowerCase();
  if (!EMAIL_VALIDO.test(email)) throw new Error('El email no es válido');
  if (await User.findOne({ where: { email } })) throw new Error('Ya hay una cuenta con ese email');

  const clave = await pedirClaveNueva();

  await User.create({
    name,
    email,
    password: await bcrypt.hash(clave, 10),
    role: 'admin',
    active: true,
  });

  console.log(`\nListo: administrador ${email} creado. Ya podés iniciar sesión en la página.`);
}

main()
  .catch((err) => {
    console.error(`\nError: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => {
    cerrarConsola();
    return sequelize.close();
  });