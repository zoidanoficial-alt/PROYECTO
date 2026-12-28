// Genera data/modelo-es-MX.json con los nombres reales de contactos.json,
// para que Alexa los reconozca mejor. No incluye los teléfonos.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Contactos } from './contactos.js';

const ruta = (r) => fileURLToPath(new URL(`../${r}`, import.meta.url));
const modelo = JSON.parse(readFileSync(ruta('modelo/es-MX.json'), 'utf8'));
const { lista } = new Contactos(JSON.parse(readFileSync(ruta('contactos.json'), 'utf8')));
modelo.interactionModel.languageModel.types.find((t) => t.name === 'CONTACTO').values = lista.map(
  ({ nombre, alias }) => ({ name: { value: nombre, synonyms: alias } }),
);
mkdirSync(ruta('data'), { recursive: true, mode: 0o700 });
writeFileSync(ruta('data/modelo-es-MX.json'), JSON.stringify(modelo, null, 2));
console.log('Listo: data/modelo-es-MX.json. Pégalo en la consola de Alexa (JSON Editor).');
