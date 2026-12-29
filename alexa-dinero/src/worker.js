import { DurableObject } from 'cloudflare:workers';
import { FirmaInvalida, verificarPeticion } from './firma.js';
import { Libro } from './libro.js';
import { crearSkill } from './skill.js';

const MAX_CUERPO = 100_000;

/** Único objeto con toda la libreta, guardada en su propio SQLite. */
export class Libreta extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const libro = new Libro((consulta, ...datos) => ctx.storage.sql.exec(consulta, ...datos).toArray());
    this.skill = crearSkill({ skillId: env.ALEXA_SKILL_ID, zona: env.ZONA, libro });
  }

  alexa(peticion) {
    return this.skill.invoke(peticion);
  }
}

export default {
  async fetch(request, env) {
    const ruta = `${request.method} ${new URL(request.url).pathname}`;
    if (ruta === 'GET /salud') return new Response('ok');
    if (ruta !== 'POST /alexa') return new Response('No encontrado', { status: 404 });
    if (!/^amzn1\.ask\.skill\./.test(env.ALEXA_SKILL_ID ?? '')) {
      return new Response('Falta configurar', { status: 503 });
    }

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
    return Response.json(await env.LIBRETA.get(env.LIBRETA.idFromName('principal')).alexa(peticion));
  },
};
