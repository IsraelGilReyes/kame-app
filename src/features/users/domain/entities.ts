export type UserRole =
  | 'ADMIN_GENERAL'
  | 'GERENTE'
  | 'CAJERO'
  | 'COCINA'
  | 'REPARTIDOR';

export interface UserBranchInfo {
  id: number;
  name: string;
}

export interface ManagedUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  emailVerified?: boolean;
  branchId: number | null;
  branch?: UserBranchInfo | null;
  createdAt?: string;
}