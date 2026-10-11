/**
 * Bluetooth Classic (SPP / RFCOMM) transport for React Native on Android, built on
 * react-native-bluetooth-classic in its 'binary' connection mode:
 *   - incoming bytes arrive in onDataReceived as a Base64 string (event.data)
 *   - outgoing: device.write(Buffer) is Base64-encoded by the library and written as raw bytes
 *
 *   npm i react-native-bluetooth-classic buffer
 *
 * Not usable on iOS: iPhones only allow classic Bluetooth accessories enrolled in Apple's MFi
 * programme. (For iOS you would swap in a BLE module and a BLE transport with the same interface.)
 */
import RNBluetoothClassic, { BluetoothDevice } from 'react-native-bluetooth-classic';
import { PermissionsAndroid, Platform } from 'react-native';
import { Buffer } from 'buffer';
import type { Transport } from './DroneLink';

/** Ask for the runtime permissions Bluetooth Classic needs (Android 12+ vs older). */
export async function requestBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (Platform.Version >= 31) {
    const res = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    ]);
    return Object.values(res).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
  }
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

/** Paired devices whose name looks like the drone's module (JDY-xx / HC-0x). */
export async function findDroneModules(): Promise<BluetoothDevice[]> {
  const bonded = await RNBluetoothClassic.getBondedDevices();
  return bonded.filter((d) => /^(JDY|HC-0)/i.test(d.name ?? ''));
}

/**
 * Open the RFCOMM link and wrap it as a Transport for DroneLink.
 * The module must already be paired (Android Bluetooth settings, PIN 1234 by default,
 * or RNBluetoothClassic.pairDevice(address)).
 */
export async function connectBluetooth(address: string): Promise<Transport & { device: BluetoothDevice }> {
  if (!(await RNBluetoothClassic.isBluetoothEnabled())) {
    await RNBluetoothClassic.requestBluetoothEnabled();
  }
  const device = await RNBluetoothClassic.connectToDevice(address, {
    CONNECTION_TYPE: 'binary',   // raw bytes, Base64 across the bridge (no text delimiter!)
    READ_SIZE: 512,
  } as any);

  return {
    device,
    write: (bytes: Uint8Array) => device.write(Buffer.from(bytes)),
    onData(cb) {
      const sub = device.onDataReceived((event) => {
        cb(Uint8Array.from(Buffer.from(event.data, 'base64')));
      });
      return () => sub.remove();
    },
    close: () => device.disconnect(),
  };
}

/**
 * Example wiring (e.g. in a React context / zustand store):
 *
 *   await requestBluetoothPermissions();
 *   const [module] = await findDroneModules();            // or a saved MAC address
 *   const link = new DroneLink(await connectBluetooth(module.address));
 *   link.on('telemetry', (t) => setTelemetry({ ...t }));
 *   link.on('connection', (up) => setLinkUp(up));
 *   link.on('statustext', ({ text }) => toast(text));
 *   link.start();
 *
 *   RNBluetoothClassic.onDeviceDisconnected(() => reconnectWithBackoff());
 */
