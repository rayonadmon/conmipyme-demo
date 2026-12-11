// Cuentas, afiliación y directorio sobre Supabase. Los permisos los aplica la base de datos (RLS).
const CFG = window.CONFIG || {};
const LLAVE = 'conmipyme-sesion';
const SECTORES = [
  'Agroindustria',
  'Alimentos y bebidas',
  'Arquitectura e interiores',
  'Artesanías',
  'Automotriz',
  'Belleza y cuidado personal',
  'Bienes raíces',
  'Calzado',
  'Comercio al por mayor',
  'Comercio al por menor',
  'Construcción',
  'Consultoría',
  'Contabilidad y finanzas',
  'Educación y capacitación',
  'Energía y medio ambiente',
  'Eventos y entretenimiento',
  'Imprenta y publicidad',
  'Joyería',
  'Legal',
  'Limpieza y mantenimiento',
  'Logística y transporte',
  'Manufactura',
  'Marketing y diseño',
  'Metalmecánica',
  'Muebles y madera',
  'Plásticos y empaques',
  'Química y farmacéutica',
  'Recursos humanos',
  'Restaurantes y banquetes',
  'Salud',
  'Seguridad',
  'Seguros',
  'Tecnología y software',
  'Textil y moda',
  'Turismo y hospedaje',
  'Otro',
];
const REDES = { instagram: ['📸 Instagram', 'https://instagram.com/'], facebook: ['👍 Facebook', 'https://facebook.com/'], linkedin: ['💼 LinkedIn', 'https://linkedin.com/in/'], tiktok: ['🎵 TikTok', 'https://tiktok.com/@'] };
const ESTADOS = { draft: ['Sin enviar', 'amb'], submitted: ['En revisión', 'amb'], approved: ['Afiliado activo', 'ok'], changes_requested: ['Se pidieron cambios', 'amb'], rejected: ['No aprobada', 'mal'], suspended: ['Suspendida', 'mal'] };
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let sesion = leerSesion();
let yo = { empresa: null, contacto: null, revision: null, staff: false };
let vista = 'empresa', ficha = null, filtro = { q: '', sector: '' }, lista = [], modo = 'entrar';

function leerSesion() { try { return JSON.parse(localStorage.getItem(LLAVE)); } catch { return null; } }
function guardarSesion(s) {
  sesion = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, expira: Date.now() + (s.expires_in || 3600) * 1000 } : null;
  if (sesion) localStorage.setItem(LLAVE, JSON.stringify(sesion)); else localStorage.removeItem(LLAVE);
}

