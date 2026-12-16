/**
 * ═══════════════════════════════════════════════════════════════════════
 *  EMPODERAMIENTOS 2027 · Backend del formulario web de registro
 *  Vive DENTRO de la hoja "Base de Datos Empoderamientos 2027".
 * ═══════════════════════════════════════════════════════════════════════
 *
 *  Qué hace
 *   - GET  → entrega a la página la lista de nombres (sale de las pestañas de cada sucursal:
 *            columna B Nombre, D Salida, G Departamento) y la lista de empoderamientos estándar.
 *            También entrega rol y turno para la caminata de Apariencia.
 *            Las columnas se buscan por su encabezado (fila 2), así que se pueden insertar columnas
 *            (p. ej. Turno en F) sin tener que cambiar este código.
 *   - POST → recibe un empoderamiento y lo agrega como una fila en la pestaña "Registros".
 *            Todo lo demás (conteos por mes, sobresalientes, Tipos, No estándar, Resumen)
 *            lo calculan las fórmulas de la hoja.
 *
 *  INSTALACIÓN (una sola vez)
 *   1. En la hoja: Extensiones › Apps Script. Borra lo que haya, pega TODO este archivo y guarda (Ctrl + S).
 *   2. Engrane (Configuración del proyecto) › Zona horaria: (GMT-06:00) Ciudad de México.
 *   3. En el desplegable de funciones elige  probar  › ▷ Ejecutar › autoriza con tu cuenta.
 *      En "Ejecución" debe decir cuántos colaboradores encontró por sucursal.
 *   4. Implementar › Nueva implementación › engrane › "Aplicación web":
 *        Ejecutar como: Yo   ·   Quién tiene acceso: Cualquier usuario
 *      Copia la URL que termina en /exec y pégala en config.js de la página (API_URL).
 *
 *  Si cambias este código: Implementar › Administrar implementaciones › lápiz ›
 *  Versión: "Nueva versión" › Implementar. (Así la URL no cambia.)
 */

