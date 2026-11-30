import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../../../shared/theme/colors';
import { useAuth } from '../../auth/presentation/context/AuthContext';
import { CashRegister } from '../domain/entites';
import {
  BranchOption,
  closeCashRegister,
  getActiveCashRegister,
  getBranchesForCashRegister,
  openCashRegister,
} from '../infrastructure/datasources/cash-register-api.datasource';
import { styles } from './cashRegisterView.styles';

export function CashRegisterView() {
  const router = useRouter();
  const { user, openExpirationPrompt } = useAuth();

  const isAdminGeneral = user?.role === 'ADMIN_GENERAL';
  const canViewWeeklyHistory = ['ADMIN_GENERAL', 'GERENTE'].includes(
    user?.role || '',
  );

  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loadingBranches, setLoadingBranches] = useState<boolean>(false);
  const [branchesExpanded, setBranchesExpanded] = useState<boolean>(false);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(
    user?.branchId ?? null,
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [currentRegister, setCurrentRegister] = useState<CashRegister | null>(
    null,
  );
  const [initialAmountInput, setInitialAmountInput] = useState<string>('');
  const [inputFocused, setInputFocused] = useState<boolean>(false);

  // Mensajes de retroalimentación en UI
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Estado para el Modal de Confirmación de Cierre de Caja
  const [confirmModalVisible, setConfirmModalVisible] =
    useState<boolean>(false);

  // Solo ADMIN_GENERAL puede elegir sucursal; GERENTE/CAJERO usan su propia sucursal
  const activeBranchId = isAdminGeneral
    ? selectedBranchId
    : (user?.branchId ?? null);

  const selectedBranchObj = branches.find((b) => b.id === activeBranchId);
  const branchName = isAdminGeneral
    ? selectedBranchObj?.name ||
      (activeBranchId
        ? `Sucursal #${activeBranchId}`
        : 'Selecciona una sucursal')
    : user?.branch?.name ||
      (activeBranchId
        ? `Sucursal #${activeBranchId}`
        : 'Sin sucursal asignada');

  useEffect(() => {
    if (!isAdminGeneral) {
      setSelectedBranchId(user?.branchId ?? null);
      return;
    }

    let mounted = true;
    (async () => {
      try {
        setLoadingBranches(true);
        const list = await getBranchesForCashRegister(openExpirationPrompt);
        if (!mounted) return;
        setBranches(list);
        if (list.length > 0) {
          setSelectedBranchId((prev) => prev ?? list[0].id);
        }
      } catch (err: any) {
        if (mounted) {
          setErrorMsg(err.message || 'No se pudieron cargar las sucursales.');
        }
      } finally {
        if (mounted) {
          setLoadingBranches(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [isAdminGeneral, user?.branchId, openExpirationPrompt]);

  const loadCashRegisterStatus = useCallback(async () => {
    if (!activeBranchId) {
      setCurrentRegister(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      const data = await getActiveCashRegister(
        activeBranchId,
        openExpirationPrompt,
      );
      setCurrentRegister(data);
    } catch (error: any) {
      setErrorMsg(error.message);
      setCurrentRegister(null);
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, openExpirationPrompt]);

  useFocusEffect(
    useCallback(() => {
      loadCashRegisterStatus();
    }, [loadCashRegisterStatus]),
  );

  const handleOpenRegister = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    const amount = parseFloat(initialAmountInput);

    if (!activeBranchId) {
      setErrorMsg('Selecciona una sucursal para aperturar la caja.');
      return;
    }

    if (!initialAmountInput.trim() || isNaN(amount) || amount < 0) {
      setErrorMsg('Ingresa una cantidad inicial válida.');
      return;
    }

    try {
      setActionLoading(true);
      const newRegister = await openCashRegister(
        {
          initialAmount: amount,
          ...(isAdminGeneral ? { branchId: activeBranchId } : {}),
        },
        openExpirationPrompt,
      );
      setCurrentRegister(newRegister);
      setInitialAmountInput('');
      setSuccessMsg('¡La caja se ha aperturado correctamente!');
    } catch (error: any) {
      setErrorMsg(error.message || 'No se pudo abrir la caja.');
    } finally {
      setActionLoading(false);
    }
  };

  const confirmCloseRegister = async () => {
    if (!currentRegister) return;
    setErrorMsg('');
    setSuccessMsg('');

    try {
      setActionLoading(true);
      await closeCashRegister(currentRegister.id, openExpirationPrompt);
      setCurrentRegister(null);
      setConfirmModalVisible(false);
      setSuccessMsg('¡La caja ha sido cerrada exitosamente!');
    } catch (error: any) {
      setConfirmModalVisible(false);
      setErrorMsg(error.message || 'No se pudo cerrar la caja.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Verificando estado de caja...</Text>
      </View>
    );
  }

  const todayDate = new Date().toLocaleDateString('es-MX', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Barra superior */}
      <View style={[styles.topBar, { justifyContent: 'flex-end' }]}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>CONTROL DE CAJA</Text>
        </View>
      </View>

      {/* Encabezado */}
      <View style={styles.header}>
        <Text style={styles.title}>Módulo de Caja</Text>
        <View style={styles.metaRow}>
          <Text style={styles.branchText}>{branchName}</Text>
          <Text style={styles.dateText}>{todayDate}</Text>
        </View>
      </View>

      {/* Lista desplegable de sucursales EXCLUSIVA para ADMIN_GENERAL */}
      {isAdminGeneral ? (
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.label}>Sucursal a operar</Text>

          <Pressable
            onPress={() => setBranchesExpanded((prev) => !prev)}
            style={{
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 10,
              borderWidth: 1.5,
              borderColor: branchesExpanded ? colors.primary : colors.border,
              backgroundColor: colors.surface,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontWeight: '700', color: colors.text }}>
              {selectedBranchObj?.name ||
                (activeBranchId
                  ? `Sucursal #${activeBranchId}`
                  : 'Selecciona una sucursal')}
            </Text>
            <Text style={{ fontWeight: '800', color: colors.primary }}>
              {branchesExpanded ? 'Ocultar ▲' : 'Elegir ▼'}
            </Text>
          </Pressable>

          {branchesExpanded ? (
            loadingBranches ? (
              <ActivityIndicator
                size="small"
                color={colors.accent}
                style={{ marginVertical: 10 }}
              />
            ) : branches.length === 0 ? (
              <Text style={styles.infoSubText}>
                No hay sucursales disponibles.
              </Text>
            ) : (
              <View style={{ gap: 8, marginTop: 8 }}>
                {branches.map((branch) => {
                  const isSelected = branch.id === activeBranchId;
                  return (
                    <Pressable
                      key={branch.id}
                      onPress={() => {
                        setSelectedBranchId(branch.id);
                        setBranchesExpanded(false);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      style={{
                        paddingVertical: 11,
                        paddingHorizontal: 14,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: isSelected ? colors.primary : colors.border,
                        backgroundColor: isSelected
                          ? colors.primary
                          : colors.surface,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text
                        style={{
                          fontWeight: '700',
                          color: isSelected ? colors.surface : colors.text,
                        }}
                      >
                        {branch.name}
                      </Text>
                      <Text
                        style={{
                          fontWeight: '800',
                          color: isSelected ? colors.surface : colors.muted,
                        }}
                      >
                        {isSelected ? '✓' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )
          ) : null}
        </View>
      ) : null}

      {/* Botón condicional: visible para GERENTE y ADMIN_GENERAL */}
      {canViewWeeklyHistory && (
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/cash-register/weeklyCashRegisters' as any,
              params: activeBranchId
                ? { branchId: String(activeBranchId) }
                : undefined,
            })
          }
          style={({ pressed }) => [
            styles.weeklyHistoryBtn,
            pressed && styles.weeklyHistoryBtnPressed,
          ]}
        >
          <View style={styles.weeklyHistoryLeft}>
            <View style={styles.weeklyBadge}>
              <Text style={styles.weeklyBadgeText}>HISTORIAL</Text>
            </View>
            <Text style={styles.weeklyHistoryBtnText}>
              Historial Semanal de Cajas
            </Text>
          </View>
          <Text style={styles.weeklyArrow}>→</Text>
        </Pressable>
      )}

      {/* Banners de Notificación */}
      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorMsg}</Text>
        </View>
      ) : null}

      {successMsg ? (
        <View style={styles.successBanner}>
          <Text style={styles.successBannerText}>{successMsg}</Text>
        </View>
      ) : null}

      {/* PANEL DE CAJA ABIERTA */}
      {currentRegister && currentRegister.status === 'OPEN' ? (
        <View style={styles.card}>
          <View style={styles.cardTopBarOpen} />

          <View style={styles.cardBody}>
            <View style={styles.statusRow}>
              <View style={styles.statusBadgeOpen}>
                <View style={styles.statusDotOpen} />
                <Text style={styles.statusTextOpen}>CAJA ABIERTA</Text>
              </View>

              <View style={styles.registerIdPill}>
                <Text style={styles.registerIdText}>ID #{currentRegister.id}</Text>
              </View>
            </View>

            <Text style={styles.infoLabel}>Turno activo</Text>
            <Text style={styles.infoSubText}>
              Aperturada a las{' '}
              {new Date(currentRegister.openedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>

            <View style={styles.metricsContainer}>
              <View style={styles.metricBox}>
                <Text style={styles.metricTitle}>Fondo Inicial</Text>
                <Text style={styles.metricValue}>
                  ${Number(currentRegister.initialAmount).toFixed(2)}
                </Text>
              </View>

              <View style={styles.metricBox}>
                <Text style={styles.metricTitle}>Recaudado Hoy</Text>
                <Text style={[styles.metricValue, { color: colors.success }]}>
                  +${Number(currentRegister.generatedAmount || 0).toFixed(2)}
                </Text>
              </View>
            </View>

            <View style={styles.totalBox}>
              <Text style={styles.totalLabel}>Total Esperado en Caja</Text>
              <Text style={styles.totalValue}>
                ${Number(currentRegister.totalAmount).toFixed(2)}
              </Text>
            </View>

            <Pressable
              onPress={() => {
                setErrorMsg('');
                setSuccessMsg('');
                setConfirmModalVisible(true);
              }}
              disabled={actionLoading}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.closeBtnPressed,
                actionLoading && { opacity: 0.7 },
              ]}
            >
              <Text style={styles.closeBtnText}>Cerrar Caja del Día</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        /* PANEL DE APERTURA DE CAJA */
        <View style={styles.card}>
          <View style={styles.cardTopBarClosed} />

          <View style={styles.cardBody}>
            <View style={styles.statusRow}>
              <View style={styles.statusBadgeClosed}>
                <View style={styles.statusDotClosed} />
                <Text style={styles.statusTextClosed}>CAJA CERRADA</Text>
              </View>
            </View>

            <Text style={styles.openFormTitle}>
              Apertura de Caja para la Sucursal
            </Text>
            <Text style={styles.openFormSubtitle}>
              Ingresa el fondo inicial disponible para comenzar a operar el día.
            </Text>

            <Text style={styles.label}>Cantidad Inicial (Fondo de caja)</Text>

            <TextInput
              style={[styles.input, inputFocused && styles.inputFocused]}
              placeholder="Ej. 500.00"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={initialAmountInput}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              onChangeText={(text) => {
                setInitialAmountInput(text);
                if (errorMsg) setErrorMsg('');
              }}
            />

            <Pressable
              onPress={handleOpenRegister}
              disabled={actionLoading}
              style={({ pressed }) => [
                styles.openBtn,
                pressed && styles.openBtnPressed,
                actionLoading && { opacity: 0.7 },
              ]}
            >
              {actionLoading ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <Text style={styles.openBtnText}>Aperturar Caja Ahora</Text>
              )}
            </Pressable>
          </View>
        </View>
      )}

      {/* MODAL DE CONFIRMACIÓN DE CIERRE DE CAJA */}
      <Modal visible={confirmModalVisible} animationType="fade" transparent={true}>
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !actionLoading && setConfirmModalVisible(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalTopBar} />

            <View style={styles.modalBody}>
              <Text style={styles.modalTitle}>Confirmar Cierre de Caja</Text>
              <Text style={styles.modalSubtitle}>
                ¿Deseas cerrar la caja actual? Se calculará el total recaudado por
                órdenes entregadas.
              </Text>

              {currentRegister && (
                <View style={styles.modalSummaryBox}>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalRowLabel}>Monto Inicial:</Text>
                    <Text style={styles.modalRowValue}>
                      ${Number(currentRegister.initialAmount).toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalRowLabel}>Recaudado Hoy:</Text>
                    <Text style={[styles.modalRowValue, { color: colors.success }]}>
                      +${Number(currentRegister.generatedAmount || 0).toFixed(2)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.modalRow,
                      {
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        marginTop: 8,
                        paddingTop: 8,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modalRowLabel,
                        { fontWeight: '800', color: colors.text },
                      ]}
                    >
                      Total Final:
                    </Text>
                    <Text
                      style={[
                        styles.modalRowValue,
                        { fontWeight: '900', color: colors.secondary },
                      ]}
                    >
                      ${Number(currentRegister.totalAmount).toFixed(2)}
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setConfirmModalVisible(false)}
                  disabled={actionLoading}
                  style={({ pressed }) => [
                    styles.modalCancelBtn,
                    pressed && styles.modalCancelBtnPressed,
                  ]}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </Pressable>

                <Pressable
                  onPress={confirmCloseRegister}
                  disabled={actionLoading}
                  style={[
                    styles.modalConfirmBtn,
                    actionLoading && { opacity: 0.7 },
                  ]}
                >
                  {actionLoading ? (
                    <ActivityIndicator color={colors.surface} size="small" />
                  ) : (
                    <Text style={styles.modalConfirmText}>Sí, Cerrar Caja</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}