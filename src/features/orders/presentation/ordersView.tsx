import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { BranchSelectorDropdown } from '../../../shared/components/BranchSelectorDropdown';
import { colors } from '../../../shared/theme/colors';
import { useAuth } from '../../auth/presentation/context/AuthContext';
import {
  BranchOption,
  getBranchesForCashRegister,
} from '../../cash-register/infrastructure/datasources/cash-register-api.datasource';
import { Order, OrderStatus } from '../domain/entities';
import {
  getOrders,
  updateOrderStatus,
} from '../infrastructure/datasources/orders-api.datasource';
import { useOrderNotifications } from './hooks/useOrderNotifications';
import { styles } from './ordersView.styles';

type StatusFilter = 'TODAS' | OrderStatus;

const ALL_STATUSES: OrderStatus[] = [
  'PENDIENTE',
  'PREPARACION',
  'ENVIADO',
  'ENTREGADO',
  'CANCELADO',
];

const STATUS_FILTERS: StatusFilter[] = ['TODAS', ...ALL_STATUSES];

const STATUS_COLORS: Record<OrderStatus, string> = {
  PENDIENTE: colors.accent,
  PREPARACION: colors.secondary,
  ENVIADO: colors.primary,
  ENTREGADO: colors.success,
  CANCELADO: colors.danger,
};

