// src/services/xiaomiCloud.js
import CryptoJS from 'crypto-js';
import {
  prelozStavUniverzalne,
  prelozZavaduUniverzalne,
} from '../config/zarizeni';
import { ziskejMapuModelu } from './miotResolver';

const SERVER_URL = 'https://de.api.io.mi.com/app';
const NEBLOKUJICI_KODY = new Set([0, 100008, 210011, 210001, 210002]);

const komunikacniLog = [];
let poradoveCisloZpravy = 0;
const cacheSpecModelu = {};
const cacheRoomAttrs = {};

// Slovník pro automatický překlad provozních a chybových hlášení ze serveru Xiaomi Home
const SLOVNIK_HLASENI_XIAOMI = [
  {
    vzor: /water level of the clean water tank is low.*remove the dirty water/i,
    preklad:
      'Hladina čisté vody v nádržce je nízká. Doplňte prosím čistou vodu a včas vylijte špinavou vodu.',
  },
  {
    vzor: /water level of the clean water tank is low|clean water tank is empty|lack of clean water/i,
    preklad: 'V nádržce na čistou vodu dochází voda. Doplňte prosím čistou vodu ve stanici.',
  },
  {
    vzor: /dirty water tank is full|remove the dirty water/i,
    preklad: 'Nádržka na špinavou vodu ve stanici je plná. Vylijte ji prosím.',
  },
  {
    vzor: /dirty water tank.*not installed|clean water tank.*not installed/i,
    preklad: 'Nádržka na vodu ve stanici není správně vložená.',
  },
  {
    vzor: /cleanup completed and return to the station to charge|cleaning completed.*return/i,
    preklad: 'Úklid byl úspěšně dokončen a vysavač se vrátil do stanice k nabíjení.',
  },
  {
    vzor: /start.*clean|cleaning started/i,
    preklad: 'Vysavač zahájil naplánovaný nebo zadaný úklid.',
  },
  {
    vzor: /dustbin.*full|dust bag.*full/i,
    preklad: 'Prachový sáček nebo zásobník na prach je plný. Vyměňte nebo vyprázdněte jej.',
  },
  {
    vzor: /dustbin.*not installed|dust box.*removed/i,
    preklad: 'Zásobník na prach není vložen ve vysavači.',
  },
  {
    vzor: /brush error|main brush.*entangled|roller brush.*stuck|clean the brush/i,
    preklad: 'Chyba kartáče. Zkontrolujte a vyčistěte prosím hlavní kartáč.',
  },
  {
    vzor: /side brush.*entangled|side brush.*stuck/i,
    preklad: 'Boční kartáček je zaseknutý. Zkontrolujte a očistěte jej.',
  },
  {
    vzor: /wheel.*suspended|wheels.*off the ground/i,
    preklad: 'Vysavač je zvednutý ze země nebo má kolečko ve vzduchu. Položte jej na rovnou podlahu.',
  },
  {
    vzor: /wheel.*stuck|drive wheel/i,
    preklad: 'Hnací kolečko vysavače je zablokované. Odstraňte překážku.',
  },
  {
    vzor: /trapped|stuck|cannot move|unable to move/i,
    preklad: 'Vysavač uvízl na místě nebo narazil na překážku a nemůže pokračovat.',
  },
  {
    vzor: /cliff sensor|drop sensor/i,
    preklad: 'Spodní senzory proti pádu jsou znečištěné. Otřete je suchým hadříkem.',
  },
  {
    vzor: /lidar|laser.*blocked|radar/i,
    preklad: 'Horní laserový senzor (LiDAR) je zakrytý nebo zablokovaný.',
  },
  {
    vzor: /bumper.*stuck/i,
    preklad: 'Přední nárazník vysavače je zaseknutý. Lehce na něj zatlačte a uvolněte jej.',
  },
  {
    vzor: /mop.*pad.*installed|mop.*fallen|mop.*detached/i,
    preklad: 'Mopovací podložka není správně nasazená nebo spadla.',
  },
  {
    vzor: /washing mop|cleaning mop/i,
    preklad: 'Stanice právě pere mopovací podložky.',
  },
  {
    vzor: /drying mop/i,
    preklad: 'Stanice právě suší mopovací podložky.',
  },
  {
    vzor: /dust collection|emptying dust/i,
    preklad: 'Stanice odsává prach ze zásobníku vysavače.',
  },
  {
    vzor: /low battery.*returning to charge|low battery/i,
    preklad: 'Nízký stav baterie. Vysavač se vrací do stanice dobít.',
  },
  {
    vzor: /unable to locate|positioning failed|re-?localization failed/i,
    preklad: 'Vysavač se nedokázal zorientovat v mapě. Přeneste jej prosím ke stanici.',
  },
  {
    vzor: /cannot reach.*target|failed to reach/i,
    preklad: 'Vysavač se nemůže dostat do cílové místnosti (zavřené dveře nebo překážka).',
  },
  {
    vzor: /station.*disconnected|dock.*power/i,
    preklad: 'Nabíjecí stanice není připojena k elektrické síti.',
  },
];

export function prelozHlaseniXiaomiDoCestiny(anglickyText) {
  if (!anglickyText || typeof anglickyText !== 'string') return '';
  const cisty = anglickyText.trim();
  if (!cisty) return '';

  for (const polozka of SLOVNIK_HLASENI_XIAOMI) {
    if (polozka.vzor.test(cisty)) {
      return polozka.preklad;
    }
  }

  return cisty
    .replace(/Brush error\. Please check and clean the brush\.?/gi, 'Chyba kartáče. Zkontrolujte a vyčistěte prosím hlavní kartáč.')
    .replace(/The water level of the clean water tank is low/gi, 'Hladina čisté vody v nádržce je nízká')
    .replace(/please refill the clean water tank/gi, 'doplňte prosím čistou vodu')
    .replace(/and remove the dirty water in time/gi, 'a včas vylijte špinavou vodu')
    .replace(/Please add water in time and clean the dirty water tank/gi, 'Doplňte včas čistou vodu a vyčistěte nádržku na špinavou vodu')
    .replace(/Cleanup completed and return to the station to charge/gi, 'Úklid dokončen a vysavač se vrátil do stanice k nabíjení')
    .replace(/Cleanup completed/gi, 'Úklid dokončen')
    .replace(/return to the station/gi, 'návrat do stanice')
    .replace(/clean water tank/gi, 'nádržka na čistou vodu')
    .replace(/dirty water tank/gi, 'nádržka na špinavou vodu');
}