async function pedir(ruta, { metodo = 'GET', cuerpo, archivo, extra = {}, conSesion = true, binario = false } = {}) {
  if (conSesion && sesion && Date.now() > sesion.expira - 60000) await renovar();
  const cabeceras = { apikey: CFG.clavePublica, ...extra };
  if (conSesion && sesion) cabeceras.Authorization = 'Bearer ' + sesion.access_token;
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  const r = await fetch(CFG.url + ruta, { method: metodo, headers: cabeceras, body: archivo || (cuerpo === undefined ? undefined : JSON.stringify(cuerpo)) });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    const err = new Error(e.msg || e.error_description || e.message || e.error || 'Error ' + r.status);
    err.codigo = e.code || e.error_code; err.estado = r.status;
    throw err;
  }
  if (binario) return r.blob();
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
let renovando = null;
function renovar() {
  return renovando ||= renovarUnaVez().finally(() => { renovando = null; });
}
async function renovarUnaVez() {
  // Otra pestaña pudo haber renovado ya
  const guardada = leerSesion();
  if (guardada && guardada.expira - 60000 > Date.now()) { sesion = guardada; return; }
  if (guardada) sesion = guardada;
  try {
    guardarSesion(await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', cuerpo: { refresh_token: sesion.refresh_token }, conSesion: false }));
  } catch (e) { if (e.estado === 400 || e.estado === 401 || e.estado === 403) guardarSesion(null); throw e; }
}

function mensaje(e) {
  const t = String(e.message || e);
  if (/Invalid login/i.test(t)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(t)) return 'Falta confirmar tu correo. Abre el enlace que te enviamos.';
  if (/rate limit|only request this/i.test(t)) return 'Demasiados intentos. Espera unos minutos.';
  if (/not authorized/i.test(t)) return 'El servidor todavía no puede enviar correos a esta dirección.';
  if (/already registered/i.test(t)) return 'Ese correo ya tiene cuenta.';
  if (/SOLD_OUT/.test(t)) return 'Ya no hay lugares.';
  if (e.codigo === '23505') return 'Ya lo habías enviado.';
  if (e.codigo === '42501') return 'No tienes permiso para hacer eso.';
  if (e.codigo === 'PGRST205' || e.codigo === 'PGRST202') return 'La base de datos todavía no está creada.';
  if (/CONFLICT/.test(t)) return 'Esto ya cambió de estado. Recarga la página.';
  if (/Failed to fetch/i.test(t)) return 'Sin conexión. Revisa tu internet.';
  return t;
}
let reloj;
function avisar(t) {
  const a = $('#aviso'); a.textContent = t; a.style.display = 'block';
  clearTimeout(reloj); reloj = setTimeout(() => a.style.display = 'none', 5000);
}

async function cargarYo() {
  const u = await pedir('/auth/v1/user');
  const [staff, empresas] = await Promise.all([
    pedir('/rest/v1/staff?select=user_id&user_id=eq.' + u.id),
    pedir('/rest/v1/companies?select=*&owner=eq.' + u.id)
  ]);
  yo = { id: u.id, staff: staff.length > 0, empresa: empresas[0] || null, contacto: null, revision: null };
  if (yo.empresa) {
    const q = '?select=*&company_id=eq.' + yo.empresa.id;
    const [c, r] = await Promise.all([pedir('/rest/v1/company_contacts' + q), pedir('/rest/v1/company_reviews' + q)]);
    yo.contacto = c[0] || null; yo.revision = r[0] || null;
  }
}
const activo = () => yo.empresa?.status === 'approved';

const campo = (id, rotulo, valor = '', atributos = '') => `<label for="${id}">${rotulo}</label><input id="${id}" name="${id}" value="${esc(valor)}" ${atributos}>`;
const chip = s => `<span class="tag ${ESTADOS[s][1]}">${ESTADOS[s][0]}</span>`;
const AVISO = '<a href="aviso.html" target="_blank" rel="noopener">aviso de privacidad</a>';

function guiaInstalar() {
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  return `<div class="card"><b>📲 Instala la app</b><p class="suave">${ios ? 'Toca <b>Compartir</b> y luego <b>Agregar a pantalla de inicio</b>.' : 'En el menú del navegador, elige <b>Instalar app</b> o <b>Agregar a pantalla de inicio</b>.'}</p></div>`;
}
function vistaAcceso() {
  const t = { entrar: ['Entrar', 'Entrar'], crear: ['Crear cuenta', 'Crear cuenta'], recuperar: ['Recuperar contraseña', 'Enviar enlace'], nueva: ['Nueva contraseña', 'Guardar'] }[modo];
  return `<h1>${t[0]}</h1><form data-form="acceso" class="card">
    ${modo !== 'nueva' ? campo('correo', 'Correo', '', 'type="email" required autocomplete="email" maxlength="80"') : ''}
    ${modo !== 'recuperar' ? campo('clave', 'Contraseña' + (modo === 'entrar' ? '' : ' (mínimo 8 caracteres)'), '', `type="password" required ${modo === 'entrar' ? '' : 'minlength="8"'} autocomplete="${modo === 'entrar' ? 'current-password' : 'new-password'}"`) : ''}
    ${modo === 'crear' ? `<label class="casilla"><input type="checkbox" required> <span>Acepto el ${AVISO} (borrador)</span></label>` : ''}
    <button>${t[1]}</button></form>
    ${modo === 'entrar' ? '<button class="sec" data-modo="crear">Crear cuenta</button><button class="sec" data-modo="recuperar">Olvidé mi contraseña</button>' : modo === 'nueva' ? '' : '<button class="sec" data-modo="entrar">Ya tengo cuenta</button>'}${guiaInstalar()}`;
}

function vistaEmpresa() {
  const e = yo.empresa || {}, c = yo.contacto || {}, s = e.status;
  const nota = yo.revision?.note && s !== 'approved' ? `<p>${esc(yo.revision.note)}</p>` : '';
  return `<h1>Mi empresa</h1>${s ? `<div class="card">${chip(s)}${nota}${s === 'approved' ? '<p class="suave">Tu empresa aparece en el directorio.</p>' : s === 'submitted' ? '<p class="suave">Un administrador la revisará.</p>' : ''}</div>` : '<p class="suave">Llena tus datos, guarda y envía tu solicitud.</p>'}
  ${s === 'suspended' ? '' : `<form data-form="empresa" class="card">
    <h2 style="margin-top:0">Foto o logo</h2><img class="ava g" id="previa" data-foto="${e.has_photo ? e.id : ''}" src="logo.png" alt="Tu foto"><label class="subir">📷 Elegir foto<input id="foto" class="oculto" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <h2>Datos de la empresa</h2>
    ${campo('name', 'Nombre comercial', e.name, 'required minlength="2" maxlength="100"')}
    <label for="sector">Sector</label><select id="sector" name="sector">${SECTORES.map(x => `<option${x === e.sector ? ' selected' : ''}>${x}</option>`).join('')}</select>
    ${campo('state', 'Estado', e.state || 'Jalisco', 'required maxlength="60"')}
    ${campo('municipality', 'Municipio', e.municipality, 'required maxlength="80"')}
    <label for="summary">Descripción breve</label><textarea id="summary" name="summary" required maxlength="160">${esc(e.summary)}</textarea>
    <label for="services">Productos y servicios</label><textarea id="services" name="services" maxlength="500">${esc(e.services)}</textarea>
    ${campo('website', 'Sitio web', e.website, 'inputmode="url" autocapitalize="none" autocorrect="off" placeholder="www.tuempresa.com" maxlength="112"')}
    ${Object.entries(REDES).map(([k, r]) => campo(k, r[0] + ' (usuario o enlace)', e[k], 'maxlength="120"')).join('')}
    <h2>Contacto</h2>
    ${campo('contact_name', 'Nombre de contacto', c.contact_name, 'maxlength="60"')}
    ${campo('whatsapp', 'WhatsApp (10 dígitos)', c.whatsapp, 'inputmode="tel" maxlength="20"')}
    ${campo('email', 'Correo de contacto', c.email, 'type="email" maxlength="80"')}
    <label class="casilla"><input type="checkbox" name="visible" ${c.visible ? 'checked' : ''}> <span>Mostrar mi contacto a los afiliados</span></label>
    <button>Guardar</button></form>`}
  ${['draft', 'changes_requested', 'rejected'].includes(s) ? '<button data-acc="enviar">Enviar solicitud de afiliación</button>' : ''}
  <button class="sec" data-acc="salir">Cerrar sesión</button><p class="suave" style="text-align:center">🔒 ${AVISO}</p>`;
}

// Iconos de cada red, dibujados en SVG
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONOS = {
  whatsapp: svg('<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M3.5 20.5l1.3-4.2a8.7 8.7 0 1 1 3.1 3z"/><path fill="currentColor" d="M8.9 7.6c.3-.1.7-.1.9.1l1.1 2.4c.1.2 0 .4-.1.6l-.6.7c.8 1.600 1.900 2.600 3.400 3.300l.7-.8c.2-.2.4-.2.600-.1l2.200 1.100c.2.100.2.300.1.800-.2.900-1.300 1.600-2.200 1.600-1.3 0-3.400-.7-5.200-2.500-1.600-1.600-2.600-3.500-2.500-4.800 0-1 .6-1.900 1.600-2.400z"/>'),
  instagram: svg('<g fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5.500"/><circle cx="12" cy="12" r="4.200"/></g><circle fill="currentColor" cx="17.300" cy="6.700" r="1.400"/>'),
  facebook: svg('<path fill="currentColor" d="M13.5 22v-8.5h2.9l.5-3.5h-3.4V7.8c0-1 .4-1.8 1.9-1.8H17V2.9c-.4-.1-1.4-.2-2.5-.2-2.7 0-4.4 1.6-4.4 4.5V10H7.2v3.5h2.9V22z"/>'),
  linkedin: svg('<path fill="currentColor" d="M4 9h3.6v12H4zM5.8 3a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.200zM10 9h3.4v1.700c.6-1 1.9-2 3.8-2 3.1 0 3.800 2 3.800 4.800V21h-3.600v-6.600c0-1.5-.3-2.700-1.9-2.700s-1.9 1.200-1.9 2.700V21H10z"/>'),
  tiktok: svg('<path fill="currentColor" d="M13.2 2.500h3.300c.2 2.300 1.8 4.100 4.200 4.4v3.300a8 8 0 0 1-4.200-1.300v6.400a6.200 6.200 0 1 1-6.200-6.200c.3 0 .6 0 .9.1v3.400a2.900 2.900 0 1 0 2 2.7z"/>'),
  website: svg('<g fill="none" stroke="currentColor" stroke-width="1.800"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18z"/></g>')
};
function redes(e) {
  const ligas = [['website', 'Sitio web', enlace(e.website)], ...Object.entries(REDES).map(([k, r]) => [k, r[0].replace(/^\S+ /, ''), enlace(e[k], r[1])])].filter(l => l[2]);
  return ligas.length ? `<div class="redes">${ligas.map(([k, n, u]) => `<a class="red ${k}" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}" title="${n}">${ICONOS[k]}</a>`).join('')}</div>` : '';
}
const contactoDe = e => [].concat(e.company_contacts || [])[0] || {};

