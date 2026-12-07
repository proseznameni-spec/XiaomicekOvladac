// src/services/miotResolver.js
// Automatický čteč a překladač technické specifikace MIoT pro jakýkoli model vysavače

import { MIOT_URN } from '../config/zarizeni';

const MIOT_INSTANCES_URL = 'https://miot-spec.org/miot-spec-v2/instances?status=all';
const MIOT_SPEC_BASE_URL = 'https://miot-spec.org/miot-spec-v2/instance?type=';

const cacheSpecifikaci = {};
let seznamInstanciCache = null;

// Výchozí mapa pro Xiaomi Robot Vacuum 5 Pro (xiaomi.vacuum.ov21gl)
const VYCHOZI_MAPA_5_PRO = {
  model: 'xiaomi.vacuum.ov21gl',
  maMop: true,
  maMistnosti: true,
  vlastnosti: {
    stav: { siid: 2, piid: 2 },
    zavada: { siid: 2, piid: 3 },
    rezim: { siid: 2, piid: 4 },
    trasaUklidu: { siid: 2, piid: 7 },
    opakovani: { siid: 2, piid: 8 },
    saciVykon: { siid: 2, piid: 9 },
    mnozstviVody: { siid: 2, piid: 10 },
    mistnosti: { siid: 2, piid: 16 },
    baterie: { siid: 3, piid: 1 },
    hlavniKartac: null,
    bocniKartac: null,
    filtr: null,
    senzory: null,
    stavStanice: null,
  },
  akce: {
    start: { siid: 2, aiid: 1 },
    stop: { siid: 2, aiid: 2 },
    nabijet: { siid: 2, aiid: 3 },
    uklidMistnosti: { siid: 2, aiid: 16, inPiid: 15 },
  },
  kandidatiMapy: [
    { siid: 2, piid: 16 },
    { siid: 2, piid: 15 },
    { siid: 2, piid: 17 },
  ],
  popisyStavu: {},
  popisyZavad: {},
};

