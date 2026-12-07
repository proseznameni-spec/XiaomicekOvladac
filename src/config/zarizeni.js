// src/config/zarizeni.js
// Úplný univerzální katalog stavů, senzorů a závad pro všechny robotické vysavače Xiaomi (MIoT Spec)

export const VYCHOZI_SERVER = 'de';

export const MIOT_URN = {
  SLUZBA_VYSAVAC: 'urn:miot-spec-v2:service:vacuum:',
  SLUZBA_BATERIE: 'urn:miot-spec-v2:service:battery:',
  VLASTNOST_STAV: 'urn:miot-spec-v2:property:status:',
  VLASTNOST_ZAVADA: 'urn:miot-spec-v2:property:fault:',
  VLASTNOST_REZIM: 'urn:miot-spec-v2:property:mode:',
  VLASTNOST_VYKON: 'urn:miot-spec-v2:property:fan-level:',
  VLASTNOST_VODA: 'urn:miot-spec-v2:property:water-level:',
  VLASTNOST_BATERIE: 'urn:miot-spec-v2:property:battery-level:',
  AKCE_START: 'urn:miot-spec-v2:action:start-sweep:',
  AKCE_STOP: 'urn:miot-spec-v2:action:stop-sweeping:',
  AKCE_NABIJET: 'urn:miot-spec-v2:action:start-charge:',
};

// Kódy stavů pro xiaomi.vacuum.ov21gl a MIoT vysavače
export const PREKLAD_STAVU = {
  0: 'Připraven ve stanici',
  1: 'Připraven ve stanici',
  2: 'Nabíjí se ve stanici',
  3: 'Probíhá úklid',
  4: 'Suší mopy ve stanici',
  5: 'Úklid pozastaven',
  6: 'Vrací se do stanice',
  7: 'Pere mopy ve stanici',
  8: 'Suší mopy teplým vzduchem',
  9: 'Vysypává prach do stanice',
  10: 'Probíhá lokalizace v mapě',
  11: 'Vzdálené ovládání',
  12: 'Aktualizace firmwaru robota',
  13: 'Probíhá rychlé mapování bytu',
  14: 'Režim spánku',
  15: 'Závada – vyžaduje kontrolu',
  16: 'Probíhá vysávání a vytírání',
  17: 'Probíhá pouze vytírání',
  18: 'Vysávání před vytíráním',
  19: 'Suší mopy ve stanici',
  20: 'Pere mopy ve stanici',
  21: 'Vysypává prach do stanice',
};

export const SLOVNIK_STAVU_TEXT = [
  { klicovaSlova: ['drying', 'dry'], cesky: 'Suší mopy ve stanici' },
  { klicovaSlova: ['washing', 'wash'], cesky: 'Pere mopy ve stanici' },
  { klicovaSlova: ['dust', 'emptying', 'collect'], cesky: 'Vysypává prach do stanice' },
  { klicovaSlova: ['returning', 'go charging', 'back', 'homing'], cesky: 'Vrací se do stanice' },
  { klicovaSlova: ['paused', 'pause'], cesky: 'Úklid pozastaven' },
  { klicovaSlova: ['sweep and mop', 'sweeping and mopping'], cesky: 'Probíhá vysávání a vytírání' },
  { klicovaSlova: ['mopping', 'mop'], cesky: 'Probíhá vytírání' },
  { klicovaSlova: ['sweeping', 'cleaning', 'working'], cesky: 'Probíhá úklid' },
  { klicovaSlova: ['charging', 'charge'], cesky: 'Nabíjí se ve stanici' },
  { klicovaSlova: ['error', 'fault'], cesky: 'Závada – vyžaduje kontrolu' },
  { klicovaSlova: ['sleep'], cesky: 'Režim spánku' },
  { klicovaSlova: ['idle', 'standby', 'completed'], cesky: 'Připraven ve stanici' },
];

