import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const Topbar = ({ targetCoords, onSearch }) => {
  const hasTarget = Boolean(targetCoords);
  const [activeTab, setActiveTab] = useState('coordinates');
  const [query, setQuery] = useState('');

  const handleSearch = () => {
    const trimmedQuery = query.trim();
    if (trimmedQuery) {
      onSearch(trimmedQuery);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'coordinates' }}
          onPress={() => setActiveTab('coordinates')}
          style={[styles.tab, activeTab === 'coordinates' && styles.tabActive]}
        >
          <Text style={[styles.tabText, activeTab === 'coordinates' && styles.tabTextActive]}>
            KOORDINAATIT
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'search' }}
          onPress={() => setActiveTab('search')}
          style={[styles.tab, activeTab === 'search' && styles.tabActive]}
        >
          <Text style={[styles.tabText, activeTab === 'search' && styles.tabTextActive]}>HAE</Text>
        </Pressable>
      </View>

      {activeTab === 'coordinates' ? (
        <View style={styles.contentRow}>
          <View>
            <Text style={styles.title}>PUDOTUSKOHDE</Text>
            <Text style={hasTarget ? styles.coordinates : styles.hint}>
              {hasTarget
                ? `${targetCoords.lat.toFixed(4)}, ${targetCoords.lng.toFixed(4)}`
                : 'Napauta karttaa valitaksesi pudotuspaikan'}
            </Text>
          </View>
          <View style={[styles.status, hasTarget ? styles.statusReady : styles.statusWaiting]}>
            <Text style={styles.statusText}>{hasTarget ? 'VALITTU' : 'ODOTTAA'}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.searchRow}>
          <TextInput
            accessibilityLabel="Hae paikkaa"
            autoCapitalize="words"
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            placeholder="Hae paikkaa"
            placeholderTextColor="#94a3b8"
            returnKeyType="search"
            style={styles.searchInput}
            value={query}
          />
          <Pressable accessibilityRole="button" onPress={handleSearch} style={styles.searchButton}>
            <Text style={styles.searchButtonText}>HAE</Text>
          </Pressable>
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
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    paddingTop: 48,
    paddingBottom: 10,
    paddingHorizontal: 20,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  tab: {
    paddingBottom: 9,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#38bdf8',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  tabTextActive: {
    color: '#f8fafc',
  },
  contentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
  },
  title: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  status: {
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 7,
  },
  statusReady: {
    backgroundColor: '#166534',
  },
  statusWaiting: {
    backgroundColor: '#475569',
  },
  statusText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  coordinates: {
    color: '#38bdf8',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 6,
  },
  hint: {
    color: '#cbd5e1',
    fontSize: 13,
    marginTop: 6,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 10,
  },
  searchInput: {
    flex: 1,
    height: 40,
    backgroundColor: '#1e293b',
    borderRadius: 6,
    color: '#f8fafc',
    fontSize: 15,
    paddingHorizontal: 12,
  },
  searchButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284c7',
    borderRadius: 6,
    paddingHorizontal: 14,
  },
  searchButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

export default Topbar;