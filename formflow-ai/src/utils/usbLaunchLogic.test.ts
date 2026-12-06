import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANDROID_ADB_USB_FILTER,
  buildLauncherScript,
  getUsbCommands,
} from './usbLaunchLogic';

test('ANDROID_ADB_USB_FILTER uses standard Android ADB USB descriptor', () => {
  assert.deepEqual(ANDROID_ADB_USB_FILTER, {
    classCode: 0xff,
    subclassCode: 0x42,
    protocolCode: 0x01,
  });
});

test('getUsbCommands returns adb reverse instructions by default', () => {
  const details = getUsbCommands('adb-reverse');
  assert.equal(details.id, 'adb-reverse');
  assert.match(details.commands, /adb reverse tcp:3000 tcp:3000/);
  assert.equal(details.openUrl, 'http://localhost:3000');
});

test('getUsbCommands returns Capacitor Android USB build commands', () => {
  const details = getUsbCommands('capacitor-usb', 'https://example.com');
  assert.equal(details.id, 'capacitor-usb');
  assert.match(details.commands, /npx cap run android/);
  assert.equal(details.openUrl, 'https://example.com');
});

test('buildLauncherScript generates valid Windows and Unix launcher scripts', () => {
  const winScript = buildLauncherScript('adb-reverse', 'win');
  assert.equal(winScript.filename, 'launch-formflow-usb.bat');
  assert.match(winScript.content, /adb reverse tcp:3000 tcp:3000/);

  const unixCap = buildLauncherScript('capacitor-usb', 'unix');
  assert.equal(unixCap.filename, 'launch-formflow-android-usb.sh');
  assert.match(unixCap.content, /npx cap run android/);
});
