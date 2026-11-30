import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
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
import { BranchOption, Product } from '../domain/entities';
import {
  createProduct,
  getBranches,
  getProducts,
  toggleProductStatus,
  updateProduct,
} from '../infrastructure/datasources/products-api.datasource';
import { styles } from './manageProductsView.styles';

type FocusedInput = 'name' | 'price' | null;

export function ManageProductsView() {
  const { user } = useAuth();
  const isAdminGeneral = user?.role === 'ADMIN_GENERAL';

  const [products, setProducts] = useState<Product[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedFilterBranchId, setSelectedFilterBranchId] = useState<
    number | undefined
  >(undefined);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [toggling, setToggling] = useState<boolean>(false);
  const [focusedInput, setFocusedInput] = useState<FocusedInput>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);

  const [nameError, setNameError] = useState('');
  const [priceError, setPriceError] = useState('');
  const [branchError, setBranchError] = useState('');

  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [productToToggle, setProductToToggle] = useState<Product | null>(null);

  const branchNameMap = useMemo(() => {
    const map: Record<number, string> = {};
    for (const b of branches) {
      map[b.id] = b.name;
    }
    return map;
  }, [branches]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      if (isAdminGeneral) {
        const [productsData, branchesData] = await Promise.all([
          getProducts({
            branchId: selectedFilterBranchId,
            includeInactive: true,
          }),
          getBranches(),
        ]);
        setProducts(productsData);
        setBranches(branchesData);
      } else {
        const productsData = await getProducts({ includeInactive: true });
        setProducts(productsData);
      }
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.message || 'No se pudieron cargar los productos',
      );
    } finally {
      setLoading(false);
    }
  }, [isAdminGeneral, selectedFilterBranchId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleOpenCreate = () => {
    setIsEditing(false);
    setCurrentId(null);
    setName('');
    setPrice('');
    setSelectedBranchId(
      isAdminGeneral
        ? selectedFilterBranchId ?? branches[0]?.id ?? null
        : user?.branchId ?? null,
    );
    setNameError('');
    setPriceError('');
    setBranchError('');
    setModalVisible(true);
  };

  const handleOpenEdit = (product: Product) => {
    setIsEditing(true);
    setCurrentId(product.id);
    setName(product.name);
    setPrice(product.price.toString());
    setSelectedBranchId(product.branchId);
    setNameError('');
    setPriceError('');
    setBranchError('');
    setModalVisible(true);
  };

  const handleSaveProduct = async () => {
    let isValid = true;
    const trimmedName = name.trim();

    if (!trimmedName) {
      setNameError('El nombre del producto es obligatorio.');
      isValid = false;
    } else {
      setNameError('');
    }

    const numericPrice = parseFloat(price);
    if (!price.trim()) {
      setPriceError('El precio es obligatorio.');
      isValid = false;
    } else if (isNaN(numericPrice) || numericPrice <= 0) {
      setPriceError('Ingresa un precio válido mayor a 0.');
      isValid = false;
    } else {
      setPriceError('');
    }

    if (isAdminGeneral && !selectedBranchId) {
      setBranchError('Selecciona una sucursal de la lista.');
      isValid = false;
    } else {
      setBranchError('');
    }

    if (!isValid) return;

    try {
      setSaving(true);
      const payload = {
        name: trimmedName,
        price: numericPrice,
        ...(isAdminGeneral && selectedBranchId
          ? { branchId: selectedBranchId }
          : {}),
      };

      if (isEditing && currentId !== null) {
        await updateProduct(currentId, payload);
      } else {
        await createProduct(payload);
      }

      setModalVisible(false);
      await loadData();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo guardar el producto');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmStatusPrompt = (product: Product) => {
    setProductToToggle(product);
    setStatusModalVisible(true);
  };

  const handleExecuteStatusChange = async () => {
    if (!productToToggle) return;

    const nextActiveState = !productToToggle.active;

    try {
      setToggling(true);
      await toggleProductStatus(productToToggle.id, nextActiveState);
      setStatusModalVisible(false);
      setProductToToggle(null);
      await loadData();
    } catch (error: any) {
      setStatusModalVisible(false);
      Alert.alert(
        'Error',
        error.message || 'No se pudo cambiar el estado del producto',
      );
    } finally {
      setToggling(false);
    }
  };

  const renderItem = ({ item }: { item: Product }) => {
    const branchLabel =
      item.branch?.name ||
      branchNameMap[item.branchId] ||
      `Sucursal #${item.branchId}`;

    return (
      <View style={[styles.card, !item.active && localStyles.inactiveCard]}>
        <View
          style={[
            styles.cardTopBar,
            !item.active && { backgroundColor: colors.muted },
          ]}
        />

        <View style={styles.cardBody}>
          <View style={styles.cardInfo}>
            <View style={localStyles.metaRow}>
              <View
                style={[
                  localStyles.statusPill,
                  item.active
                    ? localStyles.statusPillActive
                    : localStyles.statusPillInactive,
                ]}
              >
                <Text
                  style={[
                    localStyles.statusText,
                    item.active
                      ? localStyles.statusTextActive
                      : localStyles.statusTextInactive,
                  ]}
                >
                  {item.active ? 'Activo' : 'Inactivo'}
                </Text>
              </View>

              {isAdminGeneral && (
                <Text style={localStyles.branchTag}>{branchLabel}</Text>
              )}
            </View>

            <Text style={styles.productName}>{item.name}</Text>

            <View style={styles.pricePill}>
              <Text style={styles.productPrice}>
                ${Number(item.price).toFixed(2)}
              </Text>
            </View>
          </View>

          <View style={styles.cardActions}>
            <Pressable
              onPress={() => handleOpenEdit(item)}
              style={({ pressed }) => [
                styles.editButton,
                pressed && styles.editButtonPressed,
              ]}
            >
              <Text style={styles.editButtonText}>Editar</Text>
            </Pressable>

            <Pressable
              onPress={() => handleConfirmStatusPrompt(item)}
              style={({ pressed }) => [
                item.active ? styles.deleteButton : localStyles.activateButton,
                pressed &&
                  (item.active
                    ? styles.deleteButtonPressed
                    : localStyles.activateButtonPressed),
              ]}
            >
              {({ pressed }) => (
                <Text
                  style={[
                    item.active
                      ? styles.deleteButtonText
                      : localStyles.activateButtonText,
                    pressed && item.active && styles.deleteButtonTextPressed,
                  ]}
                >
                  {item.active ? 'Desactivar' : 'Activar'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>CATÁLOGO</Text>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={styles.title}>Administrar Productos</Text>
        <Text style={styles.subtitle}>
          {isAdminGeneral
            ? 'Gestiona productos de cualquier sucursal y su disponibilidad'
            : `Gestiona los productos de ${user?.branch?.name || 'tu sucursal'}`}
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

      <Pressable
        onPress={handleOpenCreate}
        style={({ pressed }) => [
          styles.addButton,
          pressed && styles.addButtonPressed,
        ]}
      >
        <View style={styles.addIconBox}>
          <Text style={styles.addIconText}>+</Text>
        </View>
        <Text style={styles.addButtonText}>Agregar Nuevo Producto</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.accent}
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No hay productos registrados.</Text>
            </View>
          }
        />
      )}

      {/* Modal para Crear / Editar */}
      <Modal visible={modalVisible} animationType="fade" transparent={true}>
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !saving && setModalVisible(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalTopBar} />

            <ScrollView
              style={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>
                {isEditing ? 'Modificar Producto' : 'Crear Producto'}
              </Text>

              {isAdminGeneral && (
                <BranchSelectorDropdown
                  label="Sucursal"
                  branches={branches}
                  selectedBranchId={selectedBranchId}
                  onSelectBranch={(id) => {
                    setSelectedBranchId(id ?? null);
                    setBranchError('');
                  }}
                  errorText={branchError}
                  disabled={saving}
                />
              )}

              <Text style={styles.label}>Nombre del Producto</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedInput === 'name' && styles.inputFocused,
                  nameError ? styles.inputError : null,
                ]}
                placeholder="Ej. Pizza Especial"
                placeholderTextColor={colors.muted}
                value={name}
                onFocus={() => setFocusedInput('name')}
                onBlur={() => setFocusedInput(null)}
                onChangeText={(text) => {
                  setName(text);
                  if (text.trim()) setNameError('');
                }}
              />
              {nameError ? (
                <Text style={styles.errorText}>{nameError}</Text>
              ) : null}

              <Text style={styles.label}>Precio ($)</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedInput === 'price' && styles.inputFocused,
                  priceError ? styles.inputError : null,
                ]}
                placeholder="Ej. 190.00"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={price}
                onFocus={() => setFocusedInput('price')}
                onBlur={() => setFocusedInput(null)}
                onChangeText={(text) => {
                  setPrice(text);
                  if (text.trim() && !isNaN(parseFloat(text))) {
                    setPriceError('');
                  }
                }}
              />
              {priceError ? (
                <Text style={styles.errorText}>{priceError}</Text>
              ) : null}

              <View style={styles.modalButtons}>
                <Pressable
                  onPress={() => setModalVisible(false)}
                  disabled={saving}
                  style={({ pressed }) => [
                    styles.modalCancelBtn,
                    pressed && styles.modalCancelBtnPressed,
                  ]}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </Pressable>

                <Pressable
                  onPress={handleSaveProduct}
                  disabled={saving}
                  style={[styles.modalConfirmBtn, saving && { opacity: 0.7 }]}
                >
                  <Text style={styles.modalBtnText}>
                    {saving ? 'Guardando...' : isEditing ? 'Guardar' : 'Crear'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal de Confirmación para Activar / Desactivar */}
      <Modal visible={statusModalVisible} animationType="fade" transparent={true}>
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !toggling && setStatusModalVisible(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View
              style={[
                styles.modalTopBar,
                {
                  backgroundColor: productToToggle?.active
                    ? colors.danger
                    : colors.primary,
                },
              ]}
            />

            <View style={styles.modalBody}>
              <Text style={styles.modalTitle}>
                {productToToggle?.active
                  ? 'Desactivar Producto'
                  : 'Activar Producto'}
              </Text>
              <Text style={styles.deleteWarningText}>
                {productToToggle?.active
                  ? 'Al desactivar '
                  : 'Al activar '}
                <Text style={{ fontWeight: '800', color: colors.text }}>
                  {productToToggle?.name}
                </Text>
                {productToToggle?.active
                  ? ', dejará de mostrarse en el catálogo.'
                  : ', volverá a estar disponible en el catálogo.'}
              </Text>

              <View style={styles.modalButtons}>
                <Pressable
                  onPress={() => setStatusModalVisible(false)}
                  disabled={toggling}
                  style={({ pressed }) => [
                    styles.modalCancelBtn,
                    pressed && styles.modalCancelBtnPressed,
                  ]}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </Pressable>

                <Pressable
                  onPress={handleExecuteStatusChange}
                  disabled={toggling}
                  style={[
                    productToToggle?.active
                      ? styles.modalDeleteBtn
                      : styles.modalConfirmBtn,
                    toggling && { opacity: 0.7 },
                  ]}
                >
                  <Text style={styles.modalBtnText}>
                    {toggling
                      ? 'Procesando...'
                      : productToToggle?.active
                        ? 'Sí, Desactivar'
                        : 'Sí, Activar'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const localStyles = StyleSheet.create({
  inactiveCard: {
    opacity: 0.75,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillActive: {
    backgroundColor: '#DCFCE7',
  },
  statusPillInactive: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextActive: {
    color: '#166534',
  },
  statusTextInactive: {
    color: '#991B1B',
  },
  branchTag: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondary,
  },
  activateButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  activateButtonPressed: {
    opacity: 0.8,
  },
  activateButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
});