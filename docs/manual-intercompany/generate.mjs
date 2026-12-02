import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  Header,
  Footer,
} from 'docx';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CAPTURAS = path.join(ROOT, 'capturas');
const OUT = path.join(ROOT, 'Manual-usuario-Solicitud-Intercompany.docx');

const BLUE = '1B4F8A';
const BLUE_SOFT = 'E8F0F8';
const GRAY = 'F4F6F8';
const MUTED = '5E6278';
const PAGE_W = 540;

function pngSize(buf) {
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function image(file, maxW = PAGE_W) {
  const data = fs.readFileSync(path.join(CAPTURAS, file));
  const { w, h } = pngSize(data);
  const width = Math.min(maxW, w);
  const height = Math.round((h * width) / w);
  return new Paragraph({
    spacing: { before: 160, after: 200 },
    children: [
      new ImageRun({
        type: 'png',
        data,
        transformation: { width, height },
        altText: { title: file, description: file, name: file },
      }),
    ],
  });
}

function caption(text) {
  return new Paragraph({
    spacing: { after: 280 },
    children: [new TextRun({ text, italics: true, size: 18, color: MUTED, font: 'Calibri' })],
  });
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160 },
    children: [new TextRun({ text, font: 'Calibri', bold: true, color: BLUE, size: 32 })],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [new TextRun({ text, font: 'Calibri', bold: true, color: BLUE, size: 26 })],
  });
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 80 },
    children: [new TextRun({ text, font: 'Calibri', bold: true, color: '3F4254', size: 22 })],
  });
}

function p(text) {
  return new Paragraph({
    spacing: { after: 140 },
    children: [new TextRun({ text, font: 'Calibri', size: 22 })],
  });
}

function rich(parts) {
  return new Paragraph({
    spacing: { after: 140 },
    children: parts.map((part) =>
      typeof part === 'string'
        ? new TextRun({ text: part, font: 'Calibri', size: 22 })
        : new TextRun({ text: part.text, font: 'Calibri', size: 22, bold: part.bold, italics: part.italics }),
    ),
  });
}

function bullet(text) {
  return new Paragraph({
    numbering: { reference: 'bullets', level: 0 },
    spacing: { after: 60 },
    children: [new TextRun({ text, font: 'Calibri', size: 22 })],
  });
}

function cell(text, opts = {}) {
  const { header = false, width = 2340 } = opts;
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, fill: header ? BLUE : opts.fill ?? 'FFFFFF' },
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            font: 'Calibri',
            size: header ? 20 : 20,
            bold: header || opts.bold === true,
            color: header ? 'FFFFFF' : '181C32',
          }),
        ],
      }),
    ],
  });
}

function kvTable(headers, rows, widths = [2400, 6960]) {
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: widths,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'D8DCE6' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D8DCE6' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'D8DCE6' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'D8DCE6' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'D8DCE6' },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'D8DCE6' },
    },
    rows: [
      new TableRow({
        children: headers.map((h, i) => cell(h, { header: true, width: widths[i] })),
      }),
      ...rows.map(
        (row, idx) =>
          new TableRow({
            children: row.map((value, i) =>
              cell(value, { width: widths[i], fill: idx % 2 === 0 ? GRAY : 'FFFFFF', bold: i === 0 }),
            ),
          }),
      ),
    ],
  });
}

function spacer() {
  return new Paragraph({ spacing: { after: 160 }, children: [] });
}

