// Negocios, eventos y credencial. Usa las utilidades de red.js; los permisos los aplica la base de datos.
const TIPOS = ['Compra de producto', 'Contratación de servicio', 'Búsqueda de proveedor', 'Alianza comercial', 'Otro'];
const OP = { pending: ['En revisión', 'amb'], published: ['Publicada', 'ok'], rejected: ['No aprobada', 'mal'], closed: ['Cerrada', 'amb'] };
const PR = { sent: ['Enviada', 'amb'], accepted: ['Aceptada', 'ok'], declined: ['No elegida', 'mal'] };
const REG = { pending_payment: ['Pago pendiente de confirmar', 'amb'], confirmed: ['Lugar confirmado', 'ok'], cancelled: ['Cancelado', 'mal'] };
const M = { ops: [], props: [], eventos: [], regs: [], lugares: {}, op: null, nueva: false, evento: null };

const etiqueta = (t, s) => `<span class="tag ${t[s][1]}">${t[s][0]}</span>`;
const vacio = (i, t) => `<div class="card vacio"><span>${i}</span>${t}</div>`;
const bloqueado = n => `<h1>${n}</h1>${vacio('🔒', 'Se abre cuando tu afiliación esté aprobada.')}`;
const pesos = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);
const hoy = () => new Date().toLocaleDateString('sv-SE');
const rpc = (n, cuerpo = {}) => pedir('/rest/v1/rpc/' + n, { metodo: 'POST', cuerpo });
const ligaPago = u => /^https:\/\/(mpago\.la|(www\.|link\.)?mercadopago\.com(\.mx)?)\//.test(u || '') ? u : '';

async function cargarMas(v) {
  if (!activo() && !yo.staff) return;
  if (v === 'negocios' || v === 'admin') {
    [M.ops, M.props] = await Promise.all([
      pedir('/rest/v1/opportunities?select=*,companies(name,owner,company_contacts(*))&order=created_at.desc'),
      pedir('/rest/v1/proposals?select=*,companies(name,owner,company_contacts(*))&order=created_at')
    ]);
  }
  if (v === 'eventos' || v === 'admin') {
    const [ev, regs, cuenta] = await Promise.all([pedir('/rest/v1/events?select=*&order=starts_at'), pedir('/rest/v1/registrations?select=*&order=created_at'), rpc('event_counts')]);
    M.eventos = ev; M.regs = regs; M.lugares = Object.fromEntries((cuenta || []).map(x => [x.event_id, +x.taken]));
  }
}
const contactoWa = c => c ? botonWa({ name: c.name, owner: c.owner, company_contacts: c.company_contacts }) : '';