function zapisLog(typ, detail, data = null) {
  poradoveCisloZpravy += 1;
  const cislo = String(poradoveCisloZpravy).padStart(3, '0');
  const ted = new Date();
  const cas = `${ted.toLocaleTimeString('cs-CZ')}.${String(ted.getMilliseconds()).padStart(3, '0')}`;
  const textDat =
    data === null || typeof data === 'undefined'
      ? ''
      : typeof data === 'string'
      ? data
      : JSON.stringify(data);

  komunikacniLog.push(
    `#${cislo} [${cas}] ${typ}: ${detail}${textDat ? `\n  -> ${textDat}` : ''}`
  );

  if (komunikacniLog.length > 300) {
    komunikacniLog.shift();
  }
}

export function ziskejKomunikacniLog() {
  return komunikacniLog.join('\n\n');
}

export function vymazKomunikacniLog() {
  komunikacniLog.length = 0;
  poradoveCisloZpravy = 0;
}

async function nactiSpecifikaciModelu(model) {
  if (!model) return { akce: [], vlastnosti: [] };
  if (cacheSpecModelu[model]) return cacheSpecModelu[model];

  try {
    const seznamRes = await fetch(
      'https://miot-spec.org/miot-spec-v2/instances?status=all'
    );
    const seznamJson = await seznamRes.json();
    const zaznam = (seznamJson?.instances || []).find((i) => i.model === model);
    if (!zaznam?.type) return { akce: [], vlastnosti: [] };

    const specRes = await fetch(
      `https://miot-spec.org/miot-spec-v2/instance?type=${encodeURIComponent(zaznam.type)}`
    );
    const specJson = await specRes.json();
    const akce = [];
    const vlastnosti = [];

    for (const srv of specJson?.services || []) {
      for (const act of srv.actions || []) {
        akce.push({
          siid: srv.iid,
          aiid: act.iid,
          service: (srv.type || '').split(':')[3] || srv.description || '',
          name: (act.type || '').split(':')[3] || act.description || '',
          desc: act.description || '',
          in: act.in || [],
        });
      }
      for (const prop of srv.properties || []) {
        vlastnosti.push({
          siid: srv.iid,
          piid: prop.iid,
          name: (prop.type || '').split(':')[3] || prop.description || '',
          desc: prop.description || '',
          format: prop.format || '',
          access: prop.access || [],
        });
      }
    }

    const vysledek = { akce, vlastnosti };
    cacheSpecModelu[model] = vysledek;
    return vysledek;
  } catch {
    return { akce: [], vlastnosti: [] };
  }
}

function generujNonce() {
  const slova = [
    (Math.random() * 0x100000000) >>> 0,
    (Math.random() * 0x100000000) >>> 0,
  ];
  const nahodneByty = CryptoJS.lib.WordArray.create(slova, 8);
  const casMinuty = Math.floor(Date.now() / 60000);
  const casHex = casMinuty.toString(16).padStart(8, '0');
  const casWordArray = CryptoJS.enc.Hex.parse(casHex);
  return nahodneByty.concat(casWordArray).toString(CryptoJS.enc.Base64);
}

function podepisNonce(ssecurityBase64, nonceBase64) {
  const ssecurity = CryptoJS.enc.Base64.parse(ssecurityBase64);
  const nonce = CryptoJS.enc.Base64.parse(nonceBase64);
  const spojene = ssecurity.concat(nonce);
  return CryptoJS.SHA256(spojene).toString(CryptoJS.enc.Base64);
}

function sifrujRC4(klicBase64, text) {
  const klic = CryptoJS.enc.Base64.parse(klicBase64);
  const prazdne = CryptoJS.lib.WordArray.create(new Array(256).fill(0), 1024);
  const vstup = prazdne.concat(CryptoJS.enc.Utf8.parse(text));
  const sifrovane = CryptoJS.RC4.encrypt(vstup, klic);
  const slova = sifrovane.ciphertext.words.slice(256);
  const vysledek = CryptoJS.lib.WordArray.create(slova, sifrovane.ciphertext.sigBytes - 1024);
  return vysledek.toString(CryptoJS.enc.Base64);
}

function desifrujRC4(klicBase64, sifrovanyBase64) {
  const klic = CryptoJS.enc.Base64.parse(klicBase64);
  const prazdne = CryptoJS.lib.WordArray.create(new Array(256).fill(0), 1024);
  const sifrovanyText = CryptoJS.enc.Base64.parse(sifrovanyBase64);
  const spojene = prazdne.concat(sifrovanyText);
  const desifrovane = CryptoJS.RC4.decrypt({ ciphertext: spojene }, klic);
  const slova = desifrovane.words.slice(256);
  const vysledek = CryptoJS.lib.WordArray.create(slova, desifrovane.sigBytes - 1024);
  return vysledek.toString(CryptoJS.enc.Utf8);
}

function vytvorEncPodpis(cesta, metoda, signedNonceBase64, parametryObj) {
  const casti = [metoda.toUpperCase(), cesta];
  for (const [klic, hodnota] of Object.entries(parametryObj)) {
    casti.push(`${klic}=${hodnota}`);
  }
  casti.push(signedNonceBase64);
  const retezec = casti.join('&');
  return CryptoJS.SHA1(retezec).toString(CryptoJS.enc.Base64);
}

