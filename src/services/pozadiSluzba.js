// src/services/pozadiSluzba.js
import BackgroundService from 'react-native-background-actions';
import * as Notifications from 'expo-notifications';
import { nactiRelaci } from './xiaomiAuth';
import { nactiStavVysavace } from './xiaomiCloud';
import {
  prectiHlasem,
  zobrazStavovouNotifikaci,
  zobrazTrvalouNotifikaci,
  zrusNotifikaci,
} from './hlasNotifikace';

let posledniZnameStavy = {};
let oznameneZavadyNaPozadi = new Set();
let pocetNeprectenychUdalosti = 0;
let posledniChybaSluzby = '';

const cekej = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function jeHlidaniNaPozadiAktivni() {
  try {
    return Boolean(BackgroundService.isRunning());
  } catch {
    return false;
  }
}

export function ziskejChybuSluzbyNaPozadi() {
  return posledniChybaSluzby;
}

export async function aktualizujOdznakNaIkone(pocet) {
  pocetNeprectenychUdalosti = Math.max(0, Number(pocet) || 0);
  try {
    await Notifications.setBadgeCountAsync(pocetNeprectenychUdalosti);
  } catch {
    // Launcher telefonu nemusí podporovat číselný odznak
  }
}

export async function vynulujOdznakNaIkone() {
  await aktualizujOdznakNaIkone(0);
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

async function zkontrolujVysavaceNaPozadi() {
  try {
    const relace = await nactiRelaci();
    if (!relace || !relace.vysavace || relace.vysavace.length === 0) return;

    if (relace.hlidaniNaPozadi === false) return;

    const jeSpravce =
      relace.jeSpravce !== false &&
      relace.role !== 'VLASTNIK' &&
      relace.role !== 'DOHLED';
    const op = relace.opravneni || {};
    const muzeNotifikace =
      jeSpravce || relace.role === 'VLASTNIK' || op.povolitNotifikace !== false;

    if (!muzeNotifikace) return;

    const jeTicho = jePraveNocniKlid(relace.nocniKlid);
    const nastaveniHlasu = relace.nastaveniHlasu || {
      zapnuto: true,
      hlasitost: 1.0,
      opakovani: 1,
    };

    for (const vysavac of relace.vysavace) {
      try {
        const stav = await nactiStavVysavace(vysavac, relace);
        if (!stav) continue;

        const predchozi = posledniZnameStavy[vysavac.did];

        // 1. Hlídání závad a chybových hlášení (stav 11)
        if (stav.detailZavady && stav.kodZavady !== 0) {
          const klicZavady = `${vysavac.did}_${stav.detailZavady.id}`;
          if (!oznameneZavadyNaPozadi.has(klicZavady)) {
            oznameneZavadyNaPozadi.add(klicZavady);
            const zprava = `Pozor, vysavač ${vysavac.nazev}: ${stav.detailZavady.hlaska}`;
            await zobrazTrvalouNotifikaci(
              klicZavady,
              `${vysavac.nazev}: ${stav.detailZavady.nazev}`,
              zprava
            );
            await aktualizujOdznakNaIkone(pocetNeprectenychUdalosti + 1);
            if (!jeTicho) {
              prectiHlasem(zprava, nastaveniHlasu);
            }
          }
        } else {
          for (const k of Array.from(oznameneZavadyNaPozadi)) {
            if (k.startsWith(`${vysavac.did}_`)) {
              oznameneZavadyNaPozadi.delete(k);
              await zrusNotifikaci(k);
            }
          }
        }

        // 2. Hlídání změn provozních stavů (1–11) na pozadí
        if (predchozi && predchozi.detailniKodStavu !== stav.detailniKodStavu) {
          const novyKod = stav.detailniKodStavu;

          if ([1, 2, 3].includes(novyKod)) {
            const zprava = `${vysavac.nazev}: ${stav.textStavu}.`;
            await zobrazStavovouNotifikaci('Xiaomíček', zprava, jeTicho);
            await aktualizujOdznakNaIkone(pocetNeprectenychUdalosti + 1);
            if (!jeTicho) prectiHlasem(zprava, nastaveniHlasu);
          } else if (novyKod === 4 || novyKod === 5) {
            const zprava = `${vysavac.nazev}: ${stav.textStavu}.`;
            await zobrazStavovouNotifikaci('Xiaomíček', zprava, jeTicho);
            await aktualizujOdznakNaIkone(pocetNeprectenychUdalosti + 1);
            if (!jeTicho) prectiHlasem(zprava, nastaveniHlasu);
          } else if ([6, 7, 8].includes(novyKod)) {
            const zprava = `${vysavac.nazev}: ${stav.textStavu}.`;
            await zobrazStavovouNotifikaci('Xiaomíček', zprava, true);
          } else if (novyKod === 10 && predchozi.detailniKodStavu === 9) {
            const zprava = `${vysavac.nazev} je plně nabitý (100 %) a připravený ve stanici k úklidu.`;
            await zobrazStavovouNotifikaci('Xiaomíček', zprava, jeTicho);
            await aktualizujOdznakNaIkone(pocetNeprectenychUdalosti + 1);
          }
        }

        posledniZnameStavy[vysavac.did] = {
          kodStavu: stav.kodStavu,
          detailniKodStavu: stav.detailniKodStavu,
          stavStanice: stav.stavStanice,
        };
      } catch {
        // Ignorujeme jednorázový výpadek sítě
      }
    }
  } catch {
    // Ignorujeme chybu cyklu
  }
}

const smyckaHlidani = async (taskDataArguments) => {
  const intervalMs = taskDataArguments?.delay || 25000;
  while (BackgroundService.isRunning()) {
    await zkontrolujVysavaceNaPozadi();
    await cekej(intervalMs);
  }
};

export async function spustitHlidaníNaPozadi(pocetVysavacu = 1) {
  posledniChybaSluzby = '';
  try {
    const popis = `Sleduji ${pocetVysavacu} ${
      pocetVysavacu === 1 ? 'vysavač' : 'vysavače'
    } i při zamčeném displeji.`;

    if (BackgroundService.isRunning()) {
      await BackgroundService.updateNotification({
        taskTitle: 'Xiaomíček – hlídání aktivní',
        taskDesc: popis,
      });
      return true;
    }

    await BackgroundService.start(smyckaHlidani, {
      taskName: 'XiaomicekHlidani',
      taskTitle: 'Xiaomíček – hlídání aktivní',
      taskDesc: popis,
      taskIcon: {
        name: 'notification_icon',
        type: 'drawable',
      },
      color: '#1E293B',
      parameters: {
        delay: 25000,
      },
    });
    return true;
  } catch (e) {
    posledniChybaSluzby = e?.message || 'Službu na pozadí se nepodařilo spustit.';
    return false;
  }
}

export async function zastavitHlidaniNaPozadi() {
  try {
    if (BackgroundService.isRunning()) {
      await BackgroundService.stop();
    }
  } catch {
    // Ignorujeme chybu při odhlášení
  }
}