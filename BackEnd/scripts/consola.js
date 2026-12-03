const readline = require('readline');

let rl = null;
let silenciar = false;

function consola() {
  if (!rl) {
    rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: Boolean(process.stdin.isTTY),
    });
    rl._writeToOutput = (s) => { if (!silenciar) rl.output.write(s); };
  }
  return rl;
}

// Pregunta algo por consola. Con oculto = true no muestra lo que se escribe (para claves)
function preguntar(texto, oculto = false) {
  return new Promise((resolve) => {
    silenciar = false;
    consola().question(texto, (respuesta) => {
      if (silenciar) process.stdout.write('\n');
      silenciar = false;
      resolve(respuesta.trim());
    });
    silenciar = oculto;
  });
}

async function pedirClaveNueva() {
  const clave = await preguntar('Contraseña (mínimo 10 caracteres): ', true);
  if (clave.length < 10) throw new Error('La contraseña debe tener al menos 10 caracteres');
  const repetida = await preguntar('Repetí la contraseña: ', true);
  if (clave !== repetida) throw new Error('Las contraseñas no coinciden');
  return clave;
}

function cerrarConsola() {
  if (rl) rl.close();
}

module.exports = { preguntar, pedirClaveNueva, cerrarConsola };