function tarjetaOp(o) {
  return `<div class="card empresa"><button class="abrir" data-op="${o.id}"><span><b>${esc(o.title)}</b><br><span class="suave">${esc(o.companies?.name)} · ${esc(o.sector)} · cierra ${esc(o.deadline)}</span><br>${etiqueta(OP, o.status)}</span></button></div>`;
}
function vistaNegocios() {
  if (!activo()) return bloqueado('Negocios');
  const mia = o => o.company_id === yo.empresa.id;
  if (M.nueva) return `<button class="sec" data-acc="volver">← Volver</button><h1>Publicar una necesidad</h1><form data-form="oportunidad" class="card">
    ${campo('title', 'Título (10 a 100 caracteres)', '', 'required minlength="10" maxlength="100"')}
    <label for="description">Descripción (mínimo 30)</label><textarea id="description" name="description" required minlength="30" maxlength="3000"></textarea>
    <label for="type">Tipo</label><select id="type" name="type">${TIPOS.map(x => `<option>${x}</option>`).join('')}</select>
    <label for="sector">Sector</label><select id="sector" name="sector">${SECTORES.map(x => `<option>${x}</option>`).join('')}</select>
    ${campo('budget', 'Presupuesto en MXN (opcional)', '', 'type="number" min="0" step="1"')}
    ${campo('deadline', 'Fecha límite', '', `type="date" required min="${hoy()}"`)}
    <p class="suave">No publiques datos confidenciales. Un administrador la revisa antes de publicarla.</p><button>Enviar a revisión</button></form>`;
  const o = M.ops.find(x => x.id === M.op);
  if (o) {
    const props = M.props.filter(p => p.opportunity_id === o.id), propia = props.find(p => p.company_id === yo.empresa.id);
    let abajo;
    if (mia(o)) {
      abajo = `<h2>Propuestas recibidas</h2>${props.map(p => `<div class="card"><b>${esc(p.companies?.name)}</b> ${etiqueta(PR, p.status)}<p>${esc(p.message)}</p>${o.status === 'published' && p.status === 'sent' ? `<div class="fila"><button data-prop="accepted" data-id="${p.id}">Aceptar</button><button class="sec" data-prop="declined" data-id="${p.id}">Descartar</button></div>` : ''}${contactoWa(p.companies)}</div>`).join('') || vacio('📭', 'Todavía no hay propuestas.')}
        ${['pending', 'published'].includes(o.status) ? `<button class="mal" data-cerrar="${o.id}">Cerrar publicación</button>` : ''}`;
    } else if (propia) {
      abajo = `<div class="card"><b>Tu propuesta</b> ${etiqueta(PR, propia.status)}<p>${esc(propia.message)}</p></div>${contactoWa(o.companies)}`;
    } else if (o.status === 'published' && o.deadline >= hoy()) {
      abajo = `<form data-form="propuesta" class="card"><input type="hidden" name="opportunity_id" value="${o.id}"><label for="message">Tu propuesta (mínimo 20 caracteres)</label><textarea id="message" name="message" required minlength="20" maxlength="2000"></textarea><button>Enviar propuesta</button></form>${contactoWa(o.companies)}`;
    } else abajo = '';
    return `<button class="sec" data-acc="volver">← Volver</button><div class="card"><h1>${esc(o.title)}</h1><p class="suave">${esc(o.companies?.name)} · ${esc(o.type)} · ${esc(o.sector)}</p><p>${esc(o.description)}</p>${o.budget != null ? `<p>💰 ${pesos(o.budget)}</p>` : ''}<p>⏳ ${esc(o.deadline)}</p>${etiqueta(OP, o.status)}${o.review_note ? `<p class="suave">${esc(o.review_note)}</p>` : ''}</div>${abajo}`;
  }
  const abiertas = M.ops.filter(x => !mia(x) && x.status === 'published' && x.deadline >= hoy()), mias = M.ops.filter(mia);
  const enviadas = M.ops.filter(x => !mia(x) && M.props.some(p => p.opportunity_id === x.id && p.company_id === yo.empresa.id));
  return `<h1>Negocios</h1><button data-acc="nueva">📢 Publicar una necesidad</button><h2>Oportunidades abiertas</h2>${abiertas.map(tarjetaOp).join('') || vacio('🤝', 'No hay oportunidades abiertas.')}${mias.length ? `<h2>Mis publicaciones</h2>${mias.map(tarjetaOp).join('')}` : ''}${enviadas.length ? `<h2>Mis propuestas</h2>${enviadas.map(tarjetaOp).join('')}` : ''}`;
}

