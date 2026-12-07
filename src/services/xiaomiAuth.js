// src/services/xiaomiAuth.js
import CryptoJS from 'crypto-js';
import * as SecureStore from 'expo-secure-store';

const KLIC_ULOZISTE = 'xiaomicek_relace_v1';
const KLIC_ZAMEK = 'xiaomicek_zamek_v1';
const USER_AGENT =
  'Android-7.1.1-1.0.0-ONEPLUS A3010-136-2104120000 APP/xiaomi.smarthome APPV/62830';

export async function ulozRelaci(relace) {
  await SecureStore.setItemAsync(KLIC_ULOZISTE, JSON.stringify(relace));
}

export async function nactiRelaci() {
  const data = await SecureStore.getItemAsync(KLIC_ULOZISTE);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export async function odhlasitSe() {
  await SecureStore.deleteItemAsync(KLIC_ULOZISTE);
}

// --- OCHRANA PROTI ZTRÁTĚ / ZCIZENÍ TELEFONU (PIN + BIOMETRIE) ---
export async function ulozNastaveniZamku(nastaveniZamku) {
  await SecureStore.setItemAsync(KLIC_ZAMEK, JSON.stringify(nastaveniZamku));
}

export async function nactiNastaveniZamku() {
  const data = await SecureStore.getItemAsync(KLIC_ZAMEK);
  if (!data) return { zapnuto: false, pin: '', biometrie: true };
  try {
    return JSON.parse(data);
  } catch {
    return { zapnuto: false, pin: '', biometrie: true };
  }
}

// --- PŘIHLÁŠENÍ K ÚČTU XIAOMI ---
export async function prihlasitSeUctemXiaomi(uzivatel, heslo, server = 'de', captcha = null) {
  const krok1Odpoved = await fetch(
    'https://account.xiaomi.com/pass/serviceLogin?sid=xiaomiio&_json=true',
    {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Cookie: 'sdkVersion=3.8.6; deviceId=xiaomicek_app',
      },
    }
  );

  const krok1Text = (await krok1Odpoved.text()).replace('&&&START&&&', '');
  const krok1Json = JSON.parse(krok1Text);

  const hashHesla = CryptoJS.MD5(heslo).toString(CryptoJS.enc.Hex).toUpperCase();

  const parametry = new URLSearchParams({
    sid: 'xiaomiio',
    hash: hashHesla,
    callback: krok1Json.callback || 'https://sts.api.io.mi.com/sts',
    qs: krok1Json.qs || '%3Fsid%3Dxiaomiio%26_json%3Dtrue',
    user: uzivatel.trim(),
    _sign: krok1Json._sign || '',
    _json: 'true',
  });

  const hlavicky = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': USER_AGENT,
    Cookie: 'sdkVersion=3.8.6; deviceId=xiaomicek_app',
  };

  if (captcha && captcha.kod) {
    parametry.append('captCode', captcha.kod.trim());
    if (captcha.ick) {
      hlavicky.Cookie += `; ick=${captcha.ick}`;
    }
  }

  const krok2Odpoved = await fetch('https://account.xiaomi.com/pass/serviceLoginAuth2', {
    method: 'POST',
    headers: hlavicky,
    body: parametry.toString(),
  });

  const krok2Text = (await krok2Odpoved.text()).replace('&&&START&&&', '');
  const krok2Json = JSON.parse(krok2Text);

  if (krok2Json.captchaUrl) {
    const setCookie = krok2Odpoved.headers.get('set-cookie') || '';
    const ickShoda = setCookie.match(/ick=([^;]+)/);
    return {
      stav: 'VYJADUJE_CAPTCHA',
      captchaUrl: `https://account.xiaomi.com${krok2Json.captchaUrl}`,
      ick: ickShoda ? ickShoda[1] : '',
    };
  }

  if (krok2Json.notificationUrl) {
    const overovaciUrl = krok2Json.notificationUrl.startsWith('http')
      ? krok2Json.notificationUrl
      : `https://account.xiaomi.com${krok2Json.notificationUrl}`;
    return {
      stav: 'VYJADUJE_2FA',
      overovaciUrl,
    };
  }

  if (!krok2Json.ssecurity || !krok2Json.location) {
    throw new Error(
      krok2Json.desc || 'Neplatné přihlašovací údaje k účtu Xiaomi. Zkontrolujte e-mail a heslo.'
    );
  }

  const krok3Odpoved = await fetch(krok2Json.location, {
    method: 'GET',
    headers: { 'User-Agent': USER_AGENT },
  });

  const setCookieHlavicka = krok3Odpoved.headers.get('set-cookie') || '';
  const tokenShoda = setCookieHlavicka.match(/serviceToken=([^;]+)/);

  if (!tokenShoda || !tokenShoda[1]) {
    throw new Error('Nepodařilo se získat přístupový token ze serveru Xiaomi.');
  }

  return {
    stav: 'USPECH',
    prihlaseni: {
      typUctu: 'UCET_XIAOMI',
      role: 'SPRAVCE',
      jeSpravce: true,
      jmenoUzivatele: 'Správce',
      server,
      userId: String(krok2Json.userId),
      ssecurity: krok2Json.ssecurity,
      serviceToken: tokenShoda[1],
      sdileniUzivatele: [],
      zneplatnenePristupy: [],
    },
  };
}

