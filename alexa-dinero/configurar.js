// Publica la skill, la página y la conexión de la app en tu cuenta de Cloudflare.
// Repetirlo no borra lo anotado ni desconecta tus aparatos; `-- --clave-nueva` sí los desconecta.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url));
const ARCHIVO = ruta('./.config.json'); // fuera de git: contiene la clave
const guardado = existsSync(ARCHIVO) ? JSON.parse(readFileSync(ARCHIVO, 'utf8')) : {};
const guardar = () => writeFileSync(ARCHIVO, JSON.stringify(guardado, null, 2), { mode: 0o600 });

/** Abre la página ya conectada. La clave no se imprime, para que no salga en capturas. */
function abrir() {
  const enlace = `${guardado.base}/#${guardado.clave}`;
  const [programa, ...args] = { win32: ['cmd', '/c', 'start', '""', enlace], darwin: ['open', enlace] }[process.platform] ?? ['xdg-open', enlace];
  const r = spawnSync(programa, args, { stdio: 'ignore', windowsVerbatimArguments: true });
  if (r.status !== 0) console.log(`No pude abrir el navegador. El enlace está en ${ARCHIVO}: es "base", luego /# y luego "clave".`);
}

if (process.argv.includes('--abrir')) {
  if (!guardado.base) {
    console.error('Primero ejecuta: npm run publicar');
    process.exit(1);
  }
  abrir();
  process.exit(0);
}

function correr(args, opciones = {}) {
  const r = spawnSync(process.execPath, [ruta('./node_modules/wrangler/bin/wrangler.js'), ...args], {
    cwd: ruta('.'), stdio: 'inherit', ...opciones,
  });
  if (r.status !== 0) {
    console.error(`\nFalló "wrangler ${args.join(' ')}". Corrige el error de arriba y repite.`);
    process.exit(1);
  }
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
async function pedir(pregunta, valido, ayuda) {
  for (;;) {
    const v = (await rl.question(pregunta)).trim();
    if (valido.test(v)) return v;
    console.log(ayuda);
  }
}

if (process.argv.includes('--otra-skill')) delete guardado.skillId;
if (guardado.skillId) console.log(`Skill ID guardado: ${guardado.skillId}\nPara cambiarlo: npm run publicar -- --otra-skill`);
guardado.skillId ??= await pedir(
  'Skill ID (consola de Alexa > Endpoint): ',
  /^amzn1\.ask\.skill\.[0-9a-f-]{36}$/,
  'Debe verse así: amzn1.ask.skill.xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
);
if (process.argv.includes('--clave-nueva')) delete guardado.clave;
guardado.clave ??= randomBytes(32).toString('base64url');
guardar();
rl.pause();

console.log('\nPublicando...\n');
const tmp = mkdtempSync(join(tmpdir(), 'dinero-'));
const salida = join(tmp, 'salida.ndjson');
correr(['deploy'], { env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: salida } });
let url;
try {
  url = readFileSync(salida, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .flatMap((e) => (e.type === 'deploy' ? (e.targets ?? []) : []))
    .find((t) => t.includes('.workers.dev'));
} catch {
  // se pide abajo
}
rmSync(tmp, { recursive: true, force: true });
if (!url) {
  rl.resume();
  url = await pedir('Copia la dirección https://... que salió arriba: ', /^https:\/\/\S+$/, 'Debe empezar con https://');
}
rl.close();
guardado.base = new URL(url.startsWith('http') ? url : `https://${url}`).origin;
guardar();

correr(['secret', 'bulk'], {
  input: JSON.stringify({ ALEXA_SKILL_ID: guardado.skillId, CLAVE_APP: guardado.clave }),
  stdio: ['pipe', 'inherit', 'inherit'],
});

console.log(`\nLISTO. Pega esto en la consola de Alexa (Endpoint > HTTPS > Default Region):\n\n   ${guardado.base}/alexa\n`);
console.log('Abriendo tu página en el navegador. Para abrirla otro día: npm run abrir\n');
abrir();
