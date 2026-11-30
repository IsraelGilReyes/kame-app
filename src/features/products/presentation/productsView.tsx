import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BranchSelectorDropdown } from '../../../shared/components/BranchSelectorDropdown';
import { colors } from '../../../shared/theme/colors';
import { useAuth } from '../../auth/presentation/context/AuthContext';
import { BranchOption, Product } from '../domain/entities';
import {
  getBranches,
  getProducts,
} from '../infrastructure/datasources/products-api.datasource';
import { styles } from './productsView.styles';

export function ProductsView() {
  const [products, setProducts] = useState<Product[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<number | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState<boolean>(true);

  const router = useRouter();
  const { user } = useAuth();

  const isAdminGeneral = user?.role === 'ADMIN_GENERAL';
  const canManageProducts = ['ADMIN_GENERAL', 'GERENTE'].includes(
    user?.role || '',
  );

  const branchNameMap = useMemo(() => {
    const map: Record<number, string> = {};
    for (const b of branches) {
      map[b.id] = b.name;
    }
    return map;
  }, [branches]);

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      if (isAdminGeneral) {
        const [productsData, branchesData] = await Promise.all([
          getProducts({ branchId: selectedBranchId }),
          getBranches(),
        ]);
        setProducts(productsData);
        setBranches(branchesData);
      } else {
        const productsData = await getProducts();
        setProducts(productsData);
      }
    } catch (error) {
      console.error('Error al cargar productos:', error);
    } finally {
      setLoading(false);
    }
  }, [isAdminGeneral, selectedBranchId]);

  useFocusEffect(
    useCallback(() => {
      loadProducts();
    }, [loadProducts]),
  );

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>MENÚ</Text>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={styles.title}>Catálogo de Productos</Text>
        <Text style={styles.subtitle}>
          Consulta los productos y precios disponibles
        </Text>
      </View>

      {canManageProducts && (
        <Pressable
          onPress={() => router.push('/products/manageProducts' as any)}
          style={({ pressed }) => [
            styles.manageButton,
            pressed && styles.manageButtonPressed,
          ]}
        >
          <Text style={styles.manageButtonText}>Administrar Productos</Text>
          <Text style={styles.manageArrow}>→</Text>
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
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No hay productos en el catálogo.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const branchLabel =
              item.branch?.name ||
              branchNameMap[item.branchId] ||
              `Sucursal #${item.branchId}`;

            return (
              <View style={styles.card}>
                <View style={styles.cardTopBar} />
                <View style={styles.cardBody}>
                  <View style={styles.cardInfo}>
                    {isAdminGeneral && (
                      <Text style={catalogLocalStyles.branchLabel}>
                        {branchLabel}
                      </Text>
                    )}
                    <Text style={styles.productName}>{item.name}</Text>
                    <View style={styles.pricePill}>
                      <Text style={styles.productPrice}>
                        ${Number(item.price).toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const catalogLocalStyles = StyleSheet.create({
  branchLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondary,
    marginBottom: 2,
  },
});