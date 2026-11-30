//src\features\orders\infrastructure\datasources\orders-api.datasource.tsx

import { apiUrl } from '@/shared/config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Order, OrderStatus, OrderType } from '../../domain/entities';

export interface CreateOrderItemPayload {
  productId: number;
  quantity: number;
}

export interface CreateOrderPayload {
  branchId?: number;
  type?: OrderType;
  customerName?: string;
  address?: string;
  items: CreateOrderItemPayload[];
}

export interface UpdateOrderStatusPayload {
  status: OrderStatus;
}

const getAuthHeaders = async () => {
  const token = await AsyncStorage.getItem('@kame_token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

const handleOrdersError = (
  error: any,
  fallbackMessage: string,
  onUnauthorized?: () => void,
): never => {
  if (error?.response?.status === 401) {
    onUnauthorized?.();
  }
  const backendMsg = error?.response?.data?.message;
  const message = Array.isArray(backendMsg) ? backendMsg[0] : backendMsg;
  throw new Error(message || fallbackMessage);
};

// 1. Obtener todas las órdenes
export const getOrders = async (
  onUnauthorized?: () => void,
): Promise<Order[]> => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.get<Order[]>(apiUrl('/orders'), headers);
    return response.data;
  } catch (error: any) {
    return handleOrdersError(
      error,
      'Error al obtener órdenes',
      onUnauthorized,
    );
  }
};

// 2. Obtener una orden específica por su ID
export const getOrderById = async (
  id: number,
  onUnauthorized?: () => void,
): Promise<Order> => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.get<Order>(apiUrl(`/orders/${id}`), headers);
    return response.data;
  } catch (error: any) {
    return handleOrdersError(
      error,
      'Error al obtener la orden',
      onUnauthorized,
    );
  }
};

// 3. Crear una nueva orden (LOCAL o DOMICILIO)
export const createOrder = async (
  orderData: CreateOrderPayload,
  onUnauthorized?: () => void,
): Promise<Order> => {
  try {
    const headers = await getAuthHeaders();
    const payload: CreateOrderPayload = {
      ...(typeof orderData.branchId === 'number'
        ? { branchId: orderData.branchId }
        : {}),
      type: orderData.type ?? 'LOCAL',
      customerName:
        orderData.type === 'DOMICILIO'
          ? orderData.customerName?.trim()
          : orderData.customerName?.trim() || undefined,
      address:
        orderData.type === 'DOMICILIO'
          ? orderData.address?.trim()
          : undefined,
      items: orderData.items,
    };

    const response = await axios.post<Order>(
      apiUrl('/orders'),
      payload,
      headers,
    );
    return response.data;
  } catch (error: any) {
    return handleOrdersError(error, 'Error al crear orden', onUnauthorized);
  }
};

// 4. Actualizar el estado de una orden
export const updateOrderStatus = async (
  id: number,
  statusData: UpdateOrderStatusPayload,
  onUnauthorized?: () => void,
): Promise<Order> => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.patch<Order>(
      apiUrl(`/orders/${id}/status`),
      statusData,
      headers,
    );
    return response.data;
  } catch (error: any) {
    return handleOrdersError(
      error,
      'Error al actualizar el estado de la orden',
      onUnauthorized,
    );
  }
};