export const KATALOG_ZAVAD = [
  {
    id: 'OBE_NADRZE',
    kategorie: 'STANICE',
    trvalaVyzva: true,
    kody: [103],
    klicovaSlova: ['clean and dirty water', 'both water'],
    nazev: 'Doplnit čistou a vylít špinavou vodu',
    hlaska: 'Doplňte prosím čistou vodu do nádrže a zároveň vyprázdněte nádobu na špinavou vodu ve stanici.',
  },
  {
    id: 'CISTA_VODA',
    kategorie: 'STANICE',
    trvalaVyzva: true,
    kody: [101, 14, 15, 68, 69],
    klicovaSlova: ['clean water', 'fresh water', 'water tank empty', 'lack of water', 'no water', 'water level low'],
    nazev: 'Doplnit čistou vodu do nádrže',
    hlaska: 'Doplňte prosím čistou vodu do nádrže v dokovací stanici a potvrďte tlačítkem Vše je již v pořádku.',
  },
  {
    id: 'SPINAVA_VODA',
    kategorie: 'STANICE',
    trvalaVyzva: true,
    kody: [102, 16, 17, 70, 71],
    klicovaSlova: ['dirty water', 'sewage', 'waste water', 'used water'],
    nazev: 'Vyprázdnit nádobu na špinavou vodu',
    hlaska: 'Nádoba na špinavou vodu ve stanici je plná. Vyprázdněte ji prosím a potvrďte tlačítkem Vše je již v pořádku.',
  },
  {
    id: 'SACEK_STANICE',
    kategorie: 'STANICE',
    trvalaVyzva: true,
    kody: [104, 18, 72, 73],
    klicovaSlova: ['dust bag', 'dustbag', 'bag full', 'bag missing'],
    nazev: 'Zkontrolovat / vyměnit prachový sáček',
    hlaska: 'Zkontrolujte nebo vyměňte prachový sáček uvnitř dokovací stanice a zkontrolujte zavření krytu.',
  },
  {
    id: 'VANICKA_STANICE',
    kategorie: 'STANICE',
    trvalaVyzva: true,
    kody: [105, 19, 74, 75],
    klicovaSlova: ['washboard', 'cleaning tray', 'base station', 'dock water', 'overflow', 'drain'],
    nazev: 'Zkontrolovat prací vaničku ve stanici',
    hlaska: 'V prací vaničce dokovací stanice zůstala voda nebo není správně zasazená. Vyčistěte ji prosím.',
  },
  {
    id: 'KOLA_ZASEKNUTA',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [201, 3, 4],
    klicovaSlova: ['wheel', 'suspended', 'off ground', 'lifted', 'drive wheel', 'omni wheel'],
    nazev: 'Zablokované kolo nebo zvednutý robot',
    hlaska: 'Vysavač má zablokované kolo nebo je ve vzduchu. Přeneste ho na rovnou podlahu a zkontrolujte kola.',
  },
  {
    id: 'ROBOT_UVEZNEN',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [6, 7, 13],
    klicovaSlova: ['stuck', 'trapped', 'entangled', 'obstacle', 'slip'],
    nazev: 'Vysavač uvízl na překážce',
    hlaska: 'Vysavač uvízl nebo podkluzuje. Uvolněte ho prosím z překážky na volnou podlahu.',
  },
  {
    id: 'NARAZNIK',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [2],
    klicovaSlova: ['bumper', 'collision'],
    nazev: 'Zaseknutý přední nárazník',
    hlaska: 'Přední nárazník vysavače je zaseknutý. Jemně na něj několikrát zatlačte, aby se uvolnil.',
  },
  {
    id: 'LIDAR_ZAKRYTY',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [1, 10, 20],
    klicovaSlova: ['lidar', 'lds', 'laser', 'turret', 'radar'],
    nazev: 'Zablokovaný laserový senzor (LiDAR)',
    hlaska: 'Horní laserová věžička vysavače je zablokovaná nebo zakrytá. Uvolněte ji prosím.',
  },
  {
    id: 'SENZORY_SPINAVE',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [203, 5, 11, 21],
    klicovaSlova: ['cliff', 'sensor', 'camera', 'ai vision', 'ultrasonic', 'edge', 'wall sensor'],
    nazev: 'Znečištěné senzory nebo kamera robota',
    hlaska: 'Senzory vysavače proti pádu nebo přední kamera jsou znečištěné. Otřete je suchým hadříkem.',
  },
  {
    id: 'NENALEZENA_STANICE',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [205, 12, 22, 23],
    klicovaSlova: ['dock', 'station', 'charging base', 'not found', 'restricted', 'no-go', 'relocate', 'positioning'],
    nazev: 'Nenalezena dokovací stanice',
    hlaska: 'Vysavač nemůže najít cestu do stanice nebo je v zakázané zóně. Zkontrolujte otevřené dveře.',
  },
  {
    id: 'HLAVNI_KARTAC',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [202, 8],
    klicovaSlova: ['main brush', 'rolling brush', 'roller brush'],
    nazev: 'Zaseknutý hlavní kartáč',
    hlaska: 'Hlavní kartáč vysavače je zaseknutý. Otočte vysavač a odstraňte namotané vlasy nebo kabel.',
  },
  {
    id: 'BOCNI_KARTAC',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [9],
    klicovaSlova: ['side brush', 'edge brush'],
    nazev: 'Zaseknutý boční kartáček',
    hlaska: 'Boční kartáček vysavače je zaseknutý. Zkontrolujte ho a odstraňte nečistoty.',
  },
  {
    id: 'MOP_ROBOTA',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [24, 25],
    klicovaSlova: ['mop', 'pad', 'cloth', 'rag'],
    nazev: 'Zablokované mopy nebo rameno mopu',
    hlaska: 'Rotační mopy na spodní straně vysavače jsou zablokované nebo spadlé. Zkontrolujte jejich uchycení.',
  },
  {
    id: 'NADOBKA_FILTR',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [204, 26, 27, 28],
    klicovaSlova: ['dustbin', 'dust box', 'bin', 'filter', 'fan', 'suction'],
    nazev: 'Chybí nádobka na prach nebo ucpaný filtr',
    hlaska: 'Ve vysavači chybí nádobka na prach nebo je ucpaný filtr. Vyklepejte filtr a nádobku zacvakněte zpět.',
  },
  {
    id: 'BATERIE_CHYBA',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [29, 30, 31],
    klicovaSlova: ['battery', 'temperature', 'overheat', 'charging error', 'power'],
    nazev: 'Chyba baterie nebo nabíjení',
    hlaska: 'Vysavač hlásí problém s baterií nebo nabíjením. Zkontrolujte čistotu nabíjecích kontaktů ve stanici.',
  },
  {
    id: 'NEPLATNY_POVEL_MAPY',
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    kody: [210011, 210001, 210002],
    klicovaSlova: ['invalid', 'segment', 'area'],
    nazev: 'Neplatný výběr místnosti na mapě',
    hlaska: 'Vysavač odmítl zadaný parametr místnosti (kód 210011). Obnovte seznam místností z cloudu a zkuste úklid spustit znovu.',
  },
];