// «Empresa | Persona», sin repetir si son el mismo nombre
function titulo(e) {
  const p = String(contactoDe(e).contact_name || '').trim();
  return esc(e.name) + (p && p.toLowerCase() !== e.name.trim().toLowerCase() ? ` | ${esc(p)}` : '');
}
// La web se guarda siempre con https://
function web(v) {
  v = String(v || '').trim();
  return v && 'https://' + v.replace(/^(https?:)?\/*/i, '');
}
function numero(t) { const d = String(t || '').replace(/\D/g, ''); return d.length === 10 ? '52' + d : d.length >= 12 && d.length <= 13 ? d : ''; }
function botonWa(e) {
  const n = numero(contactoDe(e).whatsapp);
  if (e.owner === yo.id) return '';
  if (!n) return '<p class="suave sin-wa">Sin WhatsApp publicado</p>';
  const texto = encodeURIComponent(`Hola, vi ${e.name} en CONMIPYME Connect y me gustaría platicar contigo.`);
  return `<a class="btn-wa" href="https://wa.me/${n}?text=${texto}" target="_blank" rel="noopener">${ICONOS.whatsapp} Enviar WhatsApp</a>`;
}
function enlace(v, base) {
  v = String(v || '').trim(); if (!v) return '';
  if (/^https:\/\//i.test(v)) return v;
  // Ligas pegadas sin https:// (instagram.com/usuario)
  if (/^http:\/\//i.test(v)) return v.replace(/^http/i, 'https');
  if (/^([\w-]+\.)+[a-z]{2,}\/\S*$/i.test(v)) return 'https://' + v;
  v = v.replace(/^@/, '');
  return /^[\w.-]+$/.test(v) && base ? base + v : '';
}
const foto = e => `<img class="ava" data-foto="${e.has_photo ? e.id : ''}" src="logo.png" alt="">`;
function miWa(e) {
  if (e.owner !== yo.id) return '';
  const c = contactoDe(e);
  return `<p class="suave sin-wa">${numero(c.whatsapp) && c.visible ? '✅ Es tu empresa: los demás ven tu botón de WhatsApp.' : 'Es tu empresa. Para que te escriban, agrega tu WhatsApp y marca «Mostrar mi contacto».'}</p>`;
}
const tarjeta = e => `<div class="card empresa"><button class="abrir" data-ver="${e.id}">${foto(e)}<span><b>${titulo(e)}</b><br><span class="suave">${esc(e.sector)} · ${esc(e.municipality)}</span><br>${esc(e.summary)}</span></button>${redes(e)}${botonWa(e)}${miWa(e)}</div>`;
function filtradas() {
  const q = filtro.q.toLowerCase();
  const r = lista.filter(e => (!filtro.sector || e.sector === filtro.sector) && [e.name, contactoDe(e).contact_name, e.summary, e.services, e.sector, e.municipality].join(' ').toLowerCase().includes(q));
  return r.map(tarjeta).join('') || '<div class="card vacio"><span>🔎</span>No hay empresas todavía.</div>';
}
function vistaDirectorio() {
  if (!activo() && !yo.staff) return '<h1>Directorio</h1><div class="card vacio"><span>🔒</span>Se abre cuando tu afiliación esté aprobada.</div>';
  if (ficha) {
    const e = lista.find(x => x.id === ficha), c = contactoDe(e);
    return `<button class="sec" data-ver="">← Volver</button><div class="card">${foto(e).replace('class="ava"', 'class="ava g"')}<h1>${titulo(e)}</h1><p class="suave">${esc(e.sector)} · ${esc(e.municipality)}, ${esc(e.state)}</p><p>${esc(e.summary)}</p><p>${esc(e.services)}</p>
      ${c.contact_name ? `<p>👤 ${esc(c.contact_name)}</p>` : ''}${c.email ? `<p>✉️ ${esc(c.email)}</p>` : ''}
      ${redes(e)}${botonWa(e)}${miWa(e)}</div>`;
  }
  return `<h1>Directorio</h1><input id="q" type="search" aria-label="Buscar" placeholder="Nombre, servicio o municipio" value="${esc(filtro.q)}"><label for="fs">Sector</label><select id="fs"><option value="">Todos los sectores</option>${SECTORES.map(x => `<option${filtro.sector === x ? ' selected' : ''}>${x}</option>`).join('')}</select><div id="lista" style="margin-top:12px">${filtradas()}</div>`;
}
function vistaAdmin() {
  const orden = ['submitted', 'approved', 'changes_requested', 'rejected', 'suspended'];
  const filas = lista.filter(e => orden.includes(e.status)).sort((a, b) => orden.indexOf(a.status) - orden.indexOf(b.status));
  return '<h1>Solicitudes</h1>' + (filas.map(e => `<div class="card"><b>${esc(e.name)}</b> ${chip(e.status)}<p class="suave">${esc(e.sector)} · ${esc(e.municipality)}</p><p>${esc(e.summary)}</p>${contactoDe(e).contact_name ? `<p>👤 ${esc(contactoDe(e).contact_name)} ${esc(contactoDe(e).email)}</p>` : ''}
    <label for="n-${e.id}">Nota para la empresa</label><input id="n-${e.id}" maxlength="500">
    <div class="fila">${e.status === 'approved' ? `<button class="mal" data-dec="suspended" data-id="${e.id}">Suspender</button>` : `<button data-dec="approved" data-id="${e.id}">Aprobar</button><button class="sec" data-dec="changes_requested" data-id="${e.id}">Pedir cambios</button><button class="mal" data-dec="rejected" data-id="${e.id}">Rechazar</button>`}</div></div>`).join('') || '<div class="card vacio">No hay solicitudes.</div>');
}

async function ponerFotos() {
  for (const img of document.querySelectorAll('img[data-foto]:not([data-foto=""])')) {
    pedir(`/storage/v1/object/authenticated/fotos/${img.dataset.foto}/foto.jpg?v=${Date.now()}`, { binario: true })
      .then(b => { img.onload = () => URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(b); }).catch(() => {});
  }
}
function pintar() {
  const dentro = sesion && modo !== 'nueva';
  const vistas = { empresa: vistaEmpresa, directorio: vistaDirectorio, negocios: vistaNegocios, eventos: vistaEventos, credencial: vistaCredencial, admin: () => vistaAdmin() + adminMas() };
  $('#vista').innerHTML = dentro ? vistas[vista]() : vistaAcceso();
  const tabs = [['empresa', '🏢', 'Mi empresa'], ['directorio', '🔎', 'Directorio'], ['negocios', '🤝', 'Negocios'], ['eventos', '📅', 'Eventos'], ['credencial', '🪪', 'Credencial'], ...(yo.staff ? [['admin', '🛡️', 'Admin']] : [])];
  $('#tabs').innerHTML = dentro ? tabs.map(([v, i, n]) => `<button data-ir="${v}" ${v === vista ? 'aria-current="page"' : ''}><span>${i}</span>${n}</button>`).join('') : '';
  ponerFotos();
  if (dentro && vista === 'credencial') dibujarCredencial();
}
async function ir(destino, quedarse = false) {
  vista = destino; ficha = null;
  if (!quedarse) { M.op = M.evento = null; M.nueva = false; }
  await cargarYo();
  if (vista === 'admin' || (vista === 'directorio' && (activo() || yo.staff))) {
    const todas = await pedir('/rest/v1/companies?select=*,company_contacts(*)&order=name');
    lista = vista === 'directorio' ? todas.filter(e => e.status === 'approved') : todas;
  }
  await cargarMas(vista);
  pintar(); if (!quedarse) scrollTo(0, 0);
}

async function reducir(archivo) {
  const img = await createImageBitmap(archivo);
  const k = Math.min(1, 600 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .85));
}

const fotoValida = a => /^image\/(jpeg|png|webp)$/.test(a.type) && a.size <= 5242880;
const formularios = {
  async acceso(d) {
    const vuelta = encodeURIComponent(location.origin + location.pathname);
    if (modo === 'crear') {
      const r = await pedir('/auth/v1/signup?redirect_to=' + vuelta, { metodo: 'POST', cuerpo: { email: d.correo, password: d.clave }, conSesion: false });
      if (r.access_token) { guardarSesion(r); return ir('empresa'); }
      modo = 'entrar'; pintar(); return avisar('Revisa tu correo y confirma tu cuenta.');
    }
    if (modo === 'recuperar') {
      await pedir('/auth/v1/recover?redirect_to=' + vuelta, { metodo: 'POST', cuerpo: { email: d.correo }, conSesion: false });
      modo = 'entrar'; pintar(); return avisar('Si el correo tiene cuenta, recibirás un enlace.');
    }
    if (modo === 'nueva') {
      await pedir('/auth/v1/user', { metodo: 'PUT', cuerpo: { password: d.clave } });
      modo = 'entrar'; await ir('empresa'); return avisar('Contraseña cambiada.');
    }
    guardarSesion(await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', cuerpo: { email: d.correo, password: d.clave }, conSesion: false }));
    await ir('empresa');
  },
  async empresa(d) {
    const datos = Object.fromEntries(['name', 'sector', 'state', 'municipality', 'summary', 'services', 'website', ...Object.keys(REDES)].map(k => [k, (d[k] || '').trim()]));
    datos.website = web(datos.website);
    if (datos.website && !/^https:\/\/[^\s\/?#]+\.[^\s\/?#]{2,}\S*$/.test(datos.website)) throw new Error('Revisa tu sitio web. Ejemplo: www.tuempresa.com');
    const whatsapp = (d.whatsapp || '').replace(/\D/g, '');
    if (whatsapp && !numero(whatsapp)) throw new Error('El WhatsApp debe tener 10 dígitos.');
    const opciones = { cuerpo: datos, extra: { Prefer: 'return=representation' } };
    const [e] = yo.empresa
      ? await pedir('/rest/v1/companies?id=eq.' + yo.empresa.id, { metodo: 'PATCH', ...opciones })
      : await pedir('/rest/v1/companies', { metodo: 'POST', ...opciones });
    yo.empresa = e;
    await pedir('/rest/v1/company_contacts?on_conflict=company_id', { metodo: 'POST', extra: { Prefer: 'resolution=merge-duplicates' }, cuerpo: { company_id: e.id, contact_name: (d.contact_name || '').trim(), whatsapp, email: (d.email || '').trim(), visible: d.visible === 'on' } });
    const f = $('#foto')?.files[0];
    if (f) {
      await pedir(`/storage/v1/object/fotos/${e.id}/foto.jpg`, { metodo: 'POST', archivo: await reducir(f), extra: { 'x-upsert': 'true', 'Content-Type': 'image/jpeg' } });
      await pedir('/rest/v1/companies?id=eq.' + e.id, { metodo: 'PATCH', cuerpo: { has_photo: true } });
    }
    await ir('empresa'); avisar('Guardado.');
  }
};
const acciones = {
  async enviar() {
    await pedir('/rest/v1/legal_acceptances?on_conflict=user_id,version', { metodo: 'POST', extra: { Prefer: 'resolution=ignore-duplicates' }, cuerpo: { version: '0.1' } });
    await pedir('/rest/v1/rpc/submit_company', { metodo: 'POST', cuerpo: {} });
    await ir('empresa'); avisar('Solicitud enviada.');
  },
  async salir() {
    await pedir('/auth/v1/logout?scope=local', { metodo: 'POST' }).catch(() => {});
    guardarSesion(null); yo = { empresa: null, staff: false }; lista = []; modo = 'entrar'; vista = 'empresa'; pintar();
  }
};

let ocupado = false;
async function intentar(fn) {
  if (ocupado) return;
  ocupado = true;
  try { await fn(); }
  catch (e) { avisar(mensaje(e)); if (!sesion) { modo = 'entrar'; pintar(); } }
  finally { ocupado = false; }
}
document.addEventListener('submit', ev => {
  const f = ev.target.closest('[data-form]'); if (!f) return;
  ev.preventDefault();
  intentar(() => formularios[f.dataset.form](Object.fromEntries(new FormData(f))));
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.modo) { modo = d.modo; pintar(); }
  else if (d.ir) intentar(() => ir(d.ir));
  else if (d.acc) intentar(acciones[d.acc]);
  else if (d.ver !== undefined) { ficha = d.ver || null; pintar(); scrollTo(0, 0); }
  else if (d.dec) intentar(async () => {
    await pedir('/rest/v1/rpc/review_company', { metodo: 'POST', cuerpo: { c: d.id, decision: d.dec, reason: $('#n-' + d.id).value.trim() } });
    await ir('admin'); avisar('Decisión guardada.');
  });
});
document.addEventListener('input', ev => { if (ev.target.id === 'q') { filtro.q = ev.target.value; $('#lista').innerHTML = filtradas(); ponerFotos(); } });
document.addEventListener('change', ev => {
  if (ev.target.name === 'website') ev.target.value = web(ev.target.value);
  if (ev.target.id === 'fs') { filtro.sector = ev.target.value; $('#lista').innerHTML = filtradas(); ponerFotos(); return; }
  if (ev.target.id !== 'foto') return;
  const a = ev.target.files[0]; if (!a) return;
  if (!fotoValida(a)) { ev.target.value = ''; return avisar('Usa una imagen JPG, PNG o WebP de hasta 5 MB.'); }
  const img = $('#previa'); img.dataset.foto = ''; img.src = URL.createObjectURL(a);
});

async function arrancar() {
  if (!CFG.url || !CFG.clavePublica) { $('#vista').innerHTML = '<div class="card">Falta configurar la conexión.</div>'; return; }
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('access_token')) {
    guardarSesion(Object.fromEntries(h));
    if (h.get('type') === 'recovery') modo = 'nueva';
  }
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (h.get('error_description')) avisar('El enlace no es válido o ya venció.');
  if (sesion && modo !== 'nueva') {
    try { await ir('empresa'); return; }
    catch (e) { avisar(mensaje(e)); if (e.estado === 401 || e.estado === 403) guardarSesion(null); }
  }
  pintar();
}
