// Todo es ficticio. Las fechas se calculan al reiniciar el demo.
function datosIniciales(){
  const dia = n => new Date(Date.now() + n*864e5).toISOString().slice(0,10);
  const emp = (id,nombre,sector,municipio,resumen,servicios,extra={}) => ({id,nombre,sector,estado:'Jalisco',municipio,resumen,servicios,cobertura:'Regional',whatsapp:true,correo:`contacto@${id}.example`,web:`https://${id}.example`,estatus:'aprobada',...extra});
  return {
    empresas:[
      emp('delta','Logística Delta Demo','Logística','Tlaquepaque','Distribución de última milla para pymes.','Reparto local, almacenaje, rutas programadas'),
      emp('norte','Estudio Norte Demo','Marketing y diseño','Guadalajara','Diseño de marca y campañas para negocios en crecimiento.','Branding, campañas digitales, fotografía de producto',{cobertura:'Nacional'}),
      emp('horizonte','Empaques Horizonte Demo','Manufactura','Zapopan','Cajas y empaques a la medida.','Empaques de cartón, impresión, suaje'),
      emp('sierra','Café Sierra Demo','Alimentos','Guadalajara','Tostado de café de especialidad.','Café en grano, café para oficinas',{estatus:'borrador'}),
    ],
    solicitud:{estatus:'draft',nota:''},
    oportunidades:[
      {id:'o1',autor:'delta',titulo:'Agencia para campaña de captación de clientes',desc:'Buscamos apoyo mensual con campañas digitales y contenido para atraer clientes del sector comercio en la zona metropolitana.',tipo:'Contratación de servicio',sector:'Marketing y diseño',presupuesto:'15000',periodo:'Mensual',limite:dia(20),estatus:'published',creada:dia(-2)},
      {id:'o2',autor:'norte',titulo:'Proveedor de empaques recurrentes',desc:'Necesitamos cajas impresas cada mes para kits de producto de nuestros clientes. Cantidades por definir según proyecto.',tipo:'Búsqueda de proveedor',sector:'Manufactura',presupuesto:'',periodo:'Recurrente',limite:dia(30),estatus:'published',creada:dia(-1)},
    ],
    respuestas:[],
    // pago: liga de Mercado Pago del evento (https://mpago.la/...). costo: en MXN. Vacíos = muestra.
    eventos:[
      {id:'e1',titulo:'Encuentro de negocios Demo',desc:'Desayuno de vinculación entre afiliados. Evento ficticio.',lugar:'Salón Demo, Guadalajara',fecha:dia(12),hora:'09:00',cupo:30,registrados:[],datos:{},costo:'',pago:''},
      {id:'e2',titulo:'Taller de ventas B2B Demo',desc:'Sesión práctica con cupo muy limitado, para mostrar el control de lugares.',lugar:'En línea',fecha:dia(25),hora:'17:00',cupo:1,registrados:[],datos:{},costo:'',pago:''},
    ],
    favoritos:{}, avisos:[], reportes:[],
  };
}
