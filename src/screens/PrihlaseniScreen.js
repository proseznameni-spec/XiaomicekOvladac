// src/screens/PrihlaseniScreen.js
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { WebView } from 'react-native-webview';
import {
  dokoncitPrihlaseniPo2FA,
  prihlasitSeUctemXiaomi,
  rozbalitKodSpravce,
  ulozRelaci,
} from '../services/xiaomiAuth';
import { nactiSeznamVysavacuZCloudu } from '../services/xiaomiCloud';

const CTENI_COOKIES_JS = `
  (function() {
    try {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        url: window.location.href,
        cookies: document.cookie,
        bodyText: (document.body && document.body.innerText || '').trim()
      }));
    } catch (e) {}
  })();
  true;
`;

export default function PrihlaseniScreen({ onPrihlaseno }) {
  const [uzivatel, setUzivatel] = useState('');
  const [heslo, setHeslo] = useState('');
  const [zobrazitHeslo, setZobrazitHeslo] = useState(false);
  const [nacitaSe, setNacitaSe] = useState(false);

  const [captchaData, setCaptchaData] = useState(null);
  const [captchaKod, setCaptchaKod] = useState('');

  const [overeni2FaUrl, setOvereni2FaUrl] = useState(null);
  const webViewRef = useRef(null);
  const zpracovava2FaRef = useRef(false);

  // Skener QR a ruční zadání aktivačního kódu z WhatsAppu
  const [skenerOtevren, setSkenerOtevren] = useState(false);
  const [qrNaskenovano, setQrNaskenovano] = useState(false);
  const [opravneniKamery, pozadejOKameru] = useCameraPermissions();

  const [modalKod, setModalKod] = useState(false);
  const [vlozenyKod, setVlozenyKod] = useState('');
  const [hesloKeKodu, setHesloKeKodu] = useState('');

  const [infoOtevreno, setInfoOtevreno] = useState(false);

  const dokoncitPrihlaseniDoAplikace = async (prihlaseniObjekt) => {
    const vysavace = await nactiSeznamVysavacuZCloudu(prihlaseniObjekt);
    if (vysavace.length === 0) {
      setNacitaSe(false);
      Alert.alert(
        'Žádný vysavač nenalezen',
        'Na tomto účtu Xiaomi nebyl nalezen žádný robotický vysavač. Zkontrolujte, zda je vysavač přidaný v aplikaci Xiaomi Home.'
      );
      return;
    }

    const kompletniRelace = {
      ...prihlaseniObjekt,
      vysavace,
      rutiny: [],
      nastaveniHlasu: { zapnuto: true, hlasitost: 1.0, opakovani: 1 },
    };

    await ulozRelaci(kompletniRelace);
    setNacitaSe(false);
    onPrihlaseno(kompletniRelace);
  };

  const zpracujPrihlaseniUctem = async () => {
    if (!uzivatel.trim() || !heslo) {
      Alert.alert('Chybějící údaje', 'Zadejte prosím e-mail (nebo ID účtu Xiaomi) a heslo.');
      return;
    }

    setNacitaSe(true);
    try {
      const captchaParam = captchaData ? { kod: captchaKod, ick: captchaData.ick } : null;
      const vysledek = await prihlasitSeUctemXiaomi(uzivatel, heslo, 'de', captchaParam);

      if (vysledek.stav === 'VYJADUJE_CAPTCHA') {
        setCaptchaData({ url: vysledek.captchaUrl, ick: vysledek.ick });
        setCaptchaKod('');
        setNacitaSe(false);
        return;
      }

      if (vysledek.stav === 'VYJADUJE_2FA') {
        setNacitaSe(false);
        zpracovava2FaRef.current = false;
        setOvereni2FaUrl(vysledek.overovaciUrl);
        return;
      }

      if (vysledek.stav === 'USPECH') {
        await dokoncitPrihlaseniDoAplikace(vysledek.prihlaseni);
      }
    } catch (chyba) {
      setNacitaSe(false);
      Alert.alert('Přihlášení se nezdařilo', chyba.message || 'Zkuste to prosím znovu.');
    }
  };

  // Automatické zachycení dokončeného 2FA ověření (včetně stavu 'ok' na sts.api.io.mi.com)
  const poZpraveZWebView = async (udalost) => {
    if (zpracovava2FaRef.current) return;
    try {
      const data = JSON.parse(udalost.nativeEvent.data);
      const cookies = data.cookies || '';
      const url = data.url || '';
      const bodyText = data.bodyText || '';

      if (cookies.includes('passToken=') && cookies.includes('userId=')) {
        zpracovava2FaRef.current = true;
        setOvereni2FaUrl(null);
        setNacitaSe(true);

        const prihlaseni = await dokoncitPrihlaseniPo2FA(cookies, 'de');
        await dokoncitPrihlaseniDoAplikace(prihlaseni);
        return;
      }

      // Server Xiaomi potvrdil ověření odpovědí 'ok' -> zavřeme okno a automaticky dokončíme login
      if (url.includes('sts.api.io.mi.com/sts') && bodyText.toLowerCase() === 'ok') {
        zpracovava2FaRef.current = true;
        setOvereni2FaUrl(null);
        setNacitaSe(true);
        setTimeout(() => {
          zpracujPrihlaseniUctem();
        }, 1200);
      }
    } catch (chyba) {
      zpracovava2FaRef.current = false;
      setNacitaSe(false);
      Alert.alert('Ověření se nezdařilo', chyba.message || 'Zkuste ověření opakovat.');
    }
  };

  const spustitQrSkener = async () => {
    if (!opravneniKamery?.granted) {
      const vysledek = await pozadejOKameru();
      if (!vysledek.granted) {
        Alert.alert(
          'Přístup ke kameře',
          'Pro naskenování QR kódu je potřeba povolit přístup ke kameře v nastavení telefonu.'
        );
        return;
      }
    }
    setQrNaskenovano(false);
    setSkenerOtevren(true);
  };

  const aktivovatZBalicku = async (surovyKod, hesloKlic) => {
    setNacitaSe(true);
    try {
      const vysledek = rozbalitKodSpravce(surovyKod, hesloKlic);
      if (vysledek.akce !== 'AKTIVACE') {
        setNacitaSe(false);
        Alert.alert(
          'Neplatný aktivační kód',
          'Tento kód slouží pouze pro úpravu nebo deaktivaci již přihlášeného účtu.'
        );
        return;
      }

      const kompletniRelace = {
        ...vysledek.relace,
        nastaveniHlasu: { zapnuto: true, hlasitost: 1.0, opakovani: 1 },
      };

      await ulozRelaci(kompletniRelace);
      setNacitaSe(false);
      setModalKod(false);
      onPrihlaseno(kompletniRelace);
    } catch (chyba) {
      setNacitaSe(false);
      if (chyba.message.includes('přístupové heslo')) {
        setVlozenyKod(surovyKod);
        setModalKod(true);
      }
      Alert.alert('Ověření přístupu', chyba.message);
    }
  };

  const poNaskenovaniQr = async ({ data }) => {
    if (qrNaskenovano) return;
    setQrNaskenovano(true);
    setSkenerOtevren(false);
    await aktivovatZBalicku(data, hesloKeKodu);
  };

  return (
    <SafeAreaView style={styles.obrazovka}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.obsah} keyboardShouldPersistTaps="handled">
          <View style={styles.logoRamecek}>
            <Image
              source={require('../../assets/logo-vysavac.png')}
              style={styles.logoObrazek}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.nadpis}>Vítejte v aplikaci Xiaomíček</Text>
          <Text style={styles.podnadpis}>
            Vyberte způsob připojení vysavače podle vaší role v domácnosti.
          </Text>

          <TouchableOpacity
            style={styles.infoTlacitko}
            onPress={() => setInfoOtevreno(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.infoTlacitkoText}>
              ℹ️ Podporované vysavače, licence a informace o aplikaci (v1.0.2)
            </Text>
          </TouchableOpacity>

          {/* KARTA 1: Přihlášení správce vlastním účtem Xiaomi */}
          <View style={styles.karta}>
            <Text style={styles.kartaTitulek}>1. Přihlásit se účtem Xiaomi (Správce)</Text>
            <Text style={styles.kartaPopis}>
              Pro hlavního správce domácnosti s účtem Xiaomi Home.
            </Text>

            <TextInput
              style={styles.vstup}
              placeholder="E-mail, telefon nebo ID účtu Xiaomi"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              keyboardType="email-address"
              value={uzivatel}
              onChangeText={setUzivatel}
            />

            <View style={styles.hesloRadek}>
              <TextInput
                style={styles.hesloVstup}
                placeholder="Heslo k účtu Xiaomi"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!zobrazitHeslo}
                value={heslo}
                onChangeText={setHeslo}
              />
              <TouchableOpacity
                style={styles.okoTlacitko}
                onPress={() => setZobrazitHeslo(!zobrazitHeslo)}
              >
                <Text style={styles.okoText}>{zobrazitHeslo ? 'Skrýt' : 'Zobrazit'}</Text>
              </TouchableOpacity>
            </View>

            {captchaData && (
              <View style={styles.captchaBox}>
                <Text style={styles.captchaPopis}>Opište ověřovací kód z obrázku:</Text>
                <Image
                  source={{ uri: captchaData.url }}
                  style={styles.captchaObrazek}
                  resizeMode="contain"
                />
                <TextInput
                  style={styles.vstup}
                  placeholder="Zadejte znaky z obrázku"
                  autoCapitalize="none"
                  value={captchaKod}
                  onChangeText={setCaptchaKod}
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.hlavniTlacitko, nacitaSe && styles.tlacitkoNeaktivni]}
              onPress={zpracujPrihlaseniUctem}
              disabled={nacitaSe}
            >
              {nacitaSe ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.hlavniTlacitkoText}>Přihlásit se a načíst vysavače</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* KARTA 2: Připojení člena rodiny (Vlastník / Dohled) */}
          <View style={[styles.karta, styles.kartaZelena]}>
            <Text style={styles.kartaTitulek}>2. Připojení sdíleným QR nebo kódem</Text>
            <Text style={styles.kartaPopis}>
              Pro vlastníka vysavače (např. maminku) nebo dohled (např. bratra) – bez zadávání
              hesla k účtu Xiaomi Home.
            </Text>

            <TouchableOpacity
              style={styles.zeleneTlacitko}
              onPress={spustitQrSkener}
              disabled={nacitaSe}
            >
              <Text style={styles.zeleneTlacitkoText}>📷 Naskenovat QR kód správce</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.kodTlacitko}
              onPress={() => {
                setVlozenyKod('');
                setModalKod(true);
              }}
              disabled={nacitaSe}
            >
              <Text style={styles.kodTlacitkoText}>🔑 Vložit aktivační kód (z WhatsAppu)</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.patickaText}>
            Xiaomíček v1.0.2 • Duševní vlastnictví: Vladimír Krupka © 1975{'\n'}
            Distribuováno zcela zdarma bez jakýchkoliv poplatků.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* MODÁLNÍ OKNO: Vložení aktivačního kódu a přístupového hesla */}
      <Modal visible={modalKod} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🔑 Aktivace přístupu kódem</Text>
            <Text style={styles.modalText}>
              Vložte aktivační kód (začínající XM2:), který vám poslal správce přes WhatsApp nebo
              SMS, a případné přístupové heslo:
            </Text>

            <TextInput
              style={[styles.vstup, { minHeight: 74, textAlignVertical: 'top' }]}
              placeholder="Vložte kód XM2:..."
              placeholderTextColor="#94A3B8"
              multiline
              autoCapitalize="none"
              value={vlozenyKod}
              onChangeText={setVlozenyKod}
            />

            <TextInput
              style={styles.vstup}
              placeholder="Přístupové heslo od správce (je-li vyžadováno)"
              placeholderTextColor="#94A3B8"
              secureTextEntry
              value={hesloKeKodu}
              onChangeText={setHesloKeKodu}
            />

            <TouchableOpacity
              style={styles.zeleneTlacitko}
              onPress={() => aktivovatZBalicku(vlozenyKod, hesloKeKodu)}
            >
              <Text style={styles.zeleneTlacitkoText}>Aktivovat přístup</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.infoTlacitko, { marginTop: 10, marginBottom: 0 }]}
              onPress={() => setModalKod(false)}
            >
              <Text style={styles.infoTlacitkoText}>Zrušit</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Vestavěné 2FA ověření Xiaomi */}
      <Modal visible={Boolean(overeni2FaUrl)} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <View style={styles.webViewHlavicka}>
            <Text style={styles.webViewNadpis}>Bezpečnostní ověření Xiaomi</Text>
            <TouchableOpacity
              style={styles.webViewZavritBtn}
              onPress={() => setOvereni2FaUrl(null)}
            >
              <Text style={styles.webViewZavritText}>Zrušit</Text>
            </TouchableOpacity>
          </View>
          {overeni2FaUrl && (
            <WebView
              ref={webViewRef}
              source={{ uri: overeni2FaUrl }}
              sharedCookiesEnabled={true}
              thirdPartyCookiesEnabled={true}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              injectedJavaScript={CTENI_COOKIES_JS}
              renderError={() => (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <ActivityIndicator size="large" color="#2563EB" />
                  <Text style={{ marginTop: 12, color: '#475569', fontWeight: '600' }}>
                    Dokončuji ověření účtu...
                  </Text>
                </View>
              )}
              onNavigationStateChange={() => {
                webViewRef.current?.injectJavaScript(CTENI_COOKIES_JS);
              }}
              onLoadEnd={() => {
                webViewRef.current?.injectJavaScript(CTENI_COOKIES_JS);
              }}
              onMessage={poZpraveZWebView}
            />
          )}
        </SafeAreaView>
      </Modal>

      {/* MODÁLNÍ OKNO: Skener QR kódu */}
      <Modal visible={skenerOtevren} animationType="slide">
        <SafeAreaView style={styles.skenerKontejner}>
          <View style={styles.skenerHlavicka}>
            <Text style={styles.skenerNadpis}>Namiřte kameru na QR kód správce</Text>
            <TouchableOpacity
              style={styles.zavritSkenerBtn}
              onPress={() => setSkenerOtevren(false)}
            >
              <Text style={styles.zavritSkenerText}>Zavřít</Text>
            </TouchableOpacity>
          </View>
          <CameraView
            style={styles.kamera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={poNaskenovaniQr}
          />
        </SafeAreaView>
      </Modal>

      {/* MODÁLNÍ OKNO: Podporované vysavače, verze a duševní vlastnictví */}
      <Modal visible={infoOtevreno} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>ℹ️ O aplikaci Xiaomíček (v1.0.2)</Text>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.modalText}>
                Aplikace <Text style={styles.tucne}>Xiaomíček (verze 1.0.2)</Text> podporuje
                robotické vysavače z ekosystému Xiaomi (Xiaomi, Mijia, Dreame, Roborock, Viomi)
                spárované v aplikaci Xiaomi Home.
              </Text>
              <View style={styles.podminkaBox}>
                <Text style={styles.podminkaNadpis}>⚖️ Duševní vlastnictví a licence:</Text>
                <Text style={styles.podminkaText}>
                  Tato aplikace je duševním vlastnictvím autora{' '}
                  <Text style={styles.tucne}>Vladimír Krupka © 1975</Text>. Aplikace je
                  poskytována a distribuována zcela zdarma pro osobní a rodinné využití a neváznou
                  na ní žádné poplatky ani předplatné.
                </Text>
              </View>
            </ScrollView>
            <TouchableOpacity
              style={styles.hlavniTlacitko}
              onPress={() => setInfoOtevreno(false)}
            >
              <Text style={styles.hlavniTlacitkoText}>Rozumím</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  obrazovka: { flex: 1, backgroundColor: '#F4F6FA' },
  obsah: { padding: 20, paddingTop: 24, paddingBottom: 140, alignItems: 'center' },
  logoRamecek: {
    width: 92,
    height: 92,
    borderRadius: 24,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 14,
    elevation: 4,
  },
  logoObrazek: { width: 76, height: 76 },
  nadpis: { fontSize: 25, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  podnadpis: {
    fontSize: 14.5,
    color: '#475569',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 14,
    lineHeight: 20,
  },
  infoTlacitko: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
    width: '100%',
  },
  infoTlacitkoText: { color: '#1D4ED8', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  karta: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  kartaZelena: { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' },
  kartaTitulek: { fontSize: 17.5, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  kartaPopis: { fontSize: 13.5, color: '#475569', marginBottom: 14, lineHeight: 19 },
  vstup: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  hesloRadek: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    marginBottom: 14,
  },
  hesloVstup: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0F172A' },
  okoTlacitko: { paddingHorizontal: 14, paddingVertical: 12 },
  okoText: { color: '#2563EB', fontWeight: '700', fontSize: 13 },
  captchaBox: {
    backgroundColor: '#FEFCE8',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  captchaPopis: { fontSize: 13, fontWeight: '700', color: '#854D0E', marginBottom: 8 },
  captchaObrazek: { width: '100%', height: 60, marginBottom: 8, backgroundColor: '#FFFFFF' },
  hlavniTlacitko: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  tlacitkoNeaktivni: { opacity: 0.7 },
  hlavniTlacitkoText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  zeleneTlacitko: {
    backgroundColor: '#16A34A',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  zeleneTlacitkoText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700' },
  kodTlacitko: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#16A34A',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  kodTlacitkoText: { color: '#15803D', fontSize: 14.5, fontWeight: '700' },
  patickaText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  webViewHlavicka: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  webViewNadpis: { fontSize: 16, fontWeight: '800', color: '#0F172A', flex: 1 },
  webViewZavritBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  webViewZavritText: { color: '#B91C1C', fontWeight: '700', fontSize: 13 },
  skenerKontejner: { flex: 1, backgroundColor: '#0F172A' },
  skenerHlavicka: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  skenerNadpis: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', flex: 1 },
  zavritSkenerBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  zavritSkenerText: { color: '#FFFFFF', fontWeight: '700' },
  kamera: { flex: 1 },
  modalPozadi: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalKarta: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    maxHeight: '84%',
  },
  modalNadpis: { fontSize: 19, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  modalScroll: { marginBottom: 16 },
  modalText: { fontSize: 14.5, color: '#334155', lineHeight: 21, marginBottom: 10 },
  tucne: { fontWeight: '700', color: '#0F172A' },
  podminkaBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  podminkaNadpis: { fontSize: 14, fontWeight: '800', color: '#1E40AF', marginBottom: 4 },
  podminkaText: { fontSize: 13.5, color: '#1E3A8A', lineHeight: 20 },
});