'use strict';
const CLAVE='conmipyme-demo-v2';
const PERSONAS={delta:'A · Logística Delta',norte:'B · Estudio Norte',horizonte:'C · Empaques Horizonte',sierra:'Solicitante · Café Sierra',admin:'Administrador'};
const SECTORES=['Alimentos','Logística','Manufactura','Marketing y diseño','Otro'];
const TIPOS=['Compra de producto','Contratación de servicio','Búsqueda de proveedor','Alianza comercial','Otro'];
const ESTADOS={draft:'Borrador',submitted:'En revisión',changes_requested:'Con cambios solicitados',rejected:'Rechazada',approved:'Aprobada',pending_review:'En revisión',published:'Publicada',closed:'Cerrada',accepted:'Aceptada',declined:'No seleccionada',borrador:'Borrador',aprobada:'Aprobada',suspendida:'Suspendida'};

let db, yo='delta', ruta=['inicio'], filtro={q:'',sector:''};
try{db=JSON.parse(localStorage.getItem(CLAVE))}catch{}
db=db||datosIniciales();

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const llano=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const guardar=()=>{try{localStorage.setItem(CLAVE,JSON.stringify(db))}catch{}};
const empresa=id=>db.empresas.find(e=>e.id===id);
const opo=id=>db.oportunidades.find(o=>o.id===id);
const nuevoId=()=>'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const hoy=()=>new Date().toISOString().slice(0,10);
const fecha=d=>new Date(d+'T12:00').toLocaleDateString('es-MX',{day:'numeric',month:'long'});
const dinero=v=>v?Number(v).toLocaleString('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:0}):'Por definir';
const activo=()=>empresa(yo)?.estatus==='aprobada';
const abierta=o=>o.estatus==='published'&&o.limite>=hoy()&&empresa(o.autor).estatus==='aprobada';
const visibles=()=>db.empresas.filter(e=>e.estatus==='aprobada');
const notificar=(para,texto,ir)=>db.avisos.unshift({para,texto,ir,leido:false});
const sinLeer=()=>db.avisos.filter(a=>a.para===yo&&!a.leido).length;
const tag=(t,c='')=>`<span class="tag ${c}">${esc(t)}</span>`;
const btn=(txt,acc,dato='',clase='')=>`<button type="button" class="${clase}" data-acc="${acc}" data-d="${esc(dato)}">${esc(txt)}</button>`;
const opciones=(lista,sel)=>lista.map(x=>`<option ${x===sel?'selected':''}>${esc(x)}</option>`).join('');
let reloj;
function aviso(t){const a=$('#aviso');a.textContent=t;a.style.display='block';clearTimeout(reloj);reloj=setTimeout(()=>a.style.display='none',3500)}
function ir(...r){ruta=r;pintar(true);scrollTo(0,0);$('#vista').focus({preventScroll:true})}

const ICO={'Alimentos':['☕','#FDEBD3'],'Logística':['🚚','#DDEBFF'],'Manufactura':['📦','#F1E6D6'],'Marketing y diseño':['🎨','#F1E3FA'],'Otro':['🏢','#E7F1FB']};
const ava=(sector,g='')=>{const[i,c]=ICO[sector]||ICO.Otro;return `<span class="ava ${g}" style="--c:${c}" aria-hidden="true">${i}</span>`};
const ARCOS=`<svg class="arcos" viewBox="0 0 200 100" aria-hidden="true">${[0,50].map(d=>[70,56,42,28].map(r=>`<path pathLength="1" d="M${75+d-r} 95a${r} ${r} 0 0 1 ${2*r} 0"/>`).join('')).join('')}</svg>`;
const claseEstado=e=>({published:'ok',accepted:'ok',aprobada:'ok',pending_review:'amb',submitted:'amb',changes_requested:'amb',closed:'',draft:''}[e]??'mal');
const estado=e=>tag(ESTADOS[e],claseEstado(e));
const dias=d=>Math.round((new Date(d)-new Date(hoy()))/864e5);
const plazo=o=>{const n=dias(o.limite);return tag(n<0?'Vencida':n===0?'⏳ Cierra hoy':`⏳ ${n} días`,n<=7?'amb':'')};
const fotoDe=id=>db.credencial?.[id]?.foto;
const avaEmp=(e,g='')=>fotoDe(e.id)?`<img class="ava ${g}" src="${esc(fotoDe(e.id))}" alt="">`:ava(e.sector,g);
const numero=t=>{let d=String(t||'').replace(/\D/g,'');if(d.length===10)d='52'+d;return d.length>=12&&d.length<=13?d:''};
const MENSAJE='Hola, encontré tu empresa en CONMIPYME Connect. Me interesa conocer sus servicios.';
const botonWa=e=>!e.whatsapp||e.id===yo?'':numero(e.tel)?`<a class="btn-wa" href="https://wa.me/${numero(e.tel)}?text=${encodeURIComponent(MENSAJE)}" target="_blank" rel="noopener noreferrer">💬 Enviar WhatsApp</a>`:btn('💬 Enviar WhatsApp','contacto','WhatsApp','wa');
const REDES={ig:['📸 Instagram','https://instagram.com/'],fb:['👍 Facebook','https://facebook.com/'],li:['💼 LinkedIn','https://linkedin.com/in/'],tt:['🎵 TikTok','https://tiktok.com/@']};
const enlace=(v,base)=>{v=String(v||'').trim();if(!v)return '';if(/^https:\/\/[^\s]+$/i.test(v))return v;const u=v.replace(/^@/,'');return base&&/^[\w.\-]{2,60}$/.test(u)?base+u:''};
const liga=(url,t)=>url?`<a class="tag" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${t}</a>`:'';
const tarjetaEmpresa=e=>`<div class="card empresa"><button type="button" class="abrir" data-acc="ver" data-d="empresa/${e.id}">${avaEmp(e)}<span><b>${esc(e.nombre)}</b><div class="suave">${esc(e.sector)} · 📍 ${esc(e.municipio)}</div><div>${esc(e.resumen)}</div>${tag('✔ Afiliación verificada (demo)','ok')}${db.favoritos[yo]?.includes(e.id)?tag('⭐ Guardada','amb'):''}</span></button>${botonWa(e)}</div>`;
const tarjetaOpo=o=>`<button class="card" data-acc="ver" data-d="oportunidad/${o.id}">${ava(o.sector)}<span><b>${esc(o.titulo)}</b><div class="suave">${esc(empresa(o.autor).nombre)} · hasta el ${fecha(o.limite)}</div><div>💰 ${dinero(o.presupuesto)}</div>${plazo(o)}${o.autor===yo?estado(o.estatus):''}</span></button>`;
const vacio=(t,i='🔍')=>`<div class="card vacio"><span aria-hidden="true">${i}</span>${t}</div>`;
const pasos=n=>`<ol class="pasos">${[['📢','Publicada'],['💬','Propuestas'],['🤝','Vinculación']].map(([i,t],k)=>`<li data-i="${i}" class="${k<n?'si':''}">${t}</li>`).join('')}</ol>`;
const cifra=(n,t)=>`<div class="card"><b data-n="${n}">${n}</b>${t}</div>`;

const vistas={
  inicio(){
    const e=empresa(yo), mias=db.oportunidades.filter(o=>abierta(o)&&o.autor!==yo);
    const acceso=(i,t,d)=>`<button type="button" data-acc="ver" data-d="${d}"><span aria-hidden="true">${i}</span>${t}</button>`;
    return `<div class="card hero">${ARCOS}<div class="suave">Membresía activa ✔</div><h1>Hola, ${esc(e.nombre)} <span class="saludo">👋</span></h1><p>Encuentra empresas que pueden ayudarte a crecer.</p></div>
    <div class="accesos">${acceso('📢','Publicar','nueva')}${acceso('🔎','Buscar','directorio')}${acceso('📅','Eventos','eventos')}${acceso('⭐','Favoritos','perfil')}</div>
    <div class="cifras">${cifra(visibles().length,'Empresas')}${cifra(db.oportunidades.filter(abierta).length,'Oportunidades')}${cifra(db.respuestas.filter(r=>r.estatus==='accepted'&&(r.proveedor===yo||opo(r.opo).autor===yo)).length,'Mis vínculos')}</div>
    <h2>🔥 Oportunidades para ti</h2><div class="carril">${mias.map(tarjetaOpo).join('')||vacio('Todavía no hay oportunidades. Publica la primera necesidad.','🌱')}</div>
    <h2>📅 Próximo evento</h2>${db.eventos.slice(0,1).map(tarjetaEvento).join('')}`;
  },
  directorio(){
    return `<h1>🔎 Directorio</h1><input id="q" type="search" aria-label="Buscar" value="${esc(filtro.q)}" placeholder="Nombre, servicio o sector"><div class="chips" role="group" aria-label="Sector">${['',...SECTORES].map(x=>`<button type="button" data-acc="sector" data-d="${x}" aria-pressed="${filtro.sector===x}">${x?ICO[x][0]+' '+x:'Todos'}</button>`).join('')}</div><div id="lista">${listaDirectorio()}</div>`;
  },
  empresa(id){
    const e=empresa(id);
    if(!e||(e.estatus!=='aprobada'&&id!==yo)) return vacio('Esta empresa no está disponible.','🚫');
    const fav=db.favoritos[yo]?.includes(id);
    return `<div class="card" style="text-align:center">${avaEmp(e,'g')}<h1>${esc(e.nombre)}</h1>${e.contacto?`<div>👤 ${esc(e.contacto)}</div>`:''}<div class="suave">📍 ${esc(e.municipio)}, ${esc(e.estado)}</div>${tag(e.sector)}${tag('Cobertura '+e.cobertura.toLowerCase())}<p>${esc(e.resumen)}</p></div><div class="card"><b>🧰 Productos y servicios</b><br>${e.servicios.split(',').map(x=>tag(x.trim())).join('')}</div>
    ${Object.keys(REDES).some(k=>e[k])||e.web?`<div class="card"><b>🌐 Redes y sitio</b><br>${liga(enlace(e.web),'🔗 Sitio web')}${Object.entries(REDES).map(([k,[t,u]])=>liga(enlace(e[k],u),t)).join('')}</div>`:''}
    ${id===yo?'':`${botonWa(e)}${e.correo&&!e.correo.endsWith('.example')?`<a class="btn-sec" href="mailto:${esc(e.correo)}?subject=CONMIPYME%20Connect">✉️ Escribir correo</a>`:btn('✉️ Escribir correo','contacto','correo','sec')}${btn(fav?'⭐ Quitar de favoritos':'☆ Guardar en favoritos','favorito',id,'sec')}${btn('Reportar','reportar',e.nombre,'mal')}`}`;
  },
  negocios(){
    const abiertas=db.oportunidades.filter(o=>abierta(o)&&o.autor!==yo), mias=db.oportunidades.filter(o=>o.autor===yo), env=db.respuestas.filter(r=>r.proveedor===yo);
    return `<h1>🤝 Negocios</h1>${btn('📢 Publicar una necesidad','ver','nueva')}<h2>Oportunidades abiertas</h2>${abiertas.map(tarjetaOpo).join('')||vacio('Todavía no hay oportunidades de otras empresas.','🌱')}
    <h2>Mis publicaciones</h2>${mias.map(tarjetaOpo).join('')||vacio('Aún no has publicado.','📝')}
    <h2>Mis propuestas</h2>${env.map(r=>`<button class="card" data-acc="ver" data-d="oportunidad/${r.opo}">${ava(opo(r.opo).sector)}<span><b>${esc(opo(r.opo).titulo)}</b><br>${estado(r.estatus)}</span></button>`).join('')||vacio('Aún no has enviado propuestas.','✉️')}`;
  },
  nueva(){
    return `<h1>📢 Publicar una necesidad</h1><form data-form="nueva" class="card"><label for="t">Título (10 a 100 caracteres)</label><input id="t" name="titulo" required minlength="10" maxlength="100" placeholder="¿Qué necesitas?"><label for="d">Descripción (mínimo 30)</label><textarea id="d" name="desc" required minlength="30" maxlength="3000"></textarea><label for="ti">Tipo</label><select id="ti" name="tipo">${opciones(TIPOS)}</select><label for="se">Categoría</label><select id="se" name="sector">${opciones(SECTORES)}</select><label for="p">💰 Presupuesto en MXN (opcional)</label><input id="p" name="presupuesto" type="number" min="0" step="1"><label for="l">⏳ Fecha límite</label><input id="l" name="limite" type="date" required min="${hoy()}" value="${new Date(Date.now()+30*864e5).toISOString().slice(0,10)}"><p class="suave">🔒 No publiques datos sensibles ni confidenciales. El consejo revisa antes de publicar.</p><button>Enviar a revisión</button></form>`;
  },
  oportunidad(id){
    const o=opo(id), mia=o?.autor===yo;
    const mi=db.respuestas.find(r=>r.opo===id&&r.proveedor===yo);
    if(!o||(!mia&&!mi&&!abierta(o))) return vacio('Esta oportunidad no está disponible.','🚫');
    const rs=db.respuestas.filter(r=>r.opo===id);
    const paso=(mia?rs:mi?[mi]:[]).some(r=>r.estatus==='accepted')?3:(mia?rs.length:mi)?2:['published','closed'].includes(o.estatus)?1:0;
    let h=`<div class="card">${ava(o.sector,'g')}<h1>${esc(o.titulo)}</h1><p>${esc(o.desc)}</p>${tag(o.tipo)}${tag(o.sector)}${estado(o.estatus)}${plazo(o)}<p>💰 <b>${dinero(o.presupuesto)}</b> · ${fecha(o.limite)}</p>${pasos(paso)}<button class="sec" data-acc="ver" data-d="empresa/${o.autor}">${ICO[empresa(o.autor).sector]?.[0]||'🏢'} ${esc(empresa(o.autor).nombre)}</button></div>`;
    if(mia){
      h+=`<h2>💬 Propuestas recibidas</h2>`+(rs.map(r=>`<div class="card"><b>${esc(empresa(r.proveedor).nombre)}</b> ${estado(r.estatus)}<p>${esc(r.mensaje)}</p><p class="suave">💰 Cotización estimada: ${dinero(r.monto)}</p>${r.estatus==='submitted'&&o.estatus==='published'?`<div class="fila">${btn('🤝 Aceptar para iniciar contacto','aceptar',r.id)}${btn('Declinar','declinar',r.id,'sec')}</div>`:''}${r.estatus==='accepted'?`<p>${tag('🤝 Vinculación creada','ok')}</p>${btn('Ver contacto','ver','empresa/'+r.proveedor,'sec')}`:''}</div>`).join('')||vacio('Aún no hay propuestas.','⏳'));
      if(o.estatus==='published') h+=btn('Cerrar oportunidad','cerrar',id,'mal');
    }else if(mi){
      h+=`<h2>Tu propuesta</h2><div class="card">${estado(mi.estatus)}<p>${esc(mi.mensaje)}</p>${mi.estatus==='accepted'?btn('Ver contacto','ver','empresa/'+o.autor,'sec'):''}</div>`;
    }else{
      h+=`<h2>✋ Me interesa</h2><form data-form="responder" data-d="${id}" class="card"><label for="m">Mensaje y siguiente paso (mínimo 20)</label><textarea id="m" name="mensaje" required minlength="20" maxlength="2000"></textarea><label for="mo">Cotización estimada en MXN (opcional)</label><input id="mo" name="monto" type="number" min="0"><label class="casilla"><input type="checkbox" required> Acepto compartir mis canales comerciales</label><button>🚀 Enviar propuesta</button></form>${btn('Reportar publicación','reportar',o.titulo,'mal')}`;
    }
    return h;
  },
  eventos(){return `<h1>📅 Eventos</h1>${db.eventos.map(tarjetaEvento).join('')}`},
  perfil(){
    const e=empresa(yo), favs=visibles().filter(x=>db.favoritos[yo]?.includes(x.id));
    const campo=(n,t,v,extra='')=>`<label for="f-${n}">${t}</label><input id="f-${n}" name="${n}" value="${esc(v||'')}" ${extra}>`;
    const demo=v=>String(v||'').includes('.example')?'':v;
    return `<div class="card" style="text-align:center"><div id="fotoPerfil">${avaEmp(e,'g')}</div><h1>${esc(e.nombre)}</h1>${tag('✔ Membresía activa','ok')}<label for="cf" class="subir" tabindex="0" onkeydown="if(event.key==='Enter')this.click()">📷 Subir o cambiar foto</label><input id="cf" type="file" accept="image/jpeg,image/png,image/webp" class="oculto"></div>
    <form data-form="perfil" class="card" novalidate><h2 style="margin-top:0">🏢 Mi empresa</h2><label for="r">Resumen (hasta 160)</label><textarea id="r" name="resumen" required maxlength="160">${esc(e.resumen)}</textarea><label for="sv">Productos y servicios (separados por coma)</label><textarea id="sv" name="servicios" required maxlength="500">${esc(e.servicios)}</textarea>
    <h2>📞 Datos de contacto</h2>${campo('contacto','Nombre de contacto',e.contacto,'maxlength="60" autocomplete="name"')}${campo('tel','WhatsApp (10 dígitos)',e.tel,'type="tel" inputmode="tel" maxlength="20" autocomplete="tel"')}${campo('correo','Correo comercial',demo(e.correo),'type="email" maxlength="80"')}<label class="casilla"><input type="checkbox" name="whatsapp" ${e.whatsapp?'checked':''}> Mostrar botón de WhatsApp a afiliados</label>
    <h2>🌐 Redes sociales</h2>${campo('web','Sitio web (https://…)',demo(e.web),'type="url" maxlength="120"')}${Object.entries(REDES).map(([k,[t]])=>campo(k,t+' (usuario o enlace)',e[k],'maxlength="120" autocapitalize="none"')).join('')}<p class="suave">🔒 En este demo tus datos se guardan solo en este navegador.</p><button>Guardar cambios</button></form><p class="suave" style="text-align:center">🔒 <a href="aviso.html" target="_blank" rel="noopener">Aviso de privacidad</a></p><h2>⭐ Favoritos</h2>${favs.map(tarjetaEmpresa).join('')||vacio('Guarda empresas desde el directorio.','⭐')}`;
  },
  credencial(){
    const c=db.credencial?.[yo]||{};
    return `<h1>🪪 Mi credencial</h1><canvas id="cred" width="600" height="960" role="img" aria-label="Credencial demo de ${esc(c.nombre||'afiliado')}, ${esc(empresa(yo).nombre)}"></canvas>
    <div class="card"><label for="cn">Nombre en la credencial</label><input id="cn" maxlength="40" value="${esc(c.nombre||'')}" placeholder="Nombre y apellido"><label for="cf" class="subir" tabindex="0" onkeydown="if(event.key==='Enter')this.click()">📷 ${c.foto?'Cambiar foto':'Subir mi foto'}</label><input id="cf" type="file" accept="image/jpeg,image/png,image/webp" class="oculto">${btn('⬇️ Guardar como imagen','descargar')}${c.foto?btn('Quitar foto','quitarFoto','','mal'):''}<p class="suave">🔒 En este demo la foto se queda solo en este navegador. La credencial no tiene validez.</p></div>`;
  },
  notificaciones(){
    const mias=db.avisos.filter(a=>a.para===yo);
    const h=`<h1>🔔 Notificaciones</h1>`+(mias.map(a=>`<button class="card" data-acc="ver" data-d="${esc(a.ir)}"><span class="ava" aria-hidden="true">🔔</span><span>${esc(a.texto)}${a.leido?'':'<br>'+tag('Nueva','ok')}</span></button>`).join('')||vacio('No tienes notificaciones.','🔕'));
    mias.forEach(a=>a.leido=true); guardar();
    return h;
  },
  solicitud(){
    const e=empresa('sierra'), s=db.solicitud;
    if(s.estatus==='submitted') return `<div class="card vacio"><span>⏳</span><h1>Tu solicitud está en revisión</h1>El consejo revisará los datos de ${esc(e.nombre)}.<p class="suave">En el demo: cambia «Ver como» a Administrador para aprobarla.</p></div>`;
    return `<div class="card hero">${ARCOS}<h1>Únete a la comunidad <span class="saludo">👋</span></h1><p>Solicita tu afiliación y conecta con empresarios.</p></div>${s.nota?`<div class="card">${estado(s.estatus)}<p>${esc(s.nota)}</p></div>`:''}<form data-form="solicitud" class="card"><label for="n">Nombre comercial</label><input id="n" name="nombre" required minlength="2" maxlength="100" value="${esc(e.nombre)}"><label for="s">Sector</label><select id="s" name="sector">${opciones(SECTORES,e.sector)}</select><label for="mu">Municipio (Jalisco)</label><input id="mu" name="municipio" required value="${esc(e.municipio)}"><label for="r">Descripción breve</label><textarea id="r" name="resumen" required maxlength="160">${esc(e.resumen)}</textarea><label class="casilla"><input type="checkbox" required> <span>Acepto el <a href="aviso.html" target="_blank" rel="noopener">aviso de privacidad</a> (borrador)</span></label><button>Enviar solicitud</button></form>`;
  },
  admin(){
    const conex=db.respuestas.filter(r=>r.estatus==='accepted').length, pend=db.oportunidades.filter(o=>o.estatus==='pending_review');
    return `<h1>📊 Panel administrativo</h1><div class="cifras">${cifra(visibles().length,'🏢 Empresas')}${cifra(db.oportunidades.filter(abierta).length,'📢 Abiertas')}${cifra(db.respuestas.length,'💬 Propuestas')}${cifra(conex,'🤝 Vínculos')}${cifra(db.eventos.reduce((n,e)=>n+e.registrados.length,0),'🎟️ Registros')}${cifra(db.reportes.length,'🚩 Reportes')}</div>
    <h2>📥 Solicitudes pendientes</h2>${db.solicitud.estatus==='submitted'?`<div class="card"><b>${esc(empresa('sierra').nombre)}</b><div class="suave">${esc(empresa('sierra').sector)} · ${esc(empresa('sierra').municipio)}</div><p>${esc(empresa('sierra').resumen)}</p><div class="fila">${btn('Aprobar','solApr')}${btn('Pedir cambios','solCambios','','sec')}${btn('Rechazar','solRech','','mal')}</div></div>`:vacio('Sin solicitudes pendientes.','✅')}
    <h2>📝 Oportunidades por revisar</h2>${pend.map(o=>`<div class="card"><b>${esc(o.titulo)}</b><div class="suave">${esc(empresa(o.autor).nombre)}</div><p>${esc(o.desc)}</p><div class="fila">${btn('Aprobar y publicar','opoApr',o.id)}${btn('Rechazar','opoRech',o.id,'mal')}</div></div>`).join('')||vacio('Nada por revisar.','✅')}
    <h2>🏢 Empresas</h2>${db.empresas.filter(e=>e.estatus!=='borrador').map(e=>`<div class="card"><b>${ICO[e.sector]?.[0]||'🏢'} ${esc(e.nombre)}</b> ${estado(e.estatus)}${e.estatus==='aprobada'?btn('Suspender','suspender',e.id,'mal'):btn('Reactivar','reactivar',e.id,'sec')}</div>`).join('')}
    <h2>🎟️ Eventos y cobro</h2>${db.eventos.map(ev=>`<form data-form="cobro" data-d="${ev.id}" class="card" novalidate><b>${esc(ev.titulo)}</b><label for="co-${ev.id}">Costo en MXN</label><input id="co-${ev.id}" name="costo" type="number" min="0" value="${esc(ev.costo||'')}"><label for="pa-${ev.id}">Liga de pago de Mercado Pago</label><input id="pa-${ev.id}" name="pago" type="url" maxlength="200" placeholder="https://mpago.la/…" value="${esc(ev.pago||'')}"><button class="sec">Guardar cobro</button><p class="suave">Registrados: ${ev.registrados.length}</p>${ev.registrados.map(id=>`<div>• ${esc(ev.datos?.[id]?.nombre||empresa(id).nombre)} <span class="suave">${esc(ev.datos?.[id]?.empresa||'')}</span></div>`).join('')}</form>`).join('')}
    <h2>🚩 Reportes</h2>${db.reportes.map(r=>`<div class="card">${esc(r.de)} reportó «${esc(r.que)}»</div>`).join('')||vacio('Sin reportes.','🕊️')}
    ${btn('Reiniciar demo','reiniciar','','sec')}`;
  },
};
const ligaPago=u=>{try{const x=new URL(String(u||'').trim());return x.protocol==='https:'&&/^(mpago\.la|(www\.|link\.)?mercadopago\.com(\.mx)?)$/.test(x.hostname)?x.href:''}catch{return ''}};
const botonPago=ev=>ligaPago(ev.pago)?`<a class="btn-mp" href="${esc(ligaPago(ev.pago))}" target="_blank" rel="noopener noreferrer">💳 Pagar con Mercado Pago</a>`:btn('💳 Pagar con Mercado Pago','pagoDemo','','mp');
let inscribiendo='';
function formularioEvento(ev){
  const e=empresa(yo), nombre=e.contacto||db.credencial?.[yo]?.nombre||'';
  return `<form data-form="evento" data-d="${ev.id}" novalidate><label for="en-${ev.id}">Tu nombre</label><input id="en-${ev.id}" name="nombre" required minlength="3" maxlength="60" autocomplete="name" value="${esc(nombre)}"><label for="ee-${ev.id}">Empresa</label><input id="ee-${ev.id}" name="empresa" required minlength="2" maxlength="100" value="${esc(e.nombre)}"><p class="suave">Los tomamos de tu perfil; puedes cambiarlos.</p><button>Confirmar registro</button>${btn('Cancelar','cerrarForm','','sec')}</form>`;
}
function tarjetaEvento(ev){
  const dentro=ev.registrados.includes(yo), n=ev.registrados.length, lleno=n>=ev.cupo, d=new Date(ev.fecha+'T12:00');
  return `<div class="card evento"><div class="dia" aria-hidden="true"><small>${d.toLocaleDateString('es-MX',{month:'short'})}</small><b>${d.getDate()}</b></div><div><b>${esc(ev.titulo)}</b><div class="suave">🕘 ${fecha(ev.fecha)}, ${esc(ev.hora)} h (Guadalajara)<br>📍 ${esc(ev.lugar)}</div><p>${esc(ev.desc)}</p><p>🎟️ Costo: <b>${ev.costo?dinero(ev.costo):'por confirmar'}</b></p><div class="barra"><i style="width:${Math.max(4,n/ev.cupo*100)}%"></i></div><div class="suave">${ev.cupo-n} de ${ev.cupo} lugares libres</div>${dentro?tag('🎉 Estás registrado','ok')+tag('Pago pendiente de confirmar','amb')+botonPago(ev)+btn('Cancelar registro','cancelar',ev.id,'sec'):lleno?tag('Sin lugares','mal'):inscribiendo===ev.id?formularioEvento(ev):btn('Registrarme','registrar',ev.id)}</div></div>`;
}
const cargar=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
async function dibujarCredencial(){
  const c=$('#cred'); if(!c) return;
  const quien=yo, e=empresa(yo), d=db.credencial?.[yo]||{};
  const [logo,foto]=await Promise.all([cargar($('#top img').src).catch(()=>null),d.foto?cargar(d.foto).catch(()=>null):null]);
  if(quien!==yo||!c.isConnected) return;
  const x=c.getContext('2d'), f=(t,px,y,peso=400,color='#14233A')=>{x.fillStyle=color;do{x.font=`${peso} ${px}px system-ui,"Segoe UI",sans-serif`;px--}while(x.measureText(t).width>540&&px>12);x.textAlign='center';x.fillText(t,300,y)};
  const caja=(X,Y,W,H,r)=>{x.beginPath();x.roundRect(X,Y,W,H,r)};
  x.clearRect(0,0,600,960);x.save();caja(0,0,600,960,44);x.clip();
  x.fillStyle='#fff';x.fillRect(0,0,600,960);
  const g=x.createLinearGradient(0,0,600,420);g.addColorStop(0,'#1773C4');g.addColorStop(1,'#0C3566');x.fillStyle=g;x.fillRect(0,0,600,380);
  x.strokeStyle='#ffffff30';x.lineWidth=10;for(const cx of [250,350])for(const r of [270,215,160,105]){x.beginPath();x.arc(cx,380,r,Math.PI,2*Math.PI);x.stroke()}
  if(logo){x.save();caja(36,34,92,92,22);x.clip();x.drawImage(logo,36,34,92,92);x.restore()}
  x.textAlign='left';x.fillStyle='#fff';x.font='700 38px system-ui,sans-serif';x.fillText('CONMIPYME',148,80);x.font='400 24px system-ui,sans-serif';x.fillText('Credencial de afiliado',148,115);
  x.beginPath();x.arc(300,380,150,0,2*Math.PI);x.fillStyle='#fff';x.fill();
  x.save();x.beginPath();x.arc(300,380,138,0,2*Math.PI);x.clip();x.fillStyle='#E7F1FB';x.fillRect(150,230,300,300);
  if(foto){const l=Math.min(foto.width,foto.height);x.drawImage(foto,(foto.width-l)/2,(foto.height-l)/2,l,l,162,242,276,276)}else f('👤',130,426);
  x.restore();
  f(d.nombre||'Tu nombre',46,600,700);f(e.nombre,32,650,600,'#1268B8');f(e.sector+' · '+e.municipio+', '+e.estado,24,690,400,'#566579');
  x.fillStyle='#E2F4EC';caja(160,720,280,54,27);x.fill();f('✔ Afiliación activa',25,756,700,'#157A5B');
  f('No. DEMO-'+String(db.empresas.findIndex(z=>z.id===yo)+1).padStart(4,'0'),30,832,700);f('Vigencia de muestra: diciembre 2027',22,868,400,'#566579');
  x.fillStyle='#FFF4CC';x.fillRect(0,896,600,64);f('DEMO · sin validez oficial',24,937,700,'#6B4600');
  x.restore();
}
function cambiarCredencial(datos){db.credencial=db.credencial||{};db.credencial[yo]={...db.credencial[yo],...datos};guardar()}
function listaDirectorio(){
  const q=llano(filtro.q);
  const r=visibles().filter(e=>(!filtro.sector||e.sector===filtro.sector)&&llano([e.nombre,e.resumen,e.sector,e.servicios].join(' ')).includes(q)).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  return r.map(tarjetaEmpresa).join('')||vacio('No hay empresas con esos filtros.');
}

function festejar(titulo,texto){const d=$('#fiesta');d.querySelector('h2').textContent=titulo;d.querySelector('p').textContent=texto;d.showModal()}
function pintar(entrada){
  const esAdmin=yo==='admin', miembro=!esAdmin&&activo();
  let [v,id]=ruta;
  if(esAdmin) v='admin';
  else if(!miembro) v=empresa(yo).estatus==='suspendida'?'suspendida':'solicitud';
  else if(v==='admin'||v==='solicitud') v='inicio';
  const m=$('#vista');m.className='';void m.offsetWidth;m.className=(esAdmin?'admin ':'')+(entrada?'entra':'');
  $('#vista').innerHTML=v==='suspendida'?`<div class="card vacio"><span>⛔</span><h1>Cuenta suspendida</h1>Tu empresa no puede publicar ni aparecer en el directorio. Contacta a soporte.</div>`:(vistas[v]||vistas.inicio)(id);
  $('#top').innerHTML=`<img src="logo.png" alt=""><div><b>CONMIPYME Connect</b><small>${esc(PERSONAS[yo])}</small></div>${miembro?`<button data-acc="ver" data-d="notificaciones" aria-label="Avisos (${sinLeer()})">🔔${sinLeer()?`<i>${sinLeer()}</i>`:''}</button>`:''}`;
  $('#tabs').innerHTML=miembro?[['inicio','🏠','Inicio'],['directorio','🔎','Directorio'],['negocios','🤝','Negocios'],['eventos','📅','Eventos'],['credencial','🪪','Credencial'],['perfil','👤','Perfil']].map(([k,i,t])=>`<button data-acc="ver" data-d="${k}" ${k===v?'aria-current="page"':''}><span aria-hidden="true">${i}</span>${t}</button>`).join(''):'';
  if(v==='credencial') dibujarCredencial();
  if(entrada&&!matchMedia('(prefers-reduced-motion: reduce)').matches) m.querySelectorAll('[data-n]').forEach(el=>{const n=+el.dataset.n;let k=0;if(!n)return;el.textContent=0;const t=setInterval(()=>{el.textContent=++k;if(k>=n)clearInterval(t)},Math.min(120,600/n))});
}

const acciones={
  descargar:()=>{const a=document.createElement('a');a.href=$('#cred').toDataURL('image/png');a.download='credencial-demo.png';a.click()},
  quitarFoto:()=>cambiarCredencial({foto:''}),
  sector:x=>{filtro.sector=x},
  ver:d=>ir(...d.split('/')),
  contacto:c=>aviso(`Demo: aquí se abriría ${c} con un mensaje que tú puedes editar. Nada se envía solo.`),
  favorito:id=>{const f=db.favoritos[yo]||[];db.favoritos[yo]=f.includes(id)?f.filter(x=>x!==id):[...f,id]},
  reportar:que=>{db.reportes.push({de:empresa(yo).nombre,que});aviso('Reporte enviado al consejo.')},
  aceptar:id=>{const r=db.respuestas.find(x=>x.id===id),o=opo(r.opo);if(r.estatus!=='submitted'||o.autor!==yo||!abierta(o)||empresa(r.proveedor).estatus!=='aprobada')return aviso('Esta propuesta ya no se puede aceptar.');r.estatus='accepted';notificar(r.proveedor,`${empresa(yo).nombre} aceptó tu propuesta.`,'oportunidad/'+o.id);festejar('¡Vinculación creada!',`Ya pueden iniciar contacto con ${empresa(r.proveedor).nombre}.`)},
  declinar:id=>{const r=db.respuestas.find(x=>x.id===id);r.estatus='declined';notificar(r.proveedor,'Tu propuesta no fue seleccionada.','oportunidad/'+r.opo)},
  cerrar:id=>{if(opo(id).autor===yo){opo(id).estatus='closed';aviso('Oportunidad cerrada.')}},
  registrar:id=>{inscribiendo=id;ir('eventos')},
  cerrarForm:()=>{inscribiendo=''},
  pagoDemo:()=>aviso('Demo: este evento aún no tiene liga de Mercado Pago. Se agrega en Administrador.'),
  cancelar:id=>{const e=db.eventos.find(x=>x.id===id);e.registrados=e.registrados.filter(x=>x!==yo);aviso('Registro cancelado.')},
  solApr:()=>{db.solicitud={estatus:'approved',nota:''};empresa('sierra').estatus='aprobada';notificar('sierra','Tu afiliación fue aprobada.','perfil')},
  solCambios:()=>{db.solicitud={estatus:'changes_requested',nota:'Describe con más detalle qué ofrece tu empresa.'}},
  solRech:()=>{db.solicitud={estatus:'rejected',nota:'La solicitud no cumple los criterios de afiliación (texto de muestra).'}},
  opoApr:id=>{const o=opo(id);o.estatus='published';notificar(o.autor,'Tu oportunidad ya está publicada.','oportunidad/'+id)},
  opoRech:id=>{const o=opo(id);o.estatus='rejected';notificar(o.autor,'Tu oportunidad no fue aprobada.','oportunidad/'+id)},
  suspender:id=>{empresa(id).estatus='suspendida'},
  reactivar:id=>{empresa(id).estatus='aprobada'},
  reiniciar:()=>{db=datosIniciales();aviso('Demo reiniciado.')},
};
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-acc]'); if(!b) return;
  const a=b.dataset.acc; acciones[a](b.dataset.d);
  if(a!=='ver'&&a!=='descargar'){guardar();pintar()}
});
document.addEventListener('submit',ev=>{
  ev.preventDefault();
  const f=ev.target, v=Object.fromEntries(new FormData(f));
  for(const k in v) v[k]=v[k].trim();
  const corto=[...f.querySelectorAll('[required]:not([type=checkbox])')].find(c=>c.value.trim().length<(c.minLength>0?c.minLength:1));
  if(corto){corto.focus();return aviso('Completa el campo: faltan caracteres.')}
  if(f.dataset.form==='evento'){
    const e=db.eventos.find(x=>x.id===f.dataset.d);
    if(!activo()||e.registrados.includes(yo))return;
    if(e.registrados.length>=e.cupo)return aviso('Sin lugares.');
    e.registrados.push(yo);e.datos={...e.datos,[yo]:{nombre:v.nombre,empresa:v.empresa}};inscribiendo='';
    notificar(yo,`Registro confirmado: ${e.titulo}.`,'eventos');festejar('¡Lugar apartado!','Falta tu pago para completar el registro.');
  }
  if(f.dataset.form==='cobro'){
    const e=db.eventos.find(x=>x.id===f.dataset.d);
    if(v.pago&&!ligaPago(v.pago))return aviso('Pega una liga https de Mercado Pago (mpago.la o mercadopago.com.mx).');
    e.pago=v.pago;e.costo=Number(v.costo)>0?v.costo:'';aviso('Cobro del evento guardado ✔');
  }
  if(f.dataset.form==='nueva'){
    if(!activo())return;
    const o={...v,id:nuevoId(),autor:yo,periodo:'Única',estatus:'pending_review',creada:hoy()};
    db.oportunidades.unshift(o);aviso('Enviada a revisión del consejo.');ruta=['oportunidad',o.id];
  }
  if(f.dataset.form==='responder'){
    const o=opo(f.dataset.d);
    if(!activo()||!abierta(o)||o.autor===yo||db.respuestas.some(r=>r.opo===o.id&&r.proveedor===yo))return aviso('No es posible responder esta oportunidad.');
    db.respuestas.push({id:nuevoId(),opo:o.id,proveedor:yo,...v,estatus:'submitted'});
    notificar(o.autor,`Nueva propuesta de ${empresa(yo).nombre}.`,'oportunidad/'+o.id);aviso('Propuesta enviada.');
  }
  if(f.dataset.form==='perfil'){
    const mal=v.tel&&!numero(v.tel)?['tel','El WhatsApp debe tener 10 dígitos.']:v.correo&&!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(v.correo)?['correo','Revisa el correo.']:v.web&&!enlace(v.web)?['web','El sitio debe empezar con https://']:Object.entries(REDES).filter(([k,[,u]])=>v[k]&&!enlace(v[k],u)).map(([k])=>[k,'Escribe solo tu usuario o un enlace https://'])[0];
    if(mal){f.elements[mal[0]].focus();return aviso(mal[1])}
    Object.assign(empresa(yo),v,{whatsapp:'whatsapp'in v});aviso('Perfil actualizado ✔')}
  if(f.dataset.form==='solicitud'){Object.assign(empresa('sierra'),v);db.solicitud={estatus:'submitted',nota:''}}
  guardar();pintar(true);scrollTo(0,0);
});
document.addEventListener('change',async ev=>{
  if(ev.target.id!=='cf') return;
  const file=ev.target.files[0], quien=yo; if(!file) return;
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024) return aviso('Usa una foto JPG, PNG o WebP de máximo 5 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=await cargar(url), k=Math.min(1,600/Math.min(img.width,img.height)), c=document.createElement('canvas');
    c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    if(quien!==yo) return;
    cambiarCredencial({foto:c.toDataURL('image/jpeg',.85)});if(ruta[0]==='perfil')$('#fotoPerfil').innerHTML=avaEmp(empresa(yo),'g');else pintar();aviso('Foto lista 📸');
  }catch{aviso('No pude leer esa imagen.')}finally{URL.revokeObjectURL(url)}
});
document.addEventListener('input',ev=>{
  if(ev.target.id==='cn'){cambiarCredencial({nombre:ev.target.value});dibujarCredencial()}
  if(ev.target.id==='q'){filtro.q=ev.target.value;$('#lista').innerHTML=listaDirectorio()}
});
$('#quien').innerHTML=Object.entries(PERSONAS).map(([k,t])=>`<option value="${k}">${t}</option>`).join('');
$('#quien').addEventListener('change',e=>{yo=e.target.value;filtro={q:'',sector:''};ir('inicio')});
pintar(true);