// ─────────────────────────────── CONFIGURACIÓN ───────────────────────────────
const CONFIG = {
  HOJA_REGISTROS: 'Registros',

  // Una pestaña por sucursal. porDepartamento = la página pregunta el Departamento antes del nombre
  // (como en el Google Form de 2026). sucursal '' = la unidad no pregunta sucursal (GEB).
  HOJAS: [
    { hoja: 'NAC',           unidad: 'Vivo 47', sucursal: 'Naciones Unidas',         porDepartamento: true },
    { hoja: 'GMT',           unidad: 'Vivo 47', sucursal: 'Gourmetería',             porDepartamento: true },
    { hoja: 'VR',            unidad: 'Vivo 47', sucursal: 'Valle Real',              porDepartamento: true },
    { hoja: 'CENTER',        unidad: 'Vivo 47', sucursal: 'Center',                  porDepartamento: false },
    { hoja: 'OFC 47',        unidad: 'Vivo 47', sucursal: 'Oficina Central Vivo47',  porDepartamento: false },
    { hoja: 'ALEIRA',        unidad: 'EasyFit', sucursal: 'Aleira',                  porDepartamento: false },
    { hoja: 'AVILA CAMACHO', unidad: 'EasyFit', sucursal: 'Ávila Camacho',           porDepartamento: false },
    { hoja: 'CAÑADAS',       unidad: 'EasyFit', sucursal: 'Cañadas',                 porDepartamento: false },
    { hoja: 'ITESO',         unidad: 'EasyFit', sucursal: 'Iteso',                   porDepartamento: false },
    { hoja: 'OFC Easy Fit',  unidad: 'EasyFit', sucursal: 'Oficina Central EasyFit', porDepartamento: false },
    { hoja: 'GEB',           unidad: 'GEB',     sucursal: '',                        porDepartamento: false },
  ],
  FILA_INICIO: 4,                      // fila 1 meses, 2 encabezados, 3 etiquetas, 4 primer colaborador
  // Las columnas de cada pestaña de sucursal se buscan por el encabezado de la fila 2.
  // COL es solo el respaldo si no encuentra un encabezado (acomodo sin Turno: B, D, F, G e I = Ene).
  // Con Turno insertado en F queda: B Nombre, D Salida, F Turno, G Rol, H Departamento, J Ene.
  FILA_ENCABEZADOS: 2,
  ENCABEZADOS: { NOMBRE: 'Nombre', SALIDA: 'Salida', TURNO: 'Turno', ROL: 'Rol', DEPTO: 'Departamento', MESES: 'Ene' },
  COL: { NOMBRE: 2, SALIDA: 4, TURNO: 0, ROL: 6, DEPTO: 7, MESES: 9 },
  FIN_TABLA: 'Suma',                   // renglón que cierra la tabla (en la columna Departamento)

  // Textos idénticos a los de la pestaña "Tipos" (si cambias uno, cámbialo también ahí).
  EMPODERAMIENTOS: [
    'Le acerqué una toalla al socio(a).',
    'Ayudé a buscar los audífonos de un(a) socio(a).',
    'Presté mi cargador a un(a) socio(a).',
    'Le presté dinero para el estacionamiento a un(a) socio(a).',
    'Le serví agua / café a un(a) socio(a)',
    'Ayudé a cargar las cosas de un(a) socio(a).',
    'Le presté mi gorra / goggles a un socio(a)',
    'Le di ride a un colaborador.',
    'Ayudé a limpiar un derrame.',
    'Le ayudé a un socio(a) a estacionarse.',
    'Doné un libro a Biblioteca Universidad',
    'Cambié el garrafón de un despachador (no aplica para orden y limpieza).',
    'Ayudé acomodar equipo en sucursal',
    'Ayudar a limpiar las mesas del área de colaborador',
    'Tiré papeles que se encontraban en el piso',
    'Doné Sangre a través de la iniciativa "Salvando Vidas"',
  ],
  // No aplican para el departamento de Orden y Limpieza (es parte de su trabajo).
  NO_APLICA_ORDEN_Y_LIMPIEZA: [
    'Cambié el garrafón de un despachador (no aplica para orden y limpieza).',
    'Ayudar a limpiar las mesas del área de colaborador',
    'Ayudé a limpiar un derrame.',
    'Le serví agua / café a un(a) socio(a)',
    'Le acerqué una toalla al socio(a).',
  ],

  ANIO: 2027,                          // las fórmulas solo cuentan registros de este año
  ZONA_HORARIA: 'America/Mexico_City',
  MINUTOS_CACHE: 5,
  LARGO_MAXIMO: 2000,
};

const TIPO = { ESTANDAR: 'Estándar', NO_ESTANDAR: 'No estándar' };
const CLAVE_CACHE = 'catalogo_v4'; // v3: también trae rol y turno (los usa la caminata de Apariencia)

// ─────────────────────────────── MENÚ ───────────────────────────────
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Empoderamientos')
    .addItem('Refrescar lista de nombres (después de altas/bajas)', 'refrescarLista')
    .addItem('Probar conexión', 'probar')
    .addItem('Reparar fórmulas (año, sucursal, nombres)', 'repararFormulas')
    .addItem('Agregar empoderamientos nuevos a Tipos', 'actualizarTipos')
    .addToUi();
}

/** Borra la lista guardada para que la página tome los cambios al momento (si no, en ~5 min). */
function refrescarLista() {
  CacheService.getScriptCache().remove(CLAVE_CACHE);
  avisar_('Listo: la página ya ve la lista actualizada.');
}

