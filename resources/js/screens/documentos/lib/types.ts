export type ProductDetail = {
  code: string;
  description?: string;
  quantity?: number;
  cost?: number;
  price?: number;
  new_price?: number;
  discount_percent?: number;
  contribution_percent?: number;
  price_cost_difference?: number;
};

export type AuthorizationDetail = {
  authorization_type: number | string;
  authorization_description: string;
  autorized?: boolean | string;
  refused?: boolean | string;
  petitioner_comment?: string | null;
  approver_comment?: string | null;
  products_detail?: ProductDetail[];
};

export type DocumentoRow = {
  id: string | number;
  branch_country: string;
  requested_date: string;
  number: string;
  client_code: string;
  client_name: string;
  petitioner: string;
  authorization_detail: AuthorizationDetail[];
  total_amount: number;
  total_contribution: number;
  total_freight: number;
  total_isv: number;
  path_file: string;
  authorization_type: number | string | null;
  authorization_description: string | null;
};

export type DocumentoStatus = 'pendiente' | 'autorizado' | 'rechazado';
