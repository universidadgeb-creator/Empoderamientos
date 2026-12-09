/* Registro de Empoderamientos 2027
   Pasos (sin pestañas visibles): 1. Unidad de negocio (¿quién eres?) → 2. Empoderamiento estándar → 3. No estándar (solo si
   eligió "No, hice otro tipo de empoderamiento"). Lo que lleva se guarda en el teléfono: si cierra la
   página, al volver sigue donde se quedó. */
(function () {
  'use strict';

  const API = ((window.EMPODERAMIENTOS_CONFIG || {}).API_URL || '').trim();
  const DEMO = !API;
  const PANTALLAS = ['cargando', 'error-carga', 'asistente', 'gracias'];
  const CLAVE_BORRADOR = 'empoderamientos_borrador_v1';
  const CLAVE_PERSONA = 'empoderamientos_persona_v1';
  const LARGO_TEXTO = 2000;
  const OTRO = 'No, hice otro tipo de empoderamiento';
  const $ = id => document.getElementById(id);

  const EMPODERAMIENTOS_ESTANDAR = [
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
  ];
  // Opciones que no aplican al departamento de Orden y Limpieza (es parte de su trabajo)
  const NO_APLICA_ORDEN_Y_LIMPIEZA = [
    'Cambié el garrafón de un despachador (no aplica para orden y limpieza).',
    'Ayudar a limpiar las mesas del área de colaborador',
    'Ayudé a limpiar un derrame.',
    'Le serví agua / café a un(a) socio(a)',
    'Le acerqué una toalla al socio(a).',
  ];
  // Departamento: el del paso "Departamento" o, si la sucursal no lo pregunta, el que trae la hoja
  const deptoDe = p => p.area || ((catalogo && catalogo.departamentos) || {})[p.unidad + '|' + p.sucursal + '|' + p.nombre] || '';
  const esOrdenYLimpieza = p => !!p && clave(deptoDe(p)) === 'orden y limpieza';
  let noAplicaOyL = NO_APLICA_ORDEN_Y_LIMPIEZA;
  const opcionesPara = p => opcionesEstandar
    .filter(o => !(esOrdenYLimpieza(p) && noAplicaOyL.includes(o)))
    .concat(OTRO);

  // Modo de prueba: misma estructura que el Google Form de Empoderamientos, con nombres inventados.
  // Sucursal o área vacías = ese nivel no se pregunta.
  const personas = (...n) => n;
  const deptosVivo = () => [
    { nombre: 'Acuática', personas: personas('Andrés Beltrán Ruiz', 'Sofía Herrera León') },
    { nombre: 'Administración', personas: personas('Lucía Navarro Paz', 'Tomás Rivera Gil') },
    { nombre: 'Comercial', personas: personas('Daniela Fuentes Mora') },
    { nombre: 'Deportes', personas: personas('Carlos Méndez Ortiz', 'Luis Pérez Campos', 'Óscar Núñez Prieto') },
    { nombre: 'Kids', personas: personas('Regina Salas Ochoa') },
    { nombre: 'Mantenimiento', personas: personas('Raúl Ibarra Cano') },
    { nombre: 'Orden y Limpieza', personas: personas('Martha Delgado Ruiz', 'Pedro Lozano Vera') },
  ];
  const DATOS_DEMO = {
    ok: true,
    unidades: [
      { nombre: 'Vivo 47', sucursales: [
        { nombre: 'Naciones Unidas', areas: deptosVivo() },
        { nombre: 'Gourmetería', areas: deptosVivo() },
        { nombre: 'Valle Real', areas: deptosVivo() },
        { nombre: 'Center', areas: [{ nombre: '', personas: personas('Laura Gómez Díaz', 'Patricia Lara Solís', 'Ricardo Salas Vega') }] },
        { nombre: 'Oficina Central Vivo47', areas: [{ nombre: '', personas: personas('Ana Sofía Torres Ruiz', 'Iván Cortés Lima') }] }] },
      { nombre: 'EasyFit', sucursales: [
        { nombre: 'Aleira', areas: [{ nombre: '', personas: personas('Diego Castro Luna', 'Paola Ríos Medina') }] },
        { nombre: 'Ávila Camacho', areas: [{ nombre: '', personas: personas('Mariana López Hernández') }] },
        { nombre: 'Cañadas', areas: [{ nombre: '', personas: personas('Jimena Rojas Peña', 'Emilio Vargas Soto') }] },
        { nombre: 'Iteso', areas: [{ nombre: '', personas: personas('Rodrigo Silva Ponce') }] },
        { nombre: 'Oficina Central EasyFit', areas: [{ nombre: '', personas: personas('Fernanda Aguilar Cruz', 'Héctor Morales Gil') }] }] },
      { nombre: 'GEB', sucursales: [{ nombre: '', areas: [{ nombre: '', personas: personas('Jorge Ramírez Soto', 'Valeria Ortega Paz') }] }] },
    ],
  };

  let catalogo = null;
  let opcionesEstandar = EMPODERAMIENTOS_ESTANDAR;
  let estado = nuevoEstado();

  function nuevoEstado(persona) {
    // paso: 0 = Unidad de negocio, 1 = Estándar, 2 = No estándar
    return { paso: persona ? 1 : 0, persona: persona || null, opcion: '', descripcion: '', cliente: '' };
  }
  const esOtro = () => estado.opcion === OTRO;
  const TITULOS = ['Datos generales', 'Empoderamiento estándar', 'Empoderamiento no estándar'];

  // ───────────── Arranque ─────────────
  function iniciar() {
    if (DEMO) $('aviso-demo').hidden = false;
    $('reintentar').addEventListener('click', cargar);
    $('registrar-otro').addEventListener('click', () => {
      estado = nuevoEstado(estado.persona);
      guardarBorrador();
      mostrar('asistente');
      pintar(true);
    });
    $('otra-persona').addEventListener('click', () => {
      borrarLocal(CLAVE_PERSONA);
      estado = nuevoEstado();
      guardarBorrador();
      mostrar('asistente');
      pintar(true);
    });
    $('paso').addEventListener('submit', e => {
      e.preventDefault();
      avanzar();
    });
    cargar();
  }

  async function cargar() {
    mostrar('cargando');
    try {
      const datos = DEMO ? DATOS_DEMO : await pedir(API);
      if (!datos || !datos.ok) throw new Error((datos && datos.error) || 'Respuesta inválida del servidor.');
      catalogo = { unidades: datos.unidades, departamentos: datos.departamentos || {} };
      if (Array.isArray(datos.empoderamientos) && datos.empoderamientos.length) opcionesEstandar = datos.empoderamientos;
      if (Array.isArray(datos.noAplicaOrdenYLimpieza)) noAplicaOyL = datos.noAplicaOrdenYLimpieza;
      restaurarBorrador();
      mostrar('asistente');
      pintar(false);
    } catch (err) {
      $('error-carga-detalle').textContent = err.message || String(err);
      mostrar('error-carga');
    }
  }

  async function pedir(url, opciones) {
    const resp = await fetch(url, Object.assign({ redirect: 'follow' }, opciones || {}));
    if (!resp.ok) throw new Error('El servidor respondió ' + resp.status + '.');
    return resp.json();
  }

  // ───────────── Pintar ─────────────
  function pintar(moverFoco) {
    const form = $('paso');
    form.innerHTML = '';
    $('tarjeta-titulo').textContent = TITULOS[estado.paso];
    [pasoUnidad, pasoEstandar, pasoNoEstandar][estado.paso](form);
    if (moverFoco) {
      window.scrollTo({ top: Math.max(0, $('asistente').offsetTop - 12), behavior: 'smooth' });
    }
  }

  // 1 · Unidad de negocio → (Sucursal) → (Departamento) → Nombre
  function pasoUnidad(form) {
    const selector = crearSelector(estado.persona, p => {
      estado.persona = p;
      quitarError(form);
      guardarBorrador();
    });
    form.appendChild(selector);
    form.appendChild(navegacion(null, 'Siguiente'));
  }

  // 2 · Empoderamiento estándar
  function pasoEstandar(form) {
    const campo = h('div', { class: 'campo', role: 'radiogroup', 'aria-labelledby': 'pregunta-estandar' },
      h('span', { class: 'etiqueta', id: 'pregunta-estandar' }, '¿Realizaste alguno de nuestros empoderamientos estándar?',
        h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')));
    const lista = h('div', { class: 'opciones' });
    const opciones = opcionesPara(estado.persona);
    if (estado.opcion && !opciones.includes(estado.opcion)) estado.opcion = '';
    opciones.forEach((texto, i) => {
      const input = h('input', { type: 'radio', name: 'opcion', value: texto, id: 'op' + i });
      input.checked = estado.opcion === texto;
      input.addEventListener('change', () => {
        estado.opcion = texto;
        delete estado.id; // cambió la respuesta: es un envío nuevo
        quitarError(form);
        guardarBorrador();
        actualizarBoton();
      });
      lista.appendChild(h('label', { class: 'opcion' + (texto === OTRO ? ' opcion--otro' : ''), for: 'op' + i }, input, h('span', {}, texto)));
    });
    campo.appendChild(lista);
    form.appendChild(resumenPersona());
    form.appendChild(campo);
    const nav = navegacion('Atrás', '');
    form.appendChild(nav);
    const boton = nav.querySelector('.boton');
    function actualizarBoton() { boton.textContent = esOtro() ? 'Siguiente' : 'Enviar registro'; }
    actualizarBoton();
  }

  // 3 · Empoderamiento no estándar
  function pasoNoEstandar(form) {
    form.appendChild(resumenPersona());
    form.appendChild(campoTexto('descripcion', 'Describe el empoderamiento:', null, true));
    form.appendChild(campoTexto('cliente', 'Nombre del cliente', '(Externo: socio / Interno: colaborador)', false));
    form.appendChild(navegacion('Atrás', 'Enviar registro'));
  }

  function campoTexto(clave, etiqueta, ayuda, largo) {
    const id = 'campo-' + clave;
    const control = largo
      ? h('textarea', { id: id, maxlength: LARGO_TEXTO, placeholder: 'Tu respuesta' })
      : h('input', { type: 'text', id: id, maxlength: 200, placeholder: 'Tu respuesta', autocomplete: 'off' });
    control.value = estado[clave] || '';
    const contador = largo ? h('div', { class: 'contador' }) : null;
    const contar = () => { if (contador) contador.textContent = control.value.length + ' / ' + LARGO_TEXTO; };
    contar();
    control.addEventListener('input', () => {
      estado[clave] = control.value;
      delete estado.id; // cambió la respuesta: es un envío nuevo
      contar();
      guardarBorrador();
    });
    return h('div', { class: 'campo', 'data-campo': clave },
      h('label', { for: id }, etiqueta, h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')),
      ayuda ? h('p', { class: 'ayuda' }, ayuda) : null,
      control, contador);
  }

  function resumenPersona() {
    const p = estado.persona;
    return h('p', { class: 'resumen' }, 'Registras como ', h('b', {}, p.nombre), ' · ', ruta(p) + ' ',
      (() => { const a = h('button', { type: 'button', class: 'enlace' }, 'Cambiar'); a.addEventListener('click', () => irA(0)); return a; })());
  }

  function navegacion(textoAtras, textoAdelante) {
    const nav = h('div', { class: 'navegacion' });
    if (textoAtras) {
      const atras = h('button', { type: 'button', class: 'enlace' }, '← ' + textoAtras);
      atras.addEventListener('click', () => irA(estado.paso - 1));
      nav.appendChild(atras);
    } else nav.appendChild(h('span'));
    nav.appendChild(h('button', { type: 'submit', class: 'boton' }, textoAdelante));
    return nav;
  }

  // ───────────── Navegación ─────────────
  function avanzar() {
    const form = $('paso');
    if (estado.paso === 0) {
      if (!estado.persona) return ponerError(form, 'Elige tu nombre para continuar.');
      guardarLocal(CLAVE_PERSONA, JSON.stringify(estado.persona));
      return irA(1);
    }
    if (estado.paso === 1) {
      if (!estado.opcion) return ponerError(form, 'Elige una opción.');
      return esOtro() ? irA(2) : enviar();
    }
    if (!estado.descripcion.trim()) return ponerError(form, 'Describe el empoderamiento.', 'descripcion');
    if (!estado.cliente.trim()) return ponerError(form, 'Escribe el nombre del cliente.', 'cliente');
    enviar();
  }

  function irA(paso) {
    if (paso < 0) return;
    if (paso >= 1 && !estado.persona) paso = 0;
    if (paso === 2 && !esOtro()) paso = 1;
    estado.paso = paso;
    guardarBorrador();
    pintar(true);
  }

  async function enviar() {
    const boton = $('paso').querySelector('.boton');
    boton.disabled = true;
    boton.textContent = 'Enviando…';
    const p = estado.persona;
    // El mismo ID en cada reintento: si la primera vez sí se guardó, el servidor no lo duplica
    if (!estado.id) { estado.id = nuevoId(); guardarBorrador(); }
    const registro = {
      id: estado.id,
      unidad: p.unidad, sucursal: p.sucursal, area: p.area, nombre: p.nombre,
      tipo: esOtro() ? 'No estándar' : 'Estándar',
      empoderamiento: esOtro() ? estado.descripcion.trim() : estado.opcion,
      cliente: esOtro() ? estado.cliente.trim() : '',
    };
    try {
      if (DEMO) {
        await new Promise(r => setTimeout(r, 700));
        console.info('[Modo de prueba] Registro que se enviaría:', registro);
      } else {
        // text/plain evita la verificación previa (CORS) que Apps Script no responde
        const r = await pedir(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(registro) });
        if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo guardar.');
      }
      $('gracias-nombre').textContent = p.nombre.split(' ')[0];
      $('gracias-detalle').textContent = registro.tipo === 'Estándar'
        ? registro.empoderamiento
        : 'No estándar · ' + registro.empoderamiento.slice(0, 140) + (registro.empoderamiento.length > 140 ? '…' : '');
      estado = nuevoEstado(p);
      guardarBorrador();
      mostrar('gracias');
      $('gracias').focus();
    } catch (err) {
      boton.disabled = false;
      boton.textContent = 'Enviar registro';
      ponerError($('paso'), 'No se pudo enviar: ' + (err.message || err) + ' Lo que llevas sigue guardado; inténtalo de nuevo.');
    }
  }

  // ───────────── Selector de persona ─────────────
  function crearSelector(inicial, alCambiar) {
    const raiz = h('div', { class: 'selector' });
    const cascada = h('div');
    const elegida = h('div', { class: 'elegida' });
    raiz.append(cascada, elegida);
    let sel = { unidad: '', sucursal: '', area: '' };

    if (inicial && existe(inicial)) mostrarElegida(inicial);
    else pintarCascada();

    function mostrarElegida(p) {
      cascada.hidden = true;
      elegida.hidden = false;
      elegida.innerHTML = '';
      const cambiar = h('button', { type: 'button', class: 'enlace' }, 'Cambiar');
      cambiar.addEventListener('click', () => {
        sel = { unidad: p.unidad, sucursal: p.sucursal, area: p.area };
        alCambiar(null);
        pintarCascada();
      });
      elegida.append(h('div', {},
        h('p', { class: 'elegida__nombre' }, p.nombre),
        h('p', { class: 'elegida__ruta' }, ruta(p))), cambiar);
    }

    function elegir(p) {
      alCambiar(p);
      mostrarElegida(p);
    }

    function pintarCascada() {
      elegida.hidden = true;
      cascada.hidden = false;
      cascada.innerHTML = '';

      // Unidad de negocio
      const unidades = h('div', { class: 'unidades', role: 'radiogroup', 'aria-labelledby': 'et-unidad' });
      catalogo.unidades.forEach(u => {
        const b = h('button', { type: 'button', class: 'unidad', role: 'radio', 'aria-checked': String(sel.unidad === u.nombre) }, u.nombre);
        b.addEventListener('click', () => { sel = { unidad: u.nombre, sucursal: '', area: '' }; pintarCascada(); });
        unidades.appendChild(b);
      });
      cascada.appendChild(h('div', { class: 'campo' },
        h('span', { class: 'etiqueta', id: 'et-unidad' }, 'Unidad de Negocio', h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')),
        unidades));

      const u = catalogo.unidades.find(x => x.nombre === sel.unidad);
      if (u) {
        const conSucursal = u.sucursales.some(s => s.nombre);
        if (conSucursal) cascada.appendChild(lista('Sucursal en la que laboras', u.sucursales.map(s => s.nombre), sel.sucursal, v => { sel.sucursal = v; sel.area = ''; pintarCascada(); }));
        const s = conSucursal ? u.sucursales.find(x => x.nombre === sel.sucursal) : u.sucursales[0];
        if (s) {
          const conArea = s.areas.some(a => a.nombre);
          if (conArea) cascada.appendChild(lista('Departamento', s.areas.map(a => a.nombre), sel.area, v => { sel.area = v; pintarCascada(); }));
          const a = conArea ? s.areas.find(x => x.nombre === sel.area) : s.areas[0];
          if (a) {
            cascada.appendChild(lista('Selecciona tu nombre', a.personas, '', v => {
              elegir({ unidad: u.nombre, sucursal: s.nombre, area: a.nombre, nombre: v });
            }));
          }
        }
      }

      // Búsqueda por nombre
      cascada.appendChild(h('div', { class: 'separador' }, 'o búscate por nombre'));
      const buscar = h('input', { type: 'search', placeholder: 'Escribe tu nombre o apellido', autocomplete: 'off', 'aria-label': 'Buscar por nombre' });
      const resultados = h('ul', { class: 'resultados', 'aria-live': 'polite' });
      buscar.addEventListener('input', () => {
        resultados.innerHTML = '';
        const q = clave(buscar.value);
        if (q.length < 2) return;
        const hallados = todas().filter(p => clave(p.nombre).includes(q)).slice(0, 8);
        if (!hallados.length) resultados.appendChild(h('li', { class: 'vacio' }, 'No encontramos ese nombre.'));
        hallados.forEach(p => {
          const b = h('button', { type: 'button' }, p.nombre, h('small', {}, ruta(p)));
          b.addEventListener('click', () => elegir(p));
          resultados.appendChild(h('li', {}, b));
        });
      });
      cascada.appendChild(h('div', { class: 'campo' }, buscar, resultados));
    }

    function lista(etiqueta, valores, actual, alElegir) {
      const id = 'sel-' + clave(etiqueta).replace(/\s+/g, '-');
      const s = h('select', { id: id }, h('option', { value: '' }, 'Elige…'));
      valores.forEach(v => s.appendChild(h('option', { value: v }, v)));
      s.value = actual || '';
      s.addEventListener('change', () => { if (s.value) alElegir(s.value); });
      return h('div', { class: 'campo' }, h('label', { for: id }, etiqueta, h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')), s);
    }
    return raiz;
  }

  function todas() {
    const r = [];
    catalogo.unidades.forEach(u => u.sucursales.forEach(s => s.areas.forEach(a => a.personas.forEach(n => {
      r.push({ unidad: u.nombre, sucursal: s.nombre, area: a.nombre, nombre: n });
    }))));
    return r;
  }
  const mismo = (a, b) => a.unidad === b.unidad && a.sucursal === b.sucursal && a.area === b.area && a.nombre === b.nombre;
  const existe = p => !!p && todas().some(x => mismo(x, p));
  const ruta = p => [p.unidad, p.sucursal, p.area].filter(Boolean).join(' · ');

  // ───────────── Borrador (se guarda en el teléfono) ─────────────
  function guardarBorrador() {
    guardarLocal(CLAVE_BORRADOR, JSON.stringify(estado));
    const g = $('guardado');
    g.textContent = 'Tu avance se guarda automáticamente en este dispositivo.';
  }
  function restaurarBorrador() {
    let b = null;
    try { b = JSON.parse(leerLocal(CLAVE_BORRADOR) || 'null'); } catch (e) { b = null; }
    let p = null;
    try { p = JSON.parse(leerLocal(CLAVE_PERSONA) || 'null'); } catch (e) { p = null; }
    if (b && typeof b === 'object') {
      estado = Object.assign(nuevoEstado(), b);
      if (!existe(estado.persona)) { estado.persona = null; estado.paso = 0; }
      if (estado.paso === 2 && !esOtro()) estado.paso = 1;
    } else if (existe(p)) {
      estado = nuevoEstado(p);
    }
  }

  // ───────────── Utilidades ─────────────
  function h(etiqueta, props, ...hijos) {
    const el = document.createElement(etiqueta);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
    hijos.flat().forEach(c => { if (c !== null && c !== undefined) el.append(c); });
    return el;
  }
  function mostrar(id) { PANTALLAS.forEach(p => { $(p).hidden = p !== id; }); }
  function ponerError(form, mensaje, campo) {
    quitarError(form);
    const destino = (campo && form.querySelector('[data-campo="' + campo + '"]')) || form.querySelector('.navegacion');
    const msg = h('p', { class: 'error-campo', role: 'alert' }, mensaje);
    if (campo && destino) { destino.classList.add('con-error'); destino.appendChild(msg); destino.querySelector('input,textarea').focus(); }
    else form.insertBefore(msg, destino);
  }
  function quitarError(form) {
    form.querySelectorAll('.error-campo').forEach(e => e.remove());
    form.querySelectorAll('.con-error').forEach(e => e.classList.remove('con-error'));
  }
  function nuevoId() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* nada */ }
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  function clave(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').toLowerCase().trim(); }
  function leerLocal(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardarLocal(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navegación privada */ } }
  function borrarLocal(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }

  iniciar();
})();
