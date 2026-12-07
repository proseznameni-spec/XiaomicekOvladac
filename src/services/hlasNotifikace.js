// src/services/hlasNotifikace.js
// České hlasové oznamování a notifikační bannery na zamčeném displeji

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function inicializujNotifikace() {
  const { status: stav } = await Notifications.getPermissionsAsync();
  if (stav !== 'granted') {
    await Notifications.requestPermissionsAsync();
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('xiaomicek_udalosti', {
      name: 'Hlášení vysavačů Xiaomíček',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#2563EB',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      sound: 'default',
    });

    await Notifications.setNotificationChannelAsync('xiaomicek_pozadi', {
      name: 'Sledování vysavačů na pozadí',
      importance: Notifications.AndroidImportance.LOW,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      sound: null,
      enableVibrate: false,
    });
  }
}

export async function prectiHlasem(text, nastaveniHlasu) {
  if (!text) return;
  const {
    zapnuto = true,
    hlasitost = 1.0,
    opakovani = 1,
  } = nastaveniHlasu || {};

  if (!zapnuto) return;

  await Speech.stop();

  const rekniJednou = () =>
    new Promise((resolve) => {
      Speech.speak(text, {
        language: 'cs-CZ',
        volume: hlasitost,
        rate: 0.95,
        pitch: 1.0,
        onDone: resolve,
        onError: resolve,
        onStopped: resolve,
      });
    });

  await rekniJednou();

  if (opakovani === 2) {
    await new Promise((r) => setTimeout(r, 700));
    await rekniJednou();
  }
}

export async function zobrazStavovouNotifikaci(titulek, zprava, tichyRezim = false) {
  try {
    const cistyTitulek = String(titulek || 'Xiaomíček').replace(/🤖\s*/g, '').trim();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: cistyTitulek,
        body: zprava,
        sound: !tichyRezim,
        priority: Notifications.AndroidNotificationPriority.MAX,
        ...(Platform.OS === 'android'
          ? { channelId: 'xiaomicek_udalosti', color: '#262D38' }
          : {}),
      },
      trigger: null,
    });
  } catch {
    // Ignorujeme, pokud uživatel v systému notifikace zakázal
  }
}

export async function zobrazTrvalouNotifikaci(idKarty, titulek, zprava) {
  try {
    const cistyTitulek = String(titulek || 'Xiaomíček').replace(/🤖\s*/g, '').trim();
    await Notifications.scheduleNotificationAsync({
      identifier: `xiaomicek_${idKarty}`,
      content: {
        title: cistyTitulek,
        body: zprava,
        sound: true,
        sticky: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        ...(Platform.OS === 'android'
          ? { channelId: 'xiaomicek_udalosti', color: '#262D38' }
          : {}),
      },
      trigger: null,
    });
  } catch {
    // Ignorujeme, pokud uživatel v systému notifikace zakázal
  }
}

export async function zrusNotifikaci(idKarty) {
  try {
    await Notifications.dismissNotificationAsync(`xiaomicek_${idKarty}`);
  } catch {
    // Bezpečné zachycení
  }
}