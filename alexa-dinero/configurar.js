// Publica la skill en tu cuenta de Cloudflare. Repetirlo no borra lo anotado.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const aqui = fileURLToPath(new URL('.', import.meta.url));
const wrangler = fileURLToPath(new URL('./node_modules/wrangler/bin/wrangler.js', import.meta.url));

function correr(args, opciones = {}) {
  const r = spawnSync(process.execPath, [wrangler, ...args], { cwd: aqui, stdio: 'inherit', ...opciones });
  if (r.status !== 0) {
    console.error(`\nFalló "wrangler ${args.join(' ')}". Corrige el error de arriba y repite.`);
    process.exit(1);
  }
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
let skillId;
for (;;) {
  skillId = (await rl.question('Skill ID de "mi dinero" (consola de Alexa > Endpoint): ')).trim();
  if (/^amzn1\.ask\.skill\.[0-9a-f-]{36}$/.test(skillId)) break;
  console.log('Debe verse así: amzn1.ask.skill.xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx');
}
rl.close();

console.log('\nPublicando...\n');
const tmp = mkdtempSync(join(tmpdir(), 'dinero-'));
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
  // se muestra la instrucción de abajo
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

correr(['secret', 'bulk'], {
  input: JSON.stringify({ ALEXA_SKILL_ID: skillId }),
  stdio: ['pipe', 'inherit', 'inherit'],
});

const base = url
  ? new URL(url.startsWith('http') ? url : `https://${url}`).origin
  : 'LA-DIRECCIÓN-https-QUE-SALIÓ-ARRIBA';
console.log(`\nLISTO. Pega esto en la consola de Alexa (Endpoint > HTTPS > Default Region):\n\n   ${base}/alexa\n`);
