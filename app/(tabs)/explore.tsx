import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, SafeAreaView, Dimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function KayitlarScreen() {
  const [savedItems, setSavedItems] = useState<any[]>([]);

  const loadSavedItems = async () => {
    try {
      const data = await AsyncStorage.getItem('saved_investments');
      if (data) {
        try {
          const parsed = JSON.parse(data);
          setSavedItems(Array.isArray(parsed) ? parsed : []);
        } catch (parseError) {
          console.error("JSON Parse Error:", parseError);
          // If data is corrupted, clear it to allow new saves
          await AsyncStorage.setItem('saved_investments', '[]');
          setSavedItems([]);
        }
      } else {
        setSavedItems([]);
      }
    } catch (e: any) {
      console.error("Yükleme hatası:", e);
      alert("Kayıtlar yüklenemedi: " + (e?.message || "Bilinmeyen hata"));
    }
  };

  const clearAllData = async () => {
    try {
      await AsyncStorage.removeItem('saved_investments');
      setSavedItems([]);
      alert("Tüm kayıtlar silindi.");
    } catch (e) {
      console.error("Temizleme hatası:", e);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadSavedItems();
    }, [])
  );

  const deleteItem = async (id: string) => {
    try {
      const updated = savedItems.filter(item => item.id !== id);
      setSavedItems(updated);
      await AsyncStorage.setItem('saved_investments', JSON.stringify(updated));
    } catch (e) {
      console.error("Silme hatası:", e);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(val);
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.itemCard}>
      <View style={styles.itemHeader}>
        <View style={styles.assetBadge}>
          <Text style={styles.assetBadgeText}>{item.selectedAsset}</Text>
        </View>
        <TouchableOpacity onPress={() => deleteItem(item.id)}>
          <Ionicons name="trash-outline" size={20} color="#F87171" />
        </TouchableOpacity>
      </View>
      
      <Text style={styles.itemValue}>{formatCurrency(item.finalValue || 0)}</Text>
      
      <View style={styles.itemDetails}>
        <View style={styles.detailRow}>
          <Ionicons name="calendar-outline" size={14} color="#94A3B8" />
          <Text style={styles.detailText}>{item.startYear || 'N/A'} - {item.endYear || 'N/A'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="cash-outline" size={14} color="#94A3B8" />
          <Text style={styles.detailText}>
            {item.investmentMode === 'currency' ? `₺${item.amount || 0}/Ay` : `${item.amount || 0} ${item.assetSuffix || ''}/Ay`}
          </Text>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Kayıtlı Hesaplamalar</Text>
          {savedItems.length > 0 && (
            <TouchableOpacity onPress={clearAllData} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>Tümünü Sil</Text>
            </TouchableOpacity>
          )}
        </View>
        
        {savedItems.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="bookmark-outline" size={60} color="#334155" />
            <Text style={styles.emptyText}>Henüz kayıtlı hesaplama yok.</Text>
            <Text style={styles.emptySubtext}>Hesaplama ekranından favorilerinizi ekleyebilirsiniz.</Text>
          </View>
        ) : (
          <FlatList
            data={savedItems}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  container: {
    flex: 1,
    padding: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    marginTop: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  clearBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 20,
  },
  clearBtnText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 40,
  },
  itemCard: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  assetBadge: {
    backgroundColor: '#38BDF820',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38BDF840',
  },
  assetBadgeText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  itemValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 16,
  },
  itemDetails: {
    flexDirection: 'row',
    gap: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 100,
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 20,
  },
  emptySubtext: {
    color: '#64748B',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  }
});
