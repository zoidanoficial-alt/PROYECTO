import { createHash, timingSafeEqual } from 'node:crypto';
import { FirmaInvalida, verificarPeticion } from './firma.js';
import { PAGINA_VINCULAR } from './vincular.js';

export { Buzon } from './buzon.js';

const MAX_CUERPO = 100_000;
const sha = (v) => createHash('sha256').update(v).digest();
const buzon = (env) => env.BUZON.get(env.BUZON.idFromName('principal'));

function telefonoAutorizado(request, env) {
  const [, clave] = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '') ?? [];
  return Boolean(clave) && timingSafeEqual(sha(clave), sha(env.CLAVE_TELEFONO));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const ruta = `${request.method} ${pathname}`;

    if (ruta === 'GET /salud') return new Response('ok');
    if (ruta === 'GET /vincular') return new Response(PAGINA_VINCULAR.html, PAGINA_VINCULAR);

    // Sin secretos no se atiende nada: nunca queda abierto por descuido.
    const listo =
      /^amzn1\.ask\.skill\./.test(env.ALEXA_SKILL_ID ?? '') &&
      /^[1-9]\d{3}$/.test(env.PIN ?? '') &&
      (env.CLAVE_TELEFONO ?? '').length >= 32;
    if (!listo) return new Response('Falta configurar el relevo', { status: 503 });

    if (ruta === 'GET /telefono') {
      if (!telefonoAutorizado(request, env)) return new Response('No autorizado', { status: 401 });
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Se esperaba WebSocket', { status: 426 });
      }
      return buzon(env).fetch(request);
    }

    if (ruta === 'POST /alexa') {
      const cuerpo = await request.text();
      if (cuerpo.length > MAX_CUERPO) return new Response('Demasiado grande', { status: 413 });
      let peticion;
      try {
        peticion = await verificarPeticion(cuerpo, request.headers);
      } catch (e) {
        console.error('Petición rechazada:', e.message);
        return new Response('Petición inválida', { status: e instanceof FirmaInvalida ? 400 : 500 });
      }
      const app = (peticion.context?.System?.application ?? peticion.session?.application)?.applicationId;
      if (app !== env.ALEXA_SKILL_ID) return new Response('Otra skill', { status: 403 });
      return Response.json(await buzon(env).alexa(peticion));
    }

    return new Response('No encontrado', { status: 404 });
  },
};
