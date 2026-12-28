import express from 'express';
import { ExpressAdapter } from 'ask-sdk-express-adapter';

/** Expone la skill. El adaptador verifica la firma de Amazon y la hora. */
export function crearServidor(skill) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/salud', (_req, res) => res.send('ok'));
  app.post('/alexa', new ExpressAdapter(skill, true, true).getRequestHandlers());
  return app;
}