/** Revisa que encuentre las pestañas y cuenta colaboradores por sucursal. */
function probar() {
  CacheService.getScriptCache().remove(CLAVE_CACHE);
  const cat = catalogo_();
  const lineas = cat.unidades.map(u => u.nombre + ': ' + u.sucursales.map(s =>
    (s.nombre || u.nombre) + ' ' + s.areas.reduce((n, a) => n + a.personas.length, 0)).join(' · '));
  const msg = 'Colaboradores activos que verá la página:\n' + lineas.join('\n') +
    (cat.faltantes.length ? '\n\nNo encontré estas pestañas: ' + cat.faltantes.join(', ') : '');
  Logger.log(msg);
  avisar_(msg);
}

/**
 * Corrige la hoja ya subida a Drive (se puede correr varias veces, no duplica nada):
 *  - Pestañas de sucursal: cuentan solo registros de CONFIG.ANIO y de ESA pestaña
 *    (antes un nombre repetido en dos sucursales sumaba en las dos).
 *  - Resumen y Tipos: cuentan solo registros de CONFIG.ANIO.
 *  - Nombres (columna B): quita espacios dobles o al final, para que coincidan con lo que guarda la página.
 *  - No estándar: una sola fórmula FILTER en A6 (ya no se repite el primer registro).
 *  - Registros: Empoderamiento y Cliente como texto; zona horaria de la hoja = Ciudad de México.
 */
