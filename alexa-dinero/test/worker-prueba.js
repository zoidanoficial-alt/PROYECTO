// Solo para pruebas: el worker real más una puerta que salta la firma de Amazon.
import worker from '../src/worker.js';

export { Libreta } from '../src/worker.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/prueba') return worker.fetch(request, env);
    const libreta = env.LIBRETA.get(env.LIBRETA.idFromName('principal'));
    return Response.json(await libreta.alexa(await request.json()));
  },
};
