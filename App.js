import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Dimensions, KeyboardAvoidingView, Platform, SafeAreaView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LineChart } from 'react-native-chart-kit';
import { Ionicons } from '@expo/vector-icons';

// Import the generated data
import historicalData from './assets/data/data.json';

const { width } = Dimensions.get('window');

const ASSETS = [
  { id: 'Gold', label: 'Gold (Gram)', icon: 'apps-outline', suffix: 'g' },
  { id: 'USD', label: 'US Dollar', icon: 'logo-usd', suffix: '$' },
  { id: 'EUR', label: 'Euro', icon: 'logo-euro', suffix: '€' },
  { id: 'BIST100', label: 'BIST 100 Index', icon: 'trending-up', suffix: ' pts' },
];

export default function App() {
  const [amount, setAmount] = useState('1000');
  const [years, setYears] = useState('10');
  const [selectedAsset, setSelectedAsset] = useState('Gold');
  
  const [results, setResults] = useState(null);

  useEffect(() => {
    calculateInvestment();
  }, [amount, years, selectedAsset]);

  const calculateInvestment = () => {
    const numMonths = parseInt(years) * 12;
    const baseAmount = parseFloat(amount);
    
    if (isNaN(numMonths) || isNaN(baseAmount) || numMonths <= 0 || baseAmount <= 0) {
      setResults(null);
      return;
    }

    // data.json contains [{ date, USD, EUR, Gold, BIST100, CPI }] ordered chronologically
    const targetData = historicalData.slice(-numMonths);
    if (targetData.length === 0) return;

    const currentCPI = targetData[targetData.length - 1].CPI;
    const currentAssetPrice = targetData[targetData.length - 1][selectedAsset];
    
    let totalNominalInvested = 0;
    let accumulatedAsset = 0;
    let chartLabels = [];
    let chartValues = [];

    targetData.forEach((monthData, index) => {
      // Calculate how much nominal TRY was needed in `monthData.date` 
      // to have the same purchasing power as `baseAmount` today.
      // Formula: Nominal Amount = Base Amount * (Past CPI / Current CPI)
      const nominalAmount = baseAmount * (monthData.CPI / currentCPI);
      totalNominalInvested += nominalAmount;

      // Buy the asset at that month's price
      const buyPrice = monthData[selectedAsset] || currentAssetPrice; // fallback for missing data
      const amountBought = nominalAmount / buyPrice;
      
      accumulatedAsset += amountBought;

      // For the chart, record the portfolio value every 12 months or at the end
      if (index % 12 === 0 || index === targetData.length - 1) {
        chartLabels.push(monthData.date.substring(0, 4)); // just the year
        chartValues.push(accumulatedAsset * buyPrice); 
      }
    });

    const currentValueTRY = accumulatedAsset * currentAssetPrice;
    const totalPurchasingPowerInvested = baseAmount * targetData.length;

    setResults({
      totalNominalInvested,
      totalPurchasingPowerInvested,
      accumulatedAsset,
      currentValueTRY,
      chartData: {
        labels: chartLabels.filter((_, i) => i % Math.max(1, Math.floor(chartLabels.length / 5)) === 0), // Show max 5-6 labels
        datasets: [{
          data: chartValues
        }]
      }
    });
  };

  const formatCurrency = (val) => {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(val);
  };

  const formatNumber = (val) => {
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
            <Text style={styles.title}>Purchasing Power</Text>
            <Text style={styles.subtitle}>Investment Calculator</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.inputLabel}>Monthly Target Purchasing Power (Today's TL)</Text>
            <View style={styles.inputContainer}>
              <Text style={styles.currencyPrefix}>₺</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="1000"
                placeholderTextColor="#666"
              />
            </View>

            <Text style={styles.inputLabel}>Investment Duration (Years)</Text>
            <View style={styles.sliderContainer}>
              {[1, 5, 10].map(y => (
                <TouchableOpacity 
                  key={y} 
                  style={[styles.yearButton, years === y.toString() && styles.yearButtonActive]}
                  onPress={() => setYears(y.toString())}
                >
                  <Text style={[styles.yearButtonText, years === y.toString() && styles.yearButtonTextActive]}>
                    {y} Yıllık
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Investment Asset</Text>
            <View style={styles.assetGrid}>
              {ASSETS.map(asset => (
                <TouchableOpacity 
                  key={asset.id} 
                  style={[styles.assetButton, selectedAsset === asset.id && styles.assetButtonActive]}
                  onPress={() => setSelectedAsset(asset.id)}
                >
                  <Ionicons 
                    name={asset.icon} 
                    size={20} 
                    color={selectedAsset === asset.id ? '#FFF' : '#A0AEC0'} 
                  />
                  <Text style={[styles.assetButtonText, selectedAsset === asset.id && styles.assetButtonTextActive]}>
                    {asset.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {results && (
            <View style={styles.resultsContainer}>
              <LinearGradient
                colors={['#4facfe', '#00f2fe']}
                start={{x: 0, y: 0}} end={{x: 1, y: 1}}
                style={styles.mainResultCard}
              >
                <Text style={styles.mainResultLabel}>Today's Portfolio Value</Text>
                <Text style={styles.mainResultValue}>{formatCurrency(results.currentValueTRY)}</Text>
                
                <View style={styles.divider} />
                
                <View style={styles.subResultRow}>
                  <View style={styles.subResultCol}>
                    <Text style={styles.subResultLabel}>Total Accumulated</Text>
                    <Text style={styles.subResultValue}>
                      {formatNumber(results.accumulatedAsset)} {ASSETS.find(a => a.id === selectedAsset)?.suffix}
                    </Text>
                  </View>
                  <View style={styles.subResultCol}>
                    <Text style={styles.subResultLabel}>Profit Factor</Text>
                    <Text style={styles.subResultValue}>
                      {((results.currentValueTRY / results.totalNominalInvested) || 0).toFixed(1)}x
                    </Text>
                  </View>
                </View>
              </LinearGradient>

              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statIcon}>💸</Text>
                  <Text style={styles.statLabel}>Total Nominal Paid</Text>
                  <Text style={styles.statValue}>{formatCurrency(results.totalNominalInvested)}</Text>
                  <Text style={styles.statDesc}>(Past actual money spent)</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statIcon}>🛒</Text>
                  <Text style={styles.statLabel}>Total Value Invested</Text>
                  <Text style={styles.statValue}>{formatCurrency(results.totalPurchasingPowerInvested)}</Text>
                  <Text style={styles.statDesc}>(In today's purchasing power)</Text>
                </View>
              </View>

              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Portfolio Growth</Text>
                <LineChart
                  data={results.chartData}
                  width={width - 50} // from react-native
                  height={220}
                  yAxisLabel="₺"
                  yAxisSuffix=""
                  yAxisInterval={1} // optional, defaults to 1
                  chartConfig={{
                    backgroundColor: "#1A202C",
                    backgroundGradientFrom: "#1A202C",
                    backgroundGradientTo: "#2D3748",
                    decimalPlaces: 0, // optional, defaults to 2dp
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
                />
              </View>

            </View>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A', // Deep modern dark background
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
    color: '#38BDF8', // Tailwind light blue
    fontWeight: '600',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#1E293B', // Tailwind slate 800
    borderRadius: 24,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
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
  sliderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  yearButton: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    borderWidth: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  yearButtonActive: {
    backgroundColor: '#0EA5E9',
    borderColor: '#0EA5E9',
  },
  yearButtonText: {
    color: '#94A3B8',
    fontWeight: 'bold',
    fontSize: 15,
  },
  yearButtonTextActive: {
    color: '#FFF',
  },
  assetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  assetButton: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 10,
  },
  assetButtonActive: {
    backgroundColor: '#38BDF8',
    borderColor: '#38BDF8',
  },
  assetButtonText: {
    color: '#94A3B8',
    fontWeight: '600',
    fontSize: 14,
    marginLeft: 8,
  },
  assetButtonTextActive: {
    color: '#FFF',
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
  chartCard: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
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
  }
});
