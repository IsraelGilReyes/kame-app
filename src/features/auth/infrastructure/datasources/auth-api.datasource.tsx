import { apiUrl } from '@/shared/config/api';
import axios from 'axios';
import { AuthResponse, LoginCredentials } from '../../domain/entities';

export const loginUser = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  try {
    const response = await axios.post<AuthResponse>(apiUrl('/auth/login'), credentials);
    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Error al conectar con el servidor de NestJS');
  }
};

export const extendSessionApi = async (token: string): Promise<AuthResponse> => {
  try {
    const response = await axios.post<AuthResponse>(
      apiUrl('/auth/extend'),
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'No se pudo extender la sesión');
  }
};

export const changePasswordApi = async (
  token: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ message: string }> => {
  try {
    const response = await axios.patch<{ message: string }>(
      apiUrl('/auth/change-password'),
      { currentPassword, newPassword },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'No se pudo actualizar la contraseña');
  }
};