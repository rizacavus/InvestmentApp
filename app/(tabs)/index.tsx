import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Dimensions, KeyboardAvoidingView, Platform, SafeAreaView, Modal, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LineChart } from 'react-native-chart-kit';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Import the generated data
import historicalDataRaw from '../../assets/data/data.json';
const historicalData = historicalDataRaw as any[];

const { width } = Dimensions.get('window');
console.log("Historical Data Loaded:", historicalData?.length || 0);

const ASSETS = [
  { id: 'Gold', label: 'Altın (Gram)', icon: 'gold', family: 'MaterialCommunityIcons', suffix: 'g' },
  { id: 'USD', label: 'ABD Doları', icon: 'logo-usd', suffix: '$' },
  { id: 'EUR', label: 'Euro', icon: 'logo-euro', suffix: '€' },
  { id: 'BIST100', label: 'BIST 100 Endeksi', icon: 'trending-up', suffix: ' puan' },
  { id: 'EREGL', label: 'Ereğli Demir Çelik', icon: 'business-outline', suffix: ' lot' },
  { id: 'SISE', label: 'Şişecam', icon: 'cube-outline', suffix: ' lot' },
  { id: 'THYAO', label: 'Türk Hava Yolları', icon: 'airplane-outline', suffix: ' lot' },
  { id: 'KCHOL', label: 'Koç Holding', icon: 'briefcase-outline', suffix: ' lot' },
];

