import { apiUrl } from '@/shared/config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const TOKEN_STORAGE_KEY = '@kame_token';

export async function registerAndSyncPushToken(
  explicitAuthToken?: string | null,
): Promise<string | null> {
  try {
    if (!Device.isDevice) {
      return null;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Órdenes de sucursal',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        sound: 'default',
      });
    }

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    const pushToken = tokenResponse.data;

    const authToken =
      explicitAuthToken ?? (await AsyncStorage.getItem(TOKEN_STORAGE_KEY));

    if (authToken && pushToken) {
      await axios.patch(
        apiUrl('/users/me/push-token'),
        { expoPushToken: pushToken },
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        },
      );
    }

    return pushToken;
  } catch (error) {
    console.error('Error al registrar/sincronizar push token:', error);
    return null;
  }
}

export async function clearPushTokenOnBackend(
  explicitAuthToken?: string | null,
): Promise<void> {
  try {
    const authToken =
      explicitAuthToken ?? (await AsyncStorage.getItem(TOKEN_STORAGE_KEY));
    if (!authToken) return;

    await axios.patch(
      apiUrl('/users/me/push-token'),
      { expoPushToken: null },
      {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      },
    );
  } catch (error) {
    console.error('Error al limpiar push token:', error);
  }
}