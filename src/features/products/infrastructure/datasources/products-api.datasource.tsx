import { apiUrl } from '@/shared/config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { BranchOption, Product } from '../../domain/entities';

export interface ProductPayload {
  name: string;
  price: number;
  branchId?: number;
  active?: boolean;
}

export interface GetProductsParams {
  branchId?: number;
  includeInactive?: boolean;
}

const getAuthHeaders = async () => {
  const token = await AsyncStorage.getItem('@kame_token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

export const getBranches = async (): Promise<BranchOption[]> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.get<BranchOption[]>(apiUrl('/branches'), config);
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Error al obtener las sucursales',
    );
  }
};

export const getProducts = async (
  params?: GetProductsParams,
): Promise<Product[]> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.get<Product[]>(apiUrl('/products'), {
      ...config,
      params: {
        ...(params?.branchId ? { branchId: params.branchId } : {}),
        ...(params?.includeInactive ? { includeInactive: true } : {}),
      },
    });
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Error al obtener productos',
    );
  }
};

export const createProduct = async (
  productData: ProductPayload,
): Promise<Product> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.post<Product>(
      apiUrl('/products'),
      {
        ...productData,
        name: productData.name.trim(),
      },
      config,
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Error al crear producto',
    );
  }
};

export const updateProduct = async (
  id: number,
  productData: Partial<ProductPayload>,
): Promise<Product> => {
  try {
    const config = await getAuthHeaders();
    const payload: Partial<ProductPayload> = { ...productData };
    if (payload.name !== undefined) {
      payload.name = payload.name.trim();
    }

    const response = await axios.put<Product>(
      apiUrl(`/products/${id}`),
      payload,
      config,
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Error al actualizar producto',
    );
  }
};

export const toggleProductStatus = async (
  id: number,
  active: boolean,
): Promise<Product> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.patch<Product>(
      apiUrl(`/products/${id}/status`),
      { active },
      config,
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
        'No se pudo cambiar el estado del producto',
    );
  }
};

export const deleteProduct = async (id: number): Promise<void> => {
  try {
    const config = await getAuthHeaders();
    await axios.delete(apiUrl(`/products/${id}`), config);
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'No se pudo desactivar el producto',
    );
  }
};