import { useMemo, useState } from 'react';
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { colors } from '../theme/colors';

export interface BranchItem {
  id: number;
  name: string;
}

interface BranchSelectorDropdownProps {
  branches: BranchItem[];
  selectedBranchId: number | null | undefined;
  onSelectBranch: (branchId: number | undefined) => void;
  label?: string;
  placeholder?: string;
  includeAllOption?: boolean;
  allOptionLabel?: string;
  errorText?: string;
  disabled?: boolean;
}

export function BranchSelectorDropdown({
  branches,
  selectedBranchId,
  onSelectBranch,
  label = 'Sucursal',
  placeholder = 'Selecciona una sucursal',
  includeAllOption = false,
  allOptionLabel = 'Todas las sucursales',
  errorText,
  disabled = false,
}: BranchSelectorDropdownProps) {
  const [expanded, setExpanded] = useState(false);

  const selectedLabel = useMemo(() => {
    if (includeAllOption && (selectedBranchId === null || selectedBranchId === undefined)) {
      return allOptionLabel;
    }
    if (selectedBranchId === null || selectedBranchId === undefined) {
      return placeholder;
    }
    const found = branches.find((b) => b.id === selectedBranchId);
    return found ? found.name : placeholder;
  }, [
    branches,
    selectedBranchId,
    includeAllOption,
    allOptionLabel,
    placeholder,
  ]);

  const handleSelect = (branchId: number | undefined) => {
    onSelectBranch(branchId);
    setExpanded(false);
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <Pressable
        disabled={disabled}
        onPress={() => setExpanded((prev) => !prev)}
        style={[
          styles.trigger,
          errorText ? styles.triggerError : null,
          disabled && styles.triggerDisabled,
        ]}
      >
        <Text
          style={[
            styles.triggerText,
            selectedBranchId === null && !includeAllOption && styles.placeholderText,
          ]}
        >
          {branches.length === 0 && !includeAllOption
            ? 'No hay sucursales disponibles'
            : selectedLabel}
        </Text>
        <Text style={styles.arrow}>{expanded ? '▲ Ocultar' : '▼ Elegir'}</Text>
      </Pressable>

      {expanded && (branches.length > 0 || includeAllOption) && (
        <View style={styles.listBox}>
          <ScrollView style={styles.scrollList} nestedScrollEnabled={true}>
            {includeAllOption && (
              <Pressable
                onPress={() => handleSelect(undefined)}
                style={[
                  styles.optionRow,
                  (selectedBranchId === null || selectedBranchId === undefined) &&
                    styles.optionRowSelected,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    (selectedBranchId === null || selectedBranchId === undefined) &&
                      styles.optionTextSelected,
                  ]}
                >
                  {allOptionLabel}
                </Text>
                <Text
                  style={[
                    styles.checkText,
                    (selectedBranchId === null || selectedBranchId === undefined) &&
                      styles.optionTextSelected,
                  ]}
                >
                  {selectedBranchId === null || selectedBranchId === undefined
                    ? '✓'
                    : ''}
                </Text>
              </Pressable>
            )}

            {branches.map((branch) => {
              const isSelected = branch.id === selectedBranchId;
              return (
                <Pressable
                  key={branch.id}
                  onPress={() => handleSelect(branch.id)}
                  style={[
                    styles.optionRow,
                    isSelected && styles.optionRowSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionText,
                      isSelected && styles.optionTextSelected,
                    ]}
                  >
                    {branch.name}
                  </Text>
                  <Text
                    style={[
                      styles.checkText,
                      isSelected && styles.optionTextSelected,
                    ]}
                  >
                    {isSelected ? '✓' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  triggerError: {
    borderColor: colors.danger,
  },
  triggerDisabled: {
    opacity: 0.6,
  },
  triggerText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  placeholderText: {
    color: colors.muted,
    fontWeight: '400',
  },
  arrow: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  listBox: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    marginTop: 4,
    overflow: 'hidden',
  },
  scrollList: {
    maxHeight: 160,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  optionRowSelected: {
    backgroundColor: '#EFF6FF',
  },
  optionText: {
    fontSize: 14,
    color: colors.text,
  },
  optionTextSelected: {
    fontWeight: '700',
    color: colors.primary,
  },
  checkText: {
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginTop: 4,
  },
});