'use strict';
/* =====================================================================
 *  58.0 · Entrena como Aaron Taylor-Johnson (Kraven, 2024)
 *  Base: PDF de Daniel, Men's Health y Generation Iron (entrenador: David Kingsbury).
 *  Publicado: torso/pierna 4–5 días, 2–3 series de 6–10 cerca del fallo, y el día de torso en dos versiones.
 *  NO publicado: el día de pierna. Aquí lo arma FIERRO con esas mismas reglas, y se dice.
 *  Sin afiliación con el actor ni con su entrenador.
 * ===================================================================== */
ROUTINES.kraven = {
  name: 'Fuerza de cazador · inspirada en Aaron Taylor-Johnson', famous: true,
  desc: 'Inspirada en lo que contó su entrenador, David Kingsbury, sobre Kraven: torso y pierna, pocas series (2 a 3 de 6 a 10) y casi al fallo. Los dos días de torso son los publicados; la pierna no se publicó, así que la armó FIERRO con las mismas reglas. Son sesiones de 45 a 60 min. Él llegó con más de diez años de músculo ya hecho: no esperes ese cambio en 6 meses.',
  days: [
    { id: 'k1', name: 'Día 1 · Torso con pesos libres', ex: [
      ['Press banca con barra', 3, '6–10', 120], ['Jalón al pecho', 3, '6–10', 120], ['Remo sentado (máquina)', 3, '6–10', 120],
      ['Press militar con mancuernas', 2, '6–10', 120], ['Curl predicador en polea', 2, '6–10', 120], ['Extensión a un brazo en polea alta', 2, '6–10', 90]] },
    { id: 'k2', name: 'Día 2 · Pierna: cuádriceps', ex: [
      ['Hack squat', 3, '6–10', 150], ['Peso muerto rumano', 3, '6–10', 150], ['Extensión de cuádriceps', 2, '8–10', 120],
      ['Curl femoral sentado', 2, '8–10', 120], ['Elevación de talones de pie', 3, '8–12', 90]] },
    { id: 'k3', name: 'Atlético · 6 a 8 sprints de 15 s o camina 20 min', rest: true, ex: [] },
    { id: 'k4', name: 'Día 3 · Torso en máquinas', ex: [
      ['Press inclinado en Smith', 3, '6–10', 120], ['Jalón al pecho', 3, '6–10', 120], ['Remo con pecho apoyado (mancuernas)', 3, '6–10', 120],
      ['Shoulder press (máquina)', 2, '6–10', 120], ['Curl predicador', 2, '6–10', 120], ['Extensión de tríceps en polea', 2, '6–10', 90]] },
    { id: 'k5', name: 'Día 4 · Pierna: glúteo y femoral', ex: [
      ['Hip thrust', 3, '6–10', 150], ['Zancadas / split squat búlgaro', 3, '8–10 por pierna', 120], ['Curl femoral tumbado', 3, '6–10', 120],
      ['Prensa 45°', 2, '8–10', 150], ['Elevación de talones sentado', 3, '8–12', 90]] },
    { id: 'k6', name: 'Descanso · movilidad 10 min', rest: true, ex: [] },
    { id: 'k7', name: 'Descanso', rest: true, ex: [] }
  ]
};
ROUTINE_ICO.kraven = '🦁'; ROUTINE_LEVEL.kraven = 'Intermedio';
FAMOUS_KEYS.splice(FAMOUS_KEYS.indexOf('heroe') + 1, 0, 'kraven'); FAMOUS_SHORT.kraven = 'Aaron Taylor-Johnson · Kraven';
FAM_GROUPS.splice(2, 0, { who: 'aaron', label: 'Entrena como Aaron Taylor-Johnson', items: () => uniqDays('kraven') });
COACH_NAMES.aaron = 'Aaron'; ROUTINE_COACH.kraven = 'aaron';
COACHES.aaron = { tag: 'Entrenas como Aaron Taylor-Johnson', ico: '🦁',
  tips: ['Pocas series, pero en serio: termina cada una con 1 repetición de reserva, no con 4.', 'Antes de cada ejercicio, sube poco a poco: la mitad del peso por 6 a 8, luego 70 % por 4.',
    'Descansa 2 minutos completos entre series. La fuerza de la siguiente depende de eso.', 'Busca una repetición más que la vez pasada con el mismo peso. Si ya llegas a 10, sube el peso.',
    'Uno o dos días de sprints cortos o saltos por semana: fuerte y también ágil.', 'Para Bullet Train hizo keto muy estricta y se desmayó en el set. Come carbohidratos.'],
  ex: { 'Press inclinado en Smith': 'La máquina te da estabilidad: úsala para llegar cerca del fallo con seguridad.', 'Curl predicador en polea': 'La tensión no se va arriba: baja en 3 segundos.', 'Remo con pecho apoyado (mancuernas)': 'Con el pecho apoyado no hay impulso: jala con la espalda.' } };
