const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const bcrypt = require('bcryptjs');
const sequelize = require('../src/config/database');
const { User } = require('../src/models');
const { preguntar, pedirClaveNueva, cerrarConsola } = require('./consola');

async function main() {
  console.log('\n=== Cambiar contraseña de un usuario ===\n');

  const email = (await preguntar('Email de la cuenta: ')).toLowerCase();
  const user = await User.findOne({ where: { email } });
  if (!user) throw new Error('No existe una cuenta con ese email');

  console.log(`Cuenta encontrada: ${user.name} (${user.role})${user.active ? '' : ' - DESACTIVADA'}`);

  const clave = await pedirClaveNueva();
  await user.update({ password: await bcrypt.hash(clave, 10) });

  console.log(`\nListo: contraseña de ${email} actualizada.`);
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