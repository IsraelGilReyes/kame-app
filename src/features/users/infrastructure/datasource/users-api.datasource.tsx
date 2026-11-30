import { apiUrl } from '@/shared/config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { ManagedUser, UserBranchInfo, UserRole } from '../../domain/entities';

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: Exclude<UserRole, 'ADMIN_GENERAL'>;
  branchId?: number | null;
  active?: boolean;
}

export interface UpdateUserPayload {
  name?: string;
  email?: string;
  password?: string;
  role?: UserRole;
  branchId?: number | null;
  active?: boolean;
}

export interface GetUsersParams {
  branchId?: number;
}

const getAuthHeaders = async () => {
  const token = await AsyncStorage.getItem('@kame_token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

const handleUsersError = (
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

export const getBranches = async (
  onUnauthorized?: () => void,
): Promise<UserBranchInfo[]> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.get<UserBranchInfo[]>(
      apiUrl('/branches'),
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleUsersError(
      error,
      'Error al obtener las sucursales',
      onUnauthorized,
    );
  }
};

export const getUsers = async (
  params?: GetUsersParams,
  onUnauthorized?: () => void,
): Promise<ManagedUser[]> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.get<ManagedUser[]>(apiUrl('/users'), {
      ...config,
      params: {
        ...(params?.branchId ? { branchId: params.branchId } : {}),
      },
    });
    return response.data;
  } catch (error: any) {
    return handleUsersError(error, 'Error al cargar usuarios', onUnauthorized);
  }
};

export const createUser = async (
  payload: CreateUserPayload,
  onUnauthorized?: () => void,
): Promise<ManagedUser> => {
  try {
    const config = await getAuthHeaders();
    const cleanPayload: CreateUserPayload = {
      name: payload.name.trim(),
      email: payload.email.trim(),
      password: payload.password,
      role: payload.role,
      ...(payload.branchId !== undefined ? { branchId: payload.branchId } : {}),
      ...(payload.active !== undefined ? { active: payload.active } : {}),
    };

    const response = await axios.post<ManagedUser>(
      apiUrl('/users'),
      cleanPayload,
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleUsersError(error, 'No se pudo crear el usuario', onUnauthorized);
  }
};

export const updateUser = async (
  id: number,
  payload: UpdateUserPayload,
  onUnauthorized?: () => void,
): Promise<ManagedUser> => {
  try {
    const config = await getAuthHeaders();
    const cleanPayload: UpdateUserPayload = {};

    if (payload.name !== undefined) {
      cleanPayload.name = payload.name.trim();
    }
    if (payload.email !== undefined) {
      cleanPayload.email = payload.email.trim();
    }
    if (payload.password !== undefined && payload.password.trim().length > 0) {
      cleanPayload.password = payload.password;
    }
    if (payload.role !== undefined) {
      cleanPayload.role = payload.role;
    }
    if (payload.branchId !== undefined) {
      cleanPayload.branchId = payload.branchId;
    }
    if (payload.active !== undefined) {
      cleanPayload.active = payload.active;
    }

    const response = await axios.patch<ManagedUser>(
      apiUrl(`/users/${id}`),
      cleanPayload,
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleUsersError(
      error,
      'No se pudo actualizar el usuario',
      onUnauthorized,
    );
  }
};

export const toggleUserStatus = async (
  id: number,
  active: boolean,
  onUnauthorized?: () => void,
): Promise<ManagedUser> => {
  try {
    const config = await getAuthHeaders();
    const response = await axios.patch<ManagedUser>(
      apiUrl(`/users/${id}/status`),
      { active },
      config,
    );
    return response.data;
  } catch (error: any) {
    return handleUsersError(
      error,
      'No se pudo cambiar el estado del usuario',
      onUnauthorized,
    );
  }
};

export const verifyUserEmail = async (
  email: string,
  code: string,
): Promise<{ message: string }> => {
  try {
    const response = await axios.post<{ message: string }>(
      apiUrl('/auth/verify-email'),
      {
        email: email.trim().toLowerCase(),
        code: code.trim(),
      },
    );
    return response.data;
  } catch (error: any) {
    return handleUsersError(error, 'El código es inválido o ha expirado.');
  }
};

export const resendVerificationEmail = async (
  email: string,
): Promise<{ message: string }> => {
  try {
    const response = await axios.post<{ message: string }>(
      apiUrl('/auth/resend-verification'),
      {
        email: email.trim().toLowerCase(),
      },
    );
    return response.data;
  } catch (error: any) {
    return handleUsersError(error, 'No se pudo reenviar el código.');
  }
};