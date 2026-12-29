import { X509Certificate } from 'node:crypto';

const TOLERANCIA_MS = 150_000;
const cadenas = new Map();

export class FirmaInvalida extends Error {}
const exigir = (condicion, motivo) => {
  if (!condicion) throw new FirmaInvalida(motivo);
};

/** Solo el bucket de Amazon puede servir el certificado. */
export function urlCertificado(valor) {
  let url;
  try {
    url = new URL(valor);
  } catch {
    throw new FirmaInvalida('URL de certificado inválida');
  }
  exigir(
    url.protocol === 'https:' &&
      url.hostname === 's3.amazonaws.com' &&
      url.port === '' &&
      !url.username &&
      !url.password &&
      url.pathname.startsWith('/echo.api/'),
    'el certificado no viene de Amazon',
  );
  return url.href;
}

async function cadena(url, fetchFn) {
  if (cadenas.has(url)) return cadenas.get(url);
  const r = await fetchFn(url, { redirect: 'manual' });
  exigir(r.status === 200, 'no pude descargar el certificado');
  const pem = (await r.text()).match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g);
  exigir(pem?.length, 'certificado vacío');
  const certs = pem.map((p) => new X509Certificate(p));
  cadenas.clear(); // Amazon usa una sola URL a la vez
  cadenas.set(url, certs);
  return certs;
}

/**
 * Comprueba que la petición viene de Alexa: origen y vigencia del certificado,
 * enlaces de la cadena, firma SHA-256 del cuerpo y hora. La confianza en la raíz
 * descansa en que el certificado se baja por HTTPS del bucket de Amazon.
 */
export async function verificarPeticion(cuerpo, cabeceras, { fetchFn = fetch, ahora = Date.now } = {}) {
  const firma = cabeceras.get('signature-256');
  const origen = cabeceras.get('signaturecertchainurl');
  exigir(firma && origen, 'faltan cabeceras de firma');
  const certs = await cadena(urlCertificado(origen), (...a) => fetchFn(...a));

  const t = ahora();
  for (const c of certs) {
    exigir(Date.parse(c.validFrom) <= t && t <= Date.parse(c.validTo), 'certificado caducado');
  }
  const [hoja] = certs;
  exigir(
    (hoja.subjectAltName ?? '').split(', ').includes('DNS:echo-api.amazon.com'),
    'certificado de otro dominio',
  );
  for (let i = 0; i + 1 < certs.length; i++) {
    exigir(certs[i].verify(certs[i + 1].publicKey), 'cadena de certificados rota');
  }

  const clave = await crypto.subtle.importKey(
    'spki',
    hoja.publicKey.export({ type: 'spki', format: 'der' }),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  let bytes;
  try {
    bytes = Uint8Array.from(atob(firma), (c) => c.charCodeAt(0));
  } catch {
    throw new FirmaInvalida('firma mal codificada');
  }
  exigir(
    await crypto.subtle.verify('RSASSA-PKCS1-v1_5', clave, bytes, new TextEncoder().encode(cuerpo)),
    'la firma no coincide',
  );

  const peticion = JSON.parse(cuerpo);
  const hora = Date.parse(peticion.request?.timestamp);
  exigir(Math.abs(t - hora) <= TOLERANCIA_MS, 'petición fuera de hora');
  return peticion;
}
