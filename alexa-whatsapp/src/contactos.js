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

/** Elementos con `claves` que coinciden: exactos o, si no hay, por palabra. */
export function buscarEn(lista, dicho) {
  const q = normalizar(dicho).replace(/^a /, '');
  if (!q) return [];
  const exactas = lista.filter((c) => c.claves.includes(q));
  if (exactas.length) return exactas;
  return lista.filter((c) =>
    c.claves.some((k) => k && (` ${k} `.includes(` ${q} `) || ` ${q} `.includes(` ${k} `))),
  );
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
