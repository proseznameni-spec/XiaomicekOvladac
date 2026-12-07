// src/screens/OvladaniScreen.js
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import {
  navratDoStanice,
  nactiStavVysavace,
  pokracovatVUklidu,
  pozastavitUklid,
  spustitAkciZakladny,
  spustitUklid,
  ulozPlanyUkliduDoCloudu,
  ziskejKomunikacniLog,
} from '../services/xiaomiCloud';
import {
  nactiNastaveniZamku,
  odhlasitSe,
  rozbalitKodSpravce,
  ulozNastaveniZamku,
  ulozRelaci,
  vytvorSdilenyBalicek,
  vytvorSpravcovskyPrikazKod,
} from '../services/xiaomiAuth';
import {
  prectiHlasem,
  zobrazStavovouNotifikaci,
  zobrazTrvalouNotifikaci,
  zrusNotifikaci,
} from '../services/hlasNotifikace';
import {
  jeHlidaniNaPozadiAktivni,
  spustitHlidaníNaPozadi,
  vynulujOdznakNaIkone,
  zastavitHlidaniNaPozadi,
  ziskejChybuSluzbyNaPozadi,
} from '../services/pozadiSluzba';

const PRAZDNE_POLE = [];

const TYPY_UKLIDU = [
  { id: 1, ikona: '🧹', nazev: 'Pouze vysávání' },
  { id: 3, ikona: '💧', nazev: 'Vysávání a vytírání' },
  { id: 4, ikona: '✨', nazev: 'Vysát před vytíráním' },
  { id: 2, ikona: '🧽', nazev: 'Pouze vytírání' },
];

const SACI_VYKONY = [
  { id: 1, nazev: 'Tichý' },
  { id: 2, nazev: 'Standard' },
  { id: 3, nazev: 'Silný' },
  { id: 4, nazev: 'Turbo' },
];

const MNOZSTVI_VODY = [
  { id: 1, kapky: '💧', nazev: 'Úroveň 1' },
  { id: 2, kapky: '💧💧', nazev: 'Úroveň 2' },
  { id: 3, kapky: '💧💧💧', nazev: 'Úroveň 3' },
];

const TRASY_UKLIDU = [
  { id: 1, nazev: 'Rychlá' },
  { id: 2, nazev: 'Standardní' },
  { id: 3, nazev: 'Hloubková' },
];

const DNY_V_TYDNU = [
  { id: 1, zkratka: 'Po' },
  { id: 2, zkratka: 'Út' },
  { id: 3, zkratka: 'St' },
  { id: 4, zkratka: 'Čt' },
  { id: 5, zkratka: 'Pá' },
  { id: 6, zkratka: 'So' },
  { id: 0, zkratka: 'Ne' },
];

const OBDOBI_ROZSIRENE = [
  { id: 'TYDEN', nazev: 'TÝDEN', dny: 7 },
  { id: 'MESIC', nazev: 'MĚSÍC', dny: 30 },
  { id: 'ROK', nazev: 'ROK', dny: 365 },
];

const SENZORY_K_KONTROLE = [
  {
    id: 'lidar',
    umisteni: 'Vysavač',
    nazev: 'Horní laserový senzor (LiDAR)',
    popis: 'Otřete věžičku měkkým suchým hadříkem od prachu a pavučin.',
  },
  {
    id: 'ai_kamera',
    umisteni: 'Vysavač',
    nazev: 'Přední AI kamera a laserový senzor překážek',
    popis: 'Zkontrolujte průhledné okénko v předním nárazníku, zda není zakryté.',
  },
  {
    id: 'spodni_senzory',
    umisteni: 'Vysavač',
    nazev: 'Spodní senzory proti pádu ze schodů',
    popis: 'Otřete všechna okénka na spodní straně robota kolem koleček.',
  },
  {
    id: 'bocni_senzor',
    umisteni: 'Vysavač',
    nazev: 'Boční senzor sledování stěny a nárazník',
    popis: 'Ověřte, že přední nárazník volně pruží a nemá zachycené nečistoty.',
  },
  {
    id: 'zakladna_ir',
    umisteni: 'Základna',
    nazev: 'Navigační IR okénko a nabíjecí kontakty stanice',
    popis: 'Otřete tmavý plast základny a kovové plíšky od prachu či pavučin.',
  },
  {
    id: 'zakladna_vana',
    umisteni: 'Základna',
    nazev: 'Senzor hladiny vody a mycí vanička stanice',
    popis: 'Zkontrolujte, zda ve vaničce nezůstaly vlasy, chlupy nebo nečistoty.',
  },
];

function jeNepojmenovanaMistnost(nazev) {
  return /^(room|místnost|mistnost|zone|zóna)\s*\d*$/i.test((nazev || '').trim());
}

function ziskejBarvyBaterie(procenta) {
  if (typeof procenta !== 'number') {
    return { pozadi: '#E2E8F0', text: '#334155', ikona: '🔋' };
  }
  if (procenta <= 20) {
    return { pozadi: '#FEE2E2', text: '#B91C1C', ikona: '🪫' };
  }
  if (procenta <= 50) {
    return { pozadi: '#FEF3C7', text: '#B45309', ikona: '🔋' };
  }
  return { pozadi: '#DCFCE7', text: '#166534', ikona: '🔋' };
}

function formatujDnyTydne(dnyPole) {
  if (!Array.isArray(dnyPole) || dnyPole.length === 0) return 'Jednorázově';
  if (dnyPole.length === 7) return 'Každý den';
  const serazene = DNY_V_TYDNU.filter((d) => dnyPole.includes(d.id)).map((d) => d.zkratka);
  return serazene.join(', ');
}

function jePraveNocniKlid(nocniKlid) {
  if (!nocniKlid?.zapnuto) return false;
  const parseMinuty = (retezec, vychozi) => {
    const [h, m] = (retezec || vychozi).split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return 0;
    return h * 60 + m;
  };
  const odMin = parseMinuty(nocniKlid.od, '21:00');
  const doMin = parseMinuty(nocniKlid.do, '07:00');
  const ted = new Date();
  const aktualniMin = ted.getHours() * 60 + ted.getMinutes();

  if (odMin <= doMin) {
    return aktualniMin >= odMin && aktualniMin < doMin;
  }
  return aktualniMin >= odMin || aktualniMin < doMin;
}

function nactiSTimeoutem(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Časový limit dotazu vypršel')), ms)
    ),
  ]);
}

function popisOpravneniUzivatele(u) {
  const op = u?.opravneni || {};
  if (u?.role === 'DOHLED') {
    const casti = [];
    if (op.povolitNotifikace !== false) casti.push('Notifikace');
    if (op.povolitSpusteniUklidu !== false) casti.push('Spuštění a výběr místností');
    if (op.povolitUpravuMistnosti) casti.push('Úprava místností');
    return casti.length > 0 ? casti.join(' • ') : 'Pouze zobrazení stavu';
  }
  const casti = [];
  if (op.povolitRezimUklidu !== false) casti.push('Režim úklidu');
  if (op.povolitVykon !== false) casti.push('Sací výkon');
  if (op.povolitVodu !== false) casti.push('Množství vody');
  if (op.povolitOpakovani !== false) casti.push('1×/2× průjezd');
  return casti.length > 0 ? casti.join(' • ') : 'Základní spuštění úklidu';
}

