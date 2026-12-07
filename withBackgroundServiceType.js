// withBackgroundServiceType.js
const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withBackgroundServiceType(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const application = manifest.application?.[0];
    if (!application) return config;

    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }

    const povinnaOpravneni = [
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_DATA_SYNC',
      'android.permission.WAKE_LOCK',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.POST_NOTIFICATIONS',
      'com.sec.android.provider.badge.permission.READ',
      'com.sec.android.provider.badge.permission.WRITE',
      'com.htc.launcher.permission.READ_SETTINGS',
      'com.htc.launcher.permission.UPDATE_SHORTCUT',
      'com.sonyericsson.home.permission.BROADCAST_BADGE',
      'com.anddoes.launcher.permission.UPDATE_COUNT',
      'com.majeur.launcher.permission.UPDATE_BADGE',
    ];

    for (const perm of povinnaOpravneni) {
      const existuje = manifest['uses-permission'].some(
        (p) => p.$ && p.$['android:name'] === perm
      );
      if (!existuje) {
        manifest['uses-permission'].push({
          $: { 'android:name': perm },
        });
      }
    }

    if (!application.service) {
      application.service = [];
    }

    const nazevSluzby = 'com.asterinet.react.bgactions.RNBackgroundActionsTask';
    let sluzba = application.service.find(
      (s) => s.$ && s.$['android:name'] === nazevSluzby
    );

    if (!sluzba) {
      sluzba = {
        $: {
          'android:name': nazevSluzby,
          'android:exported': 'false',
        },
      };
      application.service.push(sluzba);
    }

    sluzba.$['android:foregroundServiceType'] = 'dataSync';
    sluzba.$['android:stopWithTask'] = 'false';

    return config;
  });
};