import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export default function IndexScreen() {
  const router = useRouter();

  useEffect(() => {
    const checkSession = async () => {
      try {
        // 1. Damos un pequeño respiro visual tipo Splash (ej. 1 segundo)
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // 2. Validar usando la misma llave con la que se guarda en el AuthContext (@kame_token)
        const token = await AsyncStorage.getItem('@kame_token');

        // 3. Redirección basada en la existencia del token
        if (token) {
          // Si hay sesión activa, manda al home
          router.replace('/home');
        } else {
          // Si no hay sesión, manda a la pantalla de inicio de sesión
          router.replace('/login');
        }
      } catch (error) {
        console.error('Error al verificar la sesión:', error);
        router.replace('/login');
      }
    };

    checkSession();
  }, [router]);

  return (
    <View style={styles.container}>
      <Image
        source={require('../assets/images/icon.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>Slice Manager</Text>
      <Text style={styles.subtitle}>Verificando sesión...</Text>
      <ActivityIndicator size="large" color="#e63946" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
  },
  logo: {
    width: 150,
    height: 150,
    marginBottom: 16,
    borderRadius: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 16,
    color: 'gray',
    marginBottom: 20,
  },
});