export interface BranchOption {
  id: number;
  name: string;
  address?: string;
}

export interface Product {
  id: number;
  name: string;
  price: string | number;
  active: boolean;
  branchId: number;
  branch?: {
    id: number;
    name: string;
  } | null;
  createdAt?: string;
}