async function fetchSTimeoutem(url, ms = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function nactiSeznamInstanci() {
  if (seznamInstanciCache) return seznamInstanciCache;
  const odpoved = await fetchSTimeoutem(MIOT_INSTANCES_URL, 4500);
  if (!odpoved.ok) throw new Error('Nepodařilo se načíst katalog modelů MIoT.');
  const data = await odpoved.json();
  seznamInstanciCache = data?.instances || [];
  return seznamInstanciCache;
}

export async function ziskejMapuModelu(model) {
  if (!model) return VYCHOZI_MAPA_5_PRO;
  if (cacheSpecifikaci[model]) return cacheSpecifikaci[model];

  try {
    const instanceSeznam = await nactiSeznamInstanci();
    const shody = instanceSeznam.filter((item) => item.model === model);
    const vybrana =
      shody.find((item) => item.status === 'released') || shody[0];

    if (!vybrana || !vybrana.type) {
      cacheSpecifikaci[model] = VYCHOZI_MAPA_5_PRO;
      return VYCHOZI_MAPA_5_PRO;
    }

    const specOdpoved = await fetchSTimeoutem(
      `${MIOT_SPEC_BASE_URL}${encodeURIComponent(vybrana.type)}`,
      4500
    );
    if (!specOdpoved.ok) {
      cacheSpecifikaci[model] = VYCHOZI_MAPA_5_PRO;
      return VYCHOZI_MAPA_5_PRO;
    }

    const specJson = await specOdpoved.json();
    const mapa = parsujSpecifikaci(model, specJson);
    cacheSpecifikaci[model] = mapa;
    return mapa;
  } catch {
    return VYCHOZI_MAPA_5_PRO;
  }
}

function parsujSpecifikaci(model, specJson) {
  const kandidatiMapy = [];
  const vysledek = {
    model,
    maMop: true,
    maMistnosti: true,
    vlastnosti: {
      stav: null,
      zavada: null,
      rezim: null,
      trasaUklidu: null,
      opakovani: null,
      saciVykon: null,
      mnozstviVody: null,
      mistnosti: null,
      baterie: null,
      hlavniKartac: null,
      bocniKartac: null,
      filtr: null,
      senzory: null,
      stavStanice: null,
    },
    akce: {
      start: null,
      stop: null,
      nabijet: null,
      uklidMistnosti: null,
    },
    kandidatiMapy,
    popisyStavu: {},
    popisyZavad: {},
  };

  const sluzby = specJson?.services || [];

  for (const sluzba of sluzby) {
    const siid = sluzba.iid;
    const typSluzby = sluzba.type || '';
    const popisSluzby = (sluzba.description || '').toLowerCase();

    for (const prop of sluzba.properties || []) {
      const piid = prop.iid;
      const typProp = prop.type || '';
      const popis = (prop.description || '').toLowerCase();
      const format = (prop.format || '').toLowerCase();
      const pristup = Array.isArray(prop.access) ? prop.access : [];

      if (typSluzby.startsWith(MIOT_URN.SLUZBA_VYSAVAC)) {
        if (typProp.startsWith(MIOT_URN.VLASTNOST_STAV)) {
          vysledek.vlastnosti.stav = { siid, piid };
          ulozHodnotyZeSeznamu(prop['value-list'], vysledek.popisyStavu);
        } else if (typProp.startsWith(MIOT_URN.VLASTNOST_ZAVADA)) {
          vysledek.vlastnosti.zavada = { siid, piid };
          ulozHodnotyZeSeznamu(prop['value-list'], vysledek.popisyZavad);
        } else if (
          typProp.startsWith(MIOT_URN.VLASTNOST_REZIM) ||
          popis.includes('sweep-mop') ||
          popis.includes('clean-mode')
        ) {
          vysledek.vlastnosti.rezim = { siid, piid };
        } else if (
          typProp.startsWith(MIOT_URN.VLASTNOST_VYKON) ||
          popis.includes('fan') ||
          popis.includes('suction')
        ) {
          vysledek.vlastnosti.saciVykon = { siid, piid };
        } else if (
          typProp.startsWith(MIOT_URN.VLASTNOST_VODA) ||
          popis.includes('water')
        ) {
          vysledek.vlastnosti.mnozstviVody = { siid, piid };
        } else if (popis.includes('route') || popis.includes('path')) {
          vysledek.vlastnosti.trasaUklidu = { siid, piid };
        } else if (popis.includes('repeat') || popis.includes('count')) {
          vysledek.vlastnosti.opakovani = { siid, piid };
        }
      }

      if (
        typSluzby.startsWith(MIOT_URN.SLUZBA_BATERIE) &&
        typProp.startsWith(MIOT_URN.VLASTNOST_BATERIE)
      ) {
        vysledek.vlastnosti.baterie = { siid, piid };
      }

      // Každá čitelná string vlastnost (kromě názvu zařízení / SN) může nést JSON s místnostmi mapy
      if (
        format === 'string' &&
        pristup.includes('read') &&
        siid >= 2 &&
        !popis.includes('serial') &&
        !popis.includes('firmware') &&
        !popis.includes('mac') &&
        !popis.includes('model')
      ) {
        kandidatiMapy.push({ siid, piid, popis });
        if (
          !vysledek.vlastnosti.mistnosti &&
          (popis.includes('room') || popis.includes('segment') || popis.includes('map'))
        ) {
          vysledek.vlastnosti.mistnosti = { siid, piid };
        }
      }

      // Životnost spotřebních dílů
      if (popis.includes('life-level') || popis.includes('life')) {
        if (popisSluzby.includes('side') || popis.includes('side')) {
          vysledek.vlastnosti.bocniKartac = { siid, piid };
        } else if (
          popisSluzby.includes('brush') ||
          popis.includes('brush') ||
          popis.includes('main')
        ) {
          vysledek.vlastnosti.hlavniKartac = { siid, piid };
        } else if (popisSluzby.includes('filter') || popis.includes('filter')) {
          vysledek.vlastnosti.filtr = { siid, piid };
        } else if (popisSluzby.includes('sensor') || popis.includes('sensor')) {
          vysledek.vlastnosti.senzory = { siid, piid };
        }
      }

      // Stav dokovací stanice
      if (
        (popisSluzby.includes('station') || popisSluzby.includes('base')) &&
        popis.includes('status')
      ) {
        vysledek.vlastnosti.stavStanice = { siid, piid };
      }
    }

    for (const akce of sluzba.actions || []) {
      const aiid = akce.iid;
      const typAkce = akce.type || '';
      const popisAkce = (akce.description || '').toLowerCase();

      if (typSluzby.startsWith(MIOT_URN.SLUZBA_VYSAVAC)) {
        if (typAkce.startsWith(MIOT_URN.AKCE_START)) {
          vysledek.akce.start = { siid, aiid };
        } else if (typAkce.startsWith(MIOT_URN.AKCE_STOP)) {
          vysledek.akce.stop = { siid, aiid };
        } else if (typAkce.startsWith(MIOT_URN.AKCE_NABIJET)) {
          vysledek.akce.nabijet = { siid, aiid };
        } else if (popisAkce.includes('room') || popisAkce.includes('segment')) {
          const vstupniPiid = Array.isArray(akce.in) && akce.in.length > 0 ? akce.in[0] : 15;
          vysledek.akce.uklidMistnosti = { siid, aiid, inPiid: vstupniPiid };
        }
      }
    }
  }

  vysledek.vlastnosti = { ...VYCHOZI_MAPA_5_PRO.vlastnosti, ...bezNull(vysledek.vlastnosti) };
  vysledek.akce = { ...VYCHOZI_MAPA_5_PRO.akce, ...bezNull(vysledek.akce) };

  if (kandidatiMapy.length === 0) {
    vysledek.kandidatiMapy = VYCHOZI_MAPA_5_PRO.kandidatiMapy;
  }

  return vysledek;
}

function ulozHodnotyZeSeznamu(valueList, cilovyObjekt) {
  if (!Array.isArray(valueList)) return;
  for (const polozka of valueList) {
    if (polozka && typeof polozka.value !== 'undefined') {
      cilovyObjekt[polozka.value] = polozka.description || '';
    }
  }
}

function bezNull(obj) {
  const cisty = {};
  for (const [klic, hodnota] of Object.entries(obj)) {
    if (hodnota !== null) cisty[klic] = hodnota;
  }
  return cisty;
}