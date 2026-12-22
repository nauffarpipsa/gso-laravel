export type Vista = 'recibidas' | 'enviadas';

export type SkipFreightRule = {
  supplierCompanyId: string;
  headSapcode: string;
};

export type IntercompanyConfig = {
  currencies: string[];
  defaultCurrency: string;
  defaultHeadSapcode: string;
  fechaRangoDias: number;
  skipFreightRules: SkipFreightRule[];
  maxFreightUsd: number;
  reservasEnabled: boolean;
  salesOrgIds: string[];
  crossCompanyPoIds: string[];
};

export type MonedaCompania = {
  currencyCode: string;
  currencyName: string;
  symbol: string;
  isDefault: boolean;
};

export type Compania = {
  id: number;
  companyId: number;
  companyName: string;
  countryCode: string;
  companyGroup: string;
  companyProductId: string;
  purchaseOrderPossible: boolean;
  listCurrencies: MonedaCompania[];
};

export type Contexto = {
  solicitante: Compania;
  requiereAlmacen: boolean;
};

export type Solicitud = {
  id: number;
  companyId: number;
  createAt: string;
  updateAt: string;
  status: boolean;
  confirmed: boolean;
  customerId: string;
  supplierId: string;
  customerName: string;
  supplierName: string;
  destinationWarehouseName: string;
  customerCompanyId: number;
  supplierCompanyId: number;
  hasOc: boolean;
  hasOv: boolean;
  isInconsistent: boolean;
  purchaseOrderPossible: boolean;
  saleSapcode: string | null;
  invSapcode: string | null;
  headSapcode: string | null;
  customerCountryCode: string;
  supplierCountryCode: string;
  createBy: string;
  updateBy: string;
  ocId: string;
  ovId: string;
  ndeliveryInId: string;
  deliveryInId: string;
  invoiceId: string;
  invoiceFiscalId: string;
  outboundId: string;
  cai: string;
  totalInvoce: number;
  exchangeRate: number;
  supplierInvoceId: string;
  currency: string;
  freight: number;
  freightUsd: number;
  freightContribution: number;
  total: number;
  desdePedido: boolean;
};

export type LoteAsignado = {
  id: number;
  lote: string;
  quantity: number;
};

export type Linea = {
  id: number;
  itemCode: string;
  itemDscription: string;
  itemCodeHomolocated: string | null;
  dscriptionCodeHomolocated: string | null;
  itemCodeMapping: string | null;
  dscriptionCodeMapping: string | null;
  lineNumberSap: number;
  quantityRequested: number;
  quantityConfirmed: number;
  cost: number;
  price: number;
  pricePorcentage: number;
  priceUsd: number;
  weight: number;
  comentario: string;
  lotes: LoteAsignado[];
};

export type LineaMargen = {
  id: number;
  price: number;
  pricePorcentage: number;
  comentario: string;
};

export type SolicitudDetalle = {
  cabecera: Solicitud;
  lineas: Linea[];
  esProveedor: boolean;
};

export type SapResult = {
  data: Solicitud;
  message: string;
  warning?: boolean;
};

export type LoteDisponible = {
  lote: string;
  available: number;
  productDescription: string;
};

export type LotesMeta = {
  url: string;
  sede: string;
  area: string;
  companyCode: string;
};

export type Reserva = {
  reservationId: string;
  lotId: string;
  quantity: number;
  propia: boolean;
  usuario: string;
};

export type UnidadInventario = {
  invSapcode: string;
  description: string;
};

export type Sede = {
  sapCode: string;
  description: string;
};

export type UnidadVenta = {
  saleSapCode: string;
  saleDescription: string;
};

export type Producto = {
  productId: string;
  productDescription: string;
  netWeightKg: number;
  buyerItemId: string | null;
  buyerItemDescription: string | null;
  salesPrice: number;
  salesPriceUsd: number;
};

export type ProductoPeso = Omit<Producto, 'salesPrice' | 'salesPriceUsd'> & { found: boolean };

export type PedidoLinea = {
  orderLineCode: string;
  productCode: string;
  productDescription: string;
  requestedQuantity: number;
};

export type Pedido = {
  orderId: string;
  documentDescription: string;
  createdOnDate: string;
  accountCode: string;
  accountDescription: string;
  salesOrgCode: string;
  salesOrgDescription: string;
  lineas: PedidoLinea[];
};

/** Línea a enviar en RequestHeader/Create; precios y partes los resuelve el BFF. */
export type DetalleNuevo = {
  itemCode: string;
  itemDscription: string;
  quantityRequested: number;
  weight: number;
  buyerItemId: string | null;
  buyerItemDescription: string | null;
};

export type OrigenPedido = {
  orderId: string;
  customerId: string;
  items: { productId: string; quantity: number }[];
};

/** Artículos de una solicitud existente para precargar "Crear solicitud". */
export type CopiaSolicitud = {
  origenId: number;
  supplierCompanyId: number;
  items: { itemCode: string; quantity: number }[];
};

export type NuevaSolicitud = {
  supplierCompanyId: number;
  currency: string;
  headSapcode?: string;
  details: DetalleNuevo[];
  origin?: OrigenPedido[];
};
