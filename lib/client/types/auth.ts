export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role_id: number;
  role_name: string;
  permissions: string[];
  created_at?: string;
  updated_at?: string;
}

export interface Role {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  permissions: string[];
}

export interface Permission {
  id: number;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface DirectoryUser {
  id: number;
  username: string;
  full_name: string;
  role_name: string;
  is_active: boolean;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface AuthEnvelope<T> {
  status: number;
  data: T;
  message?: string;
  pagination?: Pagination;
}