export function prelozZavaduUniverzalne(kodZavady, anglickyPopisZeSpec = '') {
  if (!kodZavady || kodZavady === 0) return null;

  const popisLower = (anglickyPopisZeSpec || '').toLowerCase();

  if (popisLower) {
    const nalezenoTextem = KATALOG_ZAVAD.find((polozka) =>
      polozka.klicovaSlova.some((slovo) => popisLower.includes(slovo))
    );
    if (nalezenoTextem) return nalezenoTextem;
  }

  const nalezenoKodem = KATALOG_ZAVAD.find((polozka) => polozka.kody.includes(kodZavady));
  if (nalezenoKodem) return nalezenoKodem;

  return {
    id: `NEZNAMA_${kodZavady}`,
    kategorie: 'ROBOT',
    trvalaVyzva: false,
    nazev: `Upozornění vysavače (kód ${kodZavady})`,
    hlaska: anglickyPopisZeSpec
      ? `Vysavač hlásí událost: ${anglickyPopisZeSpec} (kód ${kodZavady}). Zkontrolujte prosím zařízení.`
      : `Vysavač hlásí upozornění s kódem ${kodZavady}. Zkontrolujte prosím robota i dokovací stanici.`,
  };
}

export function prelozStavUniverzalne(kodStavu, anglickyPopisZeSpec = '') {
  const popisLower = (anglickyPopisZeSpec || '').toLowerCase();
  if (popisLower) {
    const shoda = SLOVNIK_STAVU_TEXT.find((s) =>
      s.klicovaSlova.some((slovo) => popisLower.includes(slovo))
    );
    if (shoda) return shoda.cesky;
  }
  return PREKLAD_STAVU[kodStavu] || `Stav vysavače (${kodStavu})`;
}