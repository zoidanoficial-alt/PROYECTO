import { createHash, timingSafeEqual } from 'node:crypto';
import { DurableObject } from 'cloudflare:workers';
import { crearApi, DatoInvalido } from './api.js';
import { crearCuentas } from './cuentas.js';
import { FirmaInvalida, verificarPeticion } from './firma.js';
import { Libro } from './libro.js';
import { crearSkill } from './skill.js';

const MAX_CUERPO = 100_000;
const PROTOCOLO = 'dinero';
const sha = (v) => createHash('sha256').update(v).digest();

/** Único objeto con toda la libreta: aquí escriben Alexa, la página y la app. */
export class Libreta extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.libro = new Libro((consulta, ...datos) => ctx.storage.sql.exec(consulta, ...datos).toArray());
    const cuentas = crearCuentas({ libro: this.libro, zona: env.ZONA });
    this.api = crearApi({ libro: this.libro, cuentas });
    this.skill = crearSkill({ skillId: env.ALEXA_SKILL_ID, libro: this.libro, cuentas });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** Avisa a las pantallas abiertas si `f` escribió algo. */
  async #avisando(f) {
    const antes = this.libro.cambios;
    try {
      return await f();
    } finally {
      if (this.libro.cambios !== antes) for (const ws of this.ctx.getWebSockets()) ws.send('cambio');
    }
  }

  alexa(peticion) {
    return this.#avisando(() => this.skill.invoke(peticion));
  }

  /** Peticiones de la página y la app, ya autorizadas por el worker. */
  async fetch(request) {
    const { pathname, searchParams } = new URL(request.url);
    const ruta = `${request.method} ${pathname}`;
    try {
      if (ruta === 'GET /api/vivo') {
        if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
        const { 0: cliente, 1: servidor } = new WebSocketPair();
        this.ctx.acceptWebSocket(servidor);
        return new Response(null, { status: 101, webSocket: cliente, headers: { 'sec-websocket-protocol': PROTOCOLO } });
      }
      const mes = searchParams.get('mes') ?? undefined;
      if (ruta === 'GET /api/estado') return Response.json(this.api.estado(mes));
      if (ruta === 'GET /api/todo') return Response.json(this.api.todos());
      if (ruta === 'GET /api/avisos') return Response.json(this.api.avisos({ sueldo: searchParams.has('sueldo') }));
      if (ruta === 'POST /api/orden') {
        const cuerpo = await request.text();
        if (cuerpo.length > MAX_CUERPO) throw new DatoInvalido('Demasiado grande');
        let orden;
        try {
          orden = JSON.parse(cuerpo);
        } catch {
          throw new DatoInvalido('Orden mal escrita');
        }
        await this.#avisando(() => this.api.ejecutar(orden));
        return Response.json(this.api.estado(mes));
      }
      return new Response('No encontrado', { status: 404 });
    } catch (e) {
      if (e instanceof DatoInvalido) return Response.json({ error: e.message }, { status: 400 });
      console.error('Error en la API:', e);
      return Response.json({ error: 'Algo falló. Inténtalo otra vez.' }, { status: 500 });
    }
  }

  webSocketClose(ws) {
    try {
      ws.close(1000);
    } catch {
      // ya estaba cerrado
    }
  }
}

/** La clave va en Authorization o, porque el navegador no deja ponerla ahí, como subprotocolo del WebSocket. */
function autorizado(request, env) {
  const [, normal] = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '') ?? [];
  const [protocolo, vivo] = (request.headers.get('sec-websocket-protocol') ?? '').split(/,\s*/);
  const clave = normal ?? (protocolo === PROTOCOLO ? vivo : null);
  return Boolean(clave) && timingSafeEqual(sha(clave), sha(env.CLAVE_APP));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const ruta = `${request.method} ${pathname}`;
    if (ruta === 'GET /salud') return new Response('ok');
    // Sin secretos no se atiende nada: nunca queda abierto por descuido.
    if (!/^amzn1\.ask\.skill\./.test(env.ALEXA_SKILL_ID ?? '') || (env.CLAVE_APP ?? '').length < 32) {
      return new Response('Falta configurar', { status: 503 });
    }
    const libreta = env.LIBRETA.get(env.LIBRETA.idFromName('principal'));

    if (pathname.startsWith('/api/')) {
      if (!autorizado(request, env)) return Response.json({ error: 'Clave incorrecta' }, { status: 401 });
      return libreta.fetch(request);
    }
    if (ruta !== 'POST /alexa') return new Response('No encontrado', { status: 404 });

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
    return Response.json(await libreta.alexa(peticion));
  },
};
