/** Minúsculas, sin acentos ni signos: "¡Mamá!" -> "mama" */
export function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Clave para comparar teléfonos. WhatsApp usa indistintamente 521/52 en
 * México y 549/54 en Argentina para el mismo celular.
 */
export function claveTelefono(telefono) {
  const digitos = String(telefono ?? '').split(/[:@]/)[0].replace(/\D/g, '');
  if (/^521\d{10}$/.test(digitos)) return `52${digitos.slice(3)}`;
  if (/^549\d{10}$/.test(digitos)) return `54${digitos.slice(3)}`;
  return digitos;
}

/** Quita lo que sobra al nombrar a alguien: "a mi mamá" -> "mama" */
export function limpiar(dicho) {
  return normalizar(dicho).replace(/^(a|para) /, '').replace(/^mi (?=.)/, '');
}

/** Cómo suena: "Dany" y "Dani", o "Yessica" y "Jesica", quedan casi iguales. */
function sonido(texto) {
  return normalizar(texto)
    .replace(/ch/g, 'x')
    .replace(/h/g, '')
    .replace(/ll|y/g, 'i')
    .replace(/qu/g, 'k')
    .replace(/c(?=[ei])|z/g, 's')
    .replace(/c/g, 'k')
    .replace(/v/g, 'b')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/(.)\1+/g, '$1');
}

function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] !== b[j - 1]));
    }
    fila = nueva;
  }
  return fila[b.length];
}

function suenaIgual(dicho, clave) {
  const palabras = sonido(clave).split(' ');
  return sonido(dicho)
    .split(' ')
    .every((d) => palabras.some((p) => distancia(d, p) <= (d.length >= 8 ? 2 : d.length >= 5 ? 1 : 0)));
}

/**
 * Elementos con `claves` que coinciden: exactos; si no hay, por palabra; y si
 * tampoco, los que suenan parecido. El teléfono repite esta regla en Contactos.kt.
 */
export function buscarEn(lista, dicho) {
  const q = limpiar(dicho);
  if (!q) return [];
  const exactas = lista.filter((c) => c.claves.includes(q));
  if (exactas.length) return exactas;
  const porPalabra = lista.filter((c) =>
    c.claves.some((k) => k && (` ${k} `.includes(` ${q} `) || ` ${q} `.includes(` ${k} `))),
  );
  if (porPalabra.length) return porPalabra;
  return lista.filter((c) => c.claves.some((k) => k && suenaIgual(q, k)));
}

export class Contactos {
  constructor(lista) {
    if (!Array.isArray(lista)) throw new Error('contactos.json debe ser una lista');
    this.lista = lista.map(({ nombre, telefono, alias = [] }) => {
      const digitos = String(telefono ?? '').replace(/\D/g, '');
      if (!normalizar(nombre) || digitos.length < 10) {
        throw new Error(`Contacto inválido en contactos.json: ${JSON.stringify(nombre)}`);
      }
      return { nombre, telefono: digitos, alias, claves: [nombre, ...alias].map(normalizar) };
    });
  }

  buscar(dicho) {
    return buscarEn(this.lista, dicho);
  }

  porTelefono(telefono) {
    const clave = claveTelefono(telefono);
    return this.lista.find((c) => claveTelefono(c.telefono) === clave);
  }
}
