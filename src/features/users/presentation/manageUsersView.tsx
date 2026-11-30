import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BranchSelectorDropdown } from '../../../shared/components/BranchSelectorDropdown';
import { colors } from '../../../shared/theme/colors';
import { useAuth } from '../../auth/presentation/context/AuthContext';
import {
  ManagedUser,
  UserBranchInfo,
  UserRole,
} from '../domain/entities';
import {
  createUser,
  getBranches,
  getUsers,
  resendVerificationEmail,
  toggleUserStatus,
  updateUser,
  verifyUserEmail,
} from '../infrastructure/datasource/users-api.datasource';

type StaffRole = Exclude<UserRole, 'ADMIN_GENERAL'>;

const STAFF_ROLES: StaffRole[] = [
  'GERENTE',
  'CAJERO',
  'COCINA',
  'REPARTIDOR',
];

export function ManageUsersView() {
  const { user, openExpirationPrompt } = useAuth();

  const currentRole = user?.role || '';
  const isAdminGeneral = currentRole === 'ADMIN_GENERAL';
  const isGerente = currentRole === 'GERENTE';
  const canManageUsers = isAdminGeneral || isGerente;

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [branches, setBranches] = useState<UserBranchInfo[]>([]);
  const [selectedFilterBranchId, setSelectedFilterBranchId] = useState<
    number | undefined
  >(undefined);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [toggling, setToggling] = useState<boolean>(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editingOriginalEmail, setEditingOriginalEmail] = useState('');
  const [editingTargetIsAdmin, setEditingTargetIsAdmin] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('CAJERO');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(
    user?.branchId ?? null,
  );
  const [activeStatus, setActiveStatus] = useState<boolean>(true);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [branchError, setBranchError] = useState('');

  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [targetUser, setTargetUser] = useState<ManagedUser | null>(null);

  // Estado para el modal obligatorio de verificación de código de 6 dígitos
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [codeError, setCodeError] = useState('');
  const [codeInfo, setCodeInfo] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const openVerificationModal = (targetEmail: string) => {
    setPendingVerifyEmail(targetEmail);
    setVerificationCode('');
    setCodeError('');
    setCodeInfo('');
    setResendCooldown(30);
    setVerifyModalVisible(true);
  };

  const branchNameMap = useMemo(() => {
    const map: Record<number, string> = {};
    for (const b of branches) {
      map[b.id] = b.name;
    }
    return map;
  }, [branches]);

  const loadUsersData = useCallback(async () => {
    if (!canManageUsers) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      if (isAdminGeneral) {
        const [usersData, branchesData] = await Promise.all([
          getUsers(
            {
              branchId: selectedFilterBranchId,
            },
            openExpirationPrompt,
          ),
          getBranches(openExpirationPrompt),
        ]);
        setUsers(usersData);
        setBranches(branchesData);
      } else {
        const usersData = await getUsers(undefined, openExpirationPrompt);
        const scopedUsers = user?.branchId
          ? usersData.filter((u) => u.branchId === user.branchId)
          : usersData;
        setUsers(scopedUsers);
      }
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.message || 'No se pudieron cargar los usuarios',
      );
    } finally {
      setLoading(false);
    }
  }, [
    canManageUsers,
    isAdminGeneral,
    selectedFilterBranchId,
    openExpirationPrompt,
    user?.branchId,
  ]);

  useFocusEffect(
    useCallback(() => {
      loadUsersData();
    }, [loadUsersData]),
  );

  const handleOpenCreate = () => {
    setIsEditing(false);
    setEditingUserId(null);
    setEditingOriginalEmail('');
    setEditingTargetIsAdmin(false);
    setName('');
    setEmail('');
    setPassword('');
    setRole('CAJERO');
    setSelectedBranchId(
      isAdminGeneral
        ? (selectedFilterBranchId ?? branches[0]?.id ?? null)
        : (user?.branchId ?? null),
    );
    setActiveStatus(true);
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setBranchError('');
    setModalVisible(true);
  };

  const handleOpenEdit = (item: ManagedUser) => {
    setIsEditing(true);
    setEditingUserId(item.id);
    setEditingOriginalEmail(item.email);
    setEditingTargetIsAdmin(item.role === 'ADMIN_GENERAL');
    setName(item.name);
    setEmail(item.email);
    setPassword('');
    setRole(item.role);
    setSelectedBranchId(
      isAdminGeneral ? item.branchId : (user?.branchId ?? item.branchId),
    );
    setActiveStatus(item.active);
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setBranchError('');
    setModalVisible(true);
  };

  const handleSaveUser = async () => {
    let valid = true;
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setNameError('El nombre es obligatorio.');
      valid = false;
    } else {
      setNameError('');
    }

    if (!trimmedEmail) {
      setEmailError('El correo es obligatorio.');
      valid = false;
    } else {
      setEmailError('');
    }

    if (!isEditing && !password.trim()) {
      setPasswordError('La contraseña es obligatoria al crear un usuario.');
      valid = false;
    } else if (password.trim().length > 0 && password.trim().length < 6) {
      setPasswordError('La contraseña debe tener al menos 6 caracteres.');
      valid = false;
    } else {
      setPasswordError('');
    }

    const resolvedBranchId = isAdminGeneral
      ? selectedBranchId
      : (user?.branchId ?? null);

    if (isAdminGeneral && role !== 'ADMIN_GENERAL' && !resolvedBranchId) {
      setBranchError('Selecciona una sucursal para este usuario.');
      valid = false;
    } else if (isGerente && !resolvedBranchId) {
      setBranchError('Tu gerente no tiene una sucursal asignada.');
      valid = false;
    } else {
      setBranchError('');
    }

    if (!valid) return;

    try {
      setSaving(true);
      if (isEditing && editingUserId !== null) {
        const nextRole: UserRole = editingTargetIsAdmin
          ? 'ADMIN_GENERAL'
          : role;

        const updated = await updateUser(
          editingUserId,
          {
            name: trimmedName,
            email: trimmedEmail,
            ...(password.trim().length > 0 ? { password: password.trim() } : {}),
            role: nextRole,
            branchId: resolvedBranchId,
            active: activeStatus,
          },
          openExpirationPrompt,
        );

        setModalVisible(false);
        await loadUsersData();

        if (
          trimmedEmail.toLowerCase() !== editingOriginalEmail.toLowerCase() &&
          updated.emailVerified === false
        ) {
          openVerificationModal(updated.email);
        }
      } else {
        const safeRole: StaffRole =
          role === 'ADMIN_GENERAL' ? 'CAJERO' : role;

        const created = await createUser(
          {
            name: trimmedName,
            email: trimmedEmail,
            password: password.trim(),
            role: safeRole,
            branchId: resolvedBranchId,
            active: activeStatus,
          },
          openExpirationPrompt,
        );

        setModalVisible(false);
        await loadUsersData();
        openVerificationModal(created.email);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo guardar el usuario');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmVerificationCode = async () => {
    const cleanCode = verificationCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setCodeError('Ingresa un código válido de 6 dígitos.');
      return;
    }

    try {
      setVerifyingCode(true);
      setCodeError('');
      setCodeInfo('');
      await verifyUserEmail(pendingVerifyEmail, cleanCode);
      setVerifyModalVisible(false);
      await loadUsersData();
      Alert.alert(
        'Correo verificado',
        `El usuario con correo ${pendingVerifyEmail} fue registrado y verificado correctamente.`,
      );
    } catch (error: any) {
      setCodeError(error.message || 'El código es inválido o ha expirado.');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleResendVerificationCode = async () => {
    if (resendCooldown > 0 || resendingCode) return;

    try {
      setResendingCode(true);
      setCodeError('');
      setCodeInfo('');
      await resendVerificationEmail(pendingVerifyEmail);
      setCodeInfo('Se envió un nuevo código de 6 dígitos.');
      setResendCooldown(60);
    } catch (error: any) {
      setCodeError(error.message || 'No se pudo reenviar el código.');
    } finally {
      setResendingCode(false);
    }
  };

  const handlePromptStatus = (item: ManagedUser) => {
    setTargetUser(item);
    setStatusModalVisible(true);
  };

  const handleConfirmStatus = async () => {
    if (!targetUser) return;
    const nextActive = !targetUser.active;

    try {
      setToggling(true);
      await toggleUserStatus(targetUser.id, nextActive, openExpirationPrompt);
      setStatusModalVisible(false);
      setTargetUser(null);
      await loadUsersData();
    } catch (error: any) {
      setStatusModalVisible(false);
      Alert.alert(
        'Error',
        error.message || 'No se pudo cambiar el estado del usuario',
      );
    } finally {
      setToggling(false);
    }
  };

  if (!canManageUsers) {
    return (
      <View style={styles.restrictedContainer}>
        <View style={styles.restrictedCard}>
          <Text style={styles.restrictedTitle}>Acceso restringido</Text>
          <Text style={styles.restrictedText}>
            Este módulo solo está disponible para Administrador General y
            Gerente.
          </Text>
        </View>
      </View>
    );
  }

  const renderUserItem = ({ item }: { item: ManagedUser }) => {
    const branchLabel =
      item.branch?.name ||
      (item.branchId ? branchNameMap[item.branchId] : null) ||
      (item.role === 'ADMIN_GENERAL'
        ? 'Todas las sucursales'
        : 'Sin sucursal');

    const isVerified = item.emailVerified !== false;

    return (
      <View style={[styles.card, !item.active && styles.inactiveCard]}>
        <View style={styles.cardHeader}>
          <View style={styles.badgesRow}>
            <View
              style={[
                styles.statusBadge,
                item.active ? styles.activeBadge : styles.inactiveBadge,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  item.active ? styles.activeBadgeText : styles.inactiveBadgeText,
                ]}
              >
                {item.active ? 'ACTIVO' : 'BAJA'}
              </Text>
            </View>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{item.role}</Text>
            </View>
            <View
              style={[
                styles.verifyBadge,
                isVerified ? styles.verifiedBadge : styles.unverifiedBadge,
              ]}
            >
              <Text
                style={[
                  styles.verifyBadgeText,
                  isVerified
                    ? styles.verifiedBadgeText
                    : styles.unverifiedBadgeText,
                ]}
              >
                {isVerified ? 'VERIFICADO' : 'SIN VERIFICAR'}
              </Text>
            </View>
          </View>
          <Text style={styles.branchLabel}>{branchLabel}</Text>
        </View>

        <Text style={styles.userName}>{item.name}</Text>
        <Text style={styles.userEmail}>{item.email}</Text>

        <View style={styles.actionsRow}>
          {!isVerified && (
            <Pressable
              onPress={() => openVerificationModal(item.email)}
              style={styles.verifyBtn}
            >
              <Text style={styles.verifyBtnText}>Verificar código</Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => handleOpenEdit(item)}
            style={styles.editBtn}
          >
            <Text style={styles.editBtnText}>Editar</Text>
          </Pressable>

          {item.role !== 'ADMIN_GENERAL' && (
            <Pressable
              onPress={() => handlePromptStatus(item)}
              style={item.active ? styles.deactivateBtn : styles.activateBtn}
            >
              <Text
                style={
                  item.active ? styles.deactivateBtnText : styles.activateBtnText
                }
              >
                {item.active ? 'Dar de baja' : 'Activar'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Administrar Usuarios</Text>
        <Text style={styles.subtitle}>
          {isAdminGeneral
            ? 'Crea, asigna y administra usuarios en todas las sucursales'
            : `Administra el personal de ${user?.branch?.name || 'tu sucursal'}`}
        </Text>
      </View>

      {isAdminGeneral && (
        <BranchSelectorDropdown
          label="Filtrar por sucursal"
          branches={branches}
          selectedBranchId={selectedFilterBranchId}
          onSelectBranch={(id) => setSelectedFilterBranchId(id)}
          includeAllOption={true}
          allOptionLabel="Todas las sucursales"
          disabled={saving || toggling}
        />
      )}

      <Pressable onPress={handleOpenCreate} style={styles.createButton}>
        <Text style={styles.createButtonText}>+ Nuevo Usuario</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.accent}
          style={{ marginTop: 32 }}
        />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderUserItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No hay usuarios registrados.</Text>
            </View>
          }
        />
      )}

      {/* Modal Crear / Editar Usuario */}
      <Modal visible={modalVisible} animationType="fade" transparent={true}>
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !saving && setModalVisible(false)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <ScrollView
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>
                {isEditing ? 'Editar Usuario' : 'Crear Usuario'}
              </Text>

              <Text style={styles.label}>Nombre completo</Text>
              <TextInput
                style={[styles.input, nameError ? styles.inputError : null]}
                placeholder="Ej. Carlos Pérez"
                placeholderTextColor={colors.muted}
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  if (t.trim()) setNameError('');
                }}
              />
              {nameError ? (
                <Text style={styles.errorText}>{nameError}</Text>
              ) : null}

              <Text style={styles.label}>Correo electrónico</Text>
              <TextInput
                style={[styles.input, emailError ? styles.inputError : null]}
                placeholder="Ej. carlos@pizzeria.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (t.trim()) setEmailError('');
                }}
              />
              {emailError ? (
                <Text style={styles.errorText}>{emailError}</Text>
              ) : null}

              <Text style={styles.label}>
                {isEditing
                  ? 'Nueva contraseña (opcional)'
                  : 'Contraseña'}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  passwordError ? styles.inputError : null,
                ]}
                placeholder={
                  isEditing
                    ? 'Déjalo vacío para conservar la actual'
                    : 'Mínimo 6 caracteres'
                }
                placeholderTextColor={colors.muted}
                secureTextEntry
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (!passwordError || t.length >= 6) setPasswordError('');
                }}
              />
              {passwordError ? (
                <Text style={styles.errorText}>{passwordError}</Text>
              ) : null}

              <Text style={styles.label}>Rol</Text>
              {editingTargetIsAdmin ? (
                <View style={styles.fixedBranchBox}>
                  <Text style={styles.fixedBranchValue}>
                    ADMIN_GENERAL (único)
                  </Text>
                </View>
              ) : (
                <View style={styles.rolesWrap}>
                  {STAFF_ROLES.map((roleItem) => {
                    const selected = role === roleItem;
                    return (
                      <Pressable
                        key={roleItem}
                        onPress={() => setRole(roleItem)}
                        style={[
                          styles.roleChip,
                          selected && styles.roleChipSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleChipText,
                            selected && styles.roleChipTextSelected,
                          ]}
                        >
                          {roleItem}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {isAdminGeneral ? (
                <BranchSelectorDropdown
                  label="Sucursal asignada"
                  branches={branches}
                  selectedBranchId={selectedBranchId}
                  onSelectBranch={(id) => {
                    setSelectedBranchId(id ?? null);
                    setBranchError('');
                  }}
                  errorText={branchError}
                  disabled={saving}
                />
              ) : (
                <View style={styles.fixedBranchBox}>
                  <Text style={styles.label}>Sucursal asignada</Text>
                  <Text style={styles.fixedBranchValue}>
                    {user?.branch?.name ||
                      (user?.branchId
                        ? `Sucursal #${user.branchId}`
                        : 'Sucursal actual')}
                  </Text>
                </View>
              )}

              <Text style={styles.label}>Estado de cuenta</Text>
              <View style={styles.statusRow}>
                <Pressable
                  onPress={() => setActiveStatus(true)}
                  style={[
                    styles.statusOption,
                    activeStatus && styles.statusOptionActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusOptionText,
                      activeStatus && styles.statusOptionTextSelected,
                    ]}
                  >
                    Activo
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setActiveStatus(false)}
                  style={[
                    styles.statusOption,
                    !activeStatus && styles.statusOptionInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusOptionText,
                      !activeStatus && styles.statusOptionTextSelected,
                    ]}
                  >
                    Dado de baja
                  </Text>
                </Pressable>
              </View>

              <View style={styles.modalFooter}>
                <Pressable
                  disabled={saving}
                  onPress={() => setModalVisible(false)}
                  style={styles.cancelBtn}
                >
                  <Text style={styles.cancelBtnText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  disabled={saving}
                  onPress={handleSaveUser}
                  style={styles.saveBtn}
                >
                  <Text style={styles.saveBtnText}>
                    {saving ? 'Guardando...' : 'Guardar'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Obligatorio de Verificación de Código de 6 Dígitos */}
      <Modal
        visible={verifyModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => {}}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.modalTitle}>Verificación obligatoria</Text>
            <Text style={styles.confirmText}>
              Ingresa el código de 6 dígitos enviado a{' '}
              <Text style={styles.boldEmail}>{pendingVerifyEmail}</Text> para
              completar la verificación:
            </Text>

            <TextInput
              style={[
                styles.codeInput,
                codeError ? styles.inputError : null,
              ]}
              value={verificationCode}
              onChangeText={(text) => {
                setVerificationCode(text.replace(/[^0-9]/g, '').slice(0, 6));
                if (codeError) setCodeError('');
              }}
              placeholder="000000"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              maxLength={6}
              textAlign="center"
            />

            {codeError ? <Text style={styles.codeErrorText}>{codeError}</Text> : null}
            {codeInfo ? <Text style={styles.codeInfoText}>{codeInfo}</Text> : null}

            <View style={styles.verifyActionsCol}>
              <Pressable
                disabled={verifyingCode || verificationCode.length !== 6}
                onPress={handleConfirmVerificationCode}
                style={[
                  styles.saveBtn,
                  (verifyingCode || verificationCode.length !== 6) &&
                    styles.disabledBtn,
                ]}
              >
                <Text style={styles.saveBtnText}>
                  {verifyingCode ? 'Confirmando...' : 'Confirmar código'}
                </Text>
              </Pressable>

              <Pressable
                disabled={resendCooldown > 0 || resendingCode}
                onPress={handleResendVerificationCode}
                style={styles.resendBtn}
              >
                <Text style={styles.resendBtnText}>
                  {resendingCode
                    ? 'Reenviando código...'
                    : resendCooldown > 0
                      ? `Reenviar código en ${resendCooldown}s`
                      : 'Reenviar código'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Confirmar Baja / Activación */}
      <Modal visible={statusModalVisible} animationType="fade" transparent={true}>
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !toggling && setStatusModalVisible(false)}
        >
          <Pressable
            style={styles.confirmCard}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.modalTitle}>
              {targetUser?.active ? 'Dar de baja usuario' : 'Activar usuario'}
            </Text>
            <Text style={styles.confirmText}>
              {targetUser?.active
                ? `¿Deseas dar de baja a ${targetUser?.name}? No podrá iniciar sesión mientras esté inactivo.`
                : `¿Deseas reactivar a ${targetUser?.name}?`}
            </Text>
            <View style={styles.modalFooter}>
              <Pressable
                disabled={toggling}
                onPress={() => setStatusModalVisible(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </Pressable>
              <Pressable
                disabled={toggling}
                onPress={handleConfirmStatus}
                style={
                  targetUser?.active ? styles.dangerConfirmBtn : styles.saveBtn
                }
              >
                <Text style={styles.saveBtnText}>
                  {toggling
                    ? 'Procesando...'
                    : targetUser?.active
                      ? 'Confirmar baja'
                      : 'Activar'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingTop: 52,
  },
  restrictedContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  restrictedCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    width: '100%',
  },
  restrictedTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.danger,
    marginBottom: 8,
  },
  restrictedText: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
  },
  header: {
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.primary,
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 4,
  },
  createButton: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  createButtonText: {
    color: colors.surface,
    fontWeight: '800',
    fontSize: 14,
  },
  listContent: {
    paddingBottom: 28,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  inactiveCard: {
    opacity: 0.72,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
    flexWrap: 'wrap',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeBadge: {
    backgroundColor: '#DCFCE7',
  },
  inactiveBadge: {
    backgroundColor: '#FEE2E2',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  activeBadgeText: {
    color: '#166534',
  },
  inactiveBadgeText: {
    color: '#991B1B',
  },
  roleBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  verifyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedBadge: {
    backgroundColor: '#E0F2FE',
  },
  unverifiedBadge: {
    backgroundColor: '#FEF3C7',
  },
  verifyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  verifiedBadgeText: {
    color: '#0369A1',
  },
  unverifiedBadgeText: {
    color: '#92400E',
  },
  branchLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondary,
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  userEmail: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  verifyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
  },
  verifyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  editBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  deactivateBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  deactivateBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
  },
  activateBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
  },
  activateBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  emptyBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.muted,
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  confirmCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 20,
  },
  modalScroll: {
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.primary,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
  },
  codeInput: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 8,
    color: colors.text,
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
  },
  inputError: {
    borderColor: colors.danger,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginTop: -6,
    marginBottom: 10,
  },
  codeErrorText: {
    fontSize: 12,
    color: colors.danger,
    textAlign: 'center',
    marginBottom: 10,
  },
  codeInfoText: {
    fontSize: 12,
    color: '#166534',
    textAlign: 'center',
    marginBottom: 10,
  },
  boldEmail: {
    fontWeight: '800',
    color: colors.primary,
  },
  verifyActionsCol: {
    gap: 8,
    marginTop: 4,
  },
  resendBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  resendBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  rolesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  roleChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  roleChipTextSelected: {
    color: '#FFFFFF',
  },
  fixedBranchBox: {
    marginBottom: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  fixedBranchValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statusOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  statusOptionActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  statusOptionInactive: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  statusOptionText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  statusOptionTextSelected: {
    color: colors.text,
  },
  confirmText: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
    marginBottom: 14,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.surface,
  },
  dangerConfirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.danger,
    alignItems: 'center',
  },
});