export async function dokoncitPrihlaseniPo2FA(cookiesZProhlizece, server = 'de') {
  const passTokenShoda = (cookiesZProhlizece || '').match(/passToken=([^;]+)/);
  const userIdShoda = (cookiesZProhlizece || '').match(/userId=([^;]+)/);

  if (!passTokenShoda || !userIdShoda) {
    throw new Error('Ověření ještě nebylo dokončeno. Dokončete zadání kódu v okně.');
  }

  const odpoved = await fetch(
    'https://account.xiaomi.com/pass/serviceLogin?sid=xiaomiio&_json=true',
    {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Cookie: `sdkVersion=3.8.6; deviceId=xiaomicek_app; userId=${userIdShoda[1]}; passToken=${passTokenShoda[1]}`,
      },
    }
  );

  const text = (await odpoved.text()).replace('&&&START&&&', '');
  const json = JSON.parse(text);

  if (!json.ssecurity || !json.location) {
    throw new Error('Nepodařilo se navázat zabezpečenou relaci po ověření.');
  }

  const tokenOdpoved = await fetch(json.location, {
    method: 'GET',
    headers: { 'User-Agent': USER_AGENT },
  });

  const setCookie = tokenOdpoved.headers.get('set-cookie') || '';
  const tokenShoda = setCookie.match(/serviceToken=([^;]+)/);

  if (!tokenShoda || !tokenShoda[1]) {
    throw new Error('Server Xiaomi nevydal přístupový token po 2FA ověření.');
  }

  return {
    typUctu: 'UCET_XIAOMI',
    role: 'SPRAVCE',
    jeSpravce: true,
    jmenoUzivatele: 'Správce',
    server,
    userId: String(json.userId || userIdShoda[1]),
    ssecurity: json.ssecurity,
    serviceToken: tokenShoda[1],
    sdileniUzivatele: [],
    zneplatnenePristupy: [],
  };
}

// --- ŠIFROVANÉ SDÍLENÍ ROLÍ, AKTIVACE, AKTUALIZACE, RESET A DEAKTIVACE ---
const VYCHOZI_HESLO_SIFRY = 'XIAOMICEK_2026_SAFE';

export function vytvorSdilenyBalicek(
  prihlaseni,
  vybraneVysavace,
  profilUzivatele,
  hesloSifry = '',
  rutiny = [],
  seznamSledujicich = []
) {
  const klic = (hesloSifry || '').trim() || VYCHOZI_HESLO_SIFRY;
  const balicek = {
    v: 2,
    typ: 'XIAOMICEK_AKTIVACE',
    accessId: profilUzivatele.accessId,
    vytvoreno: Date.now(),
    jmenoUzivatele: profilUzivatele.jmeno,
    role: profilUzivatele.role, // 'VLASTNIK' nebo 'DOHLED'
    p: {
      server: prihlaseni.server || 'de',
      userId: prihlaseni.userId,
      ssecurity: prihlaseni.ssecurity,
      serviceToken: prihlaseni.serviceToken,
    },
    vysavace: vybraneVysavace,
    opravneni: profilUzivatele.opravneni,
    rutiny,
    sledujici: seznamSledujicich,
  };

  const sifrovany = CryptoJS.AES.encrypt(JSON.stringify(balicek), klic).toString();
  return `XM2:${sifrovany}`;
}

// Kód pro vzdálenou změnu oprávnění, reset nebo okamžitou deaktivaci účtu (přes WhatsApp / SMS)
export function vytvorSpravcovskyPrikazKod(
  typPrikazu, // 'AKTUALIZACE' | 'RESET' | 'DEAKTIVACE'
  profilUzivatele,
  hesloSifry = '',
  seznamSledujicich = []
) {
  const klic = (hesloSifry || '').trim() || VYCHOZI_HESLO_SIFRY;
  const prikaz = {
    v: 2,
    typ: `XIAOMICEK_${typPrikazu}`,
    accessId: profilUzivatele.accessId,
    cas: Date.now(),
    jmenoUzivatele: profilUzivatele.jmeno,
    role: profilUzivatele.role,
    opravneni: profilUzivatele.opravneni,
    sledujici: seznamSledujicich,
  };
  const sifrovany = CryptoJS.AES.encrypt(JSON.stringify(prikaz), klic).toString();
  return `XMC:${sifrovany}`;
}

