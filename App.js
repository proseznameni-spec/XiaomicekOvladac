// App.js
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import PrihlaseniScreen from './src/screens/PrihlaseniScreen';
import OvladaniScreen from './src/screens/OvladaniScreen';
import {
  nactiNastaveniZamku,
  nactiRelaci,
  odhlasitSe,
} from './src/services/xiaomiAuth';
import { inicializujNotifikace } from './src/services/hlasNotifikace';

export default function App() {
  const [relace, setRelace] = useState(null);
  const [nacitaSe, setNacitaSe] = useState(true);
  const [jeZamceno, setJeZamceno] = useState(false);
  const [nastaveniZamku, setNastaveniZamku] = useState({
    zapnuto: false,
    pin: '',
    biometrie: true,
  });
  const [zadanyPin, setZadanyPin] = useState('');

  const overitBiometrii = async () => {
    try {
      const maHardware = await LocalAuthentication.hasHardwareAsync();
      const maZaznam = await LocalAuthentication.isEnrolledAsync();
      if (!maHardware || !maZaznam) return;

      const vysledek = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Odemknout aplikaci Xiaomíček',
        fallbackLabel: 'Zadat PIN',
        cancelLabel: 'Zrušit',
      });
      if (vysledek.success) {
        setJeZamceno(false);
        setZadanyPin('');
      }
    } catch {
      // Uživatel může zadat PIN ručně
    }
  };

  useEffect(() => {
    async function start() {
      try {
        await inicializujNotifikace();
      } catch {
        // V Expo Go (SDK 53+) nejsou notifikační kanály podporovány, ve výsledném APK poběží normálně
      }
      const ulozenaRelace = await nactiRelaci();
      const zamek = await nactiNastaveniZamku();
      setNastaveniZamku(zamek);

      if (ulozenaRelace) {
        if (ulozenaRelace.deaktivovano) {
          await odhlasitSe();
          setRelace(null);
        } else {
          setRelace(ulozenaRelace);
          if (zamek?.zapnuto && zamek?.pin) {
            setJeZamceno(true);
            if (zamek.biometrie) {
              setTimeout(() => overitBiometrii(), 350);
            }
          }
        }
      }
      setNacitaSe(false);
    }
    start();
  }, []);

  const zkontrolovatPin = () => {
    if (zadanyPin.trim() === String(nastaveniZamku.pin)) {
      setJeZamceno(false);
      setZadanyPin('');
    } else {
      Alert.alert('Nesprávný PIN', 'Zadejte prosím správný 4místný bezpečnostní PIN.');
      setZadanyPin('');
    }
  };

  if (nacitaSe) {
    return (
      <SafeAreaProvider>
        <View style={styles.stredKontejner}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      </SafeAreaProvider>
    );
  }

  if (relace && jeZamceno) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.zamekObrazovka}>
          <View style={styles.zamekKarta}>
            <Text style={{ fontSize: 42, marginBottom: 10 }}>🔒</Text>
            <Text style={styles.zamekNadpis}>Xiaomíček je uzamčen</Text>
            <Text style={styles.zamekPopis}>
              Pro ochranu ovládání vysavačů ověřte totožnost otiskem prstu nebo zadejte svůj PIN:
            </Text>

            <TextInput
              style={styles.pinVstup}
              placeholder="••••"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              value={zadanyPin}
              onChangeText={setZadanyPin}
            />

            <TouchableOpacity style={styles.odemknoutBtn} onPress={zkontrolovatPin}>
              <Text style={styles.odemknoutText}>Odemknout PINem</Text>
            </TouchableOpacity>

            {nastaveniZamku.biometrie && (
              <TouchableOpacity style={styles.bioBtn} onPress={overitBiometrii}>
                <Text style={styles.bioText}>👆 Použít otisk prstu / obličej</Text>
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      {relace ? (
        <OvladaniScreen
          relace={relace}
          onAktualizovatRelaci={setRelace}
          onOdhlasit={() => setRelace(null)}
        />
      ) : (
        <PrihlaseniScreen onPrihlaseno={setRelace} />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  stredKontejner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F6FA',
  },
  zamekObrazovka: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    padding: 24,
  },
  zamekKarta: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
  },
  zamekNadpis: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 6 },
  zamekPopis: {
    fontSize: 14,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  pinVstup: {
    width: '70%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingVertical: 12,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 8,
    marginBottom: 14,
    color: '#0F172A',
  },
  odemknoutBtn: {
    width: '100%',
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  odemknoutText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  bioBtn: {
    width: '100%',
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 10,
  },
  bioText: { color: '#1D4ED8', fontSize: 14.5, fontWeight: '700' },
});