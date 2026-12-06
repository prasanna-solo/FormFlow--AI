export type UsbLaunchMethod = 'adb-reverse' | 'capacitor-usb';
export type HostOs = 'win' | 'unix';

export const ANDROID_ADB_USB_FILTER = {
  classCode: 0xff,
  subclassCode: 0x42,
  protocolCode: 0x01,
} as const;

export interface UsbMethodDetails {
  id: UsbLaunchMethod;
  label: string;
  summary: string;
  commands: string;
  openUrl: string;
  steps: string[];
}

export function getUsbCommands(
  method: UsbLaunchMethod,
  appUrl: string = 'http://localhost:3000'
): UsbMethodDetails {
  if (method === 'capacitor-usb') {
    return {
      id: 'capacitor-usb',
      label: 'Native Android App via USB (Capacitor)',
      summary: 'Builds and installs FormFlow AI as a native Android APK over USB.',
      openUrl: appUrl,
      commands: [
        'npm install',
        'npm install @capacitor/core @capacitor/cli @capacitor/android',
        'npm run build',
        'npx cap add android',
        'npx cap sync android',
        'npx cap run android',
      ].join('\n'),
      steps: [
        'Turn on Developer options and USB debugging on your Android phone.',
        'Connect your phone to your computer with a USB cable and tap Allow.',
        'Run the commands below in your project folder to build and launch on your phone.',
      ],
    };
  }

  return {
    id: 'adb-reverse',
    label: 'Quick Browser Launch via USB (ADB Reverse)',
    summary: 'Forwards port 3000 over your USB cable so Android Chrome runs FormFlow AI directly.',
    openUrl: 'http://localhost:3000',
    commands: [
      'npm install',
      'npm run dev',
      '# In a second terminal with your phone plugged in via USB:',
      'adb devices',
      'adb reverse tcp:3000 tcp:3000',
    ].join('\n'),
    steps: [
      'Turn on Developer options and USB debugging on your Android phone.',
      'Connect your phone via USB cable and tap Allow USB debugging.',
      'Run the commands below, then open http://localhost:3000 in Chrome on your phone.',
    ],
  };
}

export function buildLauncherScript(
  method: UsbLaunchMethod,
  os: HostOs
): { filename: string; content: string } {
  if (os === 'win') {
    if (method === 'capacitor-usb') {
      return {
        filename: 'launch-formflow-android-usb.bat',
        content: [
          '@echo off',
          'echo Checking connected Android device via USB...',
          'adb devices',
          'call npm install',
          'call npm install @capacitor/core @capacitor/cli @capacitor/android',
          'call npm run build',
          'if not exist android call npx cap add android',
          'call npx cap sync android',
          'call npx cap run android',
          'pause',
        ].join('\r\n'),
      };
    }

    return {
      filename: 'launch-formflow-usb.bat',
      content: [
        '@echo off',
        'echo Forwarding port 3000 to your Android phone via USB...',
        'adb devices',
        'adb reverse tcp:3000 tcp:3000',
        'adb shell am start -a android.intent.action.VIEW -d http://localhost:3000',
        'echo Starting FormFlow AI server...',
        'call npm run dev',
        'pause',
      ].join('\r\n'),
    };
  }

  if (method === 'capacitor-usb') {
    return {
      filename: 'launch-formflow-android-usb.sh',
      content: [
        '#!/usr/bin/env bash',
        'set -e',
        'adb devices',
        'npm install',
        'npm install @capacitor/core @capacitor/cli @capacitor/android',
        'npm run build',
        '[ -d android ] || npx cap add android',
        'npx cap sync android',
        'npx cap run android',
      ].join('\n'),
    };
  }

  return {
    filename: 'launch-formflow-usb.sh',
    content: [
      '#!/usr/bin/env bash',
      'set -e',
      'adb devices',
      'adb reverse tcp:3000 tcp:3000',
      'adb shell am start -a android.intent.action.VIEW -d http://localhost:3000 || true',
      'npm run dev',
    ].join('\n'),
  };
}
