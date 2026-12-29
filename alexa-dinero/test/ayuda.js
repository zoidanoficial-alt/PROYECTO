export const ID = 'amzn1.ask.skill.00000000-0000-0000-0000-000000000000';

/** Petición de Alexa. `slots`: { nombre: valor }. */
export function peticion(nombre, slots = {}, { nueva = false, attributes = {}, appId = ID } = {}) {
  const application = { applicationId: appId };
  const base = { requestId: 'r', locale: 'es-MX', timestamp: new Date().toISOString() };
  return {
    version: '1.0',
    session: { new: nueva, sessionId: 's', application, attributes },
    context: { System: { application, user: { userId: 'u' } } },
    request:
      nombre === 'Launch'
        ? { ...base, type: 'LaunchRequest' }
        : {
            ...base,
            type: 'IntentRequest',
            intent: {
              name: nombre,
              slots: Object.fromEntries(Object.entries(slots).map(([name, value]) => [name, { name, value }])),
            },
          },
  };
}

export const leer = (r) => ({
  voz: r.response.outputSpeech.ssml.replace(/<\/?speak>/g, ''),
  fin: r.response.shouldEndSession,
  pide: r.response.directives?.[0],
});