export async function zavolejXiaomiApi(cesta, dataObjekt, prihlaseni) {
  const { userId, ssecurity, serviceToken, server = 'de' } = prihlaseni;
  const zakladUrl = server === 'de' ? SERVER_URL : `https://${server}.api.io.mi.com/app`;
  const nonce = generujNonce();
  const signedNonce = podepisNonce(ssecurity, nonce);
  const startMs = Date.now();

  zapisLog('ODESLÁNO', `[${server}] ${cesta}`, dataObjekt);

  const parametry = {
    data: JSON.stringify(dataObjekt),
  };
  parametry.rc4_hash__ = vytvorEncPodpis(cesta, 'POST', signedNonce, parametry);

  parametry.data = sifrujRC4(signedNonce, parametry.data);
  parametry.rc4_hash__ = sifrujRC4(signedNonce, parametry.rc4_hash__);

  const podpis = vytvorEncPodpis(cesta, 'POST', signedNonce, parametry);

  const teloFormulare = [
    `data=${encodeURIComponent(parametry.data)}`,
    `rc4_hash__=${encodeURIComponent(parametry.rc4_hash__)}`,
    `signature=${encodeURIComponent(podpis)}`,
    `ssecurity=${encodeURIComponent(ssecurity)}`,
    `_nonce=${encodeURIComponent(nonce)}`,
  ].join('&');

  const odpoved = await fetch(`${zakladUrl}${cesta}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Android-7.1.1-1.0.0-ONEPLUS A3010-136-2104120000 APP/xiaomi.smarthome APPV/62830',
      'x-xiaomi-protocal-flag-cli': 'PROTOCAL-HTTP2',
      'MIOT-ENCRYPT-ALGORITHM': 'ENCRYPT-RC4',
      Cookie: `userId=${userId}; serviceToken=${serviceToken}; yetAnotherServiceToken=${serviceToken}`,
    },
    body: teloFormulare,
  });

  const dobaMs = Date.now() - startMs;
  const textOdpovedi = await odpoved.text();
  if (!odpoved.ok) {
    zapisLog('HTTP CHYBA', `${cesta} (HTTP ${odpoved.status}, ${dobaMs} ms)`, textOdpovedi);
    throw new Error(`Chyba spojení se serverem Xiaomi (${odpoved.status})`);
  }

  const desifrovanyJson = desifrujRC4(signedNonce, textOdpovedi);
  const vysledek = JSON.parse(desifrovanyJson);

  zapisLog('ODPOVĚĎ', `${cesta} (${dobaMs} ms)`, vysledek);

  return vysledek;
}

export async function nactiSeznamVysavacuZCloudu(prihlaseni) {
  const odpoved = await zavolejXiaomiApi(
    '/home/device_list',
    { getVirtualModel: false, getHuamiDevices: 0 },
    prihlaseni
  );

  const vsechnaZarizeni = odpoved?.result?.list || [];

  const vysavace = vsechnaZarizeni.filter((z) => {
    const model = (z.model || '').toLowerCase();
    return model.includes('.vacuum.') || model.includes('robot');
  });

  return vysavace.map((z) => ({
    did: z.did,
    nazev: z.name || 'Robotický vysavač',
    model: z.model,
    jeOnline: z.isOnline !== false,
    jeSdilenyOdJinehoUctu: z.permitLevel === 16 || Boolean(z.owner),
  }));
}

// Stažení zpráv a upozornění ze serveru Xiaomi Home (pouze platný endpoint /v2/message/v2/typelist)
export async function nactiHlaseniZarizeniZeServeru(did, prihlaseni) {
  const hlaseni = [];
  const videneKlice = new Set();

  const pridejZaznam = (id, casSekundy, typ, origText, doplnekText = '') => {
    const cistyOrig = String(origText || '').trim();
    if (!cistyOrig) return;
    const prelozeny = prelozHlaseniXiaomiDoCestiny(cistyOrig);
    const prelozenyDoplnek = doplnekText
      ? prelozHlaseniXiaomiDoCestiny(String(doplnekText).trim())
      : '';
    const klic = `${casSekundy || 0}_${cistyOrig}`;
    if (videneKlice.has(klic)) return;
    videneKlice.add(klic);

    const datumObj = casSekundy ? new Date(Number(casSekundy) * 1000) : null;
    const casText =
      datumObj && !Number.isNaN(datumObj.getTime())
        ? datumObj.toLocaleString('cs-CZ', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';

    hlaseni.push({
      id: String(id || klic),
      casSekundy: Number(casSekundy || 0),
      casText,
      typ, // 'varovani' | 'info'
      original: cistyOrig,
      text: prelozeny,
      detail: prelozenyDoplnek,
    });
  };

  try {
    const res = await zavolejXiaomiApi(
      '/v2/message/v2/typelist',
      { did: String(did), limit: 50 },
      prihlaseni
    );
    const seznam =
      res?.result?.messages ||
      res?.result?.list ||
      res?.result?.msgs ||
      (Array.isArray(res?.result) ? res.result : []);

    if (Array.isArray(seznam)) {
      for (const msg of seznam) {
        if (msg.did && String(msg.did) !== String(did)) continue;
        const titulek =
          msg.title ||
          msg.params?.body?.title ||
          msg.params?.title ||
          msg.desc ||
          '';
        const podtitul =
          msg.body ||
          msg.params?.body?.content ||
          msg.params?.content ||
          msg.sub_title ||
          '';
        const cas = msg.ctime || msg.time || msg.ts || msg.create_time || 0;
        const jeVarovani =
          /low|full|error|fault|stuck|trapped|clean the dirty|refill|warning|blocked|brush/i.test(
            `${titulek} ${podtitul}`
          );
        pridejZaznam(
          msg.msg_id || msg.id,
          cas,
          jeVarovani ? 'varovani' : 'info',
          titulek,
          podtitul
        );
      }
    }
  } catch {
    // Záložní historie se doplní z parametru [10:3]
  }

  return hlaseni.sort((a, b) => b.casSekundy - a.casSekundy);
}

async function prectiVlastnostiBezpecne(did, seznam, prihlaseni) {
  const unikatni = [];
  const videne = new Set();
  for (const p of seznam || []) {
    if (!p || !p.siid || !p.piid) continue;
    const klic = `${p.siid}:${p.piid}`;
    if (!videne.has(klic)) {
      videne.add(klic);
      unikatni.push({ siid: p.siid, piid: p.piid });
    }
  }
  if (unikatni.length === 0) return [];

  try {
    const res = await zavolejXiaomiApi(
      '/miotspec/prop/get',
      { params: unikatni.map((p) => ({ did, siid: p.siid, piid: p.piid })) },
      prihlaseni
    );
    if (Array.isArray(res?.result) && res.result.length > 0) {
      return res.result;
    }
  } catch {
    // Pokračujeme čtením po jedné vlastnosti
  }

  const vysledky = [];
  for (const p of unikatni) {
    try {
      const res = await zavolejXiaomiApi(
        '/miotspec/prop/get',
        { params: [{ did, siid: p.siid, piid: p.piid }] },
        prihlaseni
      );
      if (Array.isArray(res?.result)) {
        vysledky.push(...res.result);
      }
    } catch {
      // Nepodporovaná vlastnost se tiše přeskočí
    }
  }
  return vysledky;
}

function zkusDekodovatBase64NaText(retezec) {
  if (!retezec || typeof retezec !== 'string') return '';
  const cisty = retezec.trim();
  if (cisty.length < 8 || cisty.startsWith('{') || cisty.startsWith('[')) return cisty;
  if (!/^[A-Za-z0-9+/=]+$/.test(cisty)) return cisty;
  try {
    const slova = CryptoJS.enc.Base64.parse(cisty);
    const utf8 = CryptoJS.enc.Utf8.stringify(slova);
    if (utf8 && (utf8.includes('{') || utf8.includes('['))) {
      return utf8;
    }
  } catch {
    // Není platné UTF-8 Base64
  }
  return cisty;
}

function extrahujPoleMistnostiZTextu(text) {
  if (!text || typeof text !== 'string') return [];
  const zacatekJson = text.search(/[\[{]/);
  if (zacatekJson < 0) return [];
  try {
    const parsed = JSON.parse(text.slice(zacatekJson).trim());
    const seznam = Array.isArray(parsed)
      ? parsed
      : parsed?.room_attrs || parsed?.rooms || [];
    if (!Array.isArray(seznam)) return [];
    return seznam
      .filter((m) => m && typeof m === 'object' && !Number.isNaN(Number(m.id)))
      .map((m) => ({
        ...m,
        id: Number(m.id),
        room_name: m.room_name ?? m.name ?? `Room${m.id}`,
      }));
  } catch {
    return [];
  }
}

function rozpoznejTypUkliduZKonfigurace(conf) {
  if (!conf) return 1;
  if (Array.isArray(conf)) {
    const vodaVPoli = Number(conf[1] ?? 0);
    return vodaVPoli > 0 ? 3 : 1;
  }
  if (typeof conf !== 'object') return 1;

  const rawSweep =
    conf.sweep_type ??
    conf.clean_type ??
    conf.clean_mode ??
    conf.mop_mode ??
    conf.work_mode ??
    conf.type;

  if (typeof rawSweep === 'number') {
    if (rawSweep === 0) return 1;
    if (rawSweep === 2) return 2;
    if (rawSweep === 3) return 4;
    return 3;
  }

  if (typeof rawSweep === 'string') {
    const s = rawSweep.toLowerCase();
    if (s.includes('mop_only') || s === 'mop') return 2;
    if (s.includes('sweep_mop') || s.includes('both') || s.includes('and')) return 3;
    if (s.includes('sweep') || s.includes('vac')) return 1;
  }

  const rawWater =
    conf.water ??
    conf.water_level ??
    conf.water_box_custom_mode ??
    conf.mop ??
    conf.mop_enabled;

  if (typeof rawWater === 'boolean') {
    return rawWater ? 3 : 1;
  }

  if (typeof rawWater === 'number') {
    if (rawWater <= 0) return 1;
    const rawSuction = conf.suction ?? conf.fan ?? conf.fan_level ?? conf.mode;
    if (typeof rawSuction === 'number' && rawSuction <= 0) return 2;
    return 3;
  }

  return 1;
}

function parsujPlanyZCloudu(surovaData) {
  if (!surovaData || typeof surovaData !== 'string') return [];
  const zacatekJson = surovaData.search(/[\[{]/);
  if (zacatekJson < 0) return [];
  try {
    const obj = JSON.parse(surovaData.slice(zacatekJson).trim());
    if (!obj || !Array.isArray(obj.id) || obj.id.length === 0) return [];

    const vysledek = [];
    for (let i = 0; i < obj.id.length; i++) {
      const rawTime = obj.time?.[i];
      let cas = '09:00';
      if (typeof rawTime === 'string' && rawTime.includes(':')) {
        cas = rawTime.slice(0, 5);
      } else if (typeof rawTime === 'number') {
        const h = (rawTime >> 8) & 0xff;
        const m = rawTime & 0xff;
        cas = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      }

      const rawWeek = obj.week?.[i];
      let dny = [];
      if (Array.isArray(rawWeek)) {
        dny = rawWeek.map(Number);
      } else if (typeof rawWeek === 'number') {
        for (let d = 0; d < 7; d++) {
          if (rawWeek & (1 << d)) dny.push(d);
        }
      } else if (typeof rawWeek === 'string' && rawWeek.length > 0) {
        dny = rawWeek.split(',').map(Number).filter((n) => !Number.isNaN(n));
      }

      let conf = obj.clean_conf?.[i] || {};
      if (typeof conf === 'string') {
        try {
          conf = JSON.parse(conf);
        } catch {
          conf = {};
        }
      }

      const mistnosti = Array.isArray(conf.rooms)
        ? conf.rooms.map(Number)
        : Array.isArray(conf.selects)
        ? conf.selects.map(Number)
        : [];

      const typUklidu = rozpoznejTypUkliduZKonfigurace(conf);

      vysledek.push({
        id: String(obj.id[i]),
        cas,
        dny,
        aktivni: Boolean(obj.on?.[i]),
        mistnosti,
        typUklidu,
        puvodniConf: typeof conf === 'object' && !Array.isArray(conf) ? conf : {},
      });
    }
    return vysledek;
  } catch {
    return [];
  }
}

// Vyhodnocení přesných 11 stavů vysavače + stavu nabití ve stanici
function vyhodnotDetailniStavVysavace({
  kodStavu,
  kodZavady,
  detailZavady,
  baterie,
  stavStanice,
  stav218,
  posledni1015,
  anglickyStav,
}) {
  const urovenBaterie = Number(baterie ?? 100);
  const jeVeStanici = [1, 5, 8, 9, 10, 11, 13, 14].includes(kodStavu);

  let textBaterieVeStanici = '';
  if (jeVeStanici) {
    textBaterieVeStanici = urovenBaterie >= 100 ? 'Nabito' : 'Nabíjení';
  }

  // 11 - úklid přerušen na základě hlášení: chybové hlášení - závady
  if (kodZavady > 0 || kodStavu === 4 || kodStavu === 12) {
    const nazevChyby = detailZavady?.nazev || 'Závada zařízení';
    return {
      detailniKodStavu: 11,
      textStavu: `Úklid přerušen na základě hlášení: ${nazevChyby}`,
      jeVeStanici: false,
      textBaterieVeStanici: '',
      muzeSpustitNovyUklid: false,
    };
  }

  // 1, 2, 3 - probíhající úklid (vybraná místnost / vybrané místnosti / celý byt)
  if (kodStavu === 2 || kodStavu === 7) {
    const pocetMistnosti = Number(
      stav218?.rooms?.length ??
        stav218?.selects?.length ??
        posledni1015?.room_num ??
        0
    );
    const rezimCislo = Number(stav218?.mode ?? 0);

    if (pocetMistnosti === 1 || rezimCislo === 2) {
      return {
        detailniKodStavu: 1,
        textStavu: 'Uklízí vybranou místnost',
        jeVeStanici: false,
        textBaterieVeStanici: '',
        muzeSpustitNovyUklid: true,
      };
    }
    if (pocetMistnosti > 1) {
      return {
        detailniKodStavu: 2,
        textStavu: 'Uklízí vybrané místnosti',
        jeVeStanici: false,
        textBaterieVeStanici: '',
        muzeSpustitNovyUklid: true,
      };
    }
    return {
      detailniKodStavu: 3,
      textStavu: 'Uklízí celý byt',
      jeVeStanici: false,
      textBaterieVeStanici: '',
      muzeSpustitNovyUklid: true,
    };
  }

  // 4 & 5 - návrat do stanice (dokončený vs. přerušený úklid)
  if (kodStavu === 6) {
    const pokrok = Number(stav218?.progress ?? 100);
    if (pokrok > 0 && pokrok < 95) {
      return {
        detailniKodStavu: 5,
        textStavu: 'Úklid přerušen a vrací se do stanice',
        jeVeStanici: false,
        textBaterieVeStanici: '',
        muzeSpustitNovyUklid: urovenBaterie >= 15,
      };
    }
    return {
      detailniKodStavu: 4,
      textStavu: 'Úklid dokončen a vrací se do stanice',
      jeVeStanici: false,
      textBaterieVeStanici: '',
      muzeSpustitNovyUklid: urovenBaterie >= 15,
    };
  }

  // 6 - je ve stanici a odsává prach
  if (kodStavu === 11 || Number(stavStanice) === 1) {
    return {
      detailniKodStavu: 6,
      textStavu: 'Je ve stanici a odsává prach',
      jeVeStanici: true,
      textBaterieVeStanici,
      muzeSpustitNovyUklid: urovenBaterie >= 15,
    };
  }

  // 7 - je ve stanici a čistí mopy
  if (kodStavu === 13 || Number(stavStanice) === 2) {
    return {
      detailniKodStavu: 7,
      textStavu: 'Je ve stanici a čistí mopy',
      jeVeStanici: true,
      textBaterieVeStanici,
      muzeSpustitNovyUklid: urovenBaterie >= 15,
    };
  }

  // 8 - je ve stanici a suší mopy
  if (kodStavu === 14 || Number(stavStanice) === 3) {
    return {
      detailniKodStavu: 8,
      textStavu: 'Je ve stanici a suší mopy',
      jeVeStanici: true,
      textBaterieVeStanici,
      muzeSpustitNovyUklid: urovenBaterie >= 15,
    };
  }

  // Pozastaveno mimo stanici
  if (kodStavu === 3) {
    return {
      detailniKodStavu: 5,
      textStavu: 'Úklid pozastaven',
      jeVeStanici: false,
      textBaterieVeStanici: '',
      muzeSpustitNovyUklid: urovenBaterie >= 15,
    };
  }

  // 9 & 10 - nabíjí se ve stanici (do 99 %) vs. připraven ve stanici k úklidu (100 %)
  if (jeVeStanici) {
    if (urovenBaterie < 100 || kodStavu === 5 || kodStavu === 9) {
      return {
        detailniKodStavu: 9,
        textStavu: 'Nabíjí se ve stanici',
        jeVeStanici: true,
        textBaterieVeStanici: 'Nabíjení',
        muzeSpustitNovyUklid: urovenBaterie >= 15,
      };
    }
    return {
      detailniKodStavu: 10,
      textStavu: 'Připraven ve stanici k úklidu',
      jeVeStanici: true,
      textBaterieVeStanici: 'Nabito',
      muzeSpustitNovyUklid: true,
    };
  }

  return {
    detailniKodStavu: 10,
    textStavu: prelozStavUniverzalne(kodStavu, anglickyStav),
    jeVeStanici: false,
    textBaterieVeStanici: '',
    muzeSpustitNovyUklid: urovenBaterie >= 15,
  };
}

export async function nactiStavVysavace(zarizeni, prihlaseni) {
  const { did, model } = zarizeni;
  const mapa = await ziskejMapuModelu(model);
  const spec = await nactiSpecifikaciModelu(model);
  const v = mapa.vlastnosti;

  const zakladniPolozky = await prectiVlastnostiBezpecne(
    did,
    [v.stav, v.zavada, v.baterie, v.stavStanice],
    prihlaseni
  );

  const najdiV = (pole, obj) =>
    obj ? pole.find((p) => p.siid === obj.siid && p.piid === obj.piid)?.value : undefined;

  const kodStavu = Number(najdiV(zakladniPolozky, v.stav) ?? 1);
  const surovyKodZavady = Number(najdiV(zakladniPolozky, v.zavada) ?? 0);

  const jeVeStavuChyby = kodStavu === 4 || kodStavu === 12;
  const kodZavady =
    NEBLOKUJICI_KODY.has(surovyKodZavady) || (!jeVeStavuChyby && surovyKodZavady >= 200000)
      ? 0
      : surovyKodZavady;

  const baterie = najdiV(zakladniPolozky, v.baterie) ?? 100;
  const stavStanice = najdiV(zakladniPolozky, v.stavStanice) ?? 0;

  const seznamKandidatuMapy = [
    { siid: 2, piid: 5 },
    { siid: 2, piid: 15 },
    { siid: 2, piid: 16 },
    { siid: 2, piid: 18 },
    { siid: 2, piid: 19 },
    { siid: 2, piid: 42 },
    { siid: 2, piid: 66 },
    { siid: 2, piid: 69 },
    { siid: 10, piid: 1 },
    { siid: 10, piid: 3 },
    { siid: 10, piid: 5 },
    { siid: 10, piid: 6 },
    { siid: 10, piid: 15 },
    ...(mapa.kandidatiMapy || []),
  ];
  const mapovePolozky = await prectiVlastnostiBezpecne(did, seznamKandidatuMapy, prihlaseni);

  let mistnostiZCloudu = [];
  let planyZCloudu = [];
  let stav218 = null;
  let posledni1015 = null;
  let nejlepsiSkore = -1;
  const hlaseniZParametru = [];

  const klicoveAkceSpec = spec.akce
    .map((act) => `${act.siid}:${act.aiid}=${act.name}(in:${JSON.stringify(act.in)})`)
    .join(' | ');

  const klicoveVlastnostiSpec = spec.vlastnosti
    .filter((p) => [2, 4, 10].includes(p.siid))
    .map((p) => `${p.siid}:${p.piid}=${p.name}(${p.format})`)
    .join(' | ');

  const diagnostikaMapy = [
    `Model: ${model} | DID: ${did}`,
    `Stav: ${kodStavu} | Surová závada: ${surovyKodZavady} (aktivní: ${kodZavady}) | Stanice: ${stavStanice}`,
    `Akce MIoT: ${klicoveAkceSpec}`,
    `Parametry MIoT: ${klicoveVlastnostiSpec}`,
  ];

  for (const polozka of mapovePolozky) {
    if (typeof polozka?.value === 'undefined' || polozka?.value === null) continue;
    const surovaHodnota = String(polozka.value);
    if (surovaHodnota.length > 0) {
      diagnostikaMapy.push(`[${polozka.siid}:${polozka.piid}] = ${surovaHodnota}`);
    }

    const dekodovanyText = zkusDekodovatBase64NaText(surovaHodnota);

    if (polozka.siid === 2 && polozka.piid === 18) {
      try {
        stav218 = JSON.parse(dekodovanyText);
      } catch {
        // Ignorujeme
      }
      continue;
    }

    if (polozka.siid === 10 && polozka.piid === 15) {
      try {
        posledni1015 = JSON.parse(dekodovanyText);
      } catch {
        // Ignorujeme
      }
      continue;
    }

    if (polozka.siid === 2 && polozka.piid === 16) {
      const extrahovane = extrahujPoleMistnostiZTextu(dekodovanyText);
      if (extrahovane.length > 0) {
        cacheRoomAttrs[did] = extrahovane;
      }
    }

    if (polozka.siid === 2 && polozka.piid === 19) {
      planyZCloudu = parsujPlanyZCloudu(dekodovanyText);
      continue;
    }

    // Parsování kompletní historie úklidů z [10:3] (pro 24h / Týden / Měsíc / Rok)
    if (polozka.siid === 10 && polozka.piid === 3) {
      try {
        const histObj = JSON.parse(dekodovanyText);
        const seznamHist = Array.isArray(histObj?.history_list) ? histObj.history_list : [];
        for (const h of seznamHist) {
          const stime = Number(h.stime || 0);
          if (stime > 0) {
            const datum = new Date(stime * 1000);
            const casText = !Number.isNaN(datum.getTime())
              ? datum.toLocaleString('cs-CZ', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';
            hlaseniZParametru.push({
              id: `hist_${stime}`,
              casSekundy: stime,
              casText,
              typ: 'info',
              original: 'Cleanup completed and return to the station to charge.',
              text: 'Úklid byl úspěšně dokončen a vysavač se vrátil do stanice k nabíjení.',
              detail: '',
            });
          }
        }
      } catch {
        // Ignorujeme chybu parsování historie
      }
      continue;
    }

    const naparsovane = parsujMistnostiZMapy(dekodovanyText);

    if (naparsovane.length > 0) {
      const pocetPojmenovanych = naparsovane.filter(
        (m) => !/^Room\d+$/i.test(m.nazev)
      ).length;
      const skore = naparsovane.length * 10 + pocetPojmenovanych * 100;
      if (skore > nejlepsiSkore) {
        nejlepsiSkore = skore;
        mistnostiZCloudu = naparsovane;
      }
    }
  }

  // Načtení zpráv ze serveru Xiaomi Home (včetně upozornění na vodu / kartáč / chyby)
  const zpravyZeServeru = await nactiHlaseniZarizeniZeServeru(did, prihlaseni);
  const vsechnaHlaseni = [...zpravyZeServeru];
  for (const h of hlaseniZParametru) {
    if (!vsechnaHlaseni.some((x) => Math.abs(x.casSekundy - h.casSekundy) < 120)) {
      vsechnaHlaseni.push(h);
    }
  }
  vsechnaHlaseni.sort((a, b) => b.casSekundy - a.casSekundy);

  const dilovePolozky = await prectiVlastnostiBezpecne(
    did,
    [v.hlavniKartac, v.bocniKartac, v.filtr, v.senzory],
    prihlaseni
  );

  const zivotnostDilu = {
    hlavniKartac: najdiV(dilovePolozky, v.hlavniKartac),
    bocniKartac: najdiV(dilovePolozky, v.bocniKartac),
    filtr: najdiV(dilovePolozky, v.filtr),
    senzory: najdiV(dilovePolozky, v.senzory),
  };

  const anglickyStav = mapa.popisyStavu?.[kodStavu] || '';
  const anglickaZavada = mapa.popisyZavad?.[kodZavady] || '';
  const detailZavady =
    kodZavady > 0 ? prelozZavaduUniverzalne(kodZavady, anglickaZavada) : null;

  const vyhodnocenyStav = vyhodnotDetailniStavVysavace({
    kodStavu,
    kodZavady,
    detailZavady,
    baterie,
    stavStanice,
    stav218,
    posledni1015,
    anglickyStav,
  });

  return {
    online: true,
    kodStavu,
    detailniKodStavu: vyhodnocenyStav.detailniKodStavu,
    textStavu: vyhodnocenyStav.textStavu,
    jeVeStanici: vyhodnocenyStav.jeVeStanici,
    textBaterieVeStanici: vyhodnocenyStav.textBaterieVeStanici,
    muzeSpustitNovyUklid: vyhodnocenyStav.muzeSpustitNovyUklid,
    kodZavady,
    detailZavady,
    baterie,
    stavStanice,
    maMop: true,
    mistnostiZCloudu,
    planyZCloudu,
    zivotnostDilu,
    hlaseniZeServeru: vsechnaHlaseni,
    diagnostikaMapy,
  };
}

function parsujMistnostiZMapy(surovaData) {
  if (!surovaData || typeof surovaData !== 'string') return [];
  const zacatekJson = surovaData.search(/[\[{]/);
  if (zacatekJson < 0) return [];
  const orezano = surovaData.slice(zacatekJson).trim();

  try {
    const obj = JSON.parse(orezano);
    const seznam = Array.isArray(obj)
      ? obj
      : obj?.room_attrs ||
        obj?.rooms ||
        obj?.room_info ||
        obj?.roomInfo ||
        obj?.segments ||
        obj?.areas ||
        obj?.selects ||
        obj?.data?.rooms ||
        obj?.map?.rooms ||
        [];

    if (!Array.isArray(seznam) || seznam.length === 0) return [];

    const vysledek = [];
    for (let idx = 0; idx < seznam.length; idx++) {
      const m = seznam[idx];
      if (typeof m === 'number') {
        if (m >= 1 && m <= 64) {
          vysledek.push({ id: m, nazev: `Room${m}`, jeZakazanaZCloudu: false });
        }
        continue;
      }
      if (!m || typeof m !== 'object') continue;

      const id = Number(m.id ?? m.roomId ?? m.room_id ?? m.segmentId ?? m[0]);
      if (Number.isNaN(id) || id < 1 || id > 64) continue;

      const syrovyNazev = String(
        m.room_name ?? m.name ?? m.roomName ?? m.title ?? m[1] ?? ''
      ).trim();

      const nazev = syrovyNazev || `Room${id}`;
      const jeZakazanaZCloudu = Boolean(
        m.restricted ||
          m.forbid ||
          m.noGo ||
          m.no_go ||
          m.type === 'forbid' ||
          m.type === 2
      );
      vysledek.push({ id, nazev, jeZakazanaZCloudu });
    }

    return vysledek;
  } catch {
    return [];
  }
}

export async function ulozPlanyUkliduDoCloudu(zarizeni, planyPole, prihlaseni) {
  const { did } = zarizeni;

  const formatPro219 = JSON.stringify({
    id: planyPole.map((_, idx) => idx + 1),
    on: planyPole.map((p) => (p.aktivni ? 1 : 0)),
    week: planyPole.map((p) =>
      (p.dny || []).reduce((maska, den) => maska | (1 << den), 0)
    ),
    time: planyPole.map((p) => {
      const [h, m] = (p.cas || '09:00').split(':').map(Number);
      return ((h || 0) << 8) | (m || 0);
    }),
    clean_conf: planyPole.map((p) => {
      const sweepType = p.typUklidu === 1 ? 0 : p.typUklidu === 2 ? 2 : 1;
      const water = p.typUklidu === 1 ? 0 : 2;
      return {
        ...(p.puvodniConf || {}),
        rooms: p.mistnosti || [],
        sweep_type: sweepType,
        water,
      };
    }),
  });

  await nastavVlastnostBezpecne(did, { siid: 2, piid: 19 }, formatPro219, prihlaseni);
}

async function nastavVlastnostBezpecne(did, propObj, hodnota, prihlaseni) {
  if (!propObj || typeof hodnota === 'undefined' || hodnota === null) return;
  try {
    await zavolejXiaomiApi(
      '/miotspec/prop/set',
      { params: [{ did, siid: propObj.siid, piid: propObj.piid, value: hodnota }] },
      prihlaseni
    );
  } catch {
    // Volitelná vlastnost není u modelu podporována
  }
}

export async function spustitUklid(zarizeni, idMistnostiPole, nastaveni, prihlaseni) {
  const { did, model } = zarizeni;
  const mapa = await ziskejMapuModelu(model);
  const spec = await nactiSpecifikaciModelu(model);
  const v = mapa.vlastnosti;
  const a = mapa.akce;

  const jeOv21gl = (model || '').toLowerCase().includes('ov21gl');

  const propTypUklidu = jeOv21gl ? { siid: 2, piid: 4 } : v.rezim;
  await nastavVlastnostBezpecne(did, propTypUklidu, Number(nastaveni.typUklidu), prihlaseni);

  const propSaciVykon = jeOv21gl ? { siid: 2, piid: 9 } : v.saciVykon;
  await nastavVlastnostBezpecne(did, propSaciVykon, Number(nastaveni.saciVykon), prihlaseni);

  const propVoda = jeOv21gl ? { siid: 2, piid: 10 } : v.mnozstviVody;
  const hodnotaVody =
    Number(nastaveni.typUklidu) === 1 ? 0 : Number(nastaveni.mnozstviVody || 2);
  await nastavVlastnostBezpecne(did, propVoda, hodnotaVody, prihlaseni);

  const propTrasa = jeOv21gl ? { siid: 2, piid: 74 } : v.trasaUklidu;
  await nastavVlastnostBezpecne(did, propTrasa, Number(nastaveni.trasaUklidu), prihlaseni);

  const propOpakovani = jeOv21gl ? { siid: 2, piid: 8 } : v.opakovani;
  await nastavVlastnostBezpecne(did, propOpakovani, Number(nastaveni.opakovani || 1), prihlaseni);

  if (Array.isArray(idMistnostiPole) && idMistnostiPole.length > 0) {
    const cistaCisla = idMistnostiPole.map((id) => Number(id));
    const carkouOddelene = cistaCisla.join(',');
    const jsonPole = JSON.stringify(cistaCisla);

    if (jeOv21gl) {
      const variantyAkce = [
        { aiid: 16, in: [{ piid: 15, value: carkouOddelene }] },
        { aiid: 16, in: [{ piid: 15, value: jsonPole }] },
        { aiid: 16, in: [carkouOddelene] },
        { aiid: 16, in: [jsonPole] },
        { aiid: 54, in: [{ piid: 15, value: carkouOddelene }] },
        { aiid: 54, in: [{ piid: 15, value: jsonPole }] },
      ];

      let posledniKod = -1;
      for (const varianta of variantyAkce) {
        const res = await zavolejXiaomiApi(
          '/miotspec/action',
          {
            params: {
              did,
              siid: 2,
              aiid: varianta.aiid,
              in: varianta.in,
            },
          },
          prihlaseni
        );

        const kodVysledku = res?.result?.code ?? res?.code;
        if (kodVysledku === 0) {
          return res;
        }
        posledniKod = kodVysledku;
      }

      await nastavVlastnostBezpecne(did, { siid: 2, piid: 15 }, carkouOddelene, prihlaseni);
      const resProp = await zavolejXiaomiApi(
        '/miotspec/action',
        { params: { did, siid: 2, aiid: 16, in: [] } },
        prihlaseni
      );
      if ((resProp?.result?.code ?? resProp?.code) === 0) {
        return resProp;
      }

      throw new Error(
        `Vysavač odmítl výběr místností (kód ${posledniKod}). Celý byt nebyl spuštěn.`
      );
    }

    const akceMistnosti = a.uklidMistnosti || { siid: 2, aiid: 16, piid: 15 };
    return zavolejXiaomiApi(
      '/miotspec/action',
      {
        params: {
          did,
          siid: akceMistnosti.siid,
          aiid: akceMistnosti.aiid,
          in: [{ piid: akceMistnosti.piid, value: carkouOddelene }],
        },
      },
      prihlaseni
    );
  }

  if (jeOv21gl) {
    const mapaStartAkciOv21gl = {
      1: 4,
      2: 5,
      3: 6,
      4: 50,
    };
    const cilovyAiid = mapaStartAkciOv21gl[Number(nastaveni.typUklidu)] || 1;
    const maAkci = spec.akce.some((act) => act.siid === 2 && act.aiid === cilovyAiid);

    return zavolejXiaomiApi(
      '/miotspec/action',
      {
        params: {
          did,
          siid: 2,
          aiid: maAkci ? cilovyAiid : 1,
          in: [],
        },
      },
      prihlaseni
    );
  }

  return zavolejXiaomiApi(
    '/miotspec/action',
    {
      params: {
        did,
        siid: a.start.siid,
        aiid: a.start.aiid,
        in: [],
      },
    },
    prihlaseni
  );
}

export async function spustitAkciZakladny(zarizeni, typAkce, prihlaseni) {
  const { did } = zarizeni;

  const mapaAkciZakladny = {
    odsat: { siid: 2, aiid: 18 },
    stop_odsat: { siid: 2, aiid: 51 },
    vyprat: { siid: 2, aiid: 19 },
    stop_vyprat: { siid: 2, aiid: 31 },
    vysusit: { siid: 2, aiid: 20 },
    stop_vysusit: { siid: 2, aiid: 32 },
  };

  const cil = mapaAkciZakladny[typAkce];
  if (!cil) {
    throw new Error(`Neznámá akce základny: ${typAkce}`);
  }

  const res = await zavolejXiaomiApi(
    '/miotspec/action',
    {
      params: {
        did,
        siid: cil.siid,
        aiid: cil.aiid,
        in: [],
      },
    },
    prihlaseni
  );

  if (res?.code === 0 && (!res?.result?.code || res.result.code === 0)) {
    return res;
  }

  throw new Error(`Stanice vrátila kód ${res?.result?.code ?? res?.code}`);
}

export async function navratDoStanice(zarizeni, prihlaseni) {
  const jeOv21gl = (zarizeni.model || '').toLowerCase().includes('ov21gl');
  if (jeOv21gl) {
    await zavolejXiaomiApi(
      '/miotspec/action',
      { params: { did: zarizeni.did, siid: 2, aiid: 3, in: [] } },
      prihlaseni
    );
    return zavolejXiaomiApi(
      '/miotspec/action',
      { params: { did: zarizeni.did, siid: 3, aiid: 1, in: [] } },
      prihlaseni
    );
  }

  const mapa = await ziskejMapuModelu(zarizeni.model);
  const a = mapa.akce.nabijet;
  return zavolejXiaomiApi(
    '/miotspec/action',
    { params: { did: zarizeni.did, siid: a.siid, aiid: a.aiid, in: [] } },
    prihlaseni
  );
}

export async function pozastavitUklid(zarizeni, prihlaseni) {
  const jeOv21gl = (zarizeni.model || '').toLowerCase().includes('ov21gl');
  if (jeOv21gl) {
    return zavolejXiaomiApi(
      '/miotspec/action',
      { params: { did: zarizeni.did, siid: 2, aiid: 7, in: [] } },
      prihlaseni
    );
  }

  const mapa = await ziskejMapuModelu(zarizeni.model);
  const a = mapa.akce.stop;
  return zavolejXiaomiApi(
    '/miotspec/action',
    { params: { did: zarizeni.did, siid: a.siid, aiid: a.aiid, in: [] } },
    prihlaseni
  );
}

export async function pokracovatVUklidu(zarizeni, prihlaseni) {
  return zavolejXiaomiApi(
    '/miotspec/action',
    { params: { did: zarizeni.did, siid: 2, aiid: 8, in: [] } },
    prihlaseni
  );
}