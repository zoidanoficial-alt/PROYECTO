// Fuente única: de aquí salen la clasificación y las palabras del modelo de voz.
// Tras cambiar algo: npm run modelo, pegar el JSON en la consola y npm run publicar.

/** Los términos se buscan como palabras completas; gana el más largo. */
export const CATEGORIAS = {
  Comida: [
    'comida', 'comer', 'desayuno', 'almuerzo', 'cena', 'tacos', 'tortas', 'pizza', 'hamburguesa',
    'hamburguesas', 'sushi', 'pollo', 'mariscos', 'restaurante', 'café', 'antojitos', 'botana',
    'dulces', 'pan', 'helado', 'refresco', 'agua', 'cerveza', 'uber eats', 'didi food', 'rappi',
  ],
  Súper: [
    'súper', 'supermercado', 'mandado', 'despensa', 'mercado', 'tortillas', 'leche', 'huevos', 'carne',
    'fruta', 'verdura', 'walmart', 'soriana', 'chedraui', 'aurrerá', 'costco', 'oxxo', 'tienda', 'abarrotes',
  ],
  Transporte: [
    'transporte', 'gasolina', 'uber', 'didi', 'taxi', 'camión', 'metro', 'pasaje', 'pasajes', 'caseta',
    'casetas', 'estacionamiento', 'carro', 'coche', 'moto', 'mecánico', 'llantas', 'refacciones', 'verificación',
  ],
  Casa: [
    'casa', 'renta', 'luz', 'agua de la casa', 'recibo del agua', 'gas', 'internet', 'teléfono', 'celular',
    'recarga', 'muebles', 'limpieza', 'focos', 'reparación', 'predial',
  ],
  Salud: [
    'salud', 'doctor', 'médico', 'medicina', 'medicinas', 'farmacia', 'dentista', 'lentes', 'hospital',
    'análisis', 'gimnasio', 'vitaminas',
  ],
  Diversión: [
    'diversión', 'cine', 'netflix', 'spotify', 'juegos', 'videojuegos', 'fiesta', 'concierto', 'viaje',
    'hotel', 'salida', 'paseo', 'suscripción',
  ],
  Ropa: ['ropa', 'zapatos', 'tenis', 'playera', 'pantalón', 'corte de pelo', 'peluquería', 'barbero', 'perfume'],
  Familia: ['familia', 'escuela', 'colegiatura', 'útiles', 'regalo', 'regalos', 'cumpleaños', 'mi mamá', 'niños', 'perro', 'veterinario'],
  Deudas: ['deudas', 'deuda', 'tarjeta', 'tarjeta de crédito', 'préstamo', 'banco', 'intereses', 'mensualidad', 'abono'],
  Negocio: [
    'negocio', 'mercancía', 'inventario', 'proveedor', 'publicidad', 'anuncios', 'envío', 'envíos', 'paquetería',
    'empaque', 'cajas', 'bolsas', 'etiquetas', 'comisiones', 'equipo', 'cámara', 'impuestos',
  ],
  Iglesia: ['iglesia', 'diezmo', 'ofrenda', 'donativo'],
};

export const OTROS = 'Otros';

export const INGRESOS = [
  'sueldo', 'quincena', 'nómina', 'trabajo', 'una venta', 'ventas', 'tiktok', 'tiktok shop', 'un cliente',
  'comisiones', 'propinas', 'un video', 'fotos', 'un préstamo', 'un regalo', 'renta', 'aguinaldo', 'un reembolso',
  'mi mamá', 'mi papá',
];

export const PAGOS = [
  'renta', 'la renta', 'luz', 'la luz', 'agua', 'el agua', 'gas', 'internet', 'el internet', 'teléfono', 'celular', 'netflix', 'spotify',
  'tarjeta', 'la tarjeta', 'gimnasio', 'colegiatura', 'seguro', 'el seguro', 'carro', 'el carro', 'préstamo', 'suscripción', 'nube',
];

export const PERSONAS = [
  'mi mamá', 'mi papá', 'mi hermano', 'mi hermana', 'mi esposa', 'mi esposo', 'mi novia', 'mi novio', 'mi tía', 'mi tío', 'mi primo',
  'mi prima', 'mi jefe', 'mi jefa', 'mi amigo', 'mi amiga', 'mi compadre', 'mi vecino', 'mi vecina', 'mi abuela', 'mi abuelo',
  'Juan', 'José', 'Luis', 'Carlos', 'Jorge', 'Miguel', 'Pedro', 'Daniel', 'David', 'Alejandro', 'Fernando', 'Ricardo', 'Roberto',
  'Eduardo', 'Javier', 'Manuel', 'Francisco', 'Antonio', 'Raúl', 'Sergio', 'Óscar', 'Iván', 'Diego', 'Andrés', 'Pablo', 'Héctor',
  'María', 'Ana', 'Guadalupe', 'Gaby', 'Gabriela', 'Laura', 'Patricia', 'Claudia', 'Karla', 'Fernanda', 'Daniela', 'Alejandra',
  'Sofía', 'Lucía', 'Valeria', 'Andrea', 'Mónica', 'Rosa', 'Verónica', 'Brenda', 'Adriana', 'Paola', 'Diana', 'Juan Carlos', 'Luis Ángel',
];

export const METAS = [
  'emergencias', 'emergencia', 'fondo de emergencia', 'retiro', 'jubilación', 'un viaje', 'viaje', 'vacaciones', 'una casa', 'casa',
  'un carro', 'carro', 'una moto', 'moto', 'la boda', 'escuela', 'universidad', 'una cámara', 'cámara', 'computadora', 'celular',
  'mi negocio', 'negocio', 'navidad', 'transporte', 'coche', 'el coche', 'gasolina', 'comida', 'despensa', 'luz', 'internet', 'salud',
  'ropa', 'iglesia', 'diezmo', 'impuestos', 'mercancía', 'mi mamá', 'cumpleaños', 'seguro', 'ahorro', 'regalos', 'renta', 'enganche', 'mudanza', 'deudas',
];

export const FRECUENCIAS = {
  quincena: ['a la quincena', 'cada quincena', 'por quincena', 'cada quince días', 'cada 15 días', 'quincenales'],
  mes: ['al mes', 'cada mes', 'por mes', 'mensuales', 'mensual'],
};

export const DIAS = { hoy: ['el día de hoy'], ayer: ['el día de ayer'], antier: ['anteayer', 'antes de ayer'] };

export const PERIODOS = {
  hoy: ['el día de hoy', 'en el día'],
  ayer: ['el día de ayer'],
  'esta semana': ['la semana', 'en la semana', 'en esta semana'],
  'la semana pasada': ['la semana anterior', 'semana pasada'],
  'este mes': ['el mes', 'en el mes', 'en este mes', 'al mes'],
  'el mes pasado': ['el mes anterior', 'mes pasado'],
  'este año': ['el año', 'en el año', 'en este año'],
};
