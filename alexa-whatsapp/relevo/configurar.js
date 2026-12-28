// Publica el relevo en tu cuenta de Cloudflare y muestra el QR para el teléfono.
// Repetirlo genera una clave nueva y desvincula el teléfono anterior.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-terminal';

const aqui = fileURLToPath(new URL('.', import.meta.url));
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));

function correr(args, opciones = {}) {
  const r = spawnSync(process.execPath, [wrangler, ...args], { cwd: aqui, stdio: 'inherit', ...opciones });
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

const skillId = await pedir(
  'Skill ID (consola de Alexa > Endpoint): ',
  /^amzn1\.ask\.skill\.[0-9a-f-]{36}$/,
  'Debe verse así: amzn1.ask.skill.xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
);
const pin = await pedir('PIN de 4 dígitos para Alexa: ', /^[1-9]\d{3}$/, 'Cuatro dígitos, sin empezar con 0.');
rl.pause();

console.log('\nPublicando. La primera vez se abrirá el navegador para entrar a Cloudflare...\n');
const tmp = mkdtempSync(join(tmpdir(), 'relevo-'));
let url;
try {
  const salida = join(tmp, 'salida.ndjson');
  correr(['deploy'], { env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: salida } });
  url = readFileSync(salida, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .flatMap((e) => (e.type === 'deploy' ? (e.targets ?? []) : []))
    .find((t) => t.includes('.workers.dev'));
} catch {
  // se pide abajo
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
if (!url) {
  rl.resume();
  url = await pedir('Copia la dirección https://... que salió arriba: ', /^https:\/\/\S+$/, 'Debe empezar con https://');
}
rl.close();
const base = new URL(url.startsWith('http') ? url : `https://${url}`).origin;

const clave = randomBytes(32).toString('base64url');
correr(['secret', 'bulk'], {
  input: JSON.stringify({ ALEXA_SKILL_ID: skillId, PIN: pin, CLAVE_TELEFONO: clave }),
  stdio: ['pipe', 'inherit', 'inherit'],
});

const enlace = `${base}/vincular#${clave}`;
console.log(`\n1) Pega esto en la consola de Alexa (Endpoint > HTTPS > Default Region):\n\n   ${base}/alexa\n`);
console.log('2) Escanea este QR con la cámara del Android. Es una contraseña: no lo compartas.\n');
qrcode.generate(enlace, { small: true });
console.log(`\n   ${enlace}\n`);