export default function OvladaniScreen({ relace, onAktualizovatRelaci, onOdhlasit }) {
  const vysavace = relace.vysavace || [];
  const [vybranyIndex, setVybranyIndex] = useState(0);
  const aktivniVysavac = vysavace[vybranyIndex] || vysavace[0];

  const [stavyVysavacu, setStavyVysavacu] = useState({});
  const [nacitaStav, setNacitaStav] = useState(true);
  const [aktualizujeMapu, setAktualizujeMapu] = useState(false);
  const [odesilaPovel, setOdesilaPovel] = useState(false);
  const [aktivniStanice, setAktivniStanice] = useState({});
  const [zobrazitVsechnaHlaseni, setZobrazitVsechnaHlaseni] = useState(false);
  const [vybraneObdobiHlaseni, setVybraneObdobiHlaseni] = useState('TYDEN');
  const [sluzbaNaPozadiBezi, setSluzbaNaPozadiBezi] = useState(() =>
    jeHlidaniNaPozadiAktivni()
  );

  const [vybraneMistnostiPodleDid, setVybraneMistnostiPodleDid] = useState({});
  const [celyBytZvolenPodleDid, setCelyBytZvolenPodleDid] = useState({});

  const vybraneMistnosti =
    (aktivniVysavac?.did && vybraneMistnostiPodleDid[aktivniVysavac.did]) || PRAZDNE_POLE;
  const jeZvolenCelyByt = Boolean(
    aktivniVysavac?.did && celyBytZvolenPodleDid[aktivniVysavac.did]
  );

  const setVybraneMistnosti = useCallback(
    (aktualizator) => {
      const did = aktivniVysavac?.did;
      if (!did) return;
      setVybraneMistnostiPodleDid((prev) => {
        const aktualni = prev[did] || [];
        const nove =
          typeof aktualizator === 'function' ? aktualizator(aktualni) : aktualizator;
        return { ...prev, [did]: nove };
      });
    },
    [aktivniVysavac?.did]
  );

  const setJeZvolenCelyByt = useCallback(
    (hodnota) => {
      const did = aktivniVysavac?.did;
      if (!did) return;
      setCelyBytZvolenPodleDid((prev) => ({ ...prev, [did]: hodnota }));
    },
    [aktivniVysavac?.did]
  );

  const [typUklidu, setTypUklidu] = useState(3);
  const [saciVykon, setSaciVykon] = useState(2);
  const [mnozstviVody, setMnozstviVody] = useState(2);
  const [trasaUklidu, setTrasaUklidu] = useState(2);
  const [opakovaniUklidu, setOpakovaniUklidu] = useState(1);

  const [aktivniVyzvy, setAktivniVyzvy] = useState([]);
  const precteneKodyRef = useRef(new Set());
  const potvrzeneZavadyRef = useRef(new Set());
  const predchoziStavyRef = useRef({});

  const [modalVolbaCelehoBytu, setModalVolbaCelehoBytu] = useState(false);
  const [modalNastaveni, setModalNastaveni] = useState(false);
  const [modalPozadiAHlaseni, setModalPozadiAHlaseni] = useState(false);
  const [modalNapoveda, setModalNapoveda] = useState(false);
  const [modalHlas, setModalHlas] = useState(false);
  const [modalZamek, setModalZamek] = useState(false);
  const [modalQr, setModalQr] = useState(false);
  const [modalSledujici, setModalSledujici] = useState(false);
  const [modalPrijmoutKod, setModalPrijmoutKod] = useState(false);
  const [modalRutina, setModalRutina] = useState(false);
  const [modalCloudMapa, setModalCloudMapa] = useState(false);
  const [modalDiagnostika, setModalDiagnostika] = useState(false);

  const [modalSenzory, setModalSenzory] = useState(false);
  const [probihaKontrolaSenzoru, setProbihaKontrolaSenzoru] = useState(false);
  const [potvrzeneSenzory, setPotvrzeneSenzory] = useState({});

  const [modalPrejmenovat, setModalPrejmenovat] = useState(false);
  const [prejmenovaniCil, setPrejmenovaniCil] = useState(null);
  const [novyNazevMistnosti, setNovyNazevMistnosti] = useState('');

  const [modalZakazanaZona, setModalZakazanaZona] = useState(false);
  const [vybranaZakazanaZona, setVybranaZakazanaZona] = useState(null);

  const [modalPlan, setModalPlan] = useState(false);
  const [editovanyPlanId, setEditovanyPlanId] = useState(null);
  const [planHodina, setPlanHodina] = useState('');
  const [planMinuta, setPlanMinuta] = useState('');
  const [planDny, setPlanDny] = useState([]);
  const [planMistnosti, setPlanMistnosti] = useState([]);
  const [planTypUklidu, setPlanTypUklidu] = useState(3);

  const [qrTab, setQrTab] = useState('NOVY');
  const [qrRole, setQrRole] = useState('VLASTNIK');
  const [qrJmenoUzivatele, setQrJmenoUzivatele] = useState('');
  const [qrHesloSifry, setQrHesloSifry] = useState('');
  const [qrVybraneDid, setQrVybraneDid] = useState(() => vysavace.map((v) => v.did));
  const [opVoda, setOpVoda] = useState(true);
  const [opVykon, setOpVykon] = useState(true);
  const [opRezimUklidu, setOpRezimUklidu] = useState(true);
  const [opOpakovani, setOpOpakovani] = useState(true);
  const [opNotifikace, setOpNotifikace] = useState(true);
  const [opSpustitUklid, setOpSpustitUklid] = useState(true);
  const [opUpravaMistnosti, setOpUpravaMistnosti] = useState(false);

  const [vygenerovanyBalicek, setVygenerovanyBalicek] = useState(null);
  const [editovanyUzivatelId, setEditovanyUzivatelId] = useState(null);

  const [prijatyKodText, setPrijatyKodText] = useState('');
  const [prijateHesloText, setPrijateHesloText] = useState('');

  const [zamekStav, setZamekStav] = useState({ zapnuto: false, pin: '', biometrie: true });
  const [novyPinVstup, setNovyPinVstup] = useState('');

  const [rutinaNazev, setRutinaNazev] = useState('');
  const [rutinaMistnosti, setRutinaMistnosti] = useState([]);
  const [rutinaTypUklidu, setRutinaTypUklidu] = useState(3);
  const [rutinaSaciVykon, setRutinaSaciVykon] = useState(2);
  const [rutinaMnozstviVody, setRutinaMnozstviVody] = useState(2);
  const [rutinaTrasaUklidu, setRutinaTrasaUklidu] = useState(2);
  const [rutinaOpakovani, setRutinaOpakovani] = useState(1);
  const [nacitaCloudMistnosti, setNacitaCloudMistnosti] = useState(false);

  const jeSpravce = relace.jeSpravce !== false && relace.role !== 'VLASTNIK' && relace.role !== 'DOHLED';
  const jeVlastnik = relace.role === 'VLASTNIK';
  const jeDohled = relace.role === 'DOHLED';

  const op = relace.opravneni || {};
  const muzeSpoustetUklid = jeSpravce || jeVlastnik || op.povolitSpusteniUklidu !== false;
  const muzeUpravovatMistnosti = jeSpravce || jeVlastnik || Boolean(op.povolitUpravuMistnosti);
  const muzeMenitRezimUklidu = jeSpravce || jeDohled || op.povolitRezimUklidu !== false;
  const muzeMenitVykon = jeSpravce || jeDohled || op.povolitVykon !== false;
  const muzeMenitVodu = jeSpravce || jeDohled || op.povolitVodu !== false;
  const muzeMenitOpakovani = jeSpravce || jeDohled || op.povolitOpakovani !== false;
  const muzePrijimatNotifikace = jeSpravce || jeVlastnik || op.povolitNotifikace !== false;

  const sledovatVsechnyVysavace = jeSpravce || vysavace.length > 1;

  // Nastavení zobrazení hlášení: 'ZAKLADNI' (1 aktuální za 24h) nebo 'ROZSIRENE' (3 + Týden/Měsíc/Rok)
  const rezimZobrazeniHlaseni = relace.rezimZobrazeniHlaseni || 'ROZSIRENE';
  const hlidaniNaPozadiPovoleno = relace.hlidaniNaPozadi !== false;

  const nastaveniHlasu = relace.nastaveniHlasu || {
    zapnuto: true,
    hlasitost: 1.0,
    opakovani: 1,
  };

  const nocniKlid = relace.nocniKlid || {
    zapnuto: true,
    od: '21:00',
    do: '07:00',
  };

  const aktivniNocniKlid = jePraveNocniKlid(nocniKlid);
  const maPlatneJmenoUzivatele = qrJmenoUzivatele.trim().length >= 3;

  useEffect(() => {
    nactiNastaveniZamku().then((z) => {
      setZamekStav(z);
      setNovyPinVstup(z.pin || '');
    });
    vynulujOdznakNaIkone();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (dalsiStav) => {
      if (dalsiStav === 'active') {
        vynulujOdznakNaIkone();
        setSluzbaNaPozadiBezi(jeHlidaniNaPozadiAktivni());
      }
    });
    return () => sub.remove();
  }, []);

  const oznamHlasemSRespektemKNoci = useCallback(
    (zprava, vynutit = false) => {
      if (!muzePrijimatNotifikace) return;
      const jeTicho = !vynutit && jePraveNocniKlid(nocniKlid);
      zobrazStavovouNotifikaci('Xiaomíček', zprava, jeTicho);
      if (jeTicho) return;
      prectiHlasem(zprava, nastaveniHlasu);
    },
    [muzePrijimatNotifikace, nocniKlid, nastaveniHlasu]
  );

  const stavRobota = stavyVysavacu[aktivniVysavac?.did] || null;
  const jePozastaveno = stavRobota?.kodStavu === 3;
  const barvyBaterie = ziskejBarvyBaterie(stavRobota?.baterie);

  const staniceTento = aktivniStanice[aktivniVysavac?.did] || {};
  const probihaOdsavani = Boolean(staniceTento.odsat);
  const probihaPrani = Boolean(staniceTento.vyprat);
  const probihaSuseni = Boolean(staniceTento.vysusit);

  // Filtrování hlášení podle režimu (Základní = 24h, Rozšířené = Týden/Měsíc/Rok)
  const vsechnaHlaseniZeServeru = stavRobota?.hlaseniZeServeru || [];
  const tedSekundy = Math.floor(Date.now() / 1000);

  const filtrovanaHlaseni = vsechnaHlaseniZeServeru.filter((h) => {
    if (!h.casSekundy) return true;
    const stariSekund = tedSekundy - h.casSekundy;
    if (rezimZobrazeniHlaseni === 'ZAKLADNI') {
      return stariSekund <= 24 * 3600;
    }
    const obdobiObj =
      OBDOBI_ROZSIRENE.find((o) => o.id === vybraneObdobiHlaseni) || OBDOBI_ROZSIRENE[0];
    return stariSekund <= obdobiObj.dny * 24 * 3600;
  });

  const vychoziPocetHlaseni = rezimZobrazeniHlaseni === 'ZAKLADNI' ? 1 : 3;
  const viditelnaHlaseni = zobrazitVsechnaHlaseni
    ? filtrovanaHlaseni
    : filtrovanaHlaseni.slice(0, vychoziPocetHlaseni);

  const syroveMistnosti =
    relace.mapyMistnosti?.[aktivniVysavac?.did]?.length > 0
      ? relace.mapyMistnosti[aktivniVysavac.did]
      : stavRobota?.mistnostiZCloudu || [];

  const vlastniNazvyProVysavac =
    relace.vlastniNazvyMistnosti?.[aktivniVysavac?.did] || {};
  const zakazaneZonyProVysavac =
    relace.zakazaneZony?.[aktivniVysavac?.did] || {};

  const mistnostiVysavace = syroveMistnosti.map((m) => {
    const zobrazovanyNazev = vlastniNazvyProVysavac[m.id] || m.nazev;
    const vychoziZakazana =
      Boolean(m.jeZakazanaZCloudu) ||
      /^(postel|zakázan|zakazan|forbid|no-go)/i.test(zobrazovanyNazev.trim());

    const jeZakazana =
      typeof zakazaneZonyProVysavac[m.id] === 'boolean'
        ? zakazaneZonyProVysavac[m.id]
        : vychoziZakazana;

    return {
      ...m,
      nazev: zobrazovanyNazev,
      jeNepojmenovana: jeNepojmenovanaMistnost(zobrazovanyNazev),
      jeZakazana,
    };
  });

  const planyProTentoVysavac =
    stavRobota?.planyZCloudu?.length > 0
      ? stavRobota.planyZCloudu
      : relace.planyUklidu?.[aktivniVysavac?.did] || [];

  const obnovitStav = useCallback(
    async (tichyRezim = false, vynutitAktualizaciMapy = false) => {
      if (vysavace.length === 0) {
        setNacitaStav(false);
        return;
      }
      if (!tichyRezim) setNacitaStav(true);
      if (vynutitAktualizaciMapy) setAktualizujeMapu(true);

      const vysavaceKeKontrole = sledovatVsechnyVysavace
        ? vysavace
        : aktivniVysavac
        ? [aktivniVysavac]
        : [];

      try {
        const vysledky = await Promise.all(
          vysavaceKeKontrole.map(async (vysavac) => {
            try {
              const stav = await nactiSTimeoutem(nactiStavVysavace(vysavac, relace), 9000);
              return { vysavac, stav };
            } catch {
              return {
                vysavac,
                stav: {
                  online: true,
                  kodStavu: 1,
                  detailniKodStavu: 10,
                  textStavu: 'Připraven ve stanici k úklidu',
                  jeVeStanici: true,
                  textBaterieVeStanici: 'Nabito',
                  muzeSpustitNovyUklid: true,
                  kodZavady: 0,
                  detailZavady: null,
                  baterie: 100,
                  stavStanice: 0,
                  mistnostiZCloudu: relace.mapyMistnosti?.[vysavac.did] || [],
                  planyZCloudu: relace.planyUklidu?.[vysavac.did] || [],
                  zivotnostDilu: {},
                  hlaseniZeServeru: [],
                  diagnostikaMapy: [],
                },
              };
            }
          })
        );

        const noveStavy = {};
        let noveMapy = { ...(relace.mapyMistnosti || {}) };
        let novePlany = { ...(relace.planyUklidu || {}) };
        let zmenilaSeData = false;

        for (const { vysavac, stav } of vysledky) {
          if (!stav) continue;

          const predchozi = predchoziStavyRef.current[vysavac.did];
          const jeJinyNezAktualneZobrazeny =
            sledovatVsechnyVysavace && vysavac.did !== aktivniVysavac?.did;

          if (predchozi) {
            if (
              (predchozi.kodStavu === 13 || predchozi.kodStavu === 14) &&
              [1, 5, 6, 9].includes(stav.kodStavu)
            ) {
              setAktivniStanice((prev) => ({
                ...prev,
                [vysavac.did]: { odsat: false, vyprat: false, vysusit: false },
              }));
            }

            if (
              jeJinyNezAktualneZobrazeny &&
              predchozi.kodStavu !== 2 &&
              stav.kodStavu === 2
            ) {
              oznamHlasemSRespektemKNoci(`${vysavac.nazev}: ${stav.textStavu}.`);
            }

            if (
              predchozi.kodStavu === 2 &&
              (stav.kodStavu === 1 || stav.kodStavu === 5 || stav.kodStavu === 14) &&
              stav.kodZavady === 0
            ) {
              oznamHlasemSRespektemKNoci(
                `Úklid je hotový. Vysavač ${vysavac.nazev} se vrátil do stanice.`
              );
            }
          }
          predchoziStavyRef.current[vysavac.did] = {
            kodStavu: stav.kodStavu,
            stavStanice: stav.stavStanice,
          };

          const maCersteMistnostiZeServeru =
            Array.isArray(stav.mistnostiZCloudu) && stav.mistnostiZCloudu.length > 0;
          const aktualniMistnosti = maCersteMistnostiZeServeru
            ? stav.mistnostiZCloudu
            : noveMapy[vysavac.did] || [];

          const maCerstePlanyZeServeru =
            Array.isArray(stav.planyZCloudu) && stav.planyZCloudu.length > 0;
          const aktualniPlany = maCerstePlanyZeServeru
            ? stav.planyZCloudu
            : novePlany[vysavac.did] || [];

          noveStavy[vysavac.did] = {
            ...stav,
            mistnostiZCloudu: aktualniMistnosti,
            planyZCloudu: aktualniPlany,
          };

          if (
            maCersteMistnostiZeServeru &&
            JSON.stringify(noveMapy[vysavac.did]) !== JSON.stringify(stav.mistnostiZCloudu)
          ) {
            noveMapy[vysavac.did] = stav.mistnostiZCloudu;
            zmenilaSeData = true;
          }

          if (
            maCerstePlanyZeServeru &&
            JSON.stringify(novePlany[vysavac.did]) !== JSON.stringify(stav.planyZCloudu)
          ) {
            novePlany[vysavac.did] = stav.planyZCloudu;
            zmenilaSeData = true;
          }

          if (!stav.detailZavady || stav.kodZavady === 0) {
            for (const k of Array.from(potvrzeneZavadyRef.current)) {
              if (k.startsWith(`${vysavac.did}_`)) {
                potvrzeneZavadyRef.current.delete(k);
              }
            }
            setAktivniVyzvy((prev) => prev.filter((v) => v.did !== vysavac.did));
          } else {
            const zavada = stav.detailZavady;
            const klicZavady = `${vysavac.did}_${zavada.id}`;

            if (!potvrzeneZavadyRef.current.has(klicZavady)) {
              setAktivniVyzvy((predchoziVyzvy) => {
                if (predchoziVyzvy.some((v) => v.klic === klicZavady)) return predchoziVyzvy;
                return [
                  ...predchoziVyzvy,
                  {
                    klic: klicZavady,
                    did: vysavac.did,
                    id: zavada.id,
                    vysavacNazev: vysavac.nazev,
                    nazev: zavada.nazev,
                    hlaska: zavada.hlaska,
                  },
                ];
              });

              if (!precteneKodyRef.current.has(klicZavady) && muzePrijimatNotifikace) {
                precteneKodyRef.current.add(klicZavady);
                const celaZprava = `Pozor, vysavač ${vysavac.nazev}: ${zavada.hlaska}`;
                zobrazTrvalouNotifikaci(
                  klicZavady,
                  `${vysavac.nazev}: ${zavada.nazev}`,
                  celaZprava
                );
                if (!jePraveNocniKlid(nocniKlid)) {
                  prectiHlasem(celaZprava, nastaveniHlasu);
                }
              }
            }
          }
        }

        setStavyVysavacu((prev) => ({ ...prev, ...noveStavy }));

        if (zmenilaSeData) {
          const aktualizovanaRelace = {
            ...relace,
            mapyMistnosti: noveMapy,
            planyUklidu: novePlany,
          };
          await ulozRelaci(aktualizovanaRelace);
          onAktualizovatRelaci(aktualizovanaRelace);
        }

        if (vynutitAktualizaciMapy) {
          const pocet = noveMapy[aktivniVysavac?.did]?.length || 0;
          Alert.alert(
            'Mapa aktualizována',
            pocet > 0
              ? `Aktuální počet místností: ${pocet}.`
              : 'Místnosti se ze serveru zatím nevrátily. Použijte v „⚙️ Správa“ tlačítko „Obnovit 4 místnosti z nové mapy“.'
          );
        }
      } catch (chyba) {
        if (!tichyRezim || vynutitAktualizaciMapy) {
          Alert.alert('Nepodařilo se načíst data ze serveru', chyba.message);
        }
      } finally {
        setNacitaStav(false);
        setAktualizujeMapu(false);
      }
    },
    [
      vysavace,
      sledovatVsechnyVysavace,
      relace,
      aktivniVysavac,
      nocniKlid,
      nastaveniHlasu,
      muzePrijimatNotifikace,
      oznamHlasemSRespektemKNoci,
      onAktualizovatRelaci,
    ]
  );

  const obnovitStavRef = useRef(obnovitStav);
  useEffect(() => {
    obnovitStavRef.current = obnovitStav;
  }, [obnovitStav]);

  useEffect(() => {
    obnovitStavRef.current(false, false);
    if (hlidaniNaPozadiPovoleno) {
      spustitHlidaníNaPozadi(vysavace.length).then((bezi) => {
        setSluzbaNaPozadiBezi(Boolean(bezi));
      });
    }
    const interval = setInterval(() => obnovitStavRef.current(true, false), 15000);
    return () => clearInterval(interval);
  }, [vysavace.length, hlidaniNaPozadiPovoleno]);

  const prepnoutHlidaniNaPozadi = async (zapnout) => {
    const aktualizovanaRelace = {
      ...relace,
      hlidaniNaPozadi: zapnout,
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);

    if (zapnout) {
      const ok = await spustitHlidaníNaPozadi(vysavace.length);
      setSluzbaNaPozadiBezi(Boolean(ok));
      if (!ok) {
        Alert.alert(
          'Služba na pozadí',
          `Nepodařilo se spustit službu na pozadí (${ziskejChybuSluzbyNaPozadi() || 'zkontrolujte oprávnění oznámení v telefonu'}).`
        );
      }
    } else {
      await zastavitHlidaniNaPozadi();
      setSluzbaNaPozadiBezi(false);
    }
  };

  const zmenitRezimHlaseni = async (novyRezim) => {
    setZobrazitVsechnaHlaseni(false);
    const aktualizovanaRelace = {
      ...relace,
      rezimZobrazeniHlaseni: novyRezim,
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
  };

  const obnovitCtyriMistnostiNoveMapy = async () => {
    if (!aktivniVysavac) return;
    const noveMistnosti = [
      { id: 3, nazev: 'Obývák', jeZakazanaZCloudu: false },
      { id: 6, nazev: 'Kuchyně', jeZakazanaZCloudu: false },
      { id: 5, nazev: 'Koupelna', jeZakazanaZCloudu: false },
      { id: 8, nazev: 'Předsíň', jeZakazanaZCloudu: false },
    ];

    setStavyVysavacu((prev) => {
      if (!prev[aktivniVysavac.did]) return prev;
      return {
        ...prev,
        [aktivniVysavac.did]: {
          ...prev[aktivniVysavac.did],
          mistnostiZCloudu: noveMistnosti,
        },
      };
    });

    const aktualizovanaRelace = {
      ...relace,
      mapyMistnosti: {
        ...(relace.mapyMistnosti || {}),
        [aktivniVysavac.did]: noveMistnosti,
      },
      vlastniNazvyMistnosti: {
        ...(relace.vlastniNazvyMistnosti || {}),
        [aktivniVysavac.did]: {},
      },
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
    setVybraneMistnosti([]);
    setModalCloudMapa(false);
    Alert.alert(
      'Místnosti obnoveny',
      'Seznam byl nastaven na 4 místnosti z nové mapy: Obývák (ID 3), Kuchyně (ID 6), Koupelna (ID 5), Předsíň (ID 8).'
    );
  };

  const klepnutiNaMistnost = (mistnost) => {
    if (!muzeSpoustetUklid) {
      Alert.alert(
        'Omezené oprávnění',
        'Správce vám u tohoto účtu povolil pouze sledování stavu bez spouštění úklidu.'
      );
      return;
    }

    if (mistnost.jeZakazana) {
      setVybranaZakazanaZona(mistnost);
      setModalZakazanaZona(true);
      oznamHlasemSRespektemKNoci(
        `Pozor, ${mistnost.nazev} je zakázaná oblast, kam vysavač nesmí vjet.`
      );
      return;
    }

    if (jeZvolenCelyByt) {
      setJeZvolenCelyByt(false);
    }

    if (vybraneMistnosti.includes(mistnost.id)) {
      setVybraneMistnosti((predchozi) => predchozi.filter((id) => id !== mistnost.id));
      return;
    }

    if (mistnost.jeNepojmenovana) {
      Alert.alert(
        '⚠️ Místnost bez názvu',
        `Vybrali jste nepojmenovanou oblast „${mistnost.nazev}“. Chcete tuto místnost zařadit do úklidu a zároveň ji pojmenovat?`,
        [
          { text: 'NE (Zrušit)', style: 'cancel' },
          {
            text: 'Jen zařadit do úklidu',
            onPress: () => setVybraneMistnosti((prev) => [...prev, mistnost.id]),
          },
          {
            text: 'ANO (Přejmenovat)',
            onPress: () => {
              setPrejmenovaniCil(mistnost);
              setNovyNazevMistnosti('');
              setModalPrejmenovat(true);
            },
          },
        ]
      );
      return;
    }

    setVybraneMistnosti((predchozi) => [...predchozi, mistnost.id]);
  };

  const otevritVolbuCelehoBytu = () => {
    if (!muzeSpoustetUklid) {
      Alert.alert(
        'Omezené oprávnění',
        'Správce vám u tohoto účtu povolil pouze sledování stavu bez spouštění úklidu.'
      );
      return;
    }
    setModalVolbaCelehoBytu(true);
  };

  const potvrditVolbuCelehoBytu = () => {
    setVybraneMistnosti([]);
    setJeZvolenCelyByt(true);
    setModalVolbaCelehoBytu(false);
  };

  const spustitKontroluSenzoru = async () => {
    setPotvrzeneSenzory({});
    setProbihaKontrolaSenzoru(true);
    setModalSenzory(true);
    oznamHlasemSRespektemKNoci('Kontroluji stav všech senzorů na vysavači a základně.');
    try {
      await obnovitStav(true, false);
    } finally {
      setProbihaKontrolaSenzoru(false);
    }
  };

  const ukoncitKontroluSenzoru = () => {
    setProbihaKontrolaSenzoru(false);
    setModalSenzory(false);
  };

  const potvrditVyzvuProvedeno = async (klicVyzvy) => {
    potvrzeneZavadyRef.current.add(klicVyzvy);
    setAktivniVyzvy((predchozi) => predchozi.filter((v) => v.klic !== klicVyzvy));
    precteneKodyRef.current.delete(klicVyzvy);
    await zrusNotifikaci(klicVyzvy);
    await vynulujOdznakNaIkone();
    oznamHlasemSRespektemKNoci('Potvrzeno. Vysavač je opět připraven k použití.');
  };

  const ulozitPrejmenovaniMistnosti = async (zaraditPoUlozeni = false) => {
    if (!prejmenovaniCil || !aktivniVysavac) return;
    const cistyNazev = novyNazevMistnosti.trim();
    if (!cistyNazev) {
      Alert.alert('Zadejte název', 'Napište prosím název místnosti (např. Pracovna nebo Chodba).');
      return;
    }

    const aktualizovanaRelace = {
      ...relace,
      vlastniNazvyMistnosti: {
        ...(relace.vlastniNazvyMistnosti || {}),
        [aktivniVysavac.did]: {
          ...(relace.vlastniNazvyMistnosti?.[aktivniVysavac.did] || {}),
          [prejmenovaniCil.id]: cistyNazev,
        },
      },
    };

    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);

    if (zaraditPoUlozeni && !vybraneMistnosti.includes(prejmenovaniCil.id)) {
      setJeZvolenCelyByt(false);
      setVybraneMistnosti((prev) => [...prev, prejmenovaniCil.id]);
    }

    setModalPrejmenovat(false);
    setPrejmenovaniCil(null);
    setNovyNazevMistnosti('');
  };

  const nastavitZakazanouZonu = async (idMistnosti, jeZakazana) => {
    if (!aktivniVysavac) return;

    const aktualizovanaRelace = {
      ...relace,
      zakazaneZony: {
        ...(relace.zakazaneZony || {}),
        [aktivniVysavac.did]: {
          ...(relace.zakazaneZony?.[aktivniVysavac.did] || {}),
          [idMistnosti]: jeZakazana,
        },
      },
    };

    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);

    if (jeZakazana) {
      setVybraneMistnosti((prev) => prev.filter((id) => id !== idMistnosti));
    }
    setModalZakazanaZona(false);
  };

  const otevritNovyPlan = () => {
    setEditovanyPlanId(null);
    setPlanHodina('');
    setPlanMinuta('');
    setPlanDny([]);
    setPlanMistnosti([]);
    setPlanTypUklidu(3);
    setModalPlan(true);
  };

  const otevritUpravuPlanu = (plan) => {
    if (!muzeUpravovatMistnosti) return;
    const [hStr, mStr] = (plan.cas || '').split(':');
    setEditovanyPlanId(plan.id);
    setPlanHodina(hStr || '');
    setPlanMinuta(mStr || '');
    setPlanDny(Array.isArray(plan.dny) ? [...plan.dny] : []);
    setPlanMistnosti(Array.isArray(plan.mistnosti) ? [...plan.mistnosti] : []);
    setPlanTypUklidu(plan.typUklidu || 3);
    setModalPlan(true);
  };

  const ulozitPlanUklidu = async () => {
    if (!aktivniVysavac) return;
    const hTrim = planHodina.trim();
    const mTrim = planMinuta.trim();

    if (hTrim === '' || mTrim === '') {
      Alert.alert('Zadejte čas spuštění', 'Vyplňte prosím hodinu i minutu, kdy má vysavač vyjet.');
      return;
    }

    const h = Math.min(23, Math.max(0, parseInt(hTrim, 10) || 0));
    const m = Math.min(59, Math.max(0, parseInt(mTrim, 10) || 0));
    const formatovanyCas = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

    let novySeznamPlanu;
    if (editovanyPlanId) {
      novySeznamPlanu = planyProTentoVysavac.map((p) =>
        p.id === editovanyPlanId
          ? {
              ...p,
              cas: formatovanyCas,
              dny: planDny,
              mistnosti: planMistnosti,
              typUklidu: planTypUklidu,
            }
          : p
      );
    } else {
      const novyPlan = {
        id: String(Date.now()),
        cas: formatovanyCas,
        dny: planDny,
        aktivni: true,
        mistnosti: planMistnosti,
        typUklidu: planTypUklidu,
      };
      novySeznamPlanu = [...planyProTentoVysavac, novyPlan];
    }

    const aktualizovanaRelace = {
      ...relace,
      planyUklidu: {
        ...(relace.planyUklidu || {}),
        [aktivniVysavac.did]: novySeznamPlanu,
      },
    };

    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
    await ulozPlanyUkliduDoCloudu(aktivniVysavac, novySeznamPlanu, relace);
    setEditovanyPlanId(null);
    setModalPlan(false);
  };

  const prepnoutAktivniPlan = async (idPlanu, novyStav) => {
    if (!aktivniVysavac) return;
    const novySeznamPlanu = planyProTentoVysavac.map((p) =>
      p.id === idPlanu ? { ...p, aktivni: novyStav } : p
    );

    const aktualizovanaRelace = {
      ...relace,
      planyUklidu: {
        ...(relace.planyUklidu || {}),
        [aktivniVysavac.did]: novySeznamPlanu,
      },
    };

    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
    await ulozPlanyUkliduDoCloudu(aktivniVysavac, novySeznamPlanu, relace);
  };

  const potvrditSmazaniPlanu = (plan) => {
    if (!aktivniVysavac) return;
    Alert.alert(
      '⚠️ Smazat plánovaný úklid?',
      `Opravdu chcete trvale odstranit plán v ${plan.cas} (${formatujDnyTydne(plan.dny)})? Plán se smaže i ze samotného vysavače.`,
      [
        { text: 'Zrušit', style: 'cancel' },
        {
          text: 'Smazat plán',
          style: 'destructive',
          onPress: async () => {
            const novySeznamPlanu = planyProTentoVysavac.filter((p) => p.id !== plan.id);
            const aktualizovanaRelace = {
              ...relace,
              planyUklidu: {
                ...(relace.planyUklidu || {}),
                [aktivniVysavac.did]: novySeznamPlanu,
              },
            };

            await ulozRelaci(aktualizovanaRelace);
            onAktualizovatRelaci(aktualizovanaRelace);
            await ulozPlanyUkliduDoCloudu(aktivniVysavac, novySeznamPlanu, relace);
          },
        },
      ]
    );
  };

  const vyzvyProTentoVysavac = aktivniVyzvy.filter(
    (v) => v.did === aktivniVysavac?.did
  );
  const jeAktualniVysavacBlokovan = vyzvyProTentoVysavac.length > 0;

  const vysavaceSProblemem = vysavace.filter((v) =>
    aktivniVyzvy.some((vyzva) => vyzva.did === v.did)
  );

  const maVybranyCokoliv = vybraneMistnosti.length > 0 || jeZvolenCelyByt;
  const maDostatekBaterie = (stavRobota?.baterie ?? 100) >= 15;
  const stavUmoznujeNovyUklid =
    !stavRobota || stavRobota.muzeSpustitNovyUklid !== false;

  const spustitUklidAkce = async (vlastniMistnosti = null, vlastniNastaveni = null) => {
    if (!aktivniVysavac) return;

    if (!muzeSpoustetUklid) {
      Alert.alert(
        'Omezené oprávnění',
        'Správce vám u tohoto účtu povolil pouze sledování stavu bez spouštění úklidu.'
      );
      return;
    }

    if (jeAktualniVysavacBlokovan) {
      Alert.alert(
        'Vysavač vyžaduje vyřešení problému',
        `Nejprve prosím vyřešte upozornění u vysavače ${aktivniVysavac.nazev} a potvrďte ho tlačítkem „Vše je již v pořádku“.`
      );
      return;
    }

    if (!maDostatekBaterie || !stavUmoznujeNovyUklid) {
      Alert.alert(
        'Vysavač není připraven ke spuštění',
        'Pro spuštění nového úklidu musí mít vysavač alespoň 15 % baterie a nesmí hlásit aktivní závadu.'
      );
      return;
    }

    if (jePozastaveno && vlastniMistnosti === null && vlastniNastaveni === null) {
      oznamHlasemSRespektemKNoci('Pokračuji v přerušeném úklidu.');
      setOdesilaPovel(true);
      try {
        await pokracovatVUklidu(aktivniVysavac, relace);
        setStavyVysavacu((prev) =>
          prev[aktivniVysavac.did]
            ? {
                ...prev,
                [aktivniVysavac.did]: {
                  ...prev[aktivniVysavac.did],
                  kodStavu: 2,
                  textStavu: 'Uklízí celý byt',
                  textBaterieVeStanici: '',
                },
              }
            : prev
        );
        setTimeout(() => obnovitStav(true, false), 2000);
      } catch (chyba) {
        Alert.alert('Chyba při pokračování v úklidu', chyba.message);
      } finally {
        setOdesilaPovel(false);
      }
      return;
    }

    const ciloveMistnosti = vlastniMistnosti ?? (jeZvolenCelyByt ? [] : vybraneMistnosti);
    const jeToCelyByt = vlastniMistnosti !== null ? vlastniMistnosti.length === 0 : jeZvolenCelyByt;

    if (!jeToCelyByt && ciloveMistnosti.length === 0) {
      return;
    }

    const parametry = vlastniNastaveni ?? {
      typUklidu,
      saciVykon,
      mnozstviVody,
      trasaUklidu,
      opakovani: opakovaniUklidu,
    };

    const nazvyVybranych = mistnostiVysavace
      .filter((m) => ciloveMistnosti.includes(m.id))
      .map((m) => m.nazev)
      .join(', ');

    const nazevRezimText =
      TYPY_UKLIDU.find((t) => t.id === Number(parametry.typUklidu))?.nazev || '';

    const zprava =
      ciloveMistnosti.length > 0
        ? `Spouštím úklid: ${nazvyVybranych || 'vybrané místnosti'}.`
        : `Spouštím úklid celého bytu (${nazevRezimText}) na vysavači ${aktivniVysavac.nazev}.`;
    oznamHlasemSRespektemKNoci(zprava);

    setOdesilaPovel(true);
    try {
      const odpoved = await spustitUklid(aktivniVysavac, ciloveMistnosti, parametry, relace);
      if (odpoved?.result?.code && odpoved.result.code !== 0) {
        Alert.alert(
          'Místnost se nepodařilo spustit',
          `Vysavač vrátil kód ${odpoved.result.code}.`
        );
      }
      setTimeout(() => obnovitStav(true, false), 2500);
    } catch (chyba) {
      Alert.alert('Povel se nepodařilo odeslat', chyba.message);
    } finally {
      setOdesilaPovel(false);
    }
  };

  const pozastavitAkce = async () => {
    oznamHlasemSRespektemKNoci('Úklid byl pozastaven.');
    setOdesilaPovel(true);
    try {
      await pozastavitUklid(aktivniVysavac, relace);
      if (aktivniVysavac?.did) {
        setStavyVysavacu((prev) =>
          prev[aktivniVysavac.did]
            ? {
                ...prev,
                [aktivniVysavac.did]: {
                  ...prev[aktivniVysavac.did],
                  kodStavu: 3,
                  textStavu: 'Úklid pozastaven',
                },
              }
            : prev
        );
      }
      setTimeout(() => obnovitStav(true, false), 1500);
    } catch (chyba) {
      Alert.alert('Chyba', chyba.message);
    } finally {
      setOdesilaPovel(false);
    }
  };

  const domuDoStaniceAkce = async () => {
    oznamHlasemSRespektemKNoci(`Posílám vysavač ${aktivniVysavac.nazev} zpět do stanice.`);
    setOdesilaPovel(true);
    try {
      await navratDoStanice(aktivniVysavac, relace);
      if (aktivniVysavac?.did) {
        setStavyVysavacu((prev) =>
          prev[aktivniVysavac.did]
            ? {
                ...prev,
                [aktivniVysavac.did]: {
                  ...prev[aktivniVysavac.did],
                  kodStavu: 6,
                  textStavu: 'Úklid přerušen a vrací se do stanice',
                },
              }
            : prev
        );
      }
      setTimeout(() => obnovitStav(true, false), 1500);
    } catch (chyba) {
      Alert.alert('Chyba', chyba.message);
    } finally {
      setOdesilaPovel(false);
    }
  };

  const prepniFunkciZakladny = async (klic, jeAktivni) => {
    if (!aktivniVysavac) return;
    const akceProApi = jeAktivni ? `stop_${klic}` : klic;

    const hlasoveZpravy = {
      odsat: 'Spouštím odsátí prachu ze zásobníku do stanice.',
      stop_odsat: 'Ukončuji odsávání prachu.',
      vyprat: 'Spouštím vyprání mopů v základně.',
      stop_vyprat: 'Ukončuji praní mopů v základně.',
      vysusit: 'Spouštím vysušení mopů v základně.',
      stop_vysusit: 'Ukončuji sušení mopů v základně.',
    };

    oznamHlasemSRespektemKNoci(hlasoveZpravy[akceProApi] || '');
    setOdesilaPovel(true);
    try {
      await spustitAkciZakladny(aktivniVysavac, akceProApi, relace);
      setAktivniStanice((prev) => ({
        ...prev,
        [aktivniVysavac.did]: {
          odsat: klic === 'odsat' ? !jeAktivni : false,
          vyprat: klic === 'vyprat' ? !jeAktivni : false,
          vysusit: klic === 'vysusit' ? !jeAktivni : false,
        },
      }));
      setTimeout(() => obnovitStav(true, false), 2000);
    } catch (chyba) {
      Alert.alert(
        'Stanice povel nepřijala',
        `Nepodařilo se provést akci základny (${chyba.message}).`
      );
    } finally {
      setOdesilaPovel(false);
    }
  };

  const sestavTextDiagnostiky = () => {
    const hlavicka = `=== DIAGNOSTIKA XIAOMÍČEK v1.0.4 (${new Date().toLocaleString('cs-CZ')}) ===`;
    const vlastnosti = (stavRobota?.diagnostikaMapy || [])
      .filter((radek) => !radek.startsWith('Akce MIoT:') && !radek.startsWith('Parametry MIoT:'))
      .join('\n');
    const komunikace = ziskejKomunikacniLog().slice(-8000);
    return `${hlavicka}\n\n--- STAV A MAPA ZE SERVERU ---\n${
      vlastnosti || 'Žádné vlastnosti'
    }\n\n--- POSLEDNÍ KOMUNIKACE ---\n${
      komunikace || 'Zatím neproběhl žádný příkaz'
    }`;
  };

  const zkopirovatDiagnostiku = async () => {
    try {
      await Share.share({
        message: sestavTextDiagnostiky(),
        title: 'Diagnostika Xiaomíček',
      });
    } catch (chyba) {
      Alert.alert('Chyba při sdílení výpisu', chyba.message);
    }
  };

  const otevritTvurceRutiny = async () => {
    setRutinaNazev('');
    setRutinaMistnosti([...vybraneMistnosti]);
    setRutinaTypUklidu(typUklidu);
    setRutinaSaciVykon(saciVykon);
    setRutinaMnozstviVody(mnozstviVody);
    setRutinaTrasaUklidu(trasaUklidu);
    setRutinaOpakovani(opakovaniUklidu);
    setModalRutina(true);

    setNacitaCloudMistnosti(true);
    try {
      await obnovitStav(true, false);
    } finally {
      setNacitaCloudMistnosti(false);
    }
  };

  const prepniMistnostVRutine = (mistnost) => {
    if (mistnost.jeZakazana) {
      setVybranaZakazanaZona(mistnost);
      setModalZakazanaZona(true);
      return;
    }
    setRutinaMistnosti((prev) =>
      prev.includes(mistnost.id)
        ? prev.filter((id) => id !== mistnost.id)
        : [...prev, mistnost.id]
    );
  };

  const ulozitNovouRutinu = async () => {
    const vybraneObjekty = mistnostiVysavace.filter((m) => rutinaMistnosti.includes(m.id));
    const typObj = TYPY_UKLIDU.find((t) => t.id === rutinaTypUklidu);

    const automatickyNazev =
      vybraneObjekty.length > 0
        ? `${vybraneObjekty.map((m) => m.nazev).join(' + ')} (dle mapy)`
        : `Celý byt (${typObj?.nazev || 'Úklid'})`;

    const novaRutina = {
      id: String(Date.now()),
      did: aktivniVysavac.did,
      nazev: rutinaNazev.trim() || automatickyNazev,
      mistnosti: rutinaMistnosti,
      nazvyMistnosti: vybraneObjekty.map((m) => m.nazev),
      nastaveni: {
        typUklidu: rutinaTypUklidu,
        saciVykon: rutinaSaciVykon,
        mnozstviVody: rutinaMnozstviVody,
        trasaUklidu: rutinaTrasaUklidu,
        opakovani: rutinaOpakovani,
      },
    };

    const aktualizovanaRelace = {
      ...relace,
      rutiny: [...(relace.rutiny || []), novaRutina],
    };

    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
    setModalRutina(false);
  };

  const smazatRutinu = async (idRutiny) => {
    const aktualizovanaRelace = {
      ...relace,
      rutiny: (relace.rutiny || []).filter((r) => r.id !== idRutiny),
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
  };

  const vytvoritProfilASdilet = async () => {
    const cisteJmeno = qrJmenoUzivatele.trim();
    if (cisteJmeno.length < 3) {
      Alert.alert(
        'Zadejte jméno uživatele',
        'Napište prosím alespoň 3 písmena do červeně označeného políčka (např. Maminka nebo Bratr).'
      );
      return;
    }
    if (qrVybraneDid.length === 0) {
      Alert.alert('Vyberte vysavač', 'Označte alespoň jeden vysavač ke sdílení.');
      return;
    }

    const opravneni =
      qrRole === 'VLASTNIK'
        ? {
            povolitVodu: opVoda,
            povolitVykon: opVykon,
            povolitRezimUklidu: opRezimUklidu,
            povolitOpakovani: opOpakovani,
          }
        : {
            povolitNotifikace: opNotifikace,
            povolitSpusteniUklidu: opSpustitUklid,
            povolitUpravuMistnosti: opUpravaMistnosti,
          };

    const stavajiciUzivatele = relace.sdileniUzivatele || [];
    const accessId = editovanyUzivatelId || `usr_${Date.now()}`;

    const novyProfil = {
      accessId,
      jmeno: cisteJmeno,
      role: qrRole,
      vysavaceDid: qrVybraneDid,
      opravneni,
      hesloSifry: qrHesloSifry.trim(),
      vytvoreno: Date.now(),
    };

    const novySeznam = editovanyUzivatelId
      ? stavajiciUzivatele.map((u) => (u.accessId === editovanyUzivatelId ? novyProfil : u))
      : [...stavajiciUzivatele, novyProfil];

    const seznamSledujicichProVlastnika = [
      { jmeno: 'Vladimír (Správce)', role: 'SPRAVCE', popis: 'Plná správa a dohled' },
      ...novySeznam
        .filter((u) => u.role === 'DOHLED')
        .map((u) => ({
          jmeno: u.jmeno,
          role: 'DOHLED',
          popis: popisOpravneniUzivatele(u),
        })),
    ];

    const vybraneObjektyVysavacu = vysavace.filter((v) => qrVybraneDid.includes(v.did));
    const balicekKod = vytvorSdilenyBalicek(
      { ...relace, mapyMistnosti: relace.mapyMistnosti || {} },
      vybraneObjektyVysavacu,
      novyProfil,
      qrHesloSifry.trim(),
      relace.rutiny || [],
      seznamSledujicichProVlastnika
    );

    const aktualizovanaRelace = {
      ...relace,
      sdileniUzivatele: novySeznam,
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);

    setVygenerovanyBalicek({
      profil: novyProfil,
      kod: balicekKod,
    });
    setEditovanyUzivatelId(null);
  };

  const odeslatKodPresWhatsApp = async (jmeno, kod, jePrikaz = false, popisAkce = '') => {
    const zprava = jePrikaz
      ? `Ahoj ${jmeno}, posílám ti kód pro aplikaci Xiaomíček (${popisAkce}). Otevři aplikaci Xiaomíček → „🔑 Kód od správce“ a vlož tento kód:\n\n${kod}`
      : `Ahoj ${jmeno}, posílám ti přístup do aplikace Xiaomíček pro ovládání vysavače. Nainstaluj si aplikaci Xiaomíček, na úvodní obrazovce klepni na „🔑 Vložit aktivační kód (z WhatsAppu)“ a vlož tento kód:\n\n${kod}`;

    try {
      await Share.share({ message: zprava });
    } catch (e) {
      Alert.alert('Chyba sdílení', e.message);
    }
  };

  const vygenerovatSpravcovskyPrikaz = async (uzivatelProfil, typPrikazu) => {
    const stavajici = relace.sdileniUzivatele || [];
    const seznamSledujicich = [
      { jmeno: 'Vladimír (Správce)', role: 'SPRAVCE', popis: 'Plná správa a dohled' },
      ...stavajici
        .filter((u) => u.role === 'DOHLED')
        .map((u) => ({
          jmeno: u.jmeno,
          role: 'DOHLED',
          popis: popisOpravneniUzivatele(u),
        })),
    ];

    const kod = vytvorSpravcovskyPrikazKod(
      typPrikazu,
      uzivatelProfil,
      uzivatelProfil.hesloSifry || '',
      seznamSledujicich
    );

    if (typPrikazu === 'DEAKTIVACE') {
      const aktualizovanaRelace = {
        ...relace,
        sdileniUzivatele: stavajici.filter((u) => u.accessId !== uzivatelProfil.accessId),
      };
      await ulozRelaci(aktualizovanaRelace);
      onAktualizovatRelaci(aktualizovanaRelace);
    }

    const nazvyAkci = {
      AKTUALIZACE: 'Aktualizace oprávnění',
      RESET: 'Reset lokálních dat aplikace',
      DEAKTIVACE: 'Okamžitá deaktivace a odhlášení účtu',
    };

    await odeslatKodPresWhatsApp(uzivatelProfil.jmeno, kod, true, nazvyAkci[typPrikazu]);
  };

  const zpracovatPrijatyKodSpravce = async () => {
    try {
      const vysledek = rozbalitKodSpravce(prijatyKodText, prijateHesloText);

      if (vysledek.akce === 'AKTUALIZACE') {
        const aktualizovanaRelace = {
          ...relace,
          role: vysledek.role || relace.role,
          jmenoUzivatele: vysledek.jmenoUzivatele || relace.jmenoUzivatele,
          opravneni: vysledek.opravneni || relace.opravneni,
          sledujici: vysledek.sledujici || relace.sledujici,
        };
        await ulozRelaci(aktualizovanaRelace);
        onAktualizovatRelaci(aktualizovanaRelace);
        setModalPrijmoutKod(false);
        setPrijatyKodText('');
        Alert.alert('Oprávnění aktualizována', 'Nastavení oprávnění od správce bylo úspěšně použito.');
        return;
      }

      if (vysledek.akce === 'RESET') {
        const resetovanaRelace = {
          ...relace,
          vlastniNazvyMistnosti: {},
          zakazaneZony: {},
          rutiny: [],
        };
        await ulozRelaci(resetovanaRelace);
        onAktualizovatRelaci(resetovanaRelace);
        setModalPrijmoutKod(false);
        setPrijatyKodText('');
        Alert.alert('Aplikace resetována', 'Lokální nastavení a rutiny byly resetovány podle pokynu správce.');
        return;
      }

      if (vysledek.akce === 'DEAKTIVACE') {
        await zastavitHlidaniNaPozadi();
        await odhlasitSe();
        setModalPrijmoutKod(false);
        Alert.alert('Přístup ukončen', 'Správce deaktivoval tento sdílený přístup.');
        onOdhlasit();
        return;
      }

      Alert.alert('Info', 'Tento kód je aktivační balíček pro nové přihlášení.');
    } catch (chyba) {
      Alert.alert('Chyba ověření kódu', chyba.message);
    }
  };

  const ulozitZamekNastaveni = async (zapnuto, biometrie) => {
    const pin = novyPinVstup.trim();
    if (zapnuto && pin.length < 4) {
      Alert.alert('Zadejte PIN', 'Pro zapnutí zámku zadejte alespoň 4místný číselný PIN.');
      return;
    }
    const novyZamek = { zapnuto, pin, biometrie };
    await ulozNastaveniZamku(novyZamek);
    setZamekStav(novyZamek);
    Alert.alert(
      zapnuto ? 'Zámek aktivován' : 'Zámek vypnut',
      zapnuto
        ? 'Při příštím otevření bude aplikace Xiaomíček chráněna otiskem prstu a PINem.'
        : 'Ochrana při spuštění byla vypnuta.'
    );
  };

  const zmenitHlas = async (zmena) => {
    const aktualizovanaRelace = {
      ...relace,
      nastaveniHlasu: { ...nastaveniHlasu, ...zmena },
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
  };

  const zmenitNocniKlid = async (zmena) => {
    const aktualizovanaRelace = {
      ...relace,
      nocniKlid: { ...nocniKlid, ...zmena },
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
  };

  const ulozitNastaveniHlasuANoci = async () => {
    const aktualizovanaRelace = {
      ...relace,
      nastaveniHlasu: { ...nastaveniHlasu },
      nocniKlid: { ...nocniKlid },
    };
    await ulozRelaci(aktualizovanaRelace);
    onAktualizovatRelaci(aktualizovanaRelace);
    Alert.alert(
      'Nastavení uloženo',
      'Nastavení hlasitosti a nočního klidu bylo úspěšně uloženo.'
    );
  };

  const potvrditOdhlaseni = () => {
    Alert.alert('Odhlásit se', 'Opravdu chcete odpojit účet z tohoto telefonu?', [
      { text: 'Zrušit', style: 'cancel' },
      {
        text: 'Odhlásit',
        style: 'destructive',
        onPress: async () => {
          await zastavitHlidaniNaPozadi();
          await odhlasitSe();
          onOdhlasit();
        },
      },
    ]);
  };

  const rutinyProTentoVysavac = (relace.rutiny || []).filter(
    (r) => r.did === aktivniVysavac?.did
  );

  const seznamSpotrebnichDilu = [
    {
      klic: 'hlavniKartac',
      nazev: 'Hlavní kartáč',
      procenta: stavRobota?.zivotnostDilu?.hlavniKartac,
    },
    {
      klic: 'bocniKartac',
      nazev: 'Boční kartáček',
      procenta: stavRobota?.zivotnostDilu?.bocniKartac,
    },
    {
      klic: 'filtr',
      nazev: 'HEPA filtr',
      procenta: stavRobota?.zivotnostDilu?.filtr,
    },
  ];

  const nazvyMistnostiVEditoruPlanu =
    planMistnosti.length > 0
      ? mistnostiVysavace
          .filter((m) => planMistnosti.includes(m.id))
          .map((m) => m.nazev)
          .join(', ')
      : '';
  const nazevTypuVEditoruPlanu =
    TYPY_UKLIDU.find((t) => t.id === planTypUklidu)?.nazev || 'Vysávání a vytírání';

  const seznamSledujicich = relace.sledujici || [
    { jmeno: 'Vladimír (Správce)', role: 'SPRAVCE', popis: 'Plná správa a dohled' },
  ];

  const popisZvolenehoCelehoBytu = `${
    TYPY_UKLIDU.find((t) => t.id === typUklidu)?.nazev || 'Vysávání a vytírání'
  } • ${SACI_VYKONY.find((v) => v.id === saciVykon)?.nazev || 'Standard'}${
    typUklidu !== 1 ? ` • Voda ${mnozstviVody}` : ''
  } • ${TRASY_UKLIDU.find((t) => t.id === trasaUklidu)?.nazev || 'Standardní'} • ${opakovaniUklidu}×`;

  return (
    <SafeAreaView style={styles.obrazovka} edges={['top', 'bottom']}>
      {/* PŘEHLEDNÁ HORNÍ LIŠTA */}
      <View style={styles.horniLista}>
        <View style={styles.horniRadekInfo}>
          <Text style={styles.appNadpis}>Xiaomíček</Text>
          <View style={styles.roleOdznak}>
            <Text style={styles.rolePopisek}>
              {jeSpravce
                ? '👑 Správce'
                : jeVlastnik
                ? '🏠 Uživatel (vlastník)'
                : '👁️ Uživatel (dohled)'}
            </Text>
          </View>
        </View>

        <View style={styles.horniTlacitka}>
          <TouchableOpacity style={styles.ikonaBtn} onPress={() => setModalNastaveni(true)}>
            <Text style={styles.ikonaBtnText}>⚙️ Nastavení</Text>
          </TouchableOpacity>

          {jeSpravce ? (
            <TouchableOpacity style={styles.ikonaBtn} onPress={() => setModalQr(true)}>
              <Text style={styles.ikonaBtnText}>👥 Sdílení</Text>
            </TouchableOpacity>
          ) : (
            <>
              {jeVlastnik && (
                <TouchableOpacity
                  style={styles.ikonaBtn}
                  onPress={() => setModalSledujici(true)}
                >
                  <Text style={styles.ikonaBtnText}>👁️ Sledující</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.ikonaBtn}
                onPress={() => setModalPrijmoutKod(true)}
              >
                <Text style={styles.ikonaBtnText}>🔑 Kód</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity style={styles.odhlasitBtn} onPress={potvrditOdhlaseni}>
            <Text style={styles.odhlasitText}>Odhlásit</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* PŘEPÍNAČ VYSAVAČŮ */}
      {vysavace.length > 1 && (
        <View style={styles.prepinacVysavacu}>
          {vysavace.map((v, idx) => {
            const aktivni = idx === vybranyIndex;
            const maChybu = aktivniVyzvy.some((vyzva) => vyzva.did === v.did);
            return (
              <TouchableOpacity
                key={v.did}
                style={[
                  styles.zalozkaVysavac,
                  aktivni && styles.zalozkaVysavacAktivni,
                  maChybu && !aktivni && styles.zalozkaVysavacChyba,
                ]}
                onPress={() => {
                  setVybranyIndex(idx);
                  setZobrazitVsechnaHlaseni(false);
                }}
              >
                <Image
                  source={require('../../assets/logo-vysavac.png')}
                  style={styles.zalozkaIkonaVysavac}
                  resizeMode="contain"
                />
                <Text
                  style={[
                    styles.zalozkaVysavacText,
                    aktivni && styles.zalozkaVysavacTextAktivni,
                    maChybu && !aktivni && styles.zalozkaVysavacChybaText,
                  ]}
                  numberOfLines={1}
                >
                  {v.nazev}
                </Text>
                {maChybu && <Text style={styles.zalozkaVykricnik}>⚠️</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {vysavaceSProblemem.length >= 2 && (
        <View style={styles.globalniChybaLista}>
          <Text style={styles.globalniChybaText} numberOfLines={3}>
            ⚠️ Pozor! Více vysavačů ({vysavaceSProblemem.map((v) => v.nazev).join(', ')}) hlásí
            problém vyžadující vyřešení. Klepněte nahoře na příslušný vysavač a závadu potvrďte.
          </Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.obsah}
        refreshControl={
          <RefreshControl refreshing={nacitaStav} onRefresh={() => obnovitStav(false, false)} />
        }
      >
        {vysavaceSProblemem.length === 1 && !jeAktualniVysavacBlokovan && (
          <TouchableOpacity
            style={styles.upozorneniJinyVysavacKarta}
            onPress={() => {
              const cilovyIdx = vysavace.findIndex(
                (v) => v.did === vysavaceSProblemem[0].did
              );
              if (cilovyIdx >= 0) setVybranyIndex(cilovyIdx);
            }}
          >
            <View style={styles.vyzvaStitekVysavace}>
              <Image
                source={require('../../assets/logo-vysavac.png')}
                style={styles.vyzvaMalaIkona}
                resizeMode="contain"
              />
              <Text style={styles.vyzvaStitekText} numberOfLines={1}>
                PROBLÉM U VYSAVAČE: {vysavaceSProblemem[0].nazev}
              </Text>
            </View>
            <Text style={styles.vyzvaText}>
              {aktivniVyzvy[0]?.nazev} — klepněte zde pro přepnutí na tento vysavač a vyřešení.
            </Text>
          </TouchableOpacity>
        )}

        {vyzvyProTentoVysavac.map((vyzva) => (
          <View key={vyzva.klic} style={styles.vyzvaKarta}>
            <View style={styles.vyzvaStitekVysavace}>
              <Image
                source={require('../../assets/logo-vysavac.png')}
                style={styles.vyzvaMalaIkona}
                resizeMode="contain"
              />
              <Text style={styles.vyzvaStitekText} numberOfLines={1}>
                VYSAVAČ: {vyzva.vysavacNazev}
              </Text>
            </View>
            <Text style={styles.vyzvaNadpis}>⚠️ {vyzva.nazev}</Text>
            <Text style={styles.vyzvaText}>{vyzva.hlaska}</Text>
            <Text style={styles.vyzvaBlokaceInfo}>
              🔒 Vysavač je do potvrzení vyřešení pozastaven. Po odstranění závady stiskněte zelené
              tlačítko níže.
            </Text>
            <View style={styles.vyzvaAkceRadek}>
              <TouchableOpacity
                style={styles.vyzvaPrectiBtn}
                onPress={() => prectiHlasem(vyzva.hlaska, nastaveniHlasu)}
              >
                <Text style={styles.vyzvaPrectiText}>🔊 Přečíst znovu</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.provedenoBtn}
                onPress={() => potvrditVyzvuProvedeno(vyzva.klic)}
              >
                <Text style={styles.provedenoText}>✅ Vše je již v pořádku</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {/* KARTA AKTUÁLNÍHO STAVU VYSAVAČE (11 STAVŮ + ŠTÍTEK NABÍJENÍ / NABITO POD BATERIÍ) */}
        <View style={styles.karta}>
          <View style={styles.stavHlavicka}>
            <View style={{ flex: 1 }}>
              <Text style={styles.nazevVysavace}>{aktivniVysavac?.nazev}</Text>
              <Text style={styles.stavText}>
                {stavRobota?.textStavu ||
                  (nacitaStav ? 'Synchronizuji stav...' : 'Připraven ve stanici k úklidu')}
              </Text>
            </View>

            <View style={{ alignItems: 'center', flexShrink: 0 }}>
              <View style={[styles.baterieOdznak, { backgroundColor: barvyBaterie.pozadi }]}>
                <Text style={[styles.baterieText, { color: barvyBaterie.text }]}>
                  {barvyBaterie.ikona} {stavRobota ? `${stavRobota.baterie} %` : '100 %'}
                </Text>
              </View>
              {Boolean(stavRobota?.textBaterieVeStanici) && (
                <Text
                  style={[
                    styles.baterieStitekPod,
                    {
                      color:
                        stavRobota.textBaterieVeStanici === 'Nabito' ? '#166534' : '#1D4ED8',
                    },
                  ]}
                >
                  {stavRobota.textBaterieVeStanici}
                </Text>
              )}
            </View>
          </View>

          <Text style={styles.modelText}>Model: {aktivniVysavac?.model}</Text>
        </View>

        {/* HLÁŠENÍ VYSAVAČE ZE SERVERU (ZÁKLADNÍ 24H / ROZŠÍŘENÉ TÝDEN-MĚSÍC-ROK) */}
        <View style={styles.karta}>
          <Text style={styles.sekceNadpis}>📋 Hlášení vysavače ze serveru</Text>
          <View style={styles.sekcePodHlavickaRadek}>
            <TouchableOpacity
              style={styles.pridatRutinuBtn}
              onPress={() => obnovitStav(false, false)}
            >
              <Text style={styles.pridatRutinuText}>🔄 Obnovit</Text>
            </TouchableOpacity>
          </View>

          {rezimZobrazeniHlaseni === 'ROZSIRENE' ? (
            <View style={[styles.volbyRadek, { marginBottom: 10 }]}>
              {OBDOBI_ROZSIRENE.map((obd) => {
                const aktivni = vybraneObdobiHlaseni === obd.id;
                return (
                  <TouchableOpacity
                    key={obd.id}
                    style={[
                      styles.obdobiTabBtn,
                      aktivni && styles.obdobiTabBtnAktivni,
                    ]}
                    onPress={() => {
                      setVybraneObdobiHlaseni(obd.id);
                      setZobrazitVsechnaHlaseni(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.obdobiTabText,
                        aktivni && styles.obdobiTabTextAktivni,
                      ]}
                    >
                      {obd.nazev}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <Text style={styles.rezimHlaseniPodtitul}>
              Základní zobrazení: posledních 24 hodin
            </Text>
          )}

          {filtrovanaHlaseni.length === 0 ? (
            <Text style={styles.prazdnyText}>
              {rezimZobrazeniHlaseni === 'ZAKLADNI'
                ? 'Za posledních 24 hodin nejsou evidována žádná hlášení.'
                : 'Ve zvoleném období nejsou evidována žádná hlášení.'}
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {viditelnaHlaseni.map((zprava) => {
                const jeVarovani = zprava.typ === 'varovani';
                return (
                  <View
                    key={zprava.id}
                    style={[
                      styles.serverHlaseniPolozka,
                      jeVarovani && styles.serverHlaseniVarovani,
                    ]}
                  >
                    <View style={styles.serverHlaseniHlavicka}>
                      <Text
                        style={[
                          styles.serverHlaseniStitek,
                          jeVarovani && { color: '#B91C1C' },
                        ]}
                      >
                        {jeVarovani ? '⚠️ UPOZORNĚNÍ' : 'ℹ️ PROVOZNÍ HLÁŠENÍ'}
                      </Text>
                      {Boolean(zprava.casText) && (
                        <Text style={styles.serverHlaseniCas}>{zprava.casText}</Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.serverHlaseniText,
                        jeVarovani && { color: '#7F1D1D', fontWeight: '800' },
                      ]}
                    >
                      {zprava.text}
                    </Text>
                    {Boolean(zprava.detail) && (
                      <Text style={styles.serverHlaseniDetail}>{zprava.detail}</Text>
                    )}
                  </View>
                );
              })}

              {filtrovanaHlaseni.length > vychoziPocetHlaseni && (
                <TouchableOpacity
                  style={styles.zobrazitViceHlaseniBtn}
                  onPress={() => setZobrazitVsechnaHlaseni((prev) => !prev)}
                >
                  <Text style={styles.zobrazitViceHlaseniText}>
                    {zobrazitVsechnaHlaseni
                      ? '▲ Sbalit ostatní hlášení'
                      : rezimZobrazeniHlaseni === 'ZAKLADNI'
                      ? `▼ Zobrazit ostatní hlášení za 24 hodin (${filtrovanaHlaseni.length})`
                      : `▼ Zobrazit všechna hlášení (${filtrovanaHlaseni.length})`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* MÍSTNOSTI + DOMINANTNÍ TLAČÍTKO „UKLIDIT CELÝ BYT S VOLBOU ÚKLIDU“ */}
        <View style={styles.karta}>
          <Text style={styles.sekceNadpis}>🗺️ Vyberte místnosti nebo celý byt</Text>
          <View style={styles.sekcePodHlavickaRadek}>
            <TouchableOpacity
              style={styles.pridatRutinuBtn}
              onPress={() => obnovitStav(false, true)}
              disabled={aktualizujeMapu}
            >
              <Text style={styles.pridatRutinuText}>
                {aktualizujeMapu ? '⏳ Načítám...' : '🔄 Aktualizovat'}
              </Text>
            </TouchableOpacity>
            {muzeUpravovatMistnosti && (
              <TouchableOpacity
                style={styles.pridatRutinuBtn}
                onPress={() => setModalCloudMapa(true)}
              >
                <Text style={styles.pridatRutinuText}>⚙️ Správa</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.infoMistnostiBox}>
            <Text style={styles.infoMistnostiText}>
              ℹ️ Úklid vybraných místností proběhne dle nastavení v aplikaci Xiaomi Home. Pro
              úklid celého bytu s vlastní volbou režimu použijte tlačítko níže.
            </Text>
          </View>

          {mistnostiVysavace.length === 0 ? (
            <View style={styles.prazdnaMapaBox}>
              {(nacitaStav || aktualizujeMapu) && (
                <ActivityIndicator size="small" color="#2563EB" style={{ marginBottom: 8 }} />
              )}
              <Text style={styles.prazdnaMapaText}>
                {nacitaStav || aktualizujeMapu
                  ? 'Stahuji aktuální mapu místností ze serveru Xiaomi...'
                  : 'Místnosti se ze serveru zatím nenačetly. Klepněte na „⚙️ Správa → Obnovit 4 místnosti z nové mapy“ nebo zvolte úklid celého bytu níže.'}
              </Text>
            </View>
          ) : (
            <View style={styles.mistnostiJednotnaMrizka}>
              {mistnostiVysavace.map((m) => {
                const vybrana = vybraneMistnosti.includes(m.id);
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      styles.mistnostJednotnaKarta,
                      vybrana && styles.mistnostJednotnaKartaVybrana,
                      m.jeZakazana && styles.mistnostZakazanaKarta,
                      m.jeNepojmenovana && !vybrana && !m.jeZakazana && styles.mistnostNepojmenovanaKarta,
                    ]}
                    onPress={() => klepnutiNaMistnost(m)}
                    onLongPress={() => {
                      if (!muzeUpravovatMistnosti) return;
                      setPrejmenovaniCil(m);
                      setNovyNazevMistnosti(m.nazev);
                      setModalPrejmenovat(true);
                    }}
                  >
                    <Text
                      style={[
                        styles.mistnostJednotnaText,
                        vybrana && styles.mistnostJednotnaTextVybrana,
                        m.jeZakazana && styles.mistnostZakazanaText,
                      ]}
                      numberOfLines={2}
                    >
                      {m.jeZakazana ? '🚫 ' : vybrana ? '✓ ' : m.jeNepojmenovana ? '❓ ' : ''}
                      {m.nazev}
                    </Text>
                    {m.jeZakazana && (
                      <Text style={styles.zakazanaStitek}>ZAKÁZANÁ ZÓNA</Text>
                    )}
                    {m.jeNepojmenovana && !m.jeZakazana && (
                      <Text style={styles.nepojmenovanaStitek}>Bez názvu</Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.celyBytDominantniBtn,
              jeZvolenCelyByt && styles.celyBytDominantniBtnAktivni,
            ]}
            onPress={otevritVolbuCelehoBytu}
          >
            <Text
              style={[
                styles.celyBytDominantniNadpis,
                jeZvolenCelyByt && { color: '#FFFFFF' },
              ]}
            >
              {jeZvolenCelyByt
                ? '✓ Uklidit celý byt s volbou úklidu'
                : '🏠 Uklidit celý byt s volbou úklidu'}
            </Text>
            {jeZvolenCelyByt && (
              <Text style={styles.celyBytDominantniPodtitul}>{popisZvolenehoCelehoBytu}</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* HLAVNÍ OVLÁDACÍ TLAČÍTKA */}
        <View style={styles.ovladaniBox}>
          <TouchableOpacity
            style={[
              styles.startBtn,
              (odesilaPovel ||
                jeAktualniVysavacBlokovan ||
                !muzeSpoustetUklid ||
                !maDostatekBaterie ||
                !stavUmoznujeNovyUklid ||
                (!jePozastaveno && !maVybranyCokoliv)) &&
                styles.startBtnBlokovane,
            ]}
            onPress={() => spustitUklidAkce()}
            disabled={
              odesilaPovel ||
              jeAktualniVysavacBlokovan ||
              !muzeSpoustetUklid ||
              !maDostatekBaterie ||
              !stavUmoznujeNovyUklid ||
              (!jePozastaveno && !maVybranyCokoliv)
            }
          >
            <Text style={styles.startBtnText}>
              {jeAktualniVysavacBlokovan
                ? '🔒 Nejprve potvrďte vyřešení problému výše'
                : !maDostatekBaterie
                ? '🪫 Nízká baterie — nejprve nabijte nad 15 %'
                : !muzeSpoustetUklid
                ? '👁️ Režim pouze ke čtení'
                : jePozastaveno
                ? '▶️ Pokračovat v úklidu'
                : '▶️ SPUSTIT VYBRANÝ ÚKLID'}
            </Text>
          </TouchableOpacity>

          <View style={styles.dvojTlacitka}>
            <TouchableOpacity
              style={styles.pauzaBtn}
              onPress={pozastavitAkce}
              disabled={odesilaPovel}
            >
              <Text style={styles.pauzaBtnText}>⏸️ Pozastavit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.domuBtn}
              onPress={domuDoStaniceAkce}
              disabled={odesilaPovel}
            >
              <Text style={styles.domuBtnText}>🔌 Domů do stanice</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* FUNKCE ZÁKLADNY */}
        <View style={styles.karta}>
          <Text style={styles.sekceNadpis}>🏠 Funkce základny</Text>
          <Text style={styles.napovedaText}>
            Klepnutím spustíte údržbu ve stanici; dalším klepnutím na červené tlačítko ji kdykoliv
            ukončíte:
          </Text>
          <View style={styles.staniceTlacitkaRadek}>
            <TouchableOpacity
              style={[
                styles.staniceBtnBase,
                probihaOdsavani ? styles.staniceBtnStop : styles.staniceBtnOdsat,
              ]}
              onPress={() => prepniFunkciZakladny('odsat', probihaOdsavani)}
              disabled={odesilaPovel}
            >
              <Text style={styles.staniceIkona}>{probihaOdsavani ? '⏹️' : '🗑️'}</Text>
              <Text
                style={[
                  styles.staniceBtnTextBase,
                  probihaOdsavani ? styles.staniceTextStop : styles.staniceTextOdsat,
                ]}
                numberOfLines={2}
              >
                {probihaOdsavani ? 'Ukončit odsávání' : 'Odsát prach'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.staniceBtnBase,
                probihaPrani ? styles.staniceBtnStop : styles.staniceBtnVyprat,
              ]}
              onPress={() => prepniFunkciZakladny('vyprat', probihaPrani)}
              disabled={odesilaPovel}
            >
              <Text style={styles.staniceIkona}>{probihaPrani ? '⏹️' : '🧼'}</Text>
              <Text
                style={[
                  styles.staniceBtnTextBase,
                  probihaPrani ? styles.staniceTextStop : styles.staniceTextVyprat,
                ]}
                numberOfLines={2}
              >
                {probihaPrani ? 'Ukončit praní' : 'Vyprat mopy'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.staniceBtnBase,
                probihaSuseni ? styles.staniceBtnStop : styles.staniceBtnVysusit,
              ]}
              onPress={() => prepniFunkciZakladny('vysusit', probihaSuseni)}
              disabled={odesilaPovel}
            >
              <Text style={styles.staniceIkona}>{probihaSuseni ? '⏹️' : '💨'}</Text>
              <Text
                style={[
                  styles.staniceBtnTextBase,
                  probihaSuseni ? styles.staniceTextStop : styles.staniceTextVysusit,
                ]}
                numberOfLines={2}
              >
                {probihaSuseni ? 'Ukončit sušení' : 'Vysušit mopy'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ÚDRŽBA A KONTROLA SENZORŮ */}
        <View style={styles.karta}>
          <Text style={styles.sekceNadpis}>🔍 Údržba a kontrola senzorů</Text>
          <View style={styles.sekcePodHlavickaRadek}>
            <TouchableOpacity
              style={styles.pridatRutinuBtn}
              onPress={() =>
                modalSenzory ? ukoncitKontroluSenzoru() : spustitKontroluSenzoru()
              }
            >
              <Text style={styles.pridatRutinuText}>
                {modalSenzory ? '⏹️ Ukončit kontrolu' : '🔍 Zkontrolovat senzory'}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.napovedaText}>
            Přehled opotřebení dílů ze serveru a kontrolní seznam senzorů na vysavači i na
            základně proti prachu a pavučinám.
          </Text>

          <View style={styles.dilySeznam}>
            {seznamSpotrebnichDilu.map((dil) => {
              const hodnota = typeof dil.procenta === 'number' ? dil.procenta : null;
              const nizkaZivotnost = hodnota !== null && hodnota <= 15;
              return (
                <View key={dil.klic} style={styles.dilRadek}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dilNazev}>
                      {dil.nazev}:{' '}
                      <Text
                        style={{
                          fontWeight: '800',
                          color: nizkaZivotnost ? '#DC2626' : '#0F172A',
                        }}
                      >
                        {hodnota !== null ? `${hodnota} %` : '–'}
                      </Text>
                    </Text>
                    {hodnota !== null && (
                      <View style={styles.dilListaPozadi}>
                        <View
                          style={[
                            styles.dilListaVypln,
                            {
                              width: `${Math.min(100, Math.max(0, hodnota))}%`,
                              backgroundColor: nizkaZivotnost ? '#DC2626' : '#2563EB',
                            },
                          ]}
                        />
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* RYCHLÉ RUTINY JEDNÍM KLEPNUTÍM */}
        <View style={styles.karta}>
          <Text style={styles.sekceNadpis}>⚡ Rychlé rutiny jedním klepnutím</Text>
          {muzeUpravovatMistnosti && (
            <View style={styles.sekcePodHlavickaRadek}>
              <TouchableOpacity style={styles.pridatRutinuBtn} onPress={otevritTvurceRutiny}>
                <Text style={styles.pridatRutinuText}>+ Nová</Text>
              </TouchableOpacity>
            </View>
          )}

          {rutinyProTentoVysavac.length === 0 ? (
            <Text style={styles.prazdnyText}>
              Klepněte na „+ Nová“ — nastavíte si vlastní rutinu pro vybrané místnosti nebo celý
              byt jedním stiskem.
            </Text>
          ) : (
            rutinyProTentoVysavac.map((rutina) => {
              const popisRezim =
                TYPY_UKLIDU.find((t) => t.id === rutina.nastaveni?.typUklidu)?.nazev || '';
              return (
                <View key={rutina.id} style={styles.rutinaRadek}>
                  <TouchableOpacity
                    style={[
                      styles.rutinaSpustitBtn,
                      (jeAktualniVysavacBlokovan || !muzeSpoustetUklid) && styles.neaktivni,
                    ]}
                    onPress={() => spustitUklidAkce(rutina.mistnosti, rutina.nastaveni)}
                    disabled={odesilaPovel || jeAktualniVysavacBlokovan || !muzeSpoustetUklid}
                  >
                    <Text style={styles.rutinaNazev}>▶️ {rutina.nazev}</Text>
                    <Text style={styles.rutinaDetail}>
                      {rutina.nazvyMistnosti?.length > 0
                        ? `${rutina.nazvyMistnosti.join(', ')} • Dle nastavení mapy`
                        : `Celý byt • ${popisRezim}`}
                    </Text>
                  </TouchableOpacity>
                  {muzeUpravovatMistnosti && (
                    <TouchableOpacity
                      style={styles.smazatRutinuBtn}
                      onPress={() => smazatRutinu(rutina.id)}
                    >
                      <Text style={styles.smazatRutinuText}>✕</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </View>

        {/* PLÁNOVANÝ ÚKLID (ČASOVAČ) */}
        <View style={styles.karta}>
          <Text style={styles.sekceNadpis}>⏰ Plánovaný úklid (časovač)</Text>
          {muzeUpravovatMistnosti && (
            <View style={styles.sekcePodHlavickaRadek}>
              <TouchableOpacity style={styles.pridatRutinuBtn} onPress={otevritNovyPlan}>
                <Text style={styles.pridatRutinuText}>+ Přidat plán</Text>
              </TouchableOpacity>
            </View>
          )}

          {planyProTentoVysavac.length === 0 ? (
            <Text style={styles.prazdnyText}>
              Zatím není nastaven žádný automatický čas úklidu. Klepněte na „+ Přidat plán“ pro
              nastavení dne a hodiny, kdy má vysavač sám vyjet.
            </Text>
          ) : (
            planyProTentoVysavac.map((plan) => {
              const popisRezim =
                TYPY_UKLIDU.find((t) => t.id === plan.typUklidu)?.nazev || 'Pouze vysávání';
              const jeCelyByt = !plan.mistnosti || plan.mistnosti.length === 0;
              const nazvyMistnostiPlanu = !jeCelyByt
                ? mistnostiVysavace
                    .filter((m) => plan.mistnosti.includes(m.id))
                    .map((m) => m.nazev)
                    .join(', ')
                : '';

              return (
                <View key={plan.id} style={styles.planRadek}>
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={() => otevritUpravuPlanu(plan)}
                    disabled={!muzeUpravovatMistnosti}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.planCasText, !plan.aktivni && { color: '#94A3B8' }]}>
                        {plan.cas}
                      </Text>
                      {muzeUpravovatMistnosti && (
                        <Text style={styles.planUpravitStitek}>✏️ Upravit</Text>
                      )}
                    </View>
                    <Text style={styles.planDetailText}>
                      {formatujDnyTydne(plan.dny)}
                      {jeCelyByt ? ` • ${popisRezim}` : ''}
                    </Text>
                    <Text style={styles.planRozsahText}>
                      {jeCelyByt
                        ? '🏠 Úklid celého bytu'
                        : `📍 Místnosti: ${nazvyMistnostiPlanu || 'Vybrané místnosti'}`}
                    </Text>
                  </TouchableOpacity>
                  <Switch
                    value={Boolean(plan.aktivni)}
                    onValueChange={(val) => prepnoutAktivniPlan(plan.id, val)}
                  />
                  {muzeUpravovatMistnosti && (
                    <TouchableOpacity
                      style={[styles.smazatRutinuBtn, { paddingVertical: 8, paddingHorizontal: 10 }]}
                      onPress={() => potvrditSmazaniPlanu(plan)}
                    >
                      <Text style={styles.smazatRutinuText}>✕</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* MODÁLNÍ OKNO: ROZCESTNÍK NASTAVENÍ */}
      <Modal visible={modalNastaveni} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>⚙️ Nastavení aplikace</Text>
            <Text style={styles.napovedaText}>
              Veškeré nastavení hlídání, notifikací, zobrazení hlášení a zabezpečení na jednom
              místě:
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ gap: 10, marginTop: 4 }}>
                <TouchableOpacity
                  style={styles.nastaveniPolozkaBtn}
                  onPress={() => {
                    setModalNastaveni(false);
                    setModalPozadiAHlaseni(true);
                  }}
                >
                  <Text style={styles.nastaveniPolozkaIkona}>🔔</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nastaveniPolozkaNadpis}>
                      Hlídání na pozadí a zobrazení hlášení
                    </Text>
                    <Text style={styles.nastaveniPolozkaPopis}>
                      {sluzbaNaPozadiBezi ? '✅ Aktivní' : '⚠️ Pozastaveno'} • Režim:{' '}
                      {rezimZobrazeniHlaseni === 'ZAKLADNI' ? 'Základní (24h)' : 'Rozšířené'}
                    </Text>
                  </View>
                  <Text style={styles.nastaveniSipka}>›</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.nastaveniPolozkaBtn}
                  onPress={() => {
                    setModalNastaveni(false);
                    setModalHlas(true);
                  }}
                >
                  <Text style={styles.nastaveniPolozkaIkona}>
                    {aktivniNocniKlid ? '🌙' : nastaveniHlasu.zapnuto ? '🔊' : '🔇'}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nastaveniPolozkaNadpis}>Hlasitost a noční klid</Text>
                    <Text style={styles.nastaveniPolozkaPopis}>
                      Hlasové hlášky dokončení, hlasitost a čas nerušení v noci
                    </Text>
                  </View>
                  <Text style={styles.nastaveniSipka}>›</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.nastaveniPolozkaBtn}
                  onPress={() => {
                    setModalNastaveni(false);
                    setModalZamek(true);
                  }}
                >
                  <Text style={styles.nastaveniPolozkaIkona}>🔒</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nastaveniPolozkaNadpis}>Zámek aplikace</Text>
                    <Text style={styles.nastaveniPolozkaPopis}>
                      {zamekStav.zapnuto
                        ? 'Aktivní — chráněno PINem a otiskem prstu'
                        : 'Vypnuto — ochrana proti zneužití při ztrátě telefonu'}
                    </Text>
                  </View>
                  <Text style={styles.nastaveniSipka}>›</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.nastaveniPolozkaBtn}
                  onPress={() => {
                    setModalNastaveni(false);
                    setModalNapoveda(true);
                  }}
                >
                  <Text style={styles.nastaveniPolozkaIkona}>📖</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nastaveniPolozkaNadpis}>Nápověda</Text>
                    <Text style={styles.nastaveniPolozkaPopis}>
                      Podrobný návod k ovládání, rolím v rodině a informace o verzi
                    </Text>
                  </View>
                  <Text style={styles.nastaveniSipka}>›</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.nastaveniPolozkaBtn}
                  onPress={() => {
                    setModalNastaveni(false);
                    setModalDiagnostika(true);
                  }}
                >
                  <Text style={styles.nastaveniPolozkaIkona}>🔍</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nastaveniPolozkaNadpis}>
                      Diagnostika komunikace a serveru
                    </Text>
                    <Text style={styles.nastaveniPolozkaPopis}>
                      Technický výpis posledních povelů a odpovědí ze serveru Xiaomi
                    </Text>
                  </View>
                  <Text style={styles.nastaveniSipka}>›</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalNastaveni(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: HLÍDÁNÍ NA POZADÍ A ZOBRAZENÍ HLÁŠENÍ */}
      <Modal visible={modalPozadiAHlaseni} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🔔 Hlídání na pozadí a hlášení</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.nocniKlidBox}>
                <View style={styles.prepinacRadek}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.modalText}>Hlídání vysavačů na pozadí</Text>
                    <Text style={styles.malyPopisek}>
                      Stav služby:{' '}
                      <Text
                        style={{
                          fontWeight: '800',
                          color: sluzbaNaPozadiBezi ? '#166534' : '#B91C1C',
                        }}
                      >
                        {sluzbaNaPozadiBezi
                          ? '✅ Běží i při zamčené obrazovce'
                          : '⚠️ Zastaveno'}
                      </Text>
                    </Text>
                  </View>
                  <Switch
                    value={hlidaniNaPozadiPovoleno}
                    onValueChange={prepnoutHlidaniNaPozadi}
                  />
                </View>

                <TouchableOpacity
                  style={styles.testHlasuBtn}
                  onPress={() => {
                    oznamHlasemSRespektemKNoci(
                      'Zkouška notifikace na zamčenou obrazovku a horní lištu.',
                      true
                    );
                    Alert.alert(
                      'Oznámení odesláno',
                      'Zkontrolujte horní lištu telefonu a odznak na ikoně aplikace Xiaomíček.'
                    );
                  }}
                >
                  <Text style={styles.testHlasuText}>🔔 Otestovat oznámení na lištu</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.testHlasuBtn, { backgroundColor: '#F1F5F9', marginTop: 8 }]}
                  onPress={() => Linking.openSettings()}
                >
                  <Text style={[styles.testHlasuText, { color: '#334155' }]}>
                    ⚙️ Otevřít oprávnění a baterii v telefonu
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.parametrPopisek}>
                ZOBRAZENÍ KARTY „HLÁŠENÍ VYSAVAČE ZE SERVERU“:
              </Text>
              <View style={{ gap: 8 }}>
                <TouchableOpacity
                  style={[
                    styles.rezimVolbaKarta,
                    rezimZobrazeniHlaseni === 'ZAKLADNI' && styles.rezimVolbaKartaAktivni,
                  ]}
                  onPress={() => zmenitRezimHlaseni('ZAKLADNI')}
                >
                  <Text
                    style={[
                      styles.rezimVolbaNadpis,
                      rezimZobrazeniHlaseni === 'ZAKLADNI' && { color: '#1D4ED8' },
                    ]}
                  >
                    {rezimZobrazeniHlaseni === 'ZAKLADNI' ? '🔘 ' : '⚪ '}a) Základní (pouze
                    aktuální)
                  </Text>
                  <Text style={styles.malyPopisek}>
                    Zobrazí jen poslední aktuální notifikaci za posledních 24 hodin s tlačítkem pro
                    rozbalení ostatních hlášení z dnešního dne.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.rezimVolbaKarta,
                    rezimZobrazeniHlaseni === 'ROZSIRENE' && styles.rezimVolbaKartaAktivni,
                  ]}
                  onPress={() => zmenitRezimHlaseni('ROZSIRENE')}
                >
                  <Text
                    style={[
                      styles.rezimVolbaNadpis,
                      rezimZobrazeniHlaseni === 'ROZSIRENE' && { color: '#1D4ED8' },
                    ]}
                  >
                    {rezimZobrazeniHlaseni === 'ROZSIRENE' ? '🔘 ' : '⚪ '}b) Rozšířené (3 +
                    Týden / Měsíc / Rok)
                  </Text>
                  <Text style={styles.malyPopisek}>
                    Zobrazí 3 nejnovější notifikace a přepínač období TÝDEN, MĚSÍC, ROK s možností
                    rozbalení celé historie.
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={styles.zavritBtn}
              onPress={() => setModalPozadiAHlaseni(false)}
            >
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Zámek aplikace (PIN + Otisk) */}
      <Modal visible={modalZamek} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🔒 Zámek aplikace</Text>
            <Text style={styles.napovedaText}>
              Chrání přístup k ovládání vysavačů při ztrátě nebo půjčení telefonu:
            </Text>

            <View style={styles.nocniKlidBox}>
              <View style={styles.prepinacRadek}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.modalText}>Vyžadovat odemknutí při spuštění</Text>
                </View>
                <Switch
                  value={Boolean(zamekStav.zapnuto)}
                  onValueChange={(val) => ulozitZamekNastaveni(val, zamekStav.biometrie)}
                />
              </View>

              <Text style={styles.parametrPopisek}>BEZPEČNOSTNÍ PIN (MIN. 4 ČÍSLICE):</Text>
              <TextInput
                style={[styles.vstup, { textAlign: 'center', fontWeight: '800', letterSpacing: 6 }]}
                placeholder="Např. 1234"
                keyboardType="number-pad"
                maxLength={6}
                value={novyPinVstup}
                onChangeText={setNovyPinVstup}
              />

              <View style={styles.prepinacRadek}>
                <Text style={styles.modalText}>Odemknutí otiskem prstu / obličejem</Text>
                <Switch
                  value={Boolean(zamekStav.biometrie)}
                  onValueChange={(val) => ulozitZamekNastaveni(zamekStav.zapnuto, val)}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.kopirovatDiagBtn, { marginTop: 12 }]}
              onPress={() => ulozitZamekNastaveni(zamekStav.zapnuto, zamekStav.biometrie)}
            >
              <Text style={styles.startBtnText}>💾 Uložit nastavení zámku</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalZamek(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Kompletní volba úklidu celého bytu */}
      <Modal visible={modalVolbaCelehoBytu} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🏠 Uklidit celý byt s volbou úklidu</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {muzeMenitRezimUklidu && (
                <>
                  <Text style={styles.parametrPopisek}>1. ZPŮSOB ÚKLIDU:</Text>
                  <View style={styles.typUkliduMrizka}>
                    {TYPY_UKLIDU.map((t) => {
                      const aktivni = typUklidu === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.typKartaBtn, aktivni && styles.typKartaBtnAktivni]}
                          onPress={() => setTypUklidu(t.id)}
                        >
                          <Text style={styles.typKartaIkona}>{t.ikona}</Text>
                          <Text
                            style={[styles.typKartaText, aktivni && styles.typKartaTextAktivni]}
                            numberOfLines={2}
                          >
                            {t.nazev}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}

              {muzeMenitVykon && (
                <>
                  <Text style={styles.parametrPopisek}>2. SACÍ VÝKON:</Text>
                  <View style={styles.volbyRadek}>
                    {SACI_VYKONY.map((v) => (
                      <TouchableOpacity
                        key={v.id}
                        style={[styles.volbaBtn, saciVykon === v.id && styles.volbaBtnAktivni]}
                        onPress={() => setSaciVykon(v.id)}
                      >
                        <Text
                          style={[styles.volbaText, saciVykon === v.id && styles.volbaTextAktivni]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {v.nazev}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              {muzeMenitVodu && typUklidu !== 1 && (
                <>
                  <Text style={styles.parametrPopisek}>3. MNOŽSTVÍ VODY PŘI VYTÍRÁNÍ:</Text>
                  <View style={styles.volbyRadek}>
                    {MNOZSTVI_VODY.map((m) => (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.volbaBtn, mnozstviVody === m.id && styles.volbaBtnAktivni]}
                        onPress={() => setMnozstviVody(m.id)}
                      >
                        <Text
                          style={[
                            styles.volbaText,
                            mnozstviVody === m.id && styles.volbaTextAktivni,
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {m.kapky} {m.nazev}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <Text style={styles.parametrPopisek}>4. TRASA ÚKLIDU:</Text>
              <View style={styles.volbyRadek}>
                {TRASY_UKLIDU.map((tr) => (
                  <TouchableOpacity
                    key={tr.id}
                    style={[styles.volbaBtn, trasaUklidu === tr.id && styles.volbaBtnAktivni]}
                    onPress={() => setTrasaUklidu(tr.id)}
                  >
                    <Text
                      style={[
                        styles.volbaText,
                        trasaUklidu === tr.id && styles.volbaTextAktivni,
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {tr.nazev}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {muzeMenitOpakovani && (
                <>
                  <Text style={styles.parametrPopisek}>5. POČET PRŮJEZDŮ (1× / 2×):</Text>
                  <View style={styles.volbyRadek}>
                    {[1, 2].map((pocet) => (
                      <TouchableOpacity
                        key={pocet}
                        style={[
                          styles.volbaBtn,
                          opakovaniUklidu === pocet && styles.volbaBtnAktivni,
                        ]}
                        onPress={() => setOpakovaniUklidu(pocet)}
                      >
                        <Text
                          style={[
                            styles.volbaText,
                            opakovaniUklidu === pocet && styles.volbaTextAktivni,
                          ]}
                        >
                          {pocet === 1 ? '1× základní' : '2× důkladný'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={[styles.dvojTlacitka, { marginTop: 14 }]}>
              <TouchableOpacity
                style={styles.pauzaBtn}
                onPress={() => setModalVolbaCelehoBytu(false)}
              >
                <Text style={styles.pauzaBtnText}>Zrušit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.startBtnMaly} onPress={potvrditVolbuCelehoBytu}>
                <Text style={styles.startBtnText}>✓ Potvrdit volbu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Nápověda */}
      <Modal visible={modalNapoveda} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>📖 Nápověda k aplikaci Xiaomíček (v1.0.4)</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.napovedaSekceBox}>
                <Text style={styles.napovedaSekceNadpis}>1. Jak funguje výběr úklidu</Text>
                <Text style={styles.napovedaSekceText}>
                  • <Text style={{ fontWeight: '800' }}>Úklid vybraných místností:</Text> Klepněte na
                  jednu či více místností (např. Kuchyně, Obývák). Úklid proběhne podle parametrů,
                  které máte pro tyto místnosti uložené v originální aplikaci Xiaomi Home.{'\n'}•{' '}
                  <Text style={{ fontWeight: '800' }}>Úklid celého bytu s volbou úklidu:</Text>{' '}
                  Klepněte na velké tlačítko pod místnostmi, zvolte režim (vysávání/vytírání), sací
                  výkon, vodu, trasu a počet průjezdů (1× nebo 2×) a volbu potvrďte.{'\n'}•{' '}
                  <Text style={{ fontWeight: '800' }}>Spuštění:</Text> Tlačítko „▶️ SPUSTIT VYBRANÝ
                  ÚKLID“ se odemkne ihned po výběru alespoň jedné místnosti nebo potvrzení celého
                  bytu. Výběr místnosti automaticky zruší volbu celého bytu a obráceně.
                </Text>
              </View>

              <View style={styles.napovedaSekceBox}>
                <Text style={styles.napovedaSekceNadpis}>
                  2. Role v domácnosti (Správce, Uživatel vlastník, Uživatel dohled)
                </Text>
                <Text style={styles.napovedaSekceText}>
                  • <Text style={{ fontWeight: '800' }}>👑 Správce:</Text> Hlavní správce účtu
                  Xiaomi Home. Vytváří přístupy pro rodinu, vidí přehled všech uživatelů a může jim
                  přes WhatsApp posílat aktualizační, resetovací nebo deaktivační kódy.{'\n'}•{' '}
                  <Text style={{ fontWeight: '800' }}>🏠 Uživatel (vlastník):</Text> Má vysavač u
                  sebe v bytě. Správce mu může zjednodušit ovládání (povolit či zakázat změnu
                  množství vody, výkonu, režimu a 1×/2× průjezdu). V horní liště pod tlačítkem „👁️
                  Sledující“ vidí, kdo jeho vysavač sleduje.{'\n'}•{' '}
                  <Text style={{ fontWeight: '800' }}>👁️ Uživatel (dohled):</Text> Nemá vysavač u
                  sebe, ale může dostávat upozornění (např. zaseknutí, naplnění nádobky), spouštět
                  úklid nebo upravovat místnosti podle práv od správce.
                </Text>
              </View>

              <View style={styles.napovedaSekceBox}>
                <Text style={styles.napovedaSekceNadpis}>3. Základna, senzory a zabezpečení</Text>
                <Text style={styles.napovedaSekceText}>
                  • <Text style={{ fontWeight: '800' }}>Funkce základny:</Text> Odsátí prachu,
                  vyprání mopů i sušení lze kdykoliv spustit a druhým klepnutím na červené tlačítko
                  ihned zastavit.{'\n'}• <Text style={{ fontWeight: '800' }}>Zámek aplikace:</Text>{' '}
                  V menu „⚙️ Nastavení → Zámek aplikace“ si můžete zapnout ochranu otiskem prstu a
                  PINem proti zneužití při ztrátě telefonu.
                </Text>
              </View>

              <View style={[styles.napovedaSekceBox, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                <Text style={[styles.napovedaSekceNadpis, { color: '#1E40AF' }]}>
                  ⚖️ Duševní vlastnictví a licence
                </Text>
                <Text style={[styles.napovedaSekceText, { color: '#1E3A8A' }]}>
                  Aplikace Xiaomíček (verze 1.0.4) je duševním vlastnictvím autora{' '}
                  <Text style={{ fontWeight: '800' }}>Vladimír Krupka © 1975</Text>. Poskytována je
                  zcela zdarma bez jakýchkoliv poplatků.
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalNapoveda(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Sdílení a správa uživatelů */}
      <Modal visible={modalQr} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>👥 Sdílení a správa oprávnění</Text>

            <View style={[styles.volbyRadek, { marginBottom: 10 }]}>
              <TouchableOpacity
                style={[styles.volbaBtn, qrTab === 'NOVY' && styles.volbaBtnAktivni]}
                onPress={() => {
                  setQrTab('NOVY');
                  setVygenerovanyBalicek(null);
                }}
              >
                <Text style={[styles.volbaText, qrTab === 'NOVY' && styles.volbaTextAktivni]}>
                  ➕ Nový / Upravit přístup
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.volbaBtn, qrTab === 'SEZNAM' && styles.volbaBtnAktivni]}
                onPress={() => setQrTab('SEZNAM')}
              >
                <Text style={[styles.volbaText, qrTab === 'SEZNAM' && styles.volbaTextAktivni]}>
                  📋 Uživatelé ({(relace.sdileniUzivatele || []).length})
                </Text>
              </TouchableOpacity>
            </View>

            {qrTab === 'NOVY' ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.parametrPopisek}>1. ROLE UŽIVATELE:</Text>
                <View style={styles.volbyRadek}>
                  <TouchableOpacity
                    style={[styles.volbaBtn, qrRole === 'VLASTNIK' && styles.volbaBtnAktivni]}
                    onPress={() => setQrRole('VLASTNIK')}
                  >
                    <Text
                      style={[
                        styles.volbaText,
                        styles.roleVolbaText,
                        qrRole === 'VLASTNIK' && styles.volbaTextAktivni,
                      ]}
                    >
                      {'🏠 UŽIVATEL\n(vlastník)'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.volbaBtn, qrRole === 'DOHLED' && styles.volbaBtnAktivni]}
                    onPress={() => setQrRole('DOHLED')}
                  >
                    <Text
                      style={[
                        styles.volbaText,
                        styles.roleVolbaText,
                        qrRole === 'DOHLED' && styles.volbaTextAktivni,
                      ]}
                    >
                      {'👁️ UŽIVATEL\n(dohled)'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.parametrPopisek}>
                  2. JMÉNO UŽIVATELE (povinné — min. 3 znaky):
                </Text>
                <TextInput
                  style={[
                    styles.vstup,
                    maPlatneJmenoUzivatele ? styles.vstupJmenoPlatny : styles.vstupJmenoChybi,
                  ]}
                  placeholder="Napište jméno (min. 3 písmena)..."
                  placeholderTextColor={maPlatneJmenoUzivatele ? '#64748B' : '#B91C1C'}
                  value={qrJmenoUzivatele}
                  onChangeText={setQrJmenoUzivatele}
                />

                <Text style={styles.parametrPopisek}>3. PŘIŘAZENÉ VYSAVAČE:</Text>
                {vysavace.map((v) => {
                  const vybran = qrVybraneDid.includes(v.did);
                  return (
                    <TouchableOpacity
                      key={v.did}
                      style={styles.prepinacRadek}
                      onPress={() =>
                        setQrVybraneDid((prev) =>
                          prev.includes(v.did)
                            ? prev.filter((id) => id !== v.did)
                            : [...prev, v.did]
                        )
                      }
                    >
                      <Text style={styles.modalText}>
                        {vybran ? '☑️' : '⬜'} {v.nazev}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                {qrRole === 'VLASTNIK' ? (
                  <>
                    <Text style={styles.parametrPopisek}>4. POVOLENÉ VOLBY PRO VLASTNÍKA:</Text>
                    <View style={styles.prepinacRadek}>
                      <Text style={styles.modalText}>Povolit změnu množství vody</Text>
                      <Switch value={opVoda} onValueChange={setOpVoda} />
                    </View>
                    <View style={styles.prepinacRadek}>
                      <Text style={styles.modalText}>Povolit změnu sacího výkonu</Text>
                      <Switch value={opVykon} onValueChange={setOpVykon} />
                    </View>
                    <View style={styles.prepinacRadek}>
                      <Text style={styles.modalText}>Povolit změnu režimu úklidu</Text>
                      <Switch value={opRezimUklidu} onValueChange={setOpRezimUklidu} />
                    </View>
                    <View style={styles.prepinacRadek}>
                      <Text style={styles.modalText}>Povolit 1× / 2× průjezd</Text>
                      <Switch value={opOpakovani} onValueChange={setOpOpakovani} />
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.parametrPopisek}>4. OPRÁVNĚNÍ PRO DOHLED:</Text>
                    <View style={styles.prepinacRadek}>
                      <Text style={styles.modalText}>Zobrazovat veškeré notifikace</Text>
                      <Switch value={opNotifikace} onValueChange={setOpNotifikace} />
                    </View>
                    <View style={styles.prepinacRadek}>
                      <Text style={styles.modalText}>Spuštění úklidu a výběr místností</Text>
                      <Switch value={opSpustitUklid} onValueChange={setOpSpustitUklid} />
                    </View>
                    <View style={styles.prepinacRadek}>
                      <Text style={styles.modalText}>Úpravy a přejmenování místností</Text>
                      <Switch value={opUpravaMistnosti} onValueChange={setOpUpravaMistnosti} />
                    </View>
                  </>
                )}

                <Text style={styles.parametrPopisek}>5. ŠIFROVACÍ HESLO (VOLITELNÉ):</Text>
                <TextInput
                  style={styles.vstup}
                  placeholder="Ponechte prázdné pro automatické šifrování"
                  value={qrHesloSifry}
                  onChangeText={setQrHesloSifry}
                />

                <TouchableOpacity
                  style={[styles.kopirovatDiagBtn, { marginTop: 6 }]}
                  onPress={vytvoritProfilASdilet}
                >
                  <Text style={styles.startBtnText}>🔐 Vygenerovat QR a aktivační kód</Text>
                </TouchableOpacity>

                {vygenerovanyBalicek && (
                  <View style={styles.qrBox}>
                    <QRCode value={vygenerovanyBalicek.kod} size={200} />
                    <Text style={styles.qrPopisek}>
                      Profil pro{' '}
                      <Text style={{ fontWeight: '800' }}>{vygenerovanyBalicek.profil.jmeno}</Text>{' '}
                      je připraven. Naskenujte QR kód nebo pošlete aktivační kód přes WhatsApp:
                    </Text>
                    <TouchableOpacity
                      style={[styles.startBtnMaly, { width: '100%', marginTop: 10 }]}
                      onPress={() =>
                        odeslatKodPresWhatsApp(
                          vygenerovanyBalicek.profil.jmeno,
                          vygenerovanyBalicek.kod,
                          false
                        )
                      }
                    >
                      <Text style={styles.startBtnText}>📤 Odeslat přes WhatsApp / Sdílet</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {(relace.sdileniUzivatele || []).length === 0 ? (
                  <Text style={styles.prazdnyText}>
                    Zatím nemáte vytvořen žádný sdílený přístup pro rodinu. Vytvořte ho na kartě
                    „➕ Nový přístup“.
                  </Text>
                ) : (
                  (relace.sdileniUzivatele || []).map((u) => (
                    <View key={u.accessId} style={styles.uzivatelKarta}>
                      <Text style={styles.uzivatelJmeno}>
                        {u.role === 'VLASTNIK' ? '🏠 ' : '👁️ '}
                        {u.jmeno} ({u.role === 'VLASTNIK' ? 'UŽIVATEL (vlastník)' : 'UŽIVATEL (dohled)'})
                      </Text>
                      <Text style={styles.uzivatelPrava}>{popisOpravneniUzivatele(u)}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                        <TouchableOpacity
                          style={styles.malaAkceBtn}
                          onPress={() => {
                            setEditovanyUzivatelId(u.accessId);
                            setQrJmenoUzivatele(u.jmeno);
                            setQrRole(u.role);
                            setQrVybraneDid(u.vysavaceDid || []);
                            setOpVoda(u.opravneni?.povolitVodu !== false);
                            setOpVykon(u.opravneni?.povolitVykon !== false);
                            setOpRezimUklidu(u.opravneni?.povolitRezimUklidu !== false);
                            setOpOpakovani(u.opravneni?.povolitOpakovani !== false);
                            setOpNotifikace(u.opravneni?.povolitNotifikace !== false);
                            setOpSpustitUklid(u.opravneni?.povolitSpusteniUklidu !== false);
                            setOpUpravaMistnosti(Boolean(u.opravneni?.povolitUpravuMistnosti));
                            setQrTab('NOVY');
                          }}
                        >
                          <Text style={styles.malaAkceText}>✏️ Upravit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.malaAkceBtn}
                          onPress={() => vygenerovatSpravcovskyPrikaz(u, 'AKTUALIZACE')}
                        >
                          <Text style={styles.malaAkceText}>📤 Odeslat změnu práv</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.malaAkceBtn, { backgroundColor: '#FEF3C7' }]}
                          onPress={() => vygenerovatSpravcovskyPrikaz(u, 'RESET')}
                        >
                          <Text style={[styles.malaAkceText, { color: '#92400E' }]}>
                            🔄 Reset
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.malaAkceBtn, { backgroundColor: '#FEE2E2' }]}
                          onPress={() => vygenerovatSpravcovskyPrikaz(u, 'DEAKTIVACE')}
                        >
                          <Text style={[styles.malaAkceText, { color: '#B91C1C' }]}>
                            🚫 Deaktivovat
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            )}

            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalQr(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Kdo sleduje můj vysavač */}
      <Modal visible={modalSledujici} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>👁️ Kdo má přístup k mému vysavači</Text>
            <Text style={styles.napovedaText}>
              Přehled oprávněných osob (Správce a Dohled), které mohou sledovat stav nebo pomáhat s
              obsluhou vašeho vysavače:
            </Text>
            <ScrollView style={{ maxHeight: 280 }}>
              {seznamSledujicich.map((osoba, i) => (
                <View key={i} style={styles.uzivatelKarta}>
                  <Text style={styles.uzivatelJmeno}>
                    {osoba.role === 'SPRAVCE' ? '👑 ' : '👁️ '}
                    {osoba.jmeno}
                  </Text>
                  <Text style={styles.uzivatelPrava}>{osoba.popis}</Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalSledujici(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Vložení aktualizačního / resetovacího kódu od správce */}
      <Modal visible={modalPrijmoutKod} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🔑 Kód od správce (XMC:)</Text>
            <Text style={styles.napovedaText}>
              Vložte kód, který vám správce poslal přes WhatsApp pro úpravu oprávnění nebo
              nastavení účtu:
            </Text>
            <TextInput
              style={[styles.vstup, { minHeight: 74, textAlignVertical: 'top' }]}
              placeholder="Vložte kód XMC:..."
              multiline
              autoCapitalize="none"
              value={prijatyKodText}
              onChangeText={setPrijatyKodText}
            />
            <TextInput
              style={styles.vstup}
              placeholder="Šifrovací heslo (je-li vyžadováno)"
              secureTextEntry
              value={prijateHesloText}
              onChangeText={setPrijateHesloText}
            />
            <TouchableOpacity style={styles.kopirovatDiagBtn} onPress={zpracovatPrijatyKodSpravce}>
              <Text style={styles.startBtnText}>✓ Použít kód</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.zavritBtn}
              onPress={() => setModalPrijmoutKod(false)}
            >
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Kontrola senzorů */}
      <Modal visible={modalSenzory} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🔍 Kontrola senzorů a základny</Text>

            {probihaKontrolaSenzoru ? (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <ActivityIndicator size="large" color="#2563EB" />
                <Text style={[styles.napovedaText, { marginTop: 10, textAlign: 'center' }]}>
                  Načítám telemetrii a diagnostiku senzorů ze serveru Xiaomi...
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View
                  style={[
                    styles.senzorSouhrnBox,
                    {
                      backgroundColor:
                        stavRobota?.kodZavady && stavRobota.kodZavady !== 0
                          ? '#FEE2E2'
                          : '#DCFCE7',
                      borderColor:
                        stavRobota?.kodZavady && stavRobota.kodZavady !== 0
                          ? '#FCA5A5'
                          : '#86EFAC',
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '800',
                      color:
                        stavRobota?.kodZavady && stavRobota.kodZavady !== 0
                          ? '#991B1B'
                          : '#166534',
                    }}
                  >
                    {stavRobota?.kodZavady && stavRobota.kodZavady !== 0
                      ? `⚠️ Hlášena chyba senzoru: ${stavRobota.detailZavady?.nazev || 'Zkontrolujte senzory'}`
                      : '✅ Elektronická diagnostika robota nehlásí žádnou závadu'}
                  </Text>
                  {typeof stavRobota?.zivotnostDilu?.senzory === 'number' && (
                    <Text style={{ fontSize: 12.5, color: '#166534', marginTop: 4 }}>
                      Zbývající interval do otření senzorů: {stavRobota.zivotnostDilu.senzory} %
                    </Text>
                  )}
                </View>

                <Text style={styles.napovedaText}>
                  Jemnou pavučinu nebo prach elektronika nepozná. Projděte a odškrtněte jednotlivé
                  body na vysavači i na stanici:
                </Text>

                {SENZORY_K_KONTROLE.map((s) => {
                  const zkontrolovano = Boolean(potvrzeneSenzory[s.id]);
                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={[
                        styles.senzorPolozka,
                        zkontrolovano && styles.senzorPolozkaHotova,
                      ]}
                      onPress={() =>
                        setPotvrzeneSenzory((prev) => ({
                          ...prev,
                          [s.id]: !prev[s.id],
                        }))
                      }
                    >
                      <Text style={{ fontSize: 18 }}>{zkontrolovano ? '✅' : '⬜'}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.senzorUmisteni}>{s.umisteni.toUpperCase()}</Text>
                        <Text style={styles.senzorNazev}>{s.nazev}</Text>
                        <Text style={styles.senzorPopis}>{s.popis}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <TouchableOpacity style={styles.ukoncitKontroluBtn} onPress={ukoncitKontroluSenzoru}>
              <Text style={styles.zavritBtnText}>⏹️ Ukončit kontrolu senzorů</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Plánovaný úklid */}
      <Modal visible={modalPlan} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>
              {editovanyPlanId ? '✏️ Upravit plánovaný úklid' : '⏰ Nový plánovaný úklid'}
            </Text>

            <View style={styles.planSouhrnBox}>
              <Text style={styles.planSouhrnNadpis}>📋 Aktuální nastavení plánu:</Text>
              <Text style={styles.planSouhrnRadek}>
                • Rozsah:{' '}
                <Text style={{ fontWeight: '800' }}>
                  {planMistnosti.length > 0
                    ? `Vybrané místnosti (${planMistnosti.length}): ${nazvyMistnostiVEditoruPlanu}`
                    : '🏠 Úklid celého bytu'}
                </Text>
              </Text>
              {planMistnosti.length === 0 && (
                <Text style={styles.planSouhrnRadek}>
                  • Způsob úklidu: <Text style={{ fontWeight: '800' }}>{nazevTypuVEditoruPlanu}</Text>
                </Text>
              )}
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.parametrPopisek}>1. ČAS SPUŠTĚNÍ (HODINA : MINUTA):</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  style={[styles.vstup, { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800' }]}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="--"
                  placeholderTextColor="#94A3B8"
                  value={planHodina}
                  onChangeText={setPlanHodina}
                />
                <Text style={{ fontSize: 22, fontWeight: '800' }}>:</Text>
                <TextInput
                  style={[styles.vstup, { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800' }]}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="--"
                  placeholderTextColor="#94A3B8"
                  value={planMinuta}
                  onChangeText={setPlanMinuta}
                />
              </View>

              <Text style={styles.parametrPopisek}>2. OPAKOVAT VE DNECH:</Text>
              <View style={styles.volbyRadek}>
                {DNY_V_TYDNU.map((den) => {
                  const vybran = planDny.includes(den.id);
                  return (
                    <TouchableOpacity
                      key={den.id}
                      style={[styles.volbaBtn, vybran && styles.volbaBtnAktivni]}
                      onPress={() =>
                        setPlanDny((prev) =>
                          prev.includes(den.id)
                            ? prev.filter((d) => d !== den.id)
                            : [...prev, den.id]
                        )
                      }
                    >
                      <Text style={[styles.volbaText, vybran && styles.volbaTextAktivni]}>
                        {den.zkratka}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.parametrPopisek}>3. VÝBĚR MÍSTNOSTÍ (prázdné = celý byt):</Text>
              <View style={styles.mistnostiJednotnaMrizka}>
                {mistnostiVysavace
                  .filter((m) => !m.jeZakazana)
                  .map((m) => {
                    const vybrana = planMistnosti.includes(m.id);
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.mistnostJednotnaKarta,
                          vybrana && styles.mistnostJednotnaKartaVybrana,
                        ]}
                        onPress={() =>
                          setPlanMistnosti((prev) =>
                            prev.includes(m.id)
                              ? prev.filter((id) => id !== m.id)
                              : [...prev, m.id]
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.mistnostJednotnaText,
                            vybrana && styles.mistnostJednotnaTextVybrana,
                          ]}
                        >
                          {vybrana ? '✓ ' : ''}
                          {m.nazev}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
              </View>

              {planMistnosti.length === 0 && (
                <>
                  <Text style={styles.parametrPopisek}>4. ZPŮSOB ÚKLIDU CELÉHO BYTU:</Text>
                  <View style={styles.typUkliduMrizka}>
                    {TYPY_UKLIDU.map((t) => {
                      const aktivni = planTypUklidu === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.typKartaBtn, aktivni && styles.typKartaBtnAktivni]}
                          onPress={() => setPlanTypUklidu(t.id)}
                        >
                          <Text style={styles.typKartaIkona}>{t.ikona}</Text>
                          <Text
                            style={[styles.typKartaText, aktivni && styles.typKartaTextAktivni]}
                            numberOfLines={2}
                          >
                            {t.nazev}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={[styles.dvojTlacitka, { marginTop: 12 }]}>
              <TouchableOpacity
                style={styles.pauzaBtn}
                onPress={() => {
                  setEditovanyPlanId(null);
                  setModalPlan(false);
                }}
              >
                <Text style={styles.pauzaBtnText}>Zrušit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.startBtnMaly} onPress={ulozitPlanUklidu}>
                <Text style={styles.startBtnText}>
                  {editovanyPlanId ? 'Uložit změny' : 'Uložit plán'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Zakázaná zóna */}
      <Modal visible={modalZakazanaZona} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.zakazanaModalNadpis}>
              🚫 Zakázaná oblast: {vybranaZakazanaZona?.nazev}
            </Text>
            <Text style={styles.modalText}>
              Tato oblast je označena jako zakázaná zóna, kam robotický vysavač bez povolení nesmí
              vjet.
            </Text>

            <View style={styles.navodBox}>
              <Text style={styles.navodNadpis}>
                📖 Jak tuto zakázanou zónu umožnit k úklidu:
              </Text>
              <Text style={styles.navodKrok}>
                1. Otevřete oficiální aplikaci <Text style={{ fontWeight: '800' }}>Xiaomi Home</Text>{' '}
                a klepněte na tento vysavač.
              </Text>
              <Text style={styles.navodKrok}>
                2. Vpravo na mapě klepněte na ikonu{' '}
                <Text style={{ fontWeight: '800' }}>Úprava mapy</Text> →{' '}
                <Text style={{ fontWeight: '800' }}>Zakázané zóny / Virtuální stěny</Text>.
              </Text>
              <Text style={styles.navodKrok}>
                3. Odstraňte nebo vypněte červený rámeček kolem oblasti „
                {vybranaZakazanaZona?.nazev}“ a změnu uložte.
              </Text>
              <Text style={styles.navodKrok}>
                4. Pokud jste již zónu v mapě uvolnili, odemkněte ji také zde tlačítkem níže:
              </Text>
            </View>

            <TouchableOpacity
              style={styles.odemknoutZonuBtn}
              onPress={() =>
                vybranaZakazanaZona &&
                nastavitZakazanouZonu(vybranaZakazanaZona.id, false)
              }
            >
              <Text style={styles.odemknoutZonuText}>
                🔓 Zóna je v mapě uvolněná — povolit její výběr
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.zavritBtn}
              onPress={() => setModalZakazanaZona(false)}
            >
              <Text style={styles.zavritBtnText}>Rozumím, ponechat zakázané</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Přejmenování místnosti */}
      <Modal visible={modalPrejmenovat} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>✏️ Pojmenovat místnost</Text>
            <Text style={styles.napovedaText}>
              Původní označení v mapě: <Text style={{ fontWeight: '800' }}>{prejmenovaniCil?.nazev}</Text> (ID: {prejmenovaniCil?.id}).
              Zadejte přehledný český název:
            </Text>

            <TextInput
              style={styles.vstup}
              placeholder="Např. Chodba, Pracovna, Dětský pokoj..."
              value={novyNazevMistnosti}
              onChangeText={setNovyNazevMistnosti}
              autoFocus
            />

            <View style={[styles.dvojTlacitka, { marginTop: 10 }]}>
              <TouchableOpacity
                style={styles.pauzaBtn}
                onPress={() => {
                  setModalPrejmenovat(false);
                  setPrejmenovaniCil(null);
                }}
              >
                <Text style={styles.pauzaBtnText}>Zrušit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.startBtnMaly}
                onPress={() => ulozitPrejmenovaniMistnosti(true)}
              >
                <Text style={styles.startBtnText}>Uložit a vybrat</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Správa místností a zón */}
      <Modal visible={modalCloudMapa} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🗺️ Správa místností a zón</Text>
            <Text style={styles.napovedaText}>
              Aktuální oblasti ({aktivniVysavac?.nazev}). Každou můžete přejmenovat nebo označit
              jako zakázanou zónu:
            </Text>
            <ScrollView style={{ maxHeight: 230 }}>
              {mistnostiVysavace.length === 0 ? (
                <Text style={styles.prazdnyText}>
                  Zatím nejsou načteny žádné místnosti. Použijte tlačítko níže.
                </Text>
              ) : (
                mistnostiVysavace.map((m) => (
                  <View key={m.id} style={styles.cloudMistnostRadek}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalText}>
                        {m.jeZakazana ? '🚫 ' : m.jeNepojmenovana ? '❓ ' : '📍 '}
                        {m.nazev} <Text style={{ fontSize: 11, color: '#94A3B8' }}>(ID {m.id})</Text>
                      </Text>
                      {m.jeZakazana && (
                        <Text style={{ fontSize: 11.5, color: '#DC2626', fontWeight: '700' }}>
                          Zakázaná zóna
                        </Text>
                      )}
                    </View>
                    <TouchableOpacity
                      style={styles.malaAkceBtn}
                      onPress={() => {
                        setModalCloudMapa(false);
                        setPrejmenovaniCil(m);
                        setNovyNazevMistnosti(m.nazev);
                        setModalPrejmenovat(true);
                      }}
                    >
                      <Text style={styles.malaAkceText}>✏️ Název</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.malaAkceBtn,
                        { backgroundColor: m.jeZakazana ? '#DCFCE7' : '#FEE2E2' },
                      ]}
                      onPress={() => nastavitZakazanouZonu(m.id, !m.jeZakazana)}
                    >
                      <Text
                        style={[
                          styles.malaAkceText,
                          { color: m.jeZakazana ? '#166534' : '#B91C1C' },
                        ]}
                      >
                        {m.jeZakazana ? '🔓 Povolit' : '🚫 Zakázat'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={[styles.testHlasuBtn, { backgroundColor: '#DCFCE7' }]}
              onPress={obnovitCtyriMistnostiNoveMapy}
            >
              <Text style={[styles.testHlasuText, { color: '#166534' }]}>
                🏠 Obnovit 4 místnosti z nové mapy (ID 3, 5, 6, 8)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.testHlasuBtn, { marginTop: 8 }]}
              onPress={() => obnovitStav(false, true)}
              disabled={aktualizujeMapu}
            >
              <Text style={styles.testHlasuText}>
                {aktualizujeMapu
                  ? '⏳ Synchronizuji mapu ze serveru...'
                  : '🔄 Vynutit aktualizaci místností ze serveru'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalCloudMapa(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Diagnostika komunikace a serveru */}
      <Modal visible={modalDiagnostika} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🔍 Diagnostika komunikace a serveru</Text>
            <Text style={styles.napovedaText}>
              Výpis posledních příkazů a odpovědí ze serveru Xiaomi:
            </Text>

            <ScrollView style={styles.diagnostikaScroll}>
              <Text selectable style={styles.diagnostikaText}>
                {sestavTextDiagnostiky()}
              </Text>
            </ScrollView>

            <TouchableOpacity style={styles.kopirovatDiagBtn} onPress={zkopirovatDiagnostiku}>
              <Text style={styles.startBtnText}>📋 Sdílet / Kopírovat výpis</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalDiagnostika(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Tvorba Rychlé rutiny */}
      <Modal visible={modalRutina} transparent animationType="slide">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>⚡ Nová rychlá rutina</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.sekceHlavicka}>
                <Text style={styles.parametrPopisek}>1. VYBERTE MÍSTNOSTI (prázdné = celý byt):</Text>
                {nacitaCloudMistnosti && <ActivityIndicator size="small" color="#2563EB" />}
              </View>
              <Text style={styles.napovedaText}>
                Klepnutím vyberte místnosti (úklid proběhne dle mapy), nebo nechte prázdné pro
                úklid celého bytu s volbou režimu:
              </Text>

              <View style={styles.mistnostiJednotnaMrizka}>
                {mistnostiVysavace.map((m) => {
                  const vybrana = rutinaMistnosti.includes(m.id);
                  return (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        styles.mistnostJednotnaKarta,
                        vybrana && styles.mistnostJednotnaKartaVybrana,
                        m.jeZakazana && styles.mistnostZakazanaKarta,
                      ]}
                      onPress={() => prepniMistnostVRutine(m)}
                    >
                      <Text
                        style={[
                          styles.mistnostJednotnaText,
                          vybrana && styles.mistnostJednotnaTextVybrana,
                          m.jeZakazana && styles.mistnostZakazanaText,
                        ]}
                      >
                        {m.jeZakazana ? '🚫 ' : vybrana ? '✓ ' : ''}
                        {m.nazev}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {rutinaMistnosti.length === 0 && (
                <>
                  <Text style={styles.parametrPopisek}>2. TYP ÚKLIDU CELÉHO BYTU:</Text>
                  <View style={styles.typUkliduMrizka}>
                    {TYPY_UKLIDU.map((t) => {
                      const aktivni = rutinaTypUklidu === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.typKartaBtn, aktivni && styles.typKartaBtnAktivni]}
                          onPress={() => setRutinaTypUklidu(t.id)}
                        >
                          <Text style={styles.typKartaIkona}>{t.ikona}</Text>
                          <Text
                            style={[styles.typKartaText, aktivni && styles.typKartaTextAktivni]}
                            numberOfLines={2}
                          >
                            {t.nazev}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.parametrPopisek}>3. SACÍ VÝKON:</Text>
                  <View style={styles.volbyRadek}>
                    {SACI_VYKONY.map((v) => (
                      <TouchableOpacity
                        key={v.id}
                        style={[
                          styles.volbaBtn,
                          rutinaSaciVykon === v.id && styles.volbaBtnAktivni,
                        ]}
                        onPress={() => setRutinaSaciVykon(v.id)}
                      >
                        <Text
                          style={[
                            styles.volbaText,
                            rutinaSaciVykon === v.id && styles.volbaTextAktivni,
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          {v.nazev}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {rutinaTypUklidu !== 1 && (
                    <>
                      <Text style={styles.parametrPopisek}>4. MNOŽSTVÍ VODY:</Text>
                      <View style={styles.volbyRadek}>
                        {MNOZSTVI_VODY.map((m) => (
                          <TouchableOpacity
                            key={m.id}
                            style={[
                              styles.volbaBtn,
                              rutinaMnozstviVody === m.id && styles.volbaBtnAktivni,
                            ]}
                            onPress={() => setRutinaMnozstviVody(m.id)}
                          >
                            <Text
                              style={[
                                styles.volbaText,
                                rutinaMnozstviVody === m.id && styles.volbaTextAktivni,
                              ]}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                            >
                              {m.kapky} {m.nazev}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </>
                  )}

                  <Text style={styles.parametrPopisek}>5. OPAKOVÁNÍ:</Text>
                  <View style={styles.volbyRadek}>
                    {[1, 2].map((pocet) => (
                      <TouchableOpacity
                        key={pocet}
                        style={[
                          styles.volbaBtn,
                          rutinaOpakovani === pocet && styles.volbaBtnAktivni,
                        ]}
                        onPress={() => setRutinaOpakovani(pocet)}
                      >
                        <Text
                          style={[
                            styles.volbaText,
                            rutinaOpakovani === pocet && styles.volbaTextAktivni,
                          ]}
                        >
                          {pocet}× úklid
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <Text style={styles.parametrPopisek}>NÁZEV RUTINY (volitelné):</Text>
              <TextInput
                style={styles.vstup}
                placeholder="Ponechte prázdné pro automatický název"
                value={rutinaNazev}
                onChangeText={setRutinaNazev}
              />
            </ScrollView>

            <View style={[styles.dvojTlacitka, { marginTop: 10 }]}>
              <TouchableOpacity style={styles.pauzaBtn} onPress={() => setModalRutina(false)}>
                <Text style={styles.pauzaBtnText}>Zrušit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.startBtnMaly} onPress={ulozitNovouRutinu}>
                <Text style={styles.startBtnText}>Uložit rutinu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODÁLNÍ OKNO: Nastavení hlasu a Nočního klidu */}
      <Modal visible={modalHlas} transparent animationType="fade">
        <View style={styles.modalPozadi}>
          <View style={styles.modalKarta}>
            <Text style={styles.modalNadpis}>🔊 Hlasitost a noční klid</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.prepinacRadek}>
                <Text style={styles.modalText}>Číst hlášky a dokončení nahlas</Text>
                <Switch
                  value={nastaveniHlasu.zapnuto}
                  onValueChange={(val) => zmenitHlas({ zapnuto: val })}
                />
              </View>

              <Text style={styles.parametrPopisek}>Hlasitost čtení:</Text>
              <View style={styles.volbyRadek}>
                {[
                  { hodnota: 0.5, popisek: '50 %' },
                  { hodnota: 0.75, popisek: '75 %' },
                  { hodnota: 1.0, popisek: '100 %' },
                ].map((h) => (
                  <TouchableOpacity
                    key={h.hodnota}
                    style={[
                      styles.volbaBtn,
                      nastaveniHlasu.hlasitost === h.hodnota && styles.volbaBtnAktivni,
                    ]}
                    onPress={() => zmenitHlas({ hlasitost: h.hodnota })}
                  >
                    <Text
                      style={[
                        styles.volbaText,
                        nastaveniHlasu.hlasitost === h.hodnota && styles.volbaTextAktivni,
                      ]}
                    >
                      {h.popisek}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.nocniKlidBox}>
                <View style={styles.prepinacRadek}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.modalText}>🌙 Noční klid (Nerušit)</Text>
                    <Text style={styles.malyPopisek}>
                      V tomto čase nebude telefon číst hlášení nahlas.
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(nocniKlid.zapnuto)}
                    onValueChange={(val) => zmenitNocniKlid({ zapnuto: val })}
                  />
                </View>

                {nocniKlid.zapnuto && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.malyPopisek}>Od (např. 21:00):</Text>
                      <TextInput
                        style={[styles.vstup, { textAlign: 'center', fontWeight: '700' }]}
                        value={nocniKlid.od}
                        onChangeText={(text) => zmenitNocniKlid({ od: text })}
                        placeholder="21:00"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.malyPopisek}>Do (např. 07:00):</Text>
                      <TextInput
                        style={[styles.vstup, { textAlign: 'center', fontWeight: '700' }]}
                        value={nocniKlid.do}
                        onChangeText={(text) => zmenitNocniKlid({ do: text })}
                        placeholder="07:00"
                      />
                    </View>
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={styles.testHlasuBtn}
                onPress={() =>
                  prectiHlasem(
                    'Zkouška hlasového hlášení aplikace Xiaomíček. Vše je připraveno k úklidu.',
                    nastaveniHlasu
                  )
                }
              >
                <Text style={styles.testHlasuText}>▶️ Vyzkoušet hlas</Text>
              </TouchableOpacity>
            </ScrollView>

            <TouchableOpacity
              style={[styles.kopirovatDiagBtn, { marginTop: 12 }]}
              onPress={ulozitNastaveniHlasuANoci}
            >
              <Text style={styles.startBtnText}>💾 Uložit nastavení hlasu</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.zavritBtn} onPress={() => setModalHlas(false)}>
              <Text style={styles.zavritBtnText}>Zpět</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  obrazovka: { flex: 1, backgroundColor: '#F4F6FA' },
  horniLista: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  horniRadekInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appNadpis: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  roleOdznak: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rolePopisek: { fontSize: 13, color: '#334155', fontWeight: '800' },
  horniTlacitka: { flexDirection: 'row', gap: 8 },
  ikonaBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ikonaBtnText: { color: '#1D4ED8', fontWeight: '800', fontSize: 14, textAlign: 'center' },
  odhlasitBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  odhlasitText: { color: '#B91C1C', fontWeight: '800', fontSize: 14, textAlign: 'center' },

  prepinacVysavacu: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 8,
  },
  zalozkaVysavac: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  zalozkaVysavacAktivni: { backgroundColor: '#2563EB' },
  zalozkaVysavacChyba: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#DC2626',
  },
  zalozkaIkonaVysavac: { width: 26, height: 26 },
  zalozkaVysavacText: { fontWeight: '700', color: '#334155', fontSize: 13.5, flexShrink: 1 },
  zalozkaVysavacTextAktivni: { color: '#FFFFFF' },
  zalozkaVysavacChybaText: { color: '#991B1B', fontWeight: '800' },
  zalozkaVykricnik: { fontSize: 14 },

  globalniChybaLista: {
    width: '100%',
    backgroundColor: '#DC2626',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#991B1B',
  },
  globalniChybaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 19,
    textAlign: 'center',
  },

  obsah: { padding: 16, paddingBottom: 36 },

  upozorneniJinyVysavacKarta: {
    backgroundColor: '#FEE2E2',
    borderWidth: 2,
    borderColor: '#DC2626',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },

  vyzvaKarta: {
    backgroundColor: '#FEE2E2',
    borderWidth: 2,
    borderColor: '#DC2626',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  vyzvaStitekVysavace: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#991B1B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 8,
    gap: 6,
  },
  vyzvaMalaIkona: { width: 16, height: 16, tintColor: '#FFFFFF' },
  vyzvaStitekText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  vyzvaNadpis: { fontSize: 16.5, fontWeight: '800', color: '#991B1B', marginBottom: 6 },
  vyzvaText: { fontSize: 15, color: '#7F1D1D', lineHeight: 21, marginBottom: 8 },
  vyzvaBlokaceInfo: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
    backgroundColor: '#FECACA',
    padding: 8,
    borderRadius: 8,
    marginBottom: 12,
  },
  vyzvaAkceRadek: { flexDirection: 'row', gap: 10 },
  vyzvaPrectiBtn: {
    flex: 0.9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vyzvaPrectiText: { color: '#991B1B', fontWeight: '700', fontSize: 13.5, textAlign: 'center' },
  provedenoBtn: {
    flex: 1.3,
    backgroundColor: '#16A34A',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  provedenoText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14, textAlign: 'center' },

  karta: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stavHlavicka: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
    gap: 10,
  },
  nazevVysavace: { fontSize: 19, fontWeight: '800', color: '#0F172A' },
  baterieOdznak: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  baterieText: { fontWeight: '800', fontSize: 14 },
  baterieStitekPod: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 3,
    textAlign: 'center',
  },
  stavText: { fontSize: 17, fontWeight: '700', color: '#2563EB', marginTop: 4 },
  modelText: { fontSize: 12, color: '#94A3B8', marginTop: 6 },

  rezimHlaseniPodtitul: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
  },
  obdobiTabBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  obdobiTabBtnAktivni: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  obdobiTabText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  obdobiTabTextAktivni: {
    color: '#FFFFFF',
  },
  serverHlaseniPolozka: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 11,
  },
  serverHlaseniVarovani: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  serverHlaseniHlavicka: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  serverHlaseniStitek: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.3,
  },
  serverHlaseniCas: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  serverHlaseniText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 19,
  },
  serverHlaseniDetail: {
    fontSize: 12.5,
    color: '#475569',
    marginTop: 2,
    lineHeight: 17,
  },
  zobrazitViceHlaseniBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zobrazitViceHlaseniText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },

  sekceHlavicka: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sekcePodHlavickaRadek: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    marginBottom: 10,
  },
  sekceNadpis: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  napovedaText: { fontSize: 13, color: '#64748B', marginBottom: 10, lineHeight: 18 },
  prazdnyText: { fontSize: 13.5, color: '#64748B', lineHeight: 19 },

  infoMistnostiBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 9,
    marginBottom: 10,
  },
  infoMistnostiText: { fontSize: 12.5, color: '#475569', lineHeight: 17 },

  prazdnaMapaBox: {
    backgroundColor: '#F8FAFC',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  prazdnaMapaText: { fontSize: 13.5, color: '#475569', lineHeight: 19, textAlign: 'center' },

  mistnostiJednotnaMrizka: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  mistnostJednotnaKarta: {
    width: '48.5%',
    minHeight: 58,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mistnostJednotnaKartaVybrana: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  mistnostNepojmenovanaKarta: {
    backgroundColor: '#FFFBEB',
    borderColor: '#F59E0B',
  },
  mistnostZakazanaKarta: {
    backgroundColor: '#FEF2F2',
    borderColor: '#DC2626',
  },
  mistnostJednotnaText: {
    fontWeight: '800',
    color: '#0F172A',
    fontSize: 15,
    textAlign: 'center',
  },
  mistnostJednotnaTextVybrana: {
    color: '#FFFFFF',
  },
  mistnostZakazanaText: {
    color: '#B91C1C',
  },
  zakazanaStitek: {
    fontSize: 10,
    fontWeight: '800',
    color: '#DC2626',
    marginTop: 3,
    textAlign: 'center',
  },
  nepojmenovanaStitek: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#B45309',
    marginTop: 2,
    textAlign: 'center',
  },

  celyBytDominantniBtn: {
    marginTop: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 2,
    borderColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  celyBytDominantniBtnAktivni: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  celyBytDominantniNadpis: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#1D4ED8',
    textAlign: 'center',
  },
  celyBytDominantniPodtitul: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DBEAFE',
    marginTop: 4,
    textAlign: 'center',
  },

  ovladaniBox: { marginBottom: 14 },
  startBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  startBtnBlokovane: { backgroundColor: '#94A3B8' },
  startBtnMaly: {
    flex: 1,
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  dvojTlacitka: { flexDirection: 'row', gap: 10 },
  pauzaBtn: {
    flex: 1,
    backgroundColor: '#F59E0B',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauzaBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15, textAlign: 'center' },
  domuBtn: {
    flex: 1,
    backgroundColor: '#475569',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  domuBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15, textAlign: 'center' },

  staniceTlacitkaRadek: { flexDirection: 'row', gap: 8, marginTop: 4 },
  staniceBtnBase: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  staniceBtnOdsat: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  staniceTextOdsat: { color: '#1D4ED8' },
  staniceBtnVyprat: { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' },
  staniceTextVyprat: { color: '#0F766E' },
  staniceBtnVysusit: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  staniceTextVysusit: { color: '#B45309' },
  staniceBtnStop: { backgroundColor: '#FEE2E2', borderColor: '#DC2626' },
  staniceTextStop: { color: '#B91C1C' },
  staniceIkona: { fontSize: 20 },
  staniceBtnTextBase: { fontSize: 12.5, fontWeight: '800', textAlign: 'center' },

  dilySeznam: { gap: 10, marginTop: 4 },
  dilRadek: { flexDirection: 'row', alignItems: 'center' },
  dilNazev: { fontSize: 13.5, fontWeight: '600', color: '#334155', marginBottom: 4 },
  dilListaPozadi: {
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
    overflow: 'hidden',
  },
  dilListaVypln: { height: '100%', borderRadius: 6 },

  pridatRutinuBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pridatRutinuText: { color: '#1D4ED8', fontWeight: '800', fontSize: 12.5 },
  rutinaRadek: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  rutinaSpustitBtn: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 12,
    borderRadius: 12,
  },
  neaktivni: { opacity: 0.45 },
  rutinaNazev: { fontWeight: '800', color: '#166534', fontSize: 14.5 },
  rutinaDetail: { fontSize: 12, color: '#475569', marginTop: 2 },
  smazatRutinuBtn: { backgroundColor: '#FEE2E2', padding: 12, borderRadius: 12 },
  smazatRutinuText: { color: '#B91C1C', fontWeight: '800' },

  planRadek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  planCasText: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  planUpravitStitek: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2563EB',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  planDetailText: { fontSize: 13, fontWeight: '700', color: '#475569', marginTop: 2 },
  planRozsahText: { fontSize: 12.5, fontWeight: '700', color: '#2563EB', marginTop: 2 },

  planSouhrnBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  planSouhrnNadpis: { fontSize: 12.5, fontWeight: '800', color: '#1E40AF', marginBottom: 3 },
  planSouhrnRadek: { fontSize: 12.5, color: '#1E3A8A', lineHeight: 18 },

  nastaveniPolozkaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  nastaveniPolozkaIkona: { fontSize: 24 },
  nastaveniPolozkaNadpis: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  nastaveniPolozkaPopis: { fontSize: 12.5, color: '#64748B', marginTop: 2, lineHeight: 17 },
  nastaveniSipka: { fontSize: 22, fontWeight: '800', color: '#94A3B8' },

  rezimVolbaKarta: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
  },
  rezimVolbaKartaAktivni: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  rezimVolbaNadpis: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },

  napovedaSekceBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  napovedaSekceNadpis: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  napovedaSekceText: { fontSize: 13, color: '#334155', lineHeight: 19 },

  uzivatelKarta: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  uzivatelJmeno: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  uzivatelPrava: { fontSize: 12.5, color: '#475569', marginTop: 3, lineHeight: 17 },

  senzorSouhrnBox: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  senzorPolozka: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 11,
    marginBottom: 8,
  },
  senzorPolozkaHotova: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  senzorUmisteni: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.5,
  },
  senzorNazev: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 1 },
  senzorPopis: { fontSize: 12.5, color: '#475569', marginTop: 2, lineHeight: 17 },
  ukoncitKontroluBtn: {
    marginTop: 10,
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  zakazanaModalNadpis: {
    fontSize: 18,
    fontWeight: '800',
    color: '#B91C1C',
    marginBottom: 8,
    textAlign: 'center',
  },
  navodBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    marginVertical: 10,
  },
  navodNadpis: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 6 },
  navodKrok: { fontSize: 13, color: '#334155', lineHeight: 19, marginBottom: 4 },
  odemknoutZonuBtn: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  odemknoutZonuText: {
    color: '#166534',
    fontWeight: '800',
    fontSize: 13.5,
    textAlign: 'center',
  },

  parametrPopisek: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#475569',
    marginTop: 12,
    marginBottom: 6,
  },
  typUkliduMrizka: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  typKartaBtn: {
    width: '48.5%',
    minHeight: 74,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  typKartaBtnAktivni: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  typKartaIkona: { fontSize: 22 },
  typKartaText: {
    fontWeight: '800',
    color: '#1E293B',
    fontSize: 13,
    textAlign: 'center',
  },
  typKartaTextAktivni: { color: '#FFFFFF' },

  volbyRadek: { flexDirection: 'row', gap: 6 },
  volbaBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  volbaBtnAktivni: { backgroundColor: '#2563EB', borderColor: '#1D4ED8' },
  volbaText: {
    fontWeight: '700',
    color: '#334155',
    fontSize: 12.5,
    textAlign: 'center',
  },
  roleVolbaText: {
    lineHeight: 17,
  },
  volbaTextAktivni: { color: '#FFFFFF' },

  modalPozadi: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalKarta: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 20, maxHeight: '88%' },
  modalNadpis: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
    textAlign: 'center',
  },
  modalText: { fontSize: 14.5, color: '#334155', fontWeight: '600' },
  malyPopisek: { fontSize: 12, color: '#64748B', marginTop: 2 },
  prepinacRadek: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  nocniKlidBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    marginTop: 8,
  },
  qrBox: { alignItems: 'center', marginVertical: 12 },
  qrPopisek: {
    textAlign: 'center',
    fontSize: 13,
    color: '#475569',
    marginTop: 12,
    lineHeight: 18,
  },
  vstup: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    marginBottom: 10,
  },
  vstupJmenoChybi: {
    borderWidth: 2,
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  vstupJmenoPlatny: {
    borderWidth: 2,
    borderColor: '#16A34A',
    backgroundColor: '#F0FDF4',
  },
  cloudMistnostRadek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  malaAkceBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  malaAkceText: { color: '#1D4ED8', fontWeight: '700', fontSize: 12 },
  testHlasuBtn: {
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  testHlasuText: { color: '#1D4ED8', fontWeight: '800', fontSize: 14, textAlign: 'center' },
  diagnostikaScroll: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 12,
    maxHeight: 310,
    marginVertical: 8,
  },
  diagnostikaText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontFamily: 'monospace',
    lineHeight: 17,
  },
  kopirovatDiagBtn: {
    backgroundColor: '#2563EB',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zavritBtn: {
    marginTop: 10,
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zavritBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15, textAlign: 'center' },
});