const fecha = t => new Date(t).toLocaleString('es-MX', { dateStyle: 'full', timeStyle: 'short' });
// Los eventos no guardan hora de término: se apartan dos horas
const sello = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
const horario = ev => [sello(ev.starts_at), sello(+new Date(ev.starts_at) + 72e5)];
const ligaGoogle = ev => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates: horario(ev).join('/'), location: ev.place, details: ev.description });
function archivoCalendario(ev) {
  const t = v => String(v || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
  const [inicio, fin] = horario(ev);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CONMIPYME Connect//ES', 'BEGIN:VEVENT', `UID:${ev.id}@conmipyme-connect`, `DTSTAMP:${sello(Date.now())}`, `DTSTART:${inicio}`, `DTEND:${fin}`, `SUMMARY:${t(ev.title)}`, `LOCATION:${t(ev.place)}`, `DESCRIPTION:${t(ev.description)}`, 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${t(ev.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
const esIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const botonesCalendario = ev => new Date(ev.starts_at) < new Date() ? '' : `<button class="sec" data-ics="${ev.id}">📅 Agregar a mi calendario</button><a class="btn-sec" href="${esc(ligaGoogle(ev))}" target="_blank" rel="noopener">Google Calendar</a>`;

function tarjetaEvento(ev) {
  const mio = M.regs.find(r => r.event_id === ev.id && r.company_id === yo.empresa?.id && r.status !== 'cancelled');
  const tomados = M.lugares[ev.id] || 0, d = new Date(ev.starts_at), pasado = d < new Date();
  let accion;
  if (ev.cancelled) accion = '<span class="tag mal">Evento cancelado</span>';
  else if (mio) accion = `${etiqueta(REG, mio.status)}${mio.status === 'pending_payment' ? (ligaPago(ev.pay_link) ? `<a class="btn-mp" href="${esc(ev.pay_link)}" target="_blank" rel="noopener">Pagar con Mercado Pago</a>` : '<p class="suave">La liga de pago todavía no está disponible.</p>') : ''}${botonesCalendario(ev)}${mio.status === 'pending_payment' || !+ev.cost ? `<button class="sec" data-cancelar="${ev.id}">Cancelar mi registro</button>` : ''}`;
  else if (pasado) accion = '<span class="tag amb">Evento realizado</span>';
  else if (tomados >= ev.capacity) accion = '<span class="tag mal">Sin lugares</span>';
  else if (M.evento === ev.id) accion = `<form data-form="registro"><input type="hidden" name="event_id" value="${ev.id}">${campo('attendee', 'Nombre de quien asiste', yo.contacto?.contact_name, 'required minlength="2" maxlength="60"')}${campo('company', 'Empresa', yo.empresa.name, 'required minlength="2" maxlength="100"')}<button>Apartar mi lugar</button></form>`;
  else accion = `<button data-registrar="${ev.id}">Registrarme</button>`;
  return `<div class="card"><div class="evento"><div class="dia"><small>${d.toLocaleString('es-MX', { month: 'short' })}</small><b>${d.getDate()}</b></div><div><b>${esc(ev.title)}</b><p class="suave">${fecha(ev.starts_at)}<br>📍 ${esc(ev.place)}</p><p>${esc(ev.description)}</p><p class="suave">${+ev.cost ? pesos(ev.cost) : 'Sin costo'} · ${Math.max(0, ev.capacity - tomados)} lugares libres</p><div class="barra"><i style="width:${Math.min(100, 100 * tomados / ev.capacity)}%"></i></div></div></div>${activo() ? accion : ''}</div>`;
}
const vigente = ev => !ev.cancelled && +new Date(ev.starts_at) + 72e5 > Date.now();
function vistaEventos() {
  if (!activo() && !yo.staff) return bloqueado('Eventos');
  return `<h1>Eventos</h1>${M.eventos.filter(vigente).map(tarjetaEvento).join('') || vacio('📅', 'No hay eventos próximos.')}`;
}

const METODOS = ['Mercado Pago', 'Transferencia', 'Efectivo', 'Otro'];
function resumenPagos(ev, regs) {
  if (!+ev.cost) return '<p class="suave">Evento sin costo.</p>';
  const pagados = regs.filter(r => r.status === 'confirmed');
  return `<p><span class="tag ok">Pagaron: ${pagados.length}</span> <span class="tag amb">Faltan: ${regs.length - pagados.length}</span> <span class="tag">Cobrado: ${pesos(pagados.reduce((t, r) => t + +(r.paid_amount || 0), 0))}</span></p>`;
}
function filaRegistro(r) {
  let pago = '';
  if (r.paid_at) pago = `<p class="suave">💵 ${pesos(r.paid_amount)} · ${esc(r.paid_method)}${r.paid_ref ? ' · ref. ' + esc(r.paid_ref) : ''} · ${new Date(r.paid_at).toLocaleDateString('es-MX')}</p>`;
  else if (r.status === 'pending_payment') pago = `<label for="me-${r.id}">¿Cómo pagó?</label><select id="me-${r.id}">${METODOS.map(m => `<option>${m}</option>`).join('')}</select><label for="rf-${r.id}">Número de operación o nota (opcional)</label><input id="rf-${r.id}" maxlength="80"><button class="sec" data-pagado="${r.id}">Marcar como pagado</button>`;
  return `<div style="border-top:1px solid var(--borde);padding:8px 0">👤 ${esc(r.attendee_name)} · ${esc(r.company_name)} ${etiqueta(REG, r.status)}${pago}</div>`;
}

function adminMas() {
  const pend = M.ops.filter(o => o.status === 'pending');
  return `<h2>Publicaciones por revisar</h2>${pend.map(o => `<div class="card"><b>${esc(o.title)}</b><p class="suave">${esc(o.companies?.name)}</p><p>${esc(o.description)}</p><label for="no-${o.id}">Nota</label><input id="no-${o.id}" maxlength="500"><div class="fila"><button data-rev="published" data-id="${o.id}">Publicar</button><button class="mal" data-rev="rejected" data-id="${o.id}">Rechazar</button></div></div>`).join('') || vacio('✅', 'Nada pendiente.')}
  <h2>Nuevo evento</h2><form data-form="evento" class="card">
    ${campo('title', 'Nombre del evento', '', 'required minlength="5" maxlength="100"')}
    <label for="description">Descripción</label><textarea id="description" name="description" maxlength="1000"></textarea>
    ${campo('starts_at', 'Fecha y hora', '', 'type="datetime-local" required')}
    ${campo('place', 'Lugar', '', 'required maxlength="120"')}
    ${campo('capacity', 'Cupo', '30', 'type="number" required min="1" step="1"')}
    ${campo('cost', 'Costo en MXN (0 si es gratis)', '0', 'type="number" required min="0" step="0.01"')}
    ${campo('pay_link', 'Liga de Mercado Pago', '', 'type="url" maxlength="200"')}
    <button>Crear evento</button></form>
  ${M.eventos.filter(vigente).map(tarjetaAdmin).join('')}${historial()}`;
}
function historial() {
  const viejos = M.eventos.filter(ev => !vigente(ev)).reverse();
  return viejos.length ? `<details><summary class="card">🗂️ Historial: pasados y cancelados (${viejos.length})</summary>${viejos.map(tarjetaAdmin).join('')}</details>` : '';
}
function tarjetaAdmin(ev) {
  const regs = M.regs.filter(r => r.event_id === ev.id && r.status !== 'cancelled');
  return `<div class="card"><b>${esc(ev.title)}</b><p class="suave">${fecha(ev.starts_at)} · ${regs.length}/${ev.capacity}</p>${resumenPagos(ev, regs)}${regs.map(filaRegistro).join('')}
    <form data-form="liga"><input type="hidden" name="id" value="${ev.id}"><label>Liga de Mercado Pago<input name="pay_link" type="url" maxlength="200" value="${esc(ev.pay_link)}"></label><button class="sec">Guardar liga</button></form>
    ${ev.cancelled ? '<span class="tag mal">Cancelado</span>' : `<button class="mal" data-anular="${ev.id}">Cancelar evento</button>`}</div>`;
}

function vistaCredencial() {
  if (!activo()) return bloqueado('Credencial');
  return `<h1>Mi credencial</h1><canvas id="cred" width="600" height="960" role="img" aria-label="Credencial de ${esc(yo.empresa.name)}"></canvas><button data-acc="descargar">Guardar imagen</button><p class="suave" style="text-align:center">La foto se cambia en Mi empresa.</p>`;
}
async function dibujarCredencial() {
  const c = $('#cred'); if (!c) return;
  const e = yo.empresa;
  const cargar = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
  const foto = e.has_photo ? await pedir(`/storage/v1/object/authenticated/fotos/${e.id}/foto.jpg?v=${Date.now()}`, { binario: true }).then(b => createImageBitmap(b)).catch(() => null) : null;
  const logo = await cargar('logo.png').catch(() => null);
  if (!c.isConnected) return;
  const x = c.getContext('2d');
  const f = (t, y, px, peso = 400, color = '#14233A') => { x.fillStyle = color; x.textAlign = 'center'; do { x.font = `${peso} ${px}px system-ui,"Segoe UI",sans-serif`; px--; } while (x.measureText(t).width > 540 && px > 12); x.fillText(t, 300, y, 540); };
  x.clearRect(0, 0, 600, 960); x.save(); x.beginPath(); x.roundRect(0, 0, 600, 960, 44); x.clip();
  x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 960);
  const g = x.createLinearGradient(0, 0, 600, 420); g.addColorStop(0, '#1773C4'); g.addColorStop(1, '#0C3566'); x.fillStyle = g; x.fillRect(0, 0, 600, 380);
  if (logo) x.drawImage(logo, 36, 34, 92, 92);
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '700 38px system-ui,sans-serif'; x.fillText('CONMIPYME', 148, 80); x.font = '400 24px system-ui,sans-serif'; x.fillText('Credencial de afiliado', 148, 115);
  x.beginPath(); x.arc(300, 380, 150, 0, 2 * Math.PI); x.fillStyle = '#fff'; x.fill();
  x.save(); x.beginPath(); x.arc(300, 380, 138, 0, 2 * Math.PI); x.clip(); x.fillStyle = '#E7F1FB'; x.fillRect(150, 230, 300, 300);
  if (foto) { const l = Math.min(foto.width, foto.height); x.drawImage(foto, (foto.width - l) / 2, (foto.height - l) / 2, l, l, 162, 242, 276, 276); } else f('👤', 426, 130);
  x.restore();
  f(yo.contacto?.contact_name || e.name, 600, 46, 700); f(e.name, 650, 32, 600, '#1268B8'); f(`${e.sector} · ${e.municipality}, ${e.state}`, 690, 24, 400, '#566579');
  x.fillStyle = '#E2F4EC'; x.beginPath(); x.roundRect(160, 720, 280, 54, 27); x.fill(); f('✔ Afiliación activa', 756, 25, 700, '#157A5B');
  f('No. ' + e.id.slice(0, 8).toUpperCase(), 832, 30, 700);
  x.fillStyle = '#FFF4CC'; x.fillRect(0, 896, 600, 64); f('PRUEBA · sin validez oficial', 937, 24, 700, '#6B4600');
  x.restore();
}

async function refrescar(texto) { await ir(vista, true); if (texto) avisar(texto); }
const formulariosMas = {
  async oportunidad(d) {
    await pedir('/rest/v1/opportunities', { metodo: 'POST', cuerpo: { company_id: yo.empresa.id, title: d.title.trim(), description: d.description.trim(), type: d.type, sector: d.sector, budget: d.budget === '' ? null : +d.budget, deadline: d.deadline } });
    M.nueva = false; await refrescar('Enviada a revisión.');
  },
  async propuesta(d) {
    await pedir('/rest/v1/proposals', { metodo: 'POST', cuerpo: { opportunity_id: d.opportunity_id, company_id: yo.empresa.id, message: d.message.trim() } });
    await refrescar('Propuesta enviada.');
  },
  async registro(d) {
    const r = await rpc('register_event', { e: d.event_id, attendee: d.attendee.trim(), company: d.company.trim() });
    M.evento = null; await refrescar(r === 'confirmed' ? 'Lugar confirmado.' : 'Lugar apartado. Falta tu pago.');
  },
  async evento(d) {
    if (d.pay_link && !ligaPago(d.pay_link)) throw new Error('Usa una liga de Mercado Pago (https://mpago.la/…).');
    await pedir('/rest/v1/events', { metodo: 'POST', cuerpo: { title: d.title.trim(), description: d.description.trim(), starts_at: new Date(d.starts_at).toISOString(), place: d.place.trim(), capacity: +d.capacity, cost: +d.cost, pay_link: d.pay_link.trim() } });
    await refrescar('Evento creado.');
  },
  async liga(d) {
    if (d.pay_link && !ligaPago(d.pay_link)) throw new Error('Usa una liga de Mercado Pago (https://mpago.la/…).');
    await pedir('/rest/v1/events?id=eq.' + d.id, { metodo: 'PATCH', cuerpo: { pay_link: d.pay_link.trim() } });
    await refrescar('Liga guardada.');
  }
};
const accionesMas = {
  nueva() { M.nueva = true; pintar(); },
  volver() { M.nueva = false; M.op = null; pintar(); },
  async descargar() {
    const b = await new Promise(ok => $('#cred').toBlob(ok));
    const f = new File([b], 'credencial-conmipyme.png', { type: 'image/png' });
    // En la app instalada del iPhone se guarda desde el menú de compartir
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
      return navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') throw e; });
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.op) { M.op = d.op; pintar(); scrollTo(0, 0); }
  else if (d.ics && esIos()) location.href = `${CFG.url}/rest/v1/rpc/event_ics?e=${encodeURIComponent(d.ics)}&apikey=${encodeURIComponent(CFG.clavePublica)}`;
  else if (d.ics) {
    const e = M.eventos.find(x => x.id === d.ics), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([archivoCalendario(e)], { type: 'text/calendar;charset=utf-8' })); a.download = 'evento-conmipyme.ics'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  else if (d.registrar) { M.evento = d.registrar; pintar(); }
  else if (d.prop) intentar(async () => { await rpc('decide_proposal', { p: d.id, decision: d.prop }); await refrescar('Listo.'); });
  else if (d.cerrar) intentar(async () => { await rpc('close_opportunity', { o: d.cerrar }); await refrescar('Publicación cerrada.'); });
  else if (d.rev) intentar(async () => { await rpc('review_opportunity', { o: d.id, decision: d.rev, reason: $('#no-' + d.id).value.trim() }); await refrescar('Decisión guardada.'); });
  else if (d.cancelar) intentar(async () => { await rpc('cancel_registration', { e: d.cancelar }); await refrescar('Registro cancelado.'); });
  else if (d.pagado) intentar(async () => { await rpc('confirm_payment', { r: d.pagado, method: $('#me-' + d.pagado).value, reference: $('#rf-' + d.pagado).value.trim() }); await refrescar('Pago registrado.'); });
  else if (d.anular && confirm('¿Cancelar este evento?')) intentar(async () => { await pedir('/rest/v1/events?id=eq.' + d.anular, { metodo: 'PATCH', cuerpo: { cancelled: true } }); await refrescar('Evento cancelado.'); });
});

Object.assign(formularios, formulariosMas);
Object.assign(acciones, accionesMas);
arrancar();
