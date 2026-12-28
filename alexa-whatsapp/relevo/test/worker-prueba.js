// Solo para pruebas: el relevo real más una puerta que salta la firma de Amazon
// y otra que ejecuta la verificación de firma con un certificado de prueba.
import worker from '../src/worker.js';
import { verificarPeticion } from '../src/firma.js';

export { Buzon } from '../src/buzon.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/prueba/alexa') {
      const buzon = env.BUZON.get(env.BUZON.idFromName('principal'));
      return Response.json(await buzon.alexa(await request.json()));
    }
    if (pathname === '/prueba/firma') {
      const { cuerpo, cabeceras, pem } = await request.json();
      try {
        await verificarPeticion(cuerpo, new Headers(cabeceras), { fetchFn: async () => new Response(pem) });
        return new Response('ok');
      } catch (e) {
        return new Response(e.message, { status: 400 });
      }
    }
    return worker.fetch(request, env);
  },
};