export default function App() {
  const [amount, setAmount] = useState('5000');
  const [startYear, setStartYear] = useState(2010);
  const [endYear, setEndYear] = useState(2026);
  const [selectedAsset, setSelectedAsset] = useState('Gold');
  const [investmentMode, setInvestmentMode] = useState<'currency' | 'quantity'>('currency');

  const [results, setResults] = useState<any>(null);
  const [isAssetPickerVisible, setIsAssetPickerVisible] = useState(false);
  const [errorModal, setErrorModal] = useState<{ visible: boolean, title: string, message: string, type: 'error' | 'success' }>({
    visible: false, title: '', message: '', type: 'error'
  });

  useEffect(() => {
    // Basic validation before calculating
    if (amount === '0' || !amount) {
      showStatus("Hata", "Yatırım tutarı 0 olamaz.", 'error');
      setResults(null);
      return;
    }

    calculateInvestment();
  }, [amount, startYear, endYear, selectedAsset, investmentMode]);

  const showStatus = (title: string, message: string, type: 'error' | 'success' = 'error') => {
    setErrorModal({ visible: true, title, message, type });
  };

  const calculateInvestment = () => {
    const baseVal = parseFloat(amount);
    const startY = startYear;
    const endY = endYear;

    if (isNaN(baseVal) || baseVal <= 0 || startY > endY) {
      setResults(null);
      return;
    }

    // Filter data to only include months between startYear and endYear (inclusive)
    const targetData = historicalData.filter(d => {
      const year = parseInt(d.date.substring(0, 4));
      return year >= startY && year <= endY;
    });

    if (targetData.length === 0) {
      setResults(null);
      return;
    }

    const firstMonth = targetData[0];
    const assetAtStart = firstMonth[selectedAsset];

    if (!assetAtStart || assetAtStart <= 0) {
      showStatus("Veri Eksik", `Seçilen ${selectedAsset} varlığı ${startY} yılında henüz mevcut değil veya verisi 0. Lütfen daha geç bir başlangıç yılı seçin.`, 'error');
      setResults(null);
      return;
    }

    const currentCPI = targetData[targetData.length - 1].CPI;
    const currentAssetPrice = targetData[targetData.length - 1][selectedAsset];

    let totalNominalInvested = 0;
    let accumulatedAsset = 0;
    let chartLabels: string[] = [];
    let chartValues: number[] = [];

    targetData.forEach((monthData: any, index: number) => {
      let nominalAmount = 0;
      let amountBought = 0;

      if (investmentMode === 'currency') {
        // Mode 1: Invest X TL (today's money) adjusted for inflation
        nominalAmount = baseVal * (monthData.CPI / currentCPI);
        const buyPrice = monthData[selectedAsset] || currentAssetPrice;
        amountBought = nominalAmount / buyPrice;
      } else {
        // Mode 2: Buy X units of asset every month
        amountBought = baseVal;
        const buyPrice = monthData[selectedAsset] || currentAssetPrice;
        nominalAmount = amountBought * buyPrice;
      }

      totalNominalInvested += nominalAmount;
      accumulatedAsset += amountBought;

      if (index % 12 === 0 || index === targetData.length - 1) {
        chartLabels.push(monthData.date.substring(0, 4));
        chartValues.push(accumulatedAsset * (monthData[selectedAsset] || currentAssetPrice));
      }
    });

    const currentValueTRY = accumulatedAsset * currentAssetPrice;

    // In quantity mode, "purchasing power invested" is what it would cost to buy those units today
    const totalPurchasingPowerInvested = investmentMode === 'currency'
      ? baseVal * targetData.length
      : (baseVal * targetData.length) * currentAssetPrice;

    setResults({
      totalNominalInvested,
      totalPurchasingPowerInvested,
      accumulatedAsset,
      currentValueTRY,
      chartData: {
        labels: chartLabels.filter((_, i) => i % Math.max(1, Math.floor(chartLabels.length / 5)) === 0),
        datasets: [{
          data: chartValues
        }]
      }
    });
  };

  const saveCalculation = async () => {
    if (!results) {
      alert("Kaydetmek için önce geçerli bir hesaplama yapmalısınız.");
      return;
    }
    try {
      const existing = await AsyncStorage.getItem('saved_investments');
      let savedList = [];
      if (existing) {
        try {
          savedList = JSON.parse(existing);
          if (!Array.isArray(savedList)) savedList = [];
        } catch (e) {
          console.error("JSON Parse Error:", e);
          savedList = [];
        }
      }
      
      const newEntry = {
        id: Date.now().toString(),
        amount,
        startYear,
        endYear,
        selectedAsset,
        investmentMode,
        timestamp: new Date().toISOString(),
        finalValue: results.currentValueTRY,
        assetSuffix: ASSETS.find(a => a.id === selectedAsset)?.suffix
      };

      await AsyncStorage.setItem('saved_investments', JSON.stringify([newEntry, ...savedList]));
      showStatus("Başarılı", "Hesaplama başarıyla kaydedildi.", 'success');
    } catch (e: any) {
      console.error("Save Error:", e);
      // Fallback alert for visibility if modal fails
      alert("Hata: " + (e?.message || "Bilinmeyen hata"));
      showStatus("Hata", "Kaydedilirken bir hata oluştu.", 'error');
    }
  };

  const formatCurrency = (val: any) => {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(val);
  };

  const formatNumber = (val: any) => {
    return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(val);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>

          <View style={styles.header}>
            <Text style={styles.title}>Yatırım Hesaplayıcı</Text>
            <Text style={styles.subtitle}>Satın Alma Gücü</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.modeToggle}>
              <TouchableOpacity
                style={[styles.modeButton, investmentMode === 'currency' && styles.modeButtonActive]}
                onPress={() => { setInvestmentMode('currency'); setAmount('1000'); }}
              >
                <Text style={[styles.modeButtonText, investmentMode === 'currency' && styles.modeButtonTextActive]}>₺ Bazlı (Enflasyon)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeButton, investmentMode === 'quantity' && styles.modeButtonActive]}
                onPress={() => { setInvestmentMode('quantity'); setAmount('1'); }}
              >
                <Text style={[styles.modeButtonText, investmentMode === 'quantity' && styles.modeButtonTextActive]}>Adet Bazlı</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>
              {investmentMode === 'currency' ? "Aylık Yatırım (Bugünün ₺ Değeri)" : `Aylık Alınacak ${selectedAsset} Miktarı`}
            </Text>
            <View style={styles.inputContainer}>
              <Text style={styles.currencyPrefix}>{investmentMode === 'currency' ? '₺' : '#'}</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder={investmentMode === 'currency' ? "1000" : "1"}
                placeholderTextColor="#666"
              />
            </View>

            <View style={{ marginTop: 20 }}>
              <View style={styles.sliderHeader}>
                <Text style={styles.inputLabel}>Başlangıç Yılı</Text>
                <Text style={styles.sliderValue}>{startYear}</Text>
              </View>
              <Slider
                style={{ width: '100%', height: 60 }}
                minimumValue={1990}
                maximumValue={2026}
                step={1}
                value={startYear}
                onValueChange={setStartYear}
                minimumTrackTintColor="#38BDF8"
                maximumTrackTintColor="#334155"
                thumbTintColor="#38BDF8"
                tapToSeek={true}
              />

              <View style={[styles.sliderHeader, { marginTop: 10 }]}>
                <Text style={styles.inputLabel}>Bitiş Yılı</Text>
                <Text style={styles.sliderValue}>{endYear}</Text>
              </View>
              <Slider
                style={{ width: '100%', height: 60 }}
                minimumValue={1990}
                maximumValue={2026}
                step={1}
                value={endYear}
                onValueChange={setEndYear}
                minimumTrackTintColor="#38BDF8"
                maximumTrackTintColor="#334155"
                thumbTintColor="#38BDF8"
                tapToSeek={true}
              />
            </View>



            <Text style={styles.inputLabel}>Yatırım Aracı</Text>
            <TouchableOpacity 
              style={styles.pickerTrigger}
              onPress={() => setIsAssetPickerVisible(true)}
            >
              <View style={styles.pickerTriggerContent}>
                {(() => {
                  const asset = ASSETS.find(a => a.id === selectedAsset);
                  if (asset?.family === 'MaterialCommunityIcons') {
                    return <MaterialCommunityIcons name={asset.icon as any} size={24} color="#38BDF8" />;
                  }
                  return <Ionicons name={asset?.icon as any} size={24} color="#38BDF8" />;
                })()}
                <Text style={styles.pickerTriggerText}>
                  {ASSETS.find(a => a.id === selectedAsset)?.label}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {results && (
            <View style={styles.resultsContainer}>
              <LinearGradient
                colors={['#4facfe', '#00f2fe']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={styles.mainResultCard}
              >
                <Text style={styles.mainResultLabel}>Bugünkü Portföy Değeri</Text>
                <Text style={styles.mainResultValue}>{formatCurrency(results.currentValueTRY)}</Text>

                <View style={styles.divider} />

                <View style={styles.subResultRow}>
                  <View style={styles.subResultCol}>
                    <Text style={styles.subResultLabel}>Toplam Biriken</Text>
                    <Text style={styles.subResultValue}>
                      {formatNumber(results.accumulatedAsset)} {ASSETS.find(a => a.id === selectedAsset)?.suffix}
                    </Text>
                  </View>
                  <View style={styles.subResultCol}>
                    <Text style={styles.subResultLabel}>Kar Çarpanı</Text>
                    <Text style={styles.subResultValue}>
                      {((results.currentValueTRY / results.totalNominalInvested) || 0).toFixed(1)}x
                    </Text>
                  </View>
                </View>
              </LinearGradient>

              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statIcon}>💸</Text>
                  <Text style={styles.statLabel}>Toplam Cebinden Çıkan</Text>
                  <Text style={styles.statValue}>{formatCurrency(results.totalNominalInvested)}</Text>
                  <Text style={styles.statDesc}>(Geçmişte harcanan asıl para)</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statIcon}>🛒</Text>
                  <Text style={styles.statLabel}>Yatırılan Toplam Değer</Text>
                  <Text style={styles.statValue}>{formatCurrency(results.totalPurchasingPowerInvested)}</Text>
                  <Text style={styles.statDesc}>(Bugünkü satın alma gücüyle)</Text>
                </View>
              </View>

              <TouchableOpacity 
                style={styles.saveButton}
                onPress={saveCalculation}
              >
                <LinearGradient
                  colors={['#10B981', '#059669']}
                  start={{x: 0, y: 0}} end={{x: 1, y: 1}}
                  style={styles.saveButtonGradient}
                >
                  <Ionicons name="bookmark" size={20} color="#FFF" style={{marginRight: 8}} />
                  <Text style={styles.saveButtonText}>Hesaplamayı Kaydet</Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.chartCard} onLayout={() => { }}>
                <Text style={styles.chartTitle}>Portföy Büyümesi</Text>
                <LineChart
                  data={results.chartData}
                  width={Platform.OS === 'web' ? 800 : width - 50}
                  height={220}
                  yAxisLabel="₺"
                  yAxisSuffix=""
                  yAxisInterval={1}
                  chartConfig={{
                    backgroundColor: "#1A202C",
                    backgroundGradientFrom: "#1A202C",
                    backgroundGradientTo: "#2D3748",
                    decimalPlaces: 0,
                    color: (opacity = 1) => `rgba(79, 172, 254, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                    style: {
                      borderRadius: 16
                    },
                    propsForDots: {
                      r: "4",
                      strokeWidth: "2",
                      stroke: "#00f2fe"
                    }
                  }}
                  bezier
                  style={{
                    marginVertical: 8,
                    borderRadius: 16
                  }}
                  formatYLabel={(val) => {
                    const num = parseFloat(val);
                    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
                    if (num >= 1000) return (num / 1000).toFixed(0) + 'k';
                    return val;
                  }}
                />
              </View>

            </View>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>

        <Modal
          animationType="fade"
          transparent={true}
          visible={errorModal.visible}
          onRequestClose={() => setErrorModal({ ...errorModal, visible: false })}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Ionicons 
                  name={errorModal.type === 'error' ? "warning" : "checkmark-circle"} 
                  size={40} 
                  color={errorModal.type === 'error' ? "#F87171" : "#10B981"} 
                />
                <Text style={styles.modalTitle}>{errorModal.title}</Text>
              </View>
              <Text style={styles.modalMessage}>{errorModal.message}</Text>
              <Pressable 
                style={[styles.modalButton, errorModal.type === 'success' && { backgroundColor: '#10B981' }]}
                onPress={() => setErrorModal({ ...errorModal, visible: false })}
              >
                <Text style={styles.modalButtonText}>Anladım</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <Modal
          animationType="slide"
          transparent={true}
          visible={isAssetPickerVisible}
          onRequestClose={() => setIsAssetPickerVisible(false)}
        >
          <View style={styles.pickerModalOverlay}>
            <View style={styles.pickerModalContent}>
              <View style={styles.pickerModalHeader}>
                <Text style={styles.pickerModalTitle}>Yatırım Aracı Seçin</Text>
                <TouchableOpacity onPress={() => setIsAssetPickerVisible(false)}>
                  <Ionicons name="close" size={28} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.pickerList}>
                {ASSETS.map((asset) => (
                  <TouchableOpacity
                    key={asset.id}
                    style={[
                      styles.pickerItem,
                      selectedAsset === asset.id && styles.pickerItemActive
                    ]}
                    onPress={() => {
                      setSelectedAsset(asset.id);
                      setIsAssetPickerVisible(false);
                    }}
                  >
                    <View style={styles.pickerItemLeft}>
                      <View style={[
                        styles.pickerIconBg,
                        selectedAsset === asset.id && styles.pickerIconBgActive
                      ]}>
                        {asset.family === 'MaterialCommunityIcons' ? (
                          <MaterialCommunityIcons 
                            name={asset.icon as any} 
                            size={22} 
                            color={selectedAsset === asset.id ? '#FFF' : '#38BDF8'} 
                          />
                        ) : (
                          <Ionicons 
                            name={asset.icon as any} 
                            size={22} 
                            color={selectedAsset === asset.id ? '#FFF' : '#38BDF8'} 
                          />
                        )}
                      </View>
                      <Text style={[
                        styles.pickerItemText,
                        selectedAsset === asset.id && styles.pickerItemTextActive
                      ]}>
                        {asset.label}
                      </Text>
                    </View>
                    {selectedAsset === asset.id && (
                      <Ionicons name="checkmark-circle" size={24} color="#38BDF8" />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

      </KeyboardAvoidingView>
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
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    marginTop: 20,
    marginBottom: 30,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 18,
    color: '#38BDF8',
    fontWeight: '600',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 4,
    marginBottom: 10,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 12,
  },
  modeButtonActive: {
    backgroundColor: '#38BDF8',
  },
  modeButtonText: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 13,
  },
  modeButtonTextActive: {
    color: '#FFF',
  },
  inputLabel: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sliderValue: {
    color: '#38BDF8',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 16,
    height: 60,
  },
  currencyPrefix: {
    color: '#38BDF8',
    fontSize: 24,
    fontWeight: 'bold',
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: '#FFF',
    fontSize: 24,
    fontWeight: 'bold',
  },
  pickerContainer: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
    height: 60,
    justifyContent: 'center',
    marginTop: 8,
  },
  picker: {
    color: '#FFF',
    width: '100%',
  },
  resultsContainer: {
    marginTop: 10,
  },
  mainResultCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 8,
  },
  mainResultLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  mainResultValue: {
    color: '#FFF',
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: -1,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 20,
  },
  subResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  subResultCol: {
    flex: 1,
  },
  subResultLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 4,
  },
  subResultValue: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 20,
    alignItems: 'flex-start',
  },
  statIcon: {
    fontSize: 24,
    marginBottom: 12,
  },
  statLabel: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  statValue: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  statDesc: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 16,
  },
  saveButton: {
    marginBottom: 24,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  saveButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  chartCard: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    overflow: 'hidden'
  },
  pickerTrigger: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 60,
    marginTop: 8,
  },
  pickerTriggerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pickerTriggerText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    justifyContent: 'flex-end',
  },
  pickerModalContent: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    maxHeight: '80%',
  },
  pickerModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    marginBottom: 10,
  },
  pickerModalTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800',
  },
  pickerList: {
    marginTop: 10,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginBottom: 8,
  },
  pickerItemActive: {
    backgroundColor: '#38BDF815',
  },
  pickerItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  pickerIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerIconBgActive: {
    backgroundColor: '#38BDF8',
  },
  pickerItemText: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: '600',
  },
  pickerItemTextActive: {
    color: '#FFF',
  },
  chartTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  bottomSpacer: {
    height: 60,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#1E293B',
    borderRadius: 32,
    padding: 30,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 30,
    elevation: 20,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 10,
  },
  modalMessage: {
    color: '#94A3B8',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  modalButton: {
    backgroundColor: '#38BDF8',
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 18,
    width: '100%',
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  }
});
