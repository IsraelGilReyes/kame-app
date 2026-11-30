export type AppRole = 'ADMIN_GENERAL' | 'GERENTE' | 'CAJERO' | 'REPARTIDOR';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: AppRole;
    branchId?: number | null;
  };
}