const children = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 80 },
    children: [new TextRun({ text: 'GSO — Import / Export', font: 'Calibri', size: 22, color: BLUE, bold: true })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
    children: [
      new TextRun({
        text: 'Manual de usuario',
        font: 'Calibri',
        size: 56,
        bold: true,
        color: '181C32',
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 40 },
    children: [
      new TextRun({
        text: 'Solicitudes Intercompany',
        font: 'Calibri',
        size: 36,
        color: BLUE,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
    children: [
      new TextRun({
        text: 'Versión del módulo en gso-laravel  ·  noviembre 2026',
        font: 'Calibri',
        size: 20,
        color: MUTED,
      }),
    ],
  }),

  h1('1. Qué hace este módulo'),
  p(
    'Solicitud Intercompany permite a una compañía del grupo pedir mercancía a otra (por ejemplo Pipsa Honduras a Pipsa Manufacturing). El flujo cubre la creación de la solicitud, la confirmación de cantidades y lotes por el proveedor, y la generación de documentos en SAP: factura de venta directa, pedido de compra, entrega entrante y factura de proveedor.',
  ),
  bullet('El navegador solo habla con GSO (/api/*). Los documentos SAP se crean desde el BFF, no desde el SPA.'),
  bullet('Hay dos formas de crear: catálogo de productos (manual) o consolidado de pedidos de cliente.'),
  bullet('La vista Recibidas muestra lo que le piden a su compañía. La vista Enviadas muestra lo que su compañía pidió.'),
  bullet('Los botones aparecen según el permiso de su usuario. Si no ve una acción, no está habilitada para su perfil.'),

  h1('2. Cómo entrar'),
  p(
    'Inicie sesión en GSO, elija compañía y país, y abra Import/Export → Solicitud Intercompany. El menú usa el enlace que envía Auth; no hay que entrar al GSO PHP legado.',
  ),
  bullet('Si al entrar lo redirige al inicio, su usuario no tiene la pantalla o el tenant no tiene habilitada la función de solicitud.'),
  bullet('La sesión caduca a los 20 minutos de inactividad, igual que en el GSO anterior.'),

  h1('3. Listado de solicitudes'),
  p(
    'Es la pantalla principal. Arriba a la derecha están las acciones; debajo, los filtros y la tabla. Un doble clic en la fila o el icono de ojo abre el detalle.',
  ),
  image('01-listado.png'),
  caption('Figura 1. Listado en vista Solicitadas (enviadas), con filtros de fecha y tabla paginada.'),

  h2('3.1 Botones de la barra'),
  kvTable(
    ['Botón', 'Qué hace'],
    [
      ['Refrescar', 'Vuelve a consultar el listado con los filtros actuales, sin recargar toda la página.'],
      ['Crear desde pedido', 'Abre el asistente para armar una solicitud a partir de pedidos de cliente (requiere permiso).'],
      ['Crear solicitud', 'Abre el asistente manual: catálogo de productos de la proveedora (requiere permiso).'],
    ],
  ),
  spacer(),

  h2('3.2 Filtros'),
  kvTable(
    ['Campo', 'Uso'],
    [
      [
        'Fecha desde / hasta',
        'Rango de creación. El valor inicial cubre los últimos N días configurados en el BFF. Cambiar una fecha recarga sola la tabla.',
      ],
      [
        'Vista',
        'Solicitudes (recibidas): usted es el proveedor (columna Cliente). Solicitadas (enviadas): usted es el comprador (columna Proveedor).',
      ],
      [
        'Buscar en la tabla',
        'Filtra las filas ya cargadas por ID, nombre, estado, etc. No vuelve a llamar al servidor.',
      ],
    ],
  ),
  spacer(),

  h2('3.3 Columnas de la tabla'),
  kvTable(
    ['Columna', 'Significado'],
    [
      ['ID', 'Identificador de la solicitud. Orden inicial: más reciente primero.'],
      ['Fecha creación', 'Fecha y hora locales (formato corto).'],
      ['Cliente / Proveedor', 'Según la vista: a quién le pidieron o a quién pidió.'],
      ['Estado', 'Sin Confirmar (amarillo), Confirmada (verde) o Rechazada (rojo).'],
      ['Proceso', 'Avance operativo después de confirmar: Venta directa, Pedido de compra, Entrega entrante, Fact. proveedor, etc.'],
      ['Moneda', 'Moneda de la solicitud (HNL, USD, …).'],
      ['Flete', 'Flete informado. Cero si el almacén no lleva flete.'],
      ['Total', 'Importe de la solicitud.'],
      ['Acciones', 'Icono de ojo: abrir detalle. También puede hacer doble clic en la fila.'],
    ],
    [2400, 6960],
  ),
  spacer(),
  p(
    'La tabla pagina de 15 en 15 (se puede cambiar a 30, 50 o 100). Debajo indica cuántas solicitudes coinciden con el rango. Use Primera / Anterior / Siguiente / Última para recorrer las páginas.',
  ),

  h1('4. Crear solicitud (manual)'),
  p(
    'Pulse Crear solicitud. El asistente tiene dos pasos. Volver al listado descarta el borrador; el catálogo ya cargado se conserva en memoria si vuelve a entrar con la misma proveedora y moneda.',
  ),

  h2('4.1 Paso 1 — Selección de artículos'),
  image('02-crear-paso1.png'),
  caption('Figura 2. Paso 1: compañía solicitante, búsqueda, plantilla Excel y botón Continuar.'),
  kvTable(
    ['Control', 'Qué hace'],
    [
      ['Compañía solicitante', 'Solo lectura. Es la compañía con la que inició sesión.'],
      ['Grupo de compañías', 'Visible solo con permiso de filtro de grupo (PI / DW). Recarga el combo de proveedoras.'],
      ['Buscar artículo', 'Filtra el catálogo por código, descripción u homologado, sin recargar el servidor.'],
      ['Plantilla', 'Descarga el Excel/CSV de ejemplo para carga masiva.'],
      ['Excel / CSV', 'Selecciona un archivo para previsualizar cantidades. Se habilita cuando el catálogo ya está listo.'],
      ['Continuar', 'Pasa al paso 2. Está deshabilitado mientras no haya al menos un artículo con cantidad mayor a cero.'],
    ],
  ),
  spacer(),
  p(
    'El catálogo se carga cuando hay compañía proveedora y moneda. Si aún no las eligió verá el aviso «Seleccione la compañía proveedora para cargar su catálogo». Mientras carga aparece «Cargando catálogo de productos…». Si el catálogo viene vacío: «No hay productos en el catálogo».',
  ),
  h3('Columnas del catálogo'),
  kvTable(
    ['Columna', 'Uso'],
    [
      ['Casilla', 'Marca el artículo. Al marcar se propone cantidad 1; al desmarcar queda en 0.'],
      ['Código', 'Código del producto en la proveedora.'],
      ['Descripción', 'Nombre comercial.'],
      ['Homologado', 'Código del comprador, si existe mapeo. Si no, un guion.'],
      ['Peso unit.', 'Peso unitario en toneladas y kilogramos.'],
      ['Cant. a solicitar', 'Cantidad entera. Cero o vacío no se envía.'],
    ],
  ),
  spacer(),
  p(
    'La tabla pagina (10 / 15 / 25 / 50). El pie indica cuántos artículos distintos lleva seleccionados.',
  ),

  h3('Carga masiva Excel / CSV'),
  p(
    'Tras elegir el archivo se abre Vista previa de carga Excel / CSV. Muestra filas válidas y filas con error. Pulse Cargar N artículo(s) válidos para aplicar solo las correctas, o Cancelar. Los códigos repetidos llegan acumulados. Si el archivo no se puede leer verá una alerta roja encima de la tabla.',
  ),

  h2('4.2 Paso 2 — Confirmar destino y crear'),
  image('03-crear-paso2.png'),
  caption('Figura 3. Paso 2: destino (proveedora, almacén, moneda) y tabla consolidada de artículos.'),
  kvTable(
    ['Campo', 'Qué hace'],
    [
      ['Compañía proveedora *', 'Compañía que surte. Dispara unidad de venta, monedas y catálogo.'],
      ['Unidad de venta', 'Solo lectura. La resuelve el servidor según la proveedora. Si aparece «Sin unidad de venta», no se puede crear.'],
      ['Almacén destino', 'Sede de recepción. En creación desde pedido es obligatorio; en manual depende de la compañía solicitante.'],
      ['Moneda *', 'Monedas publicadas por la proveedora (listCurrencies). Sin ellas el combo muestra «Sin monedas configuradas» y no carga el catálogo.'],
      ['Crear solicitud', 'Envía la solicitud. Se deshabilita si falta destino, unidad de venta, moneda o artículos.'],
    ],
  ),
  spacer(),
  p(
    'La tabla consolidada resume Código, Descripción, Homologado, Cantidad y Peso, con totales al pie. Para cambiar cantidades vuelva al paso 1 (el catálogo no se vuelve a pedir si ya estaba en memoria).',
  ),
  p(
    'Mensajes del pie que bloquean la creación: «Seleccione la compañía proveedora.», «La proveedora no tiene unidad de venta configurada.», «Seleccione el almacén destino.», «Seleccione la moneda.».',
  ),

  h1('5. Crear desde pedido de cliente'),
  p(
    'Pulse Crear desde pedido. El paso 1 lista pedidos de venta de sus organizaciones; el paso 2 pide el mismo destino que el alta manual, más un resumen de líneas, pedidos, clientes y peso estimado.',
  ),
  image('04-desde-pedido.png'),
  caption('Figura 4. Paso 1: filtros de fecha, búsqueda y pedidos de cliente listos para expandir.'),
  kvTable(
    ['Control', 'Qué hace'],
    [
      ['Org. ventas', 'Solo lectura. Organizaciones configuradas en el BFF para esta compañía.'],
      ['Fecha desde / hasta', 'Rango de pedidos. Al entrar se propone el rango por defecto del módulo.'],
      ['Buscar pedidos', 'Consulta de nuevo el servidor (fuerza recarga; no usa solo la memoria).'],
      ['Buscar por pedido, cliente, código…', 'Filtra los pedidos ya cargados.'],
      ['Continuar', 'Pasa al paso 2 si hay al menos una línea con cantidad mayor a cero.'],
    ],
  ),
  spacer(),
  h3('Tabla de pedidos'),
  kvTable(
    ['Columna', 'Significado'],
    [
      ['Pedido', 'Número y descripción del documento.'],
      ['Cliente', 'Nombre y código de cuenta.'],
      ['Fecha', 'Fecha del pedido.'],
      ['Org. ventas', 'Organización de ventas.'],
      ['Líneas / Cant. total', 'Cantidad de renglones y suma de cantidades pedidas.'],
    ],
  ),
  spacer(),
  p(
    'Expanda un pedido para ver Código, Descripción, Cant. pedido y Cant. a solicitar. Puede pedir menos que el pedido. Seleccionar todo / Quitar todo aplica a todas las líneas de ese pedido. Se pueden mezclar líneas de distintos pedidos y clientes.',
  ),
  bullet('«No hay pedidos para el rango seleccionado.» — cambie fechas y pulse Buscar pedidos.'),
  bullet('«Ningún pedido coincide con la búsqueda.» — limpie el cuadro de búsqueda.'),
  bullet(
    'Aviso amarillo «Algunas organizaciones de venta no respondieron» — se listan las org. que fallaron; el resto sí se muestra.',
  ),
  p(
    'En el paso 2 el almacén destino es obligatorio. El peso estimado se consulta a SAP al entrar; el icono circular lo vuelve a pedir. Crear solicitud queda bloqueado con los mismos mensajes de destino que en el alta manual.',
  ),

  h1('6. Detalle de una solicitud'),
  p(
    'Desde el listado, ojo o doble clic. Volver recarga la tabla del listado. Refrescar vuelve a pedir esta solicitud. PDF abre el documento de la solicitud.',
  ),

  h2('6.1 Solicitud sin confirmar (usted es el comprador)'),
  image('05-detalle-sin-confirmar.png'),
  caption('Figura 5. Detalle en estado Sin Confirmar, origen Manual, vista de solicitante (solo consulta).'),
  p(
    'La ficha muestra fecha, cliente, proveedor, proceso, flete, subtotal, total, moneda, origen (Manual o Desde pedido(s) de venta), almacén, número de artículos y peso total.',
  ),
  p(
    'Si usted es el solicitante verá «Vista de solicitante: solo consulta.» No puede confirmar ni rechazar: eso lo hace el proveedor en su vista Recibidas.',
  ),

  h2('6.2 Confirmación (usted es el proveedor)'),
  p(
    'En Recibidas, con estado Sin Confirmar y permiso de confirmar, la tabla de artículos pasa a modo edición:'),
  bullet('Unidad de inventario (obligatoria). Si no hay ninguna, no se puede confirmar.'),
  bullet('Cantidad confirmada se toma de los lotes asignados. Debe confirmar al menos un artículo o rechazar.'),
  bullet('Cada línea con cantidad > 0 debe tener lotes que sumen exactamente esa cantidad.'),
  bullet('Confirmar cantidades pide confirmación y llama al API. Rechazar anula la solicitud.'),
  p(
    'Bloqueos habituales en el pie: «Seleccione la unidad de inventario.», «Confirme al menos un artículo o rechace la solicitud.», «Asigne lotes completos en N línea(s).».',
  ),

  h2('6.3 Tabla de artículos'),
  image('07-detalle-articulos.png'),
  caption('Figura 6. Proceso SAP (pasos ya hechos en verde) y tabla de artículos con paginación.'),
  kvTable(
    ['Columna', 'Significado'],
    [
      ['ID', 'Identificador de la línea.'],
      ['Código / Descripción', 'Producto en la proveedora.'],
      ['Homologado', 'Código del comprador, si hay mapeo o de costo.'],
      ['Cant. solicitada', 'Lo que pidió el comprador.'],
      ['Cant. confirmada', 'Lo aceptado por el proveedor. Guion si aún no confirma.'],
      ['Precio unit. / Subtotal', 'Precio y cantidad × precio (usa confirmada o solicitada según el estado).'],
      ['Peso', 'Peso de la línea en Ton y KG.'],
      ['Lotes', 'Ver (consulta) o Asignar / N lote(s) (edición).'],
    ],
  ),
  spacer(),
  p('La tabla pagina (10 / 15 / 25 / 50) y permite ordenar. Si no hay líneas: «No hay artículos en esta solicitud.».')
  ,

  h1('7. Proceso en SAP (solicitud confirmada)'),
  image('06-detalle-confirmada.png'),
  caption('Figura 7. Solicitud confirmada con factura, pedido y entrega ya creados; listo el paso 4 (factura de proveedor).'),
  p(
    'Al confirmar aparece el bloque Proceso en SAP. Los botones se habilitan en orden. Un paso ya hecho se muestra en verde y no se puede repetir. Pulse el botón activo, complete el modal y Ejecutar en SAP. Cancelar cierra sin hacer nada.',
  ),
  kvTable(
    ['Paso', 'Botón y efecto'],
    [
      [
        '1. Factura (venta directa)',
        'Crear factura. Pide flete en la moneda de la solicitud, salvo almacenes configurados sin flete (entonces flete 0). El identificador enviado a SAP es AAAAMM-DD-{idSolicitud}.',
      ],
      [
        '1b. Entrega saliente',
        'Reintentar entrega saliente. Solo si la factura quedó inconsistente y la entrega no está Released. El pedido de compra permanece bloqueado hasta que salga bien.',
      ],
      [
        '2. Pedido de compra',
        'Crear pedido de compra. Entre 3100000 y 3000000 se puede elegir HNL o USD; si la OC va en USD se pide flete en USD.',
      ],
      [
        '3. Entrega entrante',
        'Crear entrega entrante (notificación → tareas → confirmación). Si quedó notificación sin confirmar, el botón pasa a Reintentar entrega.',
      ],
      [
        '4. Factura de proveedor',
        'Crear factura de proveedor. Pide la fecha del documento.',
      ],
    ],
    [2800, 6560],
  ),
  spacer(),
  h3('Textos guía del proceso'),
  bullet('«Solicitud confirmada. Cree la factura en SAP (paso 1 de 4).»'),
  bullet('«Factura creada. Continúe con el pedido de compra en SAP (paso 2 de 4).»'),
  bullet('«Pedido creado. Continúe con la entrega entrante en SAP (paso 3 de 4).»'),
  bullet('«Entrega entrante lista. Continúe con la factura de proveedor en SAP (paso 4 de 4).»'),
  bullet('«Proceso SAP completado: factura, pedido, entrega entrante y factura de proveedor.»'),
  bullet(
    '«Factura creada. Esta solicitud no admite pedido de compra, entrega ni factura de proveedor.» — el avance se detiene a propósito.',
  ),
  bullet(
    '«Venta directa inconsistente: no reenviar. Revise en SAP o con soporte.» — el botón de factura queda como Factura inconsistente.',
  ),
  p(
    'Durante cada operación aparece una capa de espera (por ejemplo «Creando factura en SAP (incluye espera de entrega saliente)»). Al terminar se muestra un aviso verde con el mensaje de SAP, o rojo si falló.',
  ),

  h2('7.1 Reasignar lotes'),
  p(
    'Si al crear la factura SAP indica que hay que reasignar lotes, el aviso queda en amarillo y la pantalla entra en modo Reasignar lotes. Complete los lotes de cada línea confirmada y pulse Guardar lotes en la solicitud, o Cancelar para volver al estado anterior.',
  ),

  h1('8. Lotes'),
  p(
    'Al asignar lotes se abre un modal con el inventario disponible del artículo. En consulta solo se listan los ya guardados (botón Ver). En confirmación o reasignación puede capturar cantidades por lote.'),
  bullet('El total de lotes de la línea debe coincidir con la cantidad confirmada (o solicitada, en confirmación).'),
  bullet('«Not Assigned» se usa cuando el artículo no maneja lote real.'),
  bullet('Si otro usuario reservó cantidad, se muestra ocupada y no se puede tomar de más.'),
  bullet('Las reservas propias se refrescan cada pocos segundos; si el API de reservas falla verá el aviso en el mismo modal, con Recargar si aplica.'),
  p('Errores típicos: no se pudo consultar lotes; cantidad mayor a la disponible; no se pudo guardar. Use Recargar cuando el aviso lo ofrezca.'),

  h1('9. Errores y avisos'),
  p(
    'Las alertas rojas aparecen arriba del contenido. Si el BFF no alcanzó la API intercompany o el servicio tardó demasiado, a la derecha aparece Recargar: repite la misma consulta (listado, catálogo, pedidos, detalle, configuración, lotes, etc.).',
  ),
  kvTable(
    ['Mensaje', 'Qué hacer'],
    [
      [
        'No fue posible contactar la API intercompany',
        'Red o API caída. Pulse Recargar. Si persiste, avise a soporte indicando hora y pantalla.',
      ],
      [
        'El servicio tardó demasiado en responder. Intenta de nuevo.',
        'Timeout. Recargar. En catálogo o pedidos, el dato ya cargado se mantiene en pantalla mientras reintenta.',
      ],
      [
        'No fue posible cargar el catálogo de productos',
        'Fallo al pedir productos. Recargar en la alerta del paso 1.',
      ],
      [
        'No fue posible cargar los almacenes destino',
        'Fallo al pedir sedes. Recargue la configuración o vuelva a entrar al asistente.',
      ],
      [
        'No fue posible cargar la unidad de venta de la proveedora',
        'La proveedora no tiene TbSalesUnit o el API falló. Pruebe otra proveedora o Recargar.',
      ],
      [
        'No fue posible cargar las compañías proveedoras',
        'Fallo del catálogo de compañías. Recargar.',
      ],
      [
        'No fue posible cargar el contexto de la compañía solicitante',
        'Falta contexto de sesión. Cierre sesión y vuelva a entrar con la compañía correcta.',
      ],
      [
        'No fue posible cargar las unidades de inventario',
        'Impide confirmar. Recargue el detalle.',
      ],
      [
        'La operación no se completó',
        'SAP o el API rechazó factura/pedido/entrega. Lea el texto; si indica reasignar lotes, hágalo y reintente la factura.',
      ],
      [
        'Sin monedas configuradas',
        'La proveedora no publicó listCurrencies. No se carga el catálogo ni se crea la solicitud hasta que existan monedas.',
      ],
    ],
    [3600, 5760],
  ),
  spacer(),
  p(
    'Los avisos de éxito (creación, confirmación, SAP) se cierran con la X. Un aviso de precios del catálogo sale en amarillo y no bloquea la captura.',
  ),

  h1('10. Permisos'),
  p(
    'Si un botón no aparece, el perfil no tiene el permiso. Los nombres internos coinciden con el GSO legado:',
  ),
  kvTable(
    ['Permiso', 'Habilita'],
    [
      ['btn_solicitud_i_crear_solicitud', 'Crear solicitud (manual).'],
      ['btn_solicitud_i_crear_solicitud_pedido', 'Crear desde pedido.'],
      ['btn_solicitud_i_cargar_excel', 'Plantilla y Excel / CSV.'],
      ['cmb_solicitud_i_cargar_companies', 'Elegir compañía proveedora (si no, usa la de sesión).'],
      ['btn_filtro_grupo_compania_solicitud', 'Filtro de grupo PI / DW.'],
      ['btn_solicitud_i_confirmar_cantidades', 'Confirmar cantidades (proveedor).'],
      ['btn_solicitud_i_rechazar_solicitud', 'Rechazar solicitud.'],
      ['btn_solicitud_i_crear_factura', 'Crear factura / reintentar entrega saliente.'],
      ['btn_solicitud_i_crear_pedido_compra', 'Crear pedido de compra.'],
      ['btn_solicitud_i_crear_entrega_entrante', 'Crear o reintentar entrega entrante.'],
      ['btn_solicitud_i_crear_factura_proveedor', 'Crear factura de proveedor.'],
    ],
    [4200, 5160],
  ),
  spacer(),

  h1('11. Consejos de uso diario'),
  bullet('En el listado, si Recibidas sale vacío pruebe Enviadas o amplíe el rango de fechas: el filtro es por fecha de creación.'),
  bullet('Volver desde el detalle refresca el listado; no hace falta Refrescar a menos que otro usuario haya cambiado datos mientras tanto.'),
  bullet('Catálogo y pedidos ya consultados se reutilizan al ir atrás en el asistente. Buscar pedidos o Recargar sí vuelve al servidor.'),
  bullet('No cierre la pestaña mientras el overlay de SAP está visible: la operación sigue en curso.'),
  bullet('Entre compañías 3100000 y 3000000 el pedido de compra puede ir en USD; en el resto de pares se respeta la moneda de la solicitud.'),
];

const doc = new Document({
  creator: 'GSO',
  title: 'Manual de usuario — Solicitudes Intercompany',
  description: 'Manual de usuario del módulo Solicitud Intercompany en GSO Laravel.',
  numbering: {
    config: [
      {
        reference: 'bullets',
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: '•',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 420, hanging: 220 } } },
          },
        ],
      },
    ],
  },
  sections: [
    {
      properties: {
        page: {
          margin: { top: 720, bottom: 720, left: 864, right: 864 },
        },
      },
      headers: {
        default: new Header({
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: 'GSO  ·  Manual de usuario  ·  Solicitudes Intercompany',
                  font: 'Calibri',
                  size: 16,
                  color: BLUE,
                }),
              ],
            }),
          ],
        }),
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ text: 'Página ', font: 'Calibri', size: 16, color: MUTED }),
                new TextRun({ children: [PageNumber.CURRENT], font: 'Calibri', size: 16, color: MUTED }),
              ],
            }),
          ],
        }),
      },
      children,
    },
  ],
});

const buf = await Packer.toBuffer(doc);
fs.writeFileSync(OUT, buf);
console.log(`Escrito ${OUT} (${buf.length} bytes)`);