export function rozbalitKodSpravce(surovyVstup, zadaneHeslo = '') {
  const text = (surovyVstup || '').trim();
  if (!text) {
    throw new Error('Zadejte prosím kód nebo naskenujte QR kód.');
  }

  // Zpětná kompatibilita se starším nešifrovaným QR kódem v1
  if (text.startsWith('{')) {
    const data = JSON.parse(text);
    if (data.typ !== 'XIAOMICEK_SDILENI' || !data.p?.serviceToken) {
      throw new Error('Tento QR kód nepatří k aplikaci Xiaomíček.');
    }
    return {
      akce: 'AKTIVACE',
      relace: {
        typUctu: 'QR_SDILENY',
        role: 'VLASTNIK',
        jeSpravce: false,
        jmenoUzivatele: 'Člen rodiny',
        accessId: `legacy_${Date.now()}`,
        server: data.p.server || 'de',
        userId: data.p.userId,
        ssecurity: data.p.ssecurity,
        serviceToken: data.p.serviceToken,
        vysavace: data.vysavace || [],
        opravneni: {
          povolitVodu: Boolean(data.opravneni?.povolitZmenuVykonu),
          povolitVykon: Boolean(data.opravneni?.povolitZmenuVykonu),
          povolitRezimUklidu: true,
          povolitOpakovani: true,
          povolitNotifikace: true,
          povolitSpusteniUklidu: true,
          povolitUpravuMistnosti: Boolean(data.opravneni?.povolitUpravuRutin),
        },
        rutiny: data.rutiny || [],
        sledujici: [{ jmeno: 'Správce', role: 'SPRAVCE' }],
      },
    };
  }

  const jeAktivace = text.startsWith('XM2:');
  const jePrikaz = text.startsWith('XMC:');
  if (!jeAktivace && !jePrikaz) {
    throw new Error('Neplatný formát kódu. Kód musí začínat XM2: nebo XMC:.');
  }

  const sifra = text.slice(4);
  const pokusneKlice = [];
  if ((zadaneHeslo || '').trim()) pokusneKlice.push(zadaneHeslo.trim());
  pokusneKlice.push(VYCHOZI_HESLO_SIFRY);

  let desifrovanyJson = null;
  for (const klic of pokusneKlice) {
    try {
      const bajty = CryptoJS.AES.decrypt(sifra, klic);
      const retezec = bajty.toString(CryptoJS.enc.Utf8);
      if (retezec && retezec.startsWith('{')) {
        desifrovanyJson = JSON.parse(retezec);
        break;
      }
    } catch {
      // Zkusíme další klíč
    }
  }

  if (!desifrovanyJson) {
    throw new Error(
      'Kód se nepodařilo odemknout. Zadejte správné přístupové heslo od správce.'
    );
  }

  if (desifrovanyJson.typ === 'XIAOMICEK_AKTIVACE') {
    return {
      akce: 'AKTIVACE',
      relace: {
        typUctu: 'QR_SDILENY',
        role: desifrovanyJson.role || 'VLASTNIK',
        jeSpravce: false,
        jmenoUzivatele: desifrovanyJson.jmenoUzivatele || 'Uživatel',
        accessId: desifrovanyJson.accessId,
        server: desifrovanyJson.p?.server || 'de',
        userId: desifrovanyJson.p?.userId,
        ssecurity: desifrovanyJson.p?.ssecurity,
        serviceToken: desifrovanyJson.p?.serviceToken,
        vysavace: desifrovanyJson.vysavace || [],
        opravneni: desifrovanyJson.opravneni || {},
        rutiny: desifrovanyJson.rutiny || [],
        sledujici: desifrovanyJson.sledujici || [],
      },
    };
  }

  if (desifrovanyJson.typ === 'XIAOMICEK_AKTUALIZACE') {
    return {
      akce: 'AKTUALIZACE',
      accessId: desifrovanyJson.accessId,
      jmenoUzivatele: desifrovanyJson.jmenoUzivatele,
      role: desifrovanyJson.role,
      opravneni: desifrovanyJson.opravneni || {},
      sledujici: desifrovanyJson.sledujici || [],
    };
  }

  if (desifrovanyJson.typ === 'XIAOMICEK_RESET') {
    return {
      akce: 'RESET',
      accessId: desifrovanyJson.accessId,
    };
  }

  if (desifrovanyJson.typ === 'XIAOMICEK_DEAKTIVACE') {
    return {
      akce: 'DEAKTIVACE',
      accessId: desifrovanyJson.accessId,
    };
  }

  throw new Error('Neznámý typ příkazu v kódu.');
}