const URL_API = 'https://api-v3.voicemonkey.io/announce';
const PAUSA_MS = 60_000;

/** Crea la función que anuncia "mensaje nuevo de X" en el Echo (sin el texto). */
export function crearAvisador({ token, device, fetchFn = fetch, ahora = Date.now }) {
  if (!token || !device) return async () => false;
  const ultimo = new Map();
  return async ({ chat, nombre }) => {
    // Una ráfaga del mismo chat produce un solo aviso por minuto.
    if (ahora() - (ultimo.get(chat) ?? -Infinity) < PAUSA_MS) return false;
    ultimo.set(chat, ahora());
    try {
      const r = await fetchFn(URL_API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, device, speech: `Mensaje nuevo de ${nombre}` }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) console.error(`Voice Monkey respondió ${r.status}`);
      return r.ok;
    } catch (e) {
      console.error('No pude avisar por Voice Monkey:', e.message);
      return false;
    }
  };
}
