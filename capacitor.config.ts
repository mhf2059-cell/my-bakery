import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.patisserie.carnet',
  appName: 'Pâtisserie',
  webDir: 'dist',
  android: {
    backgroundColor: '#fbf6ee',
  },
  server: {
    androidScheme: 'https',
  },
}

export default config
