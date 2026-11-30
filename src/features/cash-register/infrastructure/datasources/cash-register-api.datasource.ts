import { apiUrl } from '@/shared/config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { CashRegister } from '../../domain/entites';

export interface OpenCashRegisterPayload {
  branchId?: number;
  initialAmount: number;
}

export interface BranchOption {
  id: number;
  name: string;
}

const getAuthHeaders = async () => {
  const token = await AsyncStorage.getItem('@kame_token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

const handleApiError = (
  error: any,
  fallbackMessage: string,
  onUnauthorized?: () => void,
): never => {
  if (error?.response?.status === 401) {
    onUnauthorized?.();
  }
  throw new Error(error?.response?.data?.message || fallbackMessage);
};

// Obtener sucursales (para selector exclusivo de ADMIN_GENERAL)
export const getBranchesForCashRegister = async (
  onUnauthorized?: () => void,
): Promise<BranchOption[]> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.get<BranchOption[]>(
      apiUrl('/branches'),
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleApiError(
      error,
      'No se pudieron cargar las sucursales',
      onUnauthorized,
    );
  }
};

// Obtener la caja activa de una sucursal (Si da 404, devuelve null limpiamente)
export const getActiveCashRegister = async (
  branchId: number,
  onUnauthorized?: () => void,
): Promise<CashRegister | null> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.get<CashRegister>(
      apiUrl(`/cash-register/active/${branchId}`),
      config,
    );
    return response.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    return handleApiError(
      error,
      'Error al verificar la caja activa',
      onUnauthorized,
    );
  }
};

// Abrir una nueva caja
export const openCashRegister = async (
  data: OpenCashRegisterPayload,
  onUnauthorized?: () => void,
): Promise<CashRegister> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.post<CashRegister>(
      apiUrl('/cash-register/open'),
      data,
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleApiError(error, 'Error al abrir la caja', onUnauthorized);
  }
};

// Cerrar una caja existente
export const closeCashRegister = async (
  id: number,
  onUnauthorized?: () => void,
): Promise<CashRegister> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.patch<CashRegister>(
      apiUrl(`/cash-register/${id}/close`),
      {},
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleApiError(error, 'Error al cerrar la caja', onUnauthorized);
  }
};

// Obtener el historial completo de cajas de la sucursal
export const getWeeklyCashRegisters = async (
  branchId: number,
  onUnauthorized?: () => void,
): Promise<CashRegister[]> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.get<CashRegister[]>(
      apiUrl(`/cash-register/branch/${branchId}`),
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleApiError(
      error,
      'No se pudo cargar el historial de cajas',
      onUnauthorized,
    );
  }
};