export function OrdersView() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<number | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [selectedFilter, setSelectedFilter] = useState<StatusFilter>('TODAS');
  const router = useRouter();
  const { user, openExpirationPrompt } = useAuth();

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updating, setUpdating] = useState(false);

  const userRole = user?.role || '';
  const isAdminGeneral = userRole === 'ADMIN_GENERAL';
  const canCreateOrder = ['ADMIN_GENERAL', 'GERENTE', 'CAJERO'].includes(
    userRole,
  );
  const canViewDailyDelivered = [
    'ADMIN_GENERAL',
    'GERENTE',
    'CAJERO',
  ].includes(userRole);

  const getAllowedStatusesForRole = (): OrderStatus[] => {
    if (userRole === 'GERENTE' || userRole === 'ADMIN_GENERAL') {
      return ALL_STATUSES;
    }
    if (userRole === 'CAJERO' || userRole === 'REPARTIDOR') {
      return ['ENVIADO', 'ENTREGADO'];
    }
    return [];
  };

  const allowedStatuses = getAllowedStatusesForRole();

  useEffect(() => {
    if (!isAdminGeneral) return;
    let mounted = true;
    (async () => {
      try {
        const list = await getBranchesForCashRegister(openExpirationPrompt);
        if (mounted) setBranches(list);
      } catch (error) {
        console.error('Error al cargar sucursales:', error);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isAdminGeneral, openExpirationPrompt]);

  const loadOrders = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }
        const data = await getOrders(openExpirationPrompt);
        setOrders(data);
      } catch (error) {
        console.error('Error al cargar órdenes:', error);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [openExpirationPrompt],
  );

  useOrderNotifications({
    onNewOrder: (payload) => {
      if (
        !isAdminGeneral &&
        payload.branchId &&
        user?.branchId &&
        payload.branchId !== user.branchId
      ) {
        return;
      }
      void loadOrders(false);
    },
  });

  useFocusEffect(
    useCallback(() => {
      void loadOrders(false);
    }, [loadOrders]),
  );

  const branchFilteredOrders = useMemo(() => {
    if (!isAdminGeneral || selectedBranchId === undefined) {
      return orders;
    }
    return orders.filter((order) => order.branchId === selectedBranchId);
  }, [orders, isAdminGeneral, selectedBranchId]);

  const filteredOrders = useMemo(() => {
    if (selectedFilter === 'TODAS') {
      return branchFilteredOrders;
    }
    return branchFilteredOrders.filter(
      (order) => order.status === selectedFilter,
    );
  }, [branchFilteredOrders, selectedFilter]);

  const handleOpenDetails = (order: Order) => {
    setSelectedOrder(order);
    setModalVisible(true);
  };

  const handleChangeStatus = async (newStatus: OrderStatus) => {
    if (!selectedOrder) return;
    try {
      setUpdating(true);
      await updateOrderStatus(
        selectedOrder.id,
        { status: newStatus },
        openExpirationPrompt,
      );
      setModalVisible(false);
      setSelectedOrder(null);
      await loadOrders(false);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.message || 'No se pudo actualizar el estado de la orden.',
      );
    } finally {
      setUpdating(false);
    }
  };

  const getOrderTypeLabel = (order: Order) =>
    order.type === 'DOMICILIO' ? 'A Domicilio' : 'En Local';

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>OPERACIÓN</Text>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={styles.title}>Órdenes</Text>
        <Text style={styles.subtitle}>
          Seguimiento en tiempo real de pedidos y entregas
        </Text>
      </View>

      {canCreateOrder && (
        <Pressable
          onPress={() => router.push('/orders/CreateOrder' as any)}
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.createButtonPressed,
          ]}
        >
          <View style={styles.createIconBox}>
            <Text style={styles.createIconText}>+</Text>
          </View>
          <Text style={styles.createButtonText}>Nueva Orden</Text>
        </Pressable>
      )}

      {canViewDailyDelivered && (
        <Pressable
          onPress={() => router.push('/orders/DailyDeliveredOrders' as any)}
          style={({ pressed }) => [
            styles.dailyButton,
            pressed && styles.dailyButtonPressed,
          ]}
        >
          <Text style={styles.dailyButtonText}>Entregas del Día</Text>
          <Text style={styles.dailyArrow}>→</Text>
        </Pressable>
      )}

      {isAdminGeneral && (
        <BranchSelectorDropdown
          label="Sucursal"
          branches={branches}
          selectedBranchId={selectedBranchId}
          onSelectBranch={(id) => setSelectedBranchId(id)}
          includeAllOption={true}
          allOptionLabel="Todas las sucursales"
        />
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersContainer}
        style={styles.filtersScroll}
      >
        {STATUS_FILTERS.map((status) => {
          const active = selectedFilter === status;
          const count =
            status === 'TODAS'
              ? branchFilteredOrders.length
              : branchFilteredOrders.filter((o) => o.status === status).length;

          return (
            <Pressable
              key={status}
              onPress={() => setSelectedFilter(status)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {status === 'TODAS' ? 'Todas' : status}
              </Text>
              <View
                style={[
                  styles.filterCountBadge,
                  active && styles.filterCountBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterCountText,
                    active && styles.filterCountTextActive,
                  ]}
                >
                  {count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.accent}
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadOrders(true)}
              colors={[colors.accent]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No hay órdenes registradas.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleOpenDetails(item)}
              style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
              ]}
            >
              <View
                style={[
                  styles.cardTopBar,
                  { backgroundColor: STATUS_COLORS[item.status] || colors.primary },
                ]}
              />
              <View style={styles.cardBody}>
                <View style={styles.cardHeader}>
                  <Text style={styles.orderId}>Orden #{item.id}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          STATUS_COLORS[item.status] || colors.primary,
                      },
                    ]}
                  >
                    <Text style={styles.statusText}>{item.status}</Text>
                  </View>
                </View>

                <View style={styles.typePill}>
                  <Text style={styles.typeTag}>{getOrderTypeLabel(item)}</Text>
                </View>

                {item.branch?.name ? (
                  <Text style={styles.detail}>Sucursal: {item.branch.name}</Text>
                ) : null}

                {item.customerName ? (
                  <Text style={styles.detail}>
                    Cliente: {item.customerName}
                  </Text>
                ) : null}

                <View style={styles.cardFooter}>
                  <Text style={styles.totalLabel}>Total:</Text>
                  <Text style={styles.total}>
                    ${Number(item.total).toFixed(2)}
                  </Text>
                </View>
              </View>
            </Pressable>
          )}
        />
      )}

      <Modal visible={modalVisible} animationType="fade" transparent={true}>
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !updating && setModalVisible(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalTopBar} />
            <View style={styles.modalBody}>
              {selectedOrder && (
                <>
                  <Text style={styles.modalTitle}>
                    Orden #{selectedOrder.id}
                  </Text>

                  <View style={styles.modalInfoBox}>
                    <Text style={styles.modalTextInfo}>
                      Tipo: {getOrderTypeLabel(selectedOrder)}
                    </Text>
                    <Text style={styles.modalTextInfo}>
                      Estado: {selectedOrder.status}
                    </Text>
                    {selectedOrder.branch?.name ? (
                      <Text style={styles.modalTextInfo}>
                        Sucursal: {selectedOrder.branch.name}
                      </Text>
                    ) : null}
                    {selectedOrder.customerName ? (
                      <Text style={styles.modalTextInfo}>
                        Cliente: {selectedOrder.customerName}
                      </Text>
                    ) : null}
                    {selectedOrder.type === 'DOMICILIO' &&
                    selectedOrder.address ? (
                      <Text style={styles.modalTextInfo}>
                        Dirección: {selectedOrder.address}
                      </Text>
                    ) : null}
                  </View>

                  <Text style={styles.productsHeader}>Productos</Text>
                  <ScrollView style={styles.productList}>
                    {selectedOrder.items?.map((item, idx) => (
                      <View key={item.id ?? idx} style={styles.productRow}>
                        <Text style={styles.productName}>
                          {item.quantity}x {item.product?.name || 'Producto'}
                        </Text>
                        <Text style={styles.productPrice}>
                          $
                          {(
                            Number(item.product?.price || 0) * item.quantity
                          ).toFixed(2)}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>

                  <View style={styles.modalTotalBox}>
                    <Text style={styles.modalTotalLabel}>Total:</Text>
                    <Text style={styles.modalTotal}>
                      ${Number(selectedOrder.total).toFixed(2)}
                    </Text>
                  </View>

                  {allowedStatuses.length > 0 && (
                    <View style={styles.statusActionContainer}>
                      <Text style={styles.changeStatusLabel}>
                        Cambiar estado:
                      </Text>
                      <View style={styles.statusButtonsGrid}>
                        {allowedStatuses.map((status) => (
                          <Pressable
                            key={status}
                            disabled={updating || selectedOrder.status === status}
                            onPress={() => handleChangeStatus(status)}
                            style={({ pressed }) => [
                              styles.statusOptionBtn,
                              { backgroundColor: STATUS_COLORS[status] },
                              selectedOrder.status === status && {
                                opacity: 0.45,
                              },
                              pressed && styles.statusOptionBtnPressed,
                            ]}
                          >
                            <Text style={styles.statusOptionText}>
                              {status}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  )}

                  <Pressable
                    disabled={updating}
                    onPress={() => setModalVisible(false)}
                    style={({ pressed }) => [
                      styles.closeModalBtn,
                      pressed && styles.closeModalBtnPressed,
                    ]}
                  >
                    <Text style={styles.closeModalText}>Cerrar</Text>
                  </Pressable>
                </>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}