function repararFormulas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const anio = 'Registros!$B:$B,' + CONFIG.ANIO + ',';
  const tieneAnio = f => /Registros!\$?B\$?\d*:\$?B/i.test(f);
  const conAnio = f => tieneAnio(f) ? f : f.replace(/COUNTIFS\(/gi, 'COUNTIFS(' + anio);
  const log = [];
  // Cada parte va por separado: si una falla, las demás se hacen igual y el aviso dice cuál falló.
  const paso = (nombre, fn) => {
    console.log('▶ ' + nombre);
    try {
      const r = fn();
      SpreadsheetApp.flush();
      log.push('✔ ' + nombre + (r ? ': ' + r : ''));
    } catch (e) {
      log.push('✘ ' + nombre + ': ' + (e && e.message || e));
    }
    console.log(log[log.length - 1]);
  };

  CONFIG.HOJAS.forEach(cfg => paso(cfg.hoja, () => {
    const hoja = buscarHoja_(cfg.hoja);
    if (!hoja) throw new Error('no encontré la pestaña');
    const n = filaSuma_(hoja) - CONFIG.FILA_INICIO;   // renglones de personas (sin la fila Suma)
    if (n < 1) return 'sin renglones';
    const porHoja = 'Registros!$K:$K,"' + cfg.hoja + '",';
    const col = columnas_(hoja);
    const cambios = reescribirBloque_(hoja, CONFIG.FILA_INICIO, col.MESES, n, 39,  // de "Ene" (I, o J con Turno) 39 columnas
      f => tieneAnio(f) ? f : f.replace(/COUNTIFS\(/gi, 'COUNTIFS(' + anio + porHoja));
    const rgNom = hoja.getRange(CONFIG.FILA_INICIO, col.NOMBRE, n, 1);
    const nombres = rgNom.getValues();
    let limpios = 0;
    nombres.forEach(f => {
      if (typeof f[0] === 'string') {
        const v = nombreLimpio_(f[0]);
        if (v !== f[0]) { f[0] = v; limpios++; }
      }
    });
    if (limpios) rgNom.setValues(nombres);
    return cambios + ' fórmulas' + (limpios ? ', ' + limpios + ' nombre(s) corregidos (mayúsculas/espacios)' : '');
  }));

  ['Resumen', 'Tipos'].forEach(nombre => paso(nombre, () => {
    const hoja = buscarHoja_(nombre);
    if (!hoja) throw new Error('no encontré la pestaña');
    return reescribirBloque_(hoja, 1, 1, hoja.getLastRow(), hoja.getLastColumn(), conAnio) + ' fórmulas';
  }));

  paso('No estándar', () => {
    const ne = buscarHoja_('No estándar');
    if (!ne) throw new Error('no encontré la pestaña');
    const ultima = Math.max(ne.getLastRow(), 7);
    ne.getRange(7, 1, ultima - 6, 1).clearContent();
    ne.getRange(6, 1).setFormula('=IFERROR(FILTER(ROW(Registros!$A$2:$A),Registros!$H$2:$H="' + TIPO.NO_ESTANDAR +
      '",Registros!$B$2:$B=' + CONFIG.ANIO + '),"")');
    return 'lista corregida';
  });

  paso('Registros como texto', () => {
    const h = hojaRegistros_();
    h.getRange(1, 9, h.getMaxRows(), 2).setNumberFormat('@');   // I:J Empoderamiento y Cliente
  });
  paso('Zona horaria', () => {
    if (ss.getSpreadsheetTimeZone() !== CONFIG.ZONA_HORARIA) ss.setSpreadsheetTimeZone(CONFIG.ZONA_HORARIA);
    return ss.getSpreadsheetTimeZone();
  });
  CacheService.getScriptCache().remove(CLAVE_CACHE);
  avisar_('Reparar fórmulas:\n' + log.join('\n'));
}

/**
 * Agrega a la pestaña "Tipos" los empoderamientos de CONFIG.EMPODERAMIENTOS que todavía no tiene
 * (en las dos tablas: por mes y por unidad de negocio). Copia formato y fórmulas del renglón de arriba.
 * Se puede correr varias veces: si ya están, no hace nada.
 */
function actualizarTipos() {
  const hoja = buscarHoja_('Tipos');
  if (!hoja) return avisar_('No encontré la pestaña "Tipos".');
  const COL_TEXTO = 2, ANCHO = 15;                 // B..P
  const agregados = [];
  CONFIG.EMPODERAMIENTOS.forEach(texto => {
    const colB = hoja.getRange(1, COL_TEXTO, hoja.getLastRow(), 1).getValues().map(f => f[0]);
    const filaNE = colB.findIndex(v => clave_(v).indexOf('no estandar (otro tipo)') === 0) + 1;
    if (filaNE < 2) throw new Error('No encontré el renglón "No estándar (otro tipo)" en Tipos.');
    const filaIni = colB.findIndex(v => clave_(v) === 'empoderamiento') + 2;   // primer tipo (debajo del encabezado)
    const tipos = colB.slice(filaIni - 1, filaNE - 1);
    if (tipos.some(v => clave_(v) === clave_(texto))) return;                 // ya está
    const nTipos = tipos.length;
    const ultima = filaNE - 1;                       // último tipo estándar
    const textoUltimo = colB[ultima - 1];

    // Tabla por mes: renglón nuevo DENTRO del rango (antes del último) para que Total, "Más registrado"
    // y el formato condicional lo incluyan; luego se intercambian los textos para que el nuevo quede al final.
    hoja.insertRowBefore(ultima);
    hoja.getRange(ultima - 1, COL_TEXTO, 1, ANCHO).copyTo(hoja.getRange(ultima, COL_TEXTO, 1, ANCHO));
    hoja.getRange(ultima, COL_TEXTO).setValue(textoUltimo);
    hoja.getRange(ultima + 1, COL_TEXTO).setValue(texto);
    hoja.setRowHeight(ultima, hoja.getRowHeight(ultima - 1));

    // Tabla por unidad de negocio (encabezado "Empoderamiento" más abajo)
    const colB2 = hoja.getRange(1, COL_TEXTO, hoja.getLastRow(), 1).getValues().map(f => f[0]);
    const enc2 = colB2.findIndex((v, i) => i > filaNE && clave_(v) === 'empoderamiento') + 1;
    if (enc2 > 0) {
      const ultima2 = enc2 + nTipos;                 // último tipo estándar de esa tabla
      hoja.insertRowBefore(ultima2);
      hoja.getRange(ultima2 - 1, COL_TEXTO, 1, 5).copyTo(hoja.getRange(ultima2, COL_TEXTO, 1, 5));  // B..F
      hoja.setRowHeight(ultima2, hoja.getRowHeight(ultima2 - 1));
    }
    agregados.push(texto);
  });
  SpreadsheetApp.flush();
  avisar_(agregados.length ? 'Agregué a Tipos:\n' + agregados.join('\n') : 'Tipos ya tenía todos los empoderamientos.');
}

/** Renglón "Suma" (columna Departamento) de una pestaña de sucursal, o el siguiente al último si no hay. */
function filaSuma_(hoja) {
  const ultima = hoja.getLastRow();
  if (ultima < CONFIG.FILA_INICIO) return CONFIG.FILA_INICIO;
  const g = hoja.getRange(CONFIG.FILA_INICIO, columnas_(hoja).DEPTO, ultima - CONFIG.FILA_INICIO + 1, 1).getValues();
  const i = g.findIndex(f => clave_(f[0]) === clave_(CONFIG.FIN_TABLA));
  return i < 0 ? ultima + 1 : CONFIG.FILA_INICIO + i;
}

/** Aplica `cambiar` a cada fórmula del bloque. Escribe de una vez si el bloque solo tiene fórmulas/vacíos. */
function reescribirBloque_(hoja, fila, col, nf, nc, cambiar) {
  if (nf < 1 || nc < 1) return 0;
  const rg = hoja.getRange(fila, col, nf, nc);
  const fo = rg.getFormulas(), va = rg.getValues();
  let n = 0, conValores = false;
  const nuevo = fo.map((r, i) => r.map((f, j) => {
    if (!f) { if (va[i][j] !== '') conValores = true; return f; }
    const g = cambiar(f);
    if (g !== f) n++;
    return g;
  }));
  if (!n) return 0;
  if (!conValores) rg.setFormulas(nuevo);
  else nuevo.forEach((r, i) => r.forEach((g, j) => { if (g !== fo[i][j]) hoja.getRange(fila + i, col + j).setFormula(g); }));
  return n;
}

// ─────────────────────────────── WEB ───────────────────────────────
function doGet() {
  try {
    const cat = catalogo_();
    return json_({ ok: true, unidades: cat.unidades, departamentos: cat.departamentos, roles: cat.roles || {}, turnos: cat.turnos || {},
                   empoderamientos: CONFIG.EMPODERAMIENTOS, noAplicaOrdenYLimpieza: CONFIG.NO_APLICA_ORDEN_Y_LIMPIEZA });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const r = validar_(d);
    lock.waitLock(20000);
    const hoja = hojaRegistros_();
    if (d.id && yaRegistrado_(hoja, String(d.id))) return json_({ ok: true, repetido: true });
    const ahora = new Date();
    const anio = Number(Utilities.formatDate(ahora, CONFIG.ZONA_HORARIA, 'yyyy'));
    const mes = Number(Utilities.formatDate(ahora, CONFIG.ZONA_HORARIA, 'M'));
    hoja.appendRow([ahora, anio, mes, r.unidad, r.sucursal, r.departamento, r.nombre, r.tipo,
                    r.empoderamiento, r.cliente, r.hoja, String(d.id || Utilities.getUuid())]);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) { /* nada */ }
  }
}

