import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.carmechaniclife.game',
  appName: 'Car Mechanic Life',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0e1116',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
