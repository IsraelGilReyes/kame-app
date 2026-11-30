import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { colors } from '../../../../shared/theme/colors';

const GRACE_SECONDS = 3 * 60; // 180 segundos = 3 minutos

interface SessionExpirationModalProps {
  visible: boolean;
  onExtend: () => Promise<void>;
  onLogout: () => void | Promise<void>;
}

export function SessionExpirationModal({
  visible,
  onExtend,
  onLogout,
}: SessionExpirationModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(GRACE_SECONDS);
  const [extending, setExtending] = useState(false);
  const hasTimedOutRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      setSecondsLeft(GRACE_SECONDS);
      setExtending(false);
      hasTimedOutRef.current = false;
      return;
    }

    setSecondsLeft(GRACE_SECONDS);
    hasTimedOutRef.current = false;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;

    if (secondsLeft === 0 && !hasTimedOutRef.current) {
      hasTimedOutRef.current = true;
      void onLogout();
    }
  }, [secondsLeft, visible, onLogout]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const formattedCountdown = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  async function handleExtend() {
    if (extending) return;
    setExtending(true);
    try {
      await onExtend();
    } finally {
      setExtending(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => void onLogout()}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topBar} />
          <View style={styles.body}>
            <Text style={styles.badge}>AVISO DE SESIÓN</Text>
            <Text style={styles.title}>¿Deseas extender tu sesión?</Text>
            <Text style={styles.description}>
              Tu sesión está por expirar o ha caducado. Si no respondes en 3 minutos, se cerrará automáticamente y volverás al inicio de sesión.
            </Text>

            <Text style={styles.timer}>{formattedCountdown}</Text>

            <View style={styles.buttonsRow}>
              <Pressable
                style={styles.logoutButton}
                onPress={() => void onLogout()}
                disabled={extending}
              >
                <Text style={styles.logoutText}>Cerrar sesión</Text>
              </Pressable>

              <Pressable
                style={styles.extendButton}
                onPress={handleExtend}
                disabled={extending}
              >
                {extending ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.extendText}>Extender sesión</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 14,
    overflow: 'hidden',
  },
  topBar: {
    height: 6,
    backgroundColor: colors.primary,
  },
  body: {
    padding: 20,
  },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
    marginBottom: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text ?? '#111827',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    marginBottom: 14,
  },
  timer: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    color: colors.primary,
    marginBottom: 18,
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  logoutButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.secondary,
    alignItems: 'center',
  },
  logoutText: {
    fontWeight: '600',
    color: colors.secondary,
  },
  extendButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  extendText: {
    fontWeight: '700',
    color: colors.surface,
  },
});