// ─────────────────────────────── VALIDACIÓN ───────────────────────────────
function validar_(d) {
  const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const nombre = texto(d.nombre), unidad = texto(d.unidad), sucursal = texto(d.sucursal);
  const cfg = CONFIG.HOJAS.find(h => clave_(h.unidad) === clave_(unidad) && clave_(h.sucursal) === clave_(sucursal));
  if (!cfg) throw new Error('Unidad o sucursal no reconocida.');
  const persona = personasDe_(cfg).find(p => clave_(p.nombre) === clave_(nombre));
  if (!persona) throw new Error('No encontré tu nombre en la lista de ' + (sucursal || unidad) + '. Recarga la página.');

  const tipo = texto(d.tipo) === TIPO.NO_ESTANDAR ? TIPO.NO_ESTANDAR : TIPO.ESTANDAR;
  let empoderamiento = String(d.empoderamiento == null ? '' : d.empoderamiento).trim();
  const cliente = texto(d.cliente);
  if (tipo === TIPO.ESTANDAR) {
    empoderamiento = CONFIG.EMPODERAMIENTOS.find(x => clave_(x) === clave_(empoderamiento));
    if (!empoderamiento) throw new Error('Ese empoderamiento estándar no está en la lista.');
    if (clave_(persona.departamento) === 'orden y limpieza' && CONFIG.NO_APLICA_ORDEN_Y_LIMPIEZA.includes(empoderamiento)) {
      throw new Error('Ese empoderamiento no aplica para Orden y Limpieza. Recarga la página.');
    }
  } else {
    if (!empoderamiento) throw new Error('Describe el empoderamiento.');
    if (!cliente) throw new Error('Escribe el nombre del cliente.');
  }
  if (empoderamiento.length > CONFIG.LARGO_MAXIMO || cliente.length > 200) throw new Error('El texto es demasiado largo.');
  // Evita que una celda empiece con = + - @ y se interprete como fórmula
  const seguro = s => /^[=+\-@]/.test(s) ? "'" + s : s;
  return { unidad: cfg.unidad, sucursal: cfg.sucursal, departamento: persona.departamento, nombre: persona.nombre,
           tipo: tipo, empoderamiento: seguro(empoderamiento), cliente: seguro(cliente), hoja: cfg.hoja };
}

