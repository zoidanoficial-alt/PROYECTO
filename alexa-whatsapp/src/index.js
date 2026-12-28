import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { almacenArchivo } from './archivo.js';
import { crearAvisador } from './avisos.js';
import { Bandeja } from './bandeja.js';
import { Contactos } from './contactos.js';
import { crearServidor } from './servidor.js';
import { crearSkill } from './skill.js';
import { WhatsApp } from './whatsapp.js';

process.umask(0o077); // data/ guarda la sesión de WhatsApp: solo para este usuario

const ruta = (r) => fileURLToPath(new URL(`../${r}`, import.meta.url));
const salir = (mensaje) => {
  console.error(mensaje);
  process.exit(1);
};

if (existsSync(ruta('.env'))) process.loadEnvFile(ruta('.env'));
const env = process.env;

if (!/^amzn1\.ask\.skill\.[0-9a-f-]{36}$/.test(env.ALEXA_SKILL_ID ?? '')) {
  salir('Falta ALEXA_SKILL_ID en .env (o no es válido).');
}
const pin = env.PIN || null;
if (pin && !/^[1-9]\d{3}$/.test(pin)) salir('PIN debe tener 4 dígitos y no empezar con 0.');
if (!pin && env.SIN_PIN !== 'true') salir('Define PIN en .env (o SIN_PIN=true si aceptas el riesgo).');
if (!existsSync(ruta('contactos.json'))) {
  salir('Falta contactos.json. Copia contactos.example.json y edítalo.');
}

let contactos;
try {
  contactos = new Contactos(JSON.parse(readFileSync(ruta('contactos.json'), 'utf8')));
} catch (e) {
  salir(`contactos.json: ${e.message}`);
}

const bandeja = new Bandeja(almacenArchivo(ruta('data/bandeja.json')));
const whatsapp = new WhatsApp({
  rutaAuth: ruta('data/auth'),
  bandeja,
  contactos,
  incluirGrupos: env.INCLUIR_GRUPOS === 'true',
  numero: (env.WHATSAPP_NUMERO ?? '').replace(/\D/g, '') || null,
  anunciar: env.ANUNCIAR || 'contactos',
  avisar: crearAvisador({ token: env.VOICEMONKEY_TOKEN, device: env.VOICEMONKEY_DEVICE }),
});

const skill = crearSkill({ skillId: env.ALEXA_SKILL_ID, pin, contactos, bandeja, whatsapp });
const puerto = Number(env.PORT) || 3000;
// Solo escucha en esta máquina; el túnel HTTPS es quien lo publica.
crearServidor(skill).listen(puerto, '127.0.0.1', (error) => {
  if (error) salir(`No pude abrir el puerto ${puerto}: ${error.message}`);
  console.log(`Servidor listo en http://127.0.0.1:${puerto}/alexa`);
});
await whatsapp.iniciar();
