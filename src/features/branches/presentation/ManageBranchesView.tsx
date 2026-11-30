import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../../../shared/theme/colors';
import { useAuth } from '../../auth/presentation/context/AuthContext';
import { Branch } from '../domain/entities';
import {
  activateBranch,
  createBranch,
  deactivateBranch,
  getBranches,
  updateBranch,
} from '../infrastructure/datasources/branches-api.datasource';
import { styles } from './manageBranchesView.styles';

type FocusedInput = 'name' | 'address' | null;

export function ManageBranchesView() {
  const { user } = useAuth();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  // Banners de UI
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Estado del Modal (Crear / Editar)
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [nameInput, setNameInput] = useState<string>('');
  const [addressInput, setAddressInput] = useState<string>('');
  const [focusedInput, setFocusedInput] = useState<FocusedInput>(null);

  // Estado del Modal de Confirmación (Desactivar / Activar)
  const [statusModalVisible, setStatusModalVisible] = useState<boolean>(false);
  const [branchTarget, setBranchTarget] = useState<Branch | null>(null);

  const isAdminGeneral = user?.role === 'ADMIN_GENERAL';
  const canViewBranches = ['ADMIN_GENERAL', 'GERENTE'].includes(user?.role || '');

  const loadBranches = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const data = await getBranches();
      setBranches(data);
    } catch (error: any) {
      setErrorMsg(error.message || 'Error al cargar las sucursales.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!canViewBranches) {
        setErrorMsg('Acceso restringido a gerentes y administradores.');
        setLoading(false);
        return;
      }
      loadBranches();
    }, [canViewBranches, loadBranches]),
  );

  const handleOpenCreateModal = () => {
    if (!isAdminGeneral) return;
    setIsEditing(false);
    setSelectedBranchId(null);
    setNameInput('');
    setAddressInput('');
    setErrorMsg('');
    setSuccessMsg('');
    setModalVisible(true);
  };

  const handleOpenEditModal = (branch: Branch) => {
    if (!isAdminGeneral) return;
    setIsEditing(true);
    setSelectedBranchId(branch.id);
    setNameInput(branch.name);
    setAddressInput(branch.address);
    setErrorMsg('');
    setSuccessMsg('');
    setModalVisible(true);
  };

  const handleSaveBranch = async () => {
    if (!isAdminGeneral) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (!nameInput.trim() || !addressInput.trim()) {
      setErrorMsg('Por favor completa todos los campos.');
      return;
    }

    try {
      setActionLoading(true);

      if (isEditing && selectedBranchId) {
        await updateBranch(selectedBranchId, {
          name: nameInput.trim(),
          address: addressInput.trim(),
        });
        setSuccessMsg('¡Sucursal actualizada correctamente!');
      } else {
        await createBranch({
          name: nameInput.trim(),
          address: addressInput.trim(),
        });
        setSuccessMsg('¡Sucursal creada exitosamente!');
      }

      setModalVisible(false);
      await loadBranches();
    } catch (error: any) {
      setErrorMsg(error.message || 'Error al guardar la sucursal.');
    } finally {
      setActionLoading(false);
    }
  };

  const confirmToggleBranchStatus = (branch: Branch) => {
    if (!isAdminGeneral) return;
    setBranchTarget(branch);
    setStatusModalVisible(true);
  };

  const handleToggleBranchStatus = async () => {
    if (!branchTarget || !isAdminGeneral) return;
    const isCurrentlyActive = branchTarget.active !== false;

    try {
      setActionLoading(true);
      if (isCurrentlyActive) {
        await deactivateBranch(branchTarget.id);
        setSuccessMsg('¡Sucursal desactivada correctamente!');
      } else {
        await activateBranch(branchTarget);
        setSuccessMsg('¡Sucursal activada correctamente!');
      }

      setStatusModalVisible(false);
      setBranchTarget(null);
      await loadBranches();
    } catch (error: any) {
      setStatusModalVisible(false);
      setErrorMsg(
        error.message || 'No se pudo cambiar el estado de la sucursal.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  if (!canViewBranches) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>
            Acceso denegado. Solo gerentes y administradores pueden consultar sucursales.
          </Text>
        </View>
      </View>
    );
  }

  const targetIsActive = branchTarget ? branchTarget.active !== false : true;

  return (
    <View style={styles.container}>
      {/* Barra superior */}
      <View style={[styles.topBar, { justifyContent: 'flex-end' }]}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>SUCURSALES</Text>
        </View>
      </View>

      {/* Encabezado */}
      <View style={styles.header}>
        <Text style={styles.title}>Gestión de Sucursales</Text>
        <Text style={styles.subtitle}>
          {isAdminGeneral
            ? 'Crear, modificar y activar/desactivar ubicaciones'
            : 'Consulta de sucursal asignada'}
        </Text>
      </View>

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

      {/* Botón para Nueva Sucursal (Solo ADMIN_GENERAL) */}
      {isAdminGeneral && (
        <Pressable
          onPress={handleOpenCreateModal}
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.createButtonPressed,
          ]}
        >
          <View style={styles.createIconBox}>
            <Text style={styles.createIconText}>+</Text>
          </View>
          <Text style={styles.createButtonText}>Registrar Nueva Sucursal</Text>
        </Pressable>
      )}

      {loading ? (
        <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={branches}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const isActive = item.active !== false;
            return (
              <View style={[styles.card, !isActive && { opacity: 0.72 }]}>
                <View style={styles.cardTopBar} />

                <View style={styles.cardBody}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.branchName}>{item.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View
                        style={[
                          styles.idBadge,
                          {
                            backgroundColor: isActive ? '#DCFCE7' : '#FEE2E2',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.idBadgeText,
                            {
                              color: isActive ? '#166534' : '#991B1B',
                            },
                          ]}
                        >
                          {isActive ? 'ACTIVA' : 'DESACTIVADA'}
                        </Text>
                      </View>
                      <View style={styles.idBadge}>
                        <Text style={styles.idBadgeText}>ID #{item.id}</Text>
                      </View>
                    </View>
                  </View>

                  <Text style={styles.branchAddress}>{item.address}</Text>

                  {isAdminGeneral && (
                    <View style={styles.cardActions}>
                      <Pressable
                        onPress={() => handleOpenEditModal(item)}
                        style={({ pressed }) => [
                          styles.editBtn,
                          pressed && styles.editBtnPressed,
                        ]}
                      >
                        <Text style={styles.editBtnText}>Modificar</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => confirmToggleBranchStatus(item)}
                        style={({ pressed }) => [
                          styles.deleteBtn,
                          !isActive && {
                            backgroundColor: '#DCFCE7',
                            borderColor: '#86EFAC',
                          },
                          pressed && styles.deleteBtnPressed,
                        ]}
                      >
                        {({ pressed }) => (
                          <Text
                            style={[
                              styles.deleteBtnText,
                              !isActive && { color: '#166534' },
                              pressed && styles.deleteBtnTextPressed,
                            ]}
                          >
                            {isActive ? 'Desactivar' : 'Activar'}
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No hay sucursales registradas.</Text>
            </View>
          }
        />
      )}

      {/* MODAL DE CREAR / EDITAR */}
      <Modal visible={modalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalTopBar} />

            <View style={styles.modalBody}>
              <Text style={styles.modalTitle}>
                {isEditing ? 'Modificar Sucursal' : 'Nueva Sucursal'}
              </Text>
              <Text style={styles.modalSubtitle}>
                {isEditing
                  ? 'Actualiza los datos de la sucursal'
                  : 'Ingresa los datos para registrar la sucursal'}
              </Text>

              <Text style={styles.label}>Nombre de la Sucursal</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedInput === 'name' && styles.inputFocused,
                ]}
                placeholder="Ej. Sucursal Centro"
                placeholderTextColor={colors.muted}
                value={nameInput}
                onChangeText={setNameInput}
                onFocus={() => setFocusedInput('name')}
                onBlur={() => setFocusedInput(null)}
              />

              <Text style={styles.label}>Dirección</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedInput === 'address' && styles.inputFocused,
                ]}
                placeholder="Ej. Av. Principal #123"
                placeholderTextColor={colors.muted}
                value={addressInput}
                onChangeText={setAddressInput}
                onFocus={() => setFocusedInput('address')}
                onBlur={() => setFocusedInput(null)}
              />

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setModalVisible(false)}
                  disabled={actionLoading}
                  style={({ pressed }) => [
                    styles.modalCancelBtn,
                    pressed && styles.modalCancelBtnPressed,
                  ]}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </Pressable>

                <Pressable
                  onPress={handleSaveBranch}
                  disabled={actionLoading}
                  style={[
                    styles.modalConfirmBtn,
                    actionLoading && { opacity: 0.7 },
                  ]}
                >
                  {actionLoading ? (
                    <ActivityIndicator color={colors.surface} size="small" />
                  ) : (
                    <Text style={styles.modalConfirmText}>Guardar</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL DE CONFIRMACIÓN DE ACTIVAR / DESACTIVAR */}
      <Modal visible={statusModalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View
              style={[
                styles.modalTopBar,
                { backgroundColor: targetIsActive ? colors.danger : colors.success },
              ]}
            />

            <View style={styles.modalBody}>
              <Text style={styles.modalTitle}>
                {targetIsActive ? 'Desactivar Sucursal' : 'Activar Sucursal'}
              </Text>
              <Text style={styles.modalSubtitle}>
                {targetIsActive
                  ? `¿Deseas desactivar la sucursal "${branchTarget?.name}"? Se conservará su historial sin borrar registros.`
                  : `¿Deseas reactivar la sucursal "${branchTarget?.name}"?`}
              </Text>

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setStatusModalVisible(false)}
                  disabled={actionLoading}
                  style={({ pressed }) => [
                    styles.modalCancelBtn,
                    pressed && styles.modalCancelBtnPressed,
                  ]}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </Pressable>

                <Pressable
                  onPress={handleToggleBranchStatus}
                  disabled={actionLoading}
                  style={[
                    styles.modalDeleteBtn,
                    !targetIsActive && { backgroundColor: colors.success },
                    actionLoading && { opacity: 0.7 },
                  ]}
                >
                  {actionLoading ? (
                    <ActivityIndicator color={colors.surface} size="small" />
                  ) : (
                    <Text style={styles.modalDeleteText}>
                      {targetIsActive ? 'Sí, Desactivar' : 'Sí, Activar'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}