/** Evita duplicados si la página reintenta el mismo envío (busca el ID en los últimos 300). */
function yaRegistrado_(hoja, id) {
  const ultima = hoja.getLastRow();
  if (ultima < 2) return false;
  const desde = Math.max(2, ultima - 299);
  return hoja.getRange(desde, 12, ultima - desde + 1, 1).getDisplayValues().some(f => f[0] === id);
}

// ─────────────────────────────── LISTA DE NOMBRES ───────────────────────────────
/** { unidades: [{nombre, sucursales: [{nombre, areas: [{nombre, personas}]}]}], departamentos, faltantes } */
function catalogo_() {
  const cache = CacheService.getScriptCache();
  const guardado = cache.get(CLAVE_CACHE);
  if (guardado) return JSON.parse(guardado);

  const unidades = [];
  const departamentos = {}; // "unidad|sucursal|nombre" → departamento (para filtrar opciones)
  const roles = {};         // "unidad|sucursal|nombre" → rol (columna Rol; lo usa la caminata de Apariencia)
  const turnos = {};        // "unidad|sucursal|nombre" → turno (columna Turno; lo usa la caminata de Apariencia)
  const faltantes = [];
  CONFIG.HOJAS.forEach(cfg => {
    let personas;
    try { personas = personasDe_(cfg); } catch (e) { faltantes.push(cfg.hoja); return; }
    let u = unidades.find(x => x.nombre === cfg.unidad);
    if (!u) unidades.push(u = { nombre: cfg.unidad, sucursales: [] });
    const areas = [];
    personas.forEach(p => {
      departamentos[cfg.unidad + '|' + cfg.sucursal + '|' + p.nombre] = p.departamento;
      if (p.rol) roles[cfg.unidad + '|' + cfg.sucursal + '|' + p.nombre] = p.rol;
      if (p.turno) turnos[cfg.unidad + '|' + cfg.sucursal + '|' + p.nombre] = p.turno;
      const area = cfg.porDepartamento ? (p.departamento || 'Sin departamento') : '';
      let a = areas.find(x => x.nombre === area);
      if (!a) areas.push(a = { nombre: area, personas: [] });
      a.personas.push(p.nombre);
    });
    const orden = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' });
    areas.sort((a, b) => orden(a.nombre, b.nombre)).forEach(a => a.personas.sort(orden));
    if (areas.length) u.sucursales.push({ nombre: cfg.sucursal, areas: areas });
  });
  const cat = { unidades: unidades.filter(u => u.sucursales.length), departamentos: departamentos, roles: roles, turnos: turnos, faltantes: faltantes };
  try { cache.put(CLAVE_CACHE, JSON.stringify(cat), CONFIG.MINUTOS_CACHE * 60); } catch (e) { /* >100 KB */ }
  return cat;
}

/** Colaboradores activos de una pestaña: con nombre y sin fecha de salida (o salida en el futuro). */
function personasDe_(cfg) {
  const hoja = buscarHoja_(cfg.hoja);
  if (!hoja) throw new Error('No encontré la pestaña "' + cfg.hoja + '".');
  const n = hoja.getLastRow() - CONFIG.FILA_INICIO + 1;
  if (n < 1) return [];
  const col = columnas_(hoja);
  const ancho = Math.max(col.NOMBRE, col.SALIDA, col.TURNO, col.ROL, col.DEPTO);
  const filas = hoja.getRange(CONFIG.FILA_INICIO, 1, n, ancho).getValues();
  const celda = (f, c) => c ? f[c - 1] : '';
  const hoy = new Date();
  const r = [];
  for (const f of filas) {
    if (clave_(celda(f, col.DEPTO)) === clave_(CONFIG.FIN_TABLA)) break;
    const nombre = nombreLimpio_(celda(f, col.NOMBRE));
    if (!nombre) continue;
    const salida = celda(f, col.SALIDA);
    if (salida instanceof Date ? salida <= hoy : String(salida || '').trim() !== '') continue;
    r.push({ nombre: nombre, departamento: String(celda(f, col.DEPTO) || '').trim(),
             rol: String(celda(f, col.ROL) || '').replace(/\s+/g, ' ').trim(),
             turno: turno_(celda(f, col.TURNO)) });
  }
  return r;
}

/** Nombre como se guarda y se muestra: MAYÚSCULAS (con acentos y Ñ), sin espacios dobles ni al final. */
function nombreLimpio_(v) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLocaleUpperCase('es-MX');
}

/**
 * Número de columna de Nombre, Salida, Turno, Rol, Departamento y del primer mes ("Ene") de una pestaña
 * de sucursal, buscando el encabezado en la fila 2. Si no lo encuentra usa CONFIG.COL (Turno: 0 = no hay).
 */
function columnas_(hoja) {
  const enc = hoja.getRange(CONFIG.FILA_ENCABEZADOS, 1, 1, Math.min(hoja.getLastColumn(), 60)).getValues()[0].map(clave_);
  const col = {};
  Object.keys(CONFIG.ENCABEZADOS).forEach(k => {
    const i = enc.indexOf(clave_(CONFIG.ENCABEZADOS[k]));
    col[k] = i >= 0 ? i + 1 : CONFIG.COL[k];
  });
  return col;
}

/** Turno escrito en la columna Turno, con la ortografía del Google Form ('' si no se reconoce). */
function turno_(v) {
  const t = clave_(v);
  if (t.startsWith('mat')) return 'Matutino';
  if (t.startsWith('ves')) return 'Vespertino';
  if (t.startsWith('mix')) return 'Mixto';
  return '';
}

function buscarHoja_(nombre) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(nombre) ||
    ss.getSheets().find(h => clave_(h.getName()) === clave_(nombre)) || null; // tolera espacios/acentos
}

function hojaRegistros_() {
  const h = buscarHoja_(CONFIG.HOJA_REGISTROS);
  if (!h) throw new Error('No encontré la pestaña "' + CONFIG.HOJA_REGISTROS + '".');
  return h;
}

// ─────────────────────────────── UTILIDADES ───────────────────────────────
function json_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
function avisar_(mensaje) {
  try { SpreadsheetApp.getUi().alert(mensaje); } catch (e) { Logger.log(mensaje); }
}
function clave_(texto) {
  return String(texto == null ? '' : texto).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}
