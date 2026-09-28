import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from './Theme';

const Topbar = ({ targetCoords, onSearch, onClear }) => {
  const hasTarget = Boolean(targetCoords);
  const [activeTab, setActiveTab] = useState('coordinates');
  const [query, setQuery] = useState('');

  const handleSearch = () => {
    const trimmedQuery = query.trim();
    if (trimmedQuery) {
      onSearch(trimmedQuery);
    }
  };

  const handleClear = () => {
    setQuery('');
    onClear?.();
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'coordinates' }}
          onPress={() => setActiveTab('coordinates')}
          style={({ pressed }) => [
            styles.tab,
            activeTab === 'coordinates' && styles.tabActive,
            pressed && styles.tabPressed,
          ]}
        >
          <Ionicons
            name="locate"
            size={14}
            color={activeTab === 'coordinates' ? colors.accent : colors.textMuted}
            style={styles.tabIcon}
          />
          <Text style={[styles.tabText, activeTab === 'coordinates' && styles.tabTextActive]}>
            KOORDINAATIT
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'search' }}
          onPress={() => setActiveTab('search')}
          style={({ pressed }) => [
            styles.tab,
            activeTab === 'search' && styles.tabActive,
            pressed && styles.tabPressed,
          ]}
        >
          <Ionicons
            name="search"
            size={14}
            color={activeTab === 'search' ? colors.accent : colors.textMuted}
            style={styles.tabIcon}
          />
          <Text style={[styles.tabText, activeTab === 'search' && styles.tabTextActive]}>HAE</Text>
        </Pressable>
      </View>

      {activeTab === 'coordinates' ? (
        <View style={styles.contentRow}>
          <View>
            <Text style={styles.title}>PUDOTUSKOHDE</Text>
            <Text style={hasTarget ? styles.coordinates : styles.hint}>
              {hasTarget
                ? `${targetCoords.lat.toFixed(5)}, ${targetCoords.lng.toFixed(5)}`
                : 'Napauta karttaa valitaksesi pudotuspaikan'}
            </Text>
          </View>
          <View style={[styles.status, hasTarget ? styles.statusReady : styles.statusWaiting]}>
            <View style={[styles.statusDot, { backgroundColor: hasTarget ? colors.accent : colors.textMuted }]} />
            <Text style={styles.statusText}>{hasTarget ? 'VALITTU' : 'ODOTTAA'}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.searchRow}>
          <View style={styles.searchInputWrapper}>
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              accessibilityLabel="Hae paikkaa"
              autoCapitalize="words"
              onChangeText={setQuery}
              onSubmitEditing={handleSearch}
              placeholder="Hae paikkaa"
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              style={styles.searchInput}
              value={query}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={handleClear} style={styles.clearBtn}>
                <Ionicons name="close-outline" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingTop: 48,
    paddingBottom: spacing.sm + 2,
    paddingHorizontal: spacing.xl - 4,
    ...shadow.sm,
  },
  tabRow: {
    flexDirection: 'row',
    gap: spacing.xl - 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 9,
    opacity: 0.85,
  },
  tabIcon: {
    marginRight: 6,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.accent,
    opacity: 1,
  },
  tabPressed: {
    opacity: 0.6,
  },
  tabText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  tabTextActive: {
    color: colors.textPrimary,
  },
  contentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
  },
  title: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.sm + 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  statusReady: {
    backgroundColor: 'rgba(250, 204, 21, 0.12)',
    borderColor: colors.accent,
  },
  statusWaiting: {
    backgroundColor: 'rgba(168, 176, 160, 0.08)',
    borderColor: colors.border,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  coordinates: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 6,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 6,
  },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md - 2,
  },
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    gap: spacing.xs + 2,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    color: colors.textPrimary,
    fontSize: 14,
  },
  searchButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md + 2,
    ...shadow.sm,
  },
  searchButtonPressed: {
    opacity: 0.8,
  },
  searchButtonText: {
    color: '#14231d',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  clearText: {
    color: '#14231d',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  clearBtn: {
    padding: 4,
  },
});

export default Topbar;