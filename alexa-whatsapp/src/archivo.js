import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Almacén en un archivo JSON, para que la bandeja sobreviva reinicios. */
export function almacenArchivo(ruta) {
  return {
    cargar() {
      try {
        return JSON.parse(readFileSync(ruta, 'utf8'));
      } catch (e) {
        if (e.code !== 'ENOENT') console.error('No pude leer la bandeja; empiezo vacía:', e.message);
        return null;
      }
    },
    guardar(datos) {
      mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 });
      const tmp = `${ruta}.tmp`;
      writeFileSync(tmp, JSON.stringify(datos), { mode: 0o600 });
      renameSync(tmp, ruta);
    },
  };
}
