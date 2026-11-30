import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { apiUrl } from '../../../../shared/config/api';
import {
  clearPushTokenOnBackend,
  registerAndSyncPushToken,
} from '../../../notifications/pushNotifications';
import {
  extendSessionApi,
  loginUser,
} from '../../infrastructure/datasources/auth-api.datasource';
import { getJwtExpirationMs } from '../../infrastructure/utils/jwt';
import { SessionExpirationModal } from '../components/SessionExpirationModal';

const WARNING_BEFORE_EXPIRY_MS = 3 * 60 * 1000; // Avisar 3 minutos antes de vencer
const LOGIN_ROUTE = '/'; // Ajusta a '/login' si tu ruta de login se llama así en app/

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  branchId?: number | null;
  branch?: {
    id: number;
    name: string;
    address: string;
  } | null;
}

interface AuthContextData {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isExpirationModalVisible: boolean;
  signIn: (email: string, pass: string) => Promise<void>;
  signOut: () => Promise<void>;
  extendSession: () => Promise<void>;
  openExpirationPrompt: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExpirationModalVisible, setIsExpirationModalVisible] = useState(false);

  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearWarningTimer = useCallback(() => {
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current);
      warningTimerRef.current = null;
    }
  }, []);

  const signOut = useCallback(async () => {
    clearWarningTimer();
    setIsExpirationModalVisible(false);
    const currentToken = token ?? (await AsyncStorage.getItem('@kame_token'));
    await clearPushTokenOnBackend(currentToken);
    await AsyncStorage.removeItem('@kame_token');
    await AsyncStorage.removeItem('@kame_user');
    setToken(null);
    setUser(null);
    router.replace(LOGIN_ROUTE);
  }, [clearWarningTimer, router, token]);

  const scheduleExpirationWarning = useCallback(
    (jwtToken: string) => {
      clearWarningTimer();

      const expMs = getJwtExpirationMs(jwtToken);
      if (!expMs) return;

      const now = Date.now();
      const timeUntilWarning = expMs - now - WARNING_BEFORE_EXPIRY_MS;

      if (expMs <= now) {
        setIsExpirationModalVisible(true);
        return;
      }

      if (timeUntilWarning <= 0) {
        setIsExpirationModalVisible(true);
        return;
      }

      warningTimerRef.current = setTimeout(() => {
        setIsExpirationModalVisible(true);
      }, timeUntilWarning);
    },
    [clearWarningTimer],
  );

  const applySession = useCallback(
    async (newToken: string, sessionUser: User) => {
      await AsyncStorage.setItem('@kame_token', newToken);
      await AsyncStorage.setItem('@kame_user', JSON.stringify(sessionUser));
      setToken(newToken);
      setUser(sessionUser);
      setIsExpirationModalVisible(false);
      scheduleExpirationWarning(newToken);
      void registerAndSyncPushToken(newToken);
    },
    [scheduleExpirationWarning],
  );

  useEffect(() => {
    const loadStoredSession = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('@kame_token');
        const storedUser = await AsyncStorage.getItem('@kame_user');

        if (storedToken && storedUser) {
          const parsedUser: User = JSON.parse(storedUser);
          setToken(storedToken);
          setUser(parsedUser);
          scheduleExpirationWarning(storedToken);
          void registerAndSyncPushToken(storedToken);
        }
      } catch (e) {
        console.error('Error al cargar la sesión', e);
      } finally {
        setIsLoading(false);
      }
    };

    loadStoredSession();

    return () => {
      clearWarningTimer();
    };
  }, [clearWarningTimer, scheduleExpirationWarning]);

  const signIn = async (email: string, pass: string) => {
    const response = await loginUser({ email, password: pass });
    await applySession(response.access_token, response.user);
  };

  const extendSession = async () => {
    const activeToken = token ?? (await AsyncStorage.getItem('@kame_token'));
    if (!activeToken) {
      await signOut();
      return;
    }

    try {
      const refreshed = await extendSessionApi(activeToken);
      await applySession(refreshed.access_token, refreshed.user);
    } catch {
      await signOut();
    }
  };

  const openExpirationPrompt = useCallback(() => {
    setIsExpirationModalVisible(true);
  }, []);

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
  ): Promise<string> => {
    const activeToken = token ?? (await AsyncStorage.getItem('@kame_token'));

    if (!activeToken) {
      setIsExpirationModalVisible(true);
      throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
    }

    const res = await fetch(apiUrl('/auth/change-password'), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeToken}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401) {
        setIsExpirationModalVisible(true);
      }
      const message = Array.isArray(data?.message)
        ? data.message[0]
        : data?.message || 'No se pudo cambiar la contraseña.';
      throw new Error(message);
    }

    return data?.message || 'Contraseña actualizada correctamente.';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isExpirationModalVisible,
        signIn,
        signOut,
        extendSession,
        openExpirationPrompt,
        changePassword,
      }}
    >
      {children}
      <SessionExpirationModal
        visible={isExpirationModalVisible}
        onExtend={extendSession}
        onLogout={signOut}
      />
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);