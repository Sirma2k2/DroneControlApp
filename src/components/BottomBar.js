import React, { useRef, useMemo, useState, useEffect } from 'react';
import { StyleSheet, View, Text, Pressable, ActivityIndicator, Alert } from 'react-native';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import RNBluetoothClassic from 'react-native-bluetooth-classic';
import { colors, radius, shadow, spacing } from './Theme';
import { requestBluetoothPermissions } from '../link/bluetoothTransport';

const BottomBar = ({
  targetCoords,
  onConfirm,
  onReturnHome,
  droneLink,
  telemetry,
  isConnecting,
  onConnectDevice,
  onDisconnectDevice,
}) => {
  const bottomSheetRef = useRef(null);
  const snapPoints = useMemo(() => ['12%', '70%'], []); 

  const [bondedDevices, setBondedDevices] = useState([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState(false);
  const [isOperatingServo, setIsOperatingServo] = useState(false);

  // Haetaan paritetut Bluetooth-laitteet
  const fetchBondedDevices = async () => {
    setIsLoadingDevices(true);
    const hasPermission = await requestBluetoothPermissions();
    if (!hasPermission) {
      setIsLoadingDevices(false);
      return;
    }

    try {
      const devices = await RNBluetoothClassic.getBondedDevices();
      setBondedDevices(devices);
    } catch (err) {
      console.error('Laitteiden haku epäonnistui:', err);
    } finally {
      setIsLoadingDevices(false);
    }
  };

  useEffect(() => {
    fetchBondedDevices();
  }, []);

  // Servon suora ohjaus (Kanava 6, 1900 µs = auki, 1100 µs = kiinni)
  const handleServoCommand = async (pwm) => {
    if (!droneLink) {
      Alert.alert('Ei yhteyttä', 'Yhdistä laitteeseen ennen servon testausta.');
      return;
    }

    setIsOperatingServo(true);
    try {
      await droneLink.setServo(6, pwm);
      console.log(`[SERVO]: Kanava 6 asetettu arvoon ${pwm} µs`);
    } catch (err) {
      console.error('Servovirhe:', err);
      Alert.alert('Servovirhe', err.message || 'Komennon lähetys epäonnistui.');
    } finally {
      setIsOperatingServo(false);
    }
  };

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={0}
      snapPoints={snapPoints}
      enablePanDownToClose={false}
      backgroundStyle={styles.sheetBackground}
      handleIndicatorStyle={styles.indicator}
    >
      <BottomSheetScrollView contentContainerStyle={styles.scrollContent}>
        {/* Päätoiminnot: Nämä näkyvät heti alimmassakin tilassa */}
        <View style={styles.actionRow}>
          <Pressable
            style={({ pressed }) => [
              styles.btn,
              styles.confirmBtn,
              (!targetCoords || !droneLink) && styles.btnDisabled,
              pressed && targetCoords && droneLink && styles.btnPressed,
            ]}
            onPress={onConfirm}
            disabled={!targetCoords || !droneLink}
          >
            <Ionicons name="navigate" size={16} color={colors.background} style={styles.btnIcon} />
            <Text style={styles.btnText}>Pudota syötti</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.btn,
              styles.rtlBtn,
              !droneLink && styles.btnDisabled,
              pressed && droneLink && styles.btnPressed,
            ]}
            onPress={onReturnHome}
            disabled={!droneLink}
          >
            <Ionicons name="home" size={16} color={colors.textPrimary} style={styles.btnIcon} />
            <Text style={[styles.btnText, styles.rtlBtnText]}>RTL</Text>
          </Pressable>
        </View>

        {/* 1. Kopterin tilaruutu (kun yhdistetty) */}
        {droneLink && telemetry && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Droonin telemetria</Text>
            <View style={styles.telemetryGrid}>
              <View style={styles.telemetryItem}>
                <Ionicons name="battery-charging" size={18} color={colors.accent} />
                <Text style={styles.telemetryLabel}>Akku</Text>
                <Text style={styles.telemetryValue}>
                  {telemetry.battery?.voltage?.toFixed(1) ?? '--'} V ({telemetry.battery?.remaining ?? '--'}%)
                </Text>
              </View>

              <View style={styles.telemetryItem}>
                <Ionicons name="location" size={18} color={colors.accent} />
                <Text style={styles.telemetryLabel}>GPS-satelliitit</Text>
                <Text style={styles.telemetryValue}>
                  {telemetry.gps?.satellites ?? '--'} kpl ({telemetry.gps?.fixType ?? 'Ei fiksiä'})
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* 2. Servon kuivatestaus / manuaaliohjaus (näkyvissä kun yhdistetty) */}
        {droneLink && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Pudotinmekanismi (Servo 6)</Text>
            <Text style={styles.infoText}>Testaa mekanismin asentoa manuaalisesti:</Text>
            <View style={styles.servoBtnRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.servoBtn,
                  styles.servoOpenBtn,
                  isOperatingServo && styles.btnDisabled,
                  pressed && !isOperatingServo && styles.btnPressed,
                ]}
                onPress={() => handleServoCommand(1900)}
                disabled={isOperatingServo}
              >
                <Ionicons name="lock-open" size={16} color="#fff" style={styles.btnIcon} />
                <Text style={styles.servoBtnText}>Avaa (1900 µs)</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.servoBtn,
                  styles.servoCloseBtn,
                  isOperatingServo && styles.btnDisabled,
                  pressed && !isOperatingServo && styles.btnPressed,
                ]}
                onPress={() => handleServoCommand(1100)}
                disabled={isOperatingServo}
              >
                <Ionicons name="lock-closed" size={16} color="#fff" style={styles.btnIcon} />
                <Text style={styles.servoBtnText}>Lukitse (1100 µs)</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* 3. Bluetooth-hallinta */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Bluetooth-yhteys</Text>
            <Pressable onPress={fetchBondedDevices} hitSlop={10}>
              <Ionicons name="refresh" size={18} color={colors.accent} />
            </Pressable>
          </View>

          {droneLink ? (
            <View style={styles.connectedRow}>
              <View style={styles.statusDotActive} />
              <Text style={styles.statusText}>Yhdistetty lennonohjaimeen</Text>
              <Pressable style={styles.disconnectBtn} onPress={onDisconnectDevice}>
                <Text style={styles.disconnectBtnText}>Katkaise</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles.infoText}>
                Valitse puhelimeen paritettu laite luettelosta:
              </Text>

              {isLoadingDevices || isConnecting ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator size="small" color={colors.accent} />
                  <Text style={styles.loadingText}>
                    {isConnecting ? 'Muodostetaan yhteyttä...' : 'Haetaan laitteita...'}
                  </Text>
                </View>
              ) : bondedDevices.length === 0 ? (
                <Text style={styles.emptyText}>
                  Ei paritettuja laitteita. Parita laite ensin Androidin asetuksista.
                </Text>
              ) : (
                <View style={styles.deviceList}>
                  {bondedDevices.map((device) => (
                    <Pressable
                      key={device.address}
                      style={({ pressed }) => [
                        styles.deviceItem,
                        pressed && styles.deviceItemPressed,
                      ]}
                      onPress={() => onConnectDevice(device.address)}
                    >
                      <View>
                        <Text style={styles.deviceName}>{device.name || 'Nimetön laite'}</Text>
                        <Text style={styles.deviceAddress}>{device.address}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  sheetBackground: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg + 2,
    borderTopRightRadius: radius.lg + 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.md,
  },
  indicator: {
    backgroundColor: colors.textMuted,
    width: 40,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md - 2,
    marginBottom: spacing.md,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  btnIcon: {
    marginRight: 8,
  },
  confirmBtn: {
    backgroundColor: colors.accent,
  },
  rtlBtn: {
    flex: 0.45,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnDisabled: {
    backgroundColor: colors.surfaceAlt,
    shadowOpacity: 0,
    elevation: 0,
  },
  btnPressed: {
    opacity: 0.8,
  },
  btnText: {
    color: colors.background,
    fontWeight: 'bold',
    fontSize: 13,
    letterSpacing: 0.3,
  },
  rtlBtnText: {
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    color: colors.accent,
    fontWeight: 'bold',
    fontSize: 13,
  },
  infoText: {
    color: colors.textSecondary,
    fontSize: 12,
    marginBottom: 10,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 12,
    marginVertical: 8,
  },
  deviceList: {
    gap: 6,
  },
  deviceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    padding: 10,
    borderRadius: radius.sm,
  },
  deviceItemPressed: {
    opacity: 0.7,
  },
  deviceName: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 13,
  },
  deviceAddress: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  connectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  statusDotActive: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#28a745',
  },
  statusText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  disconnectBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#dc3545',
    borderRadius: radius.sm,
  },
  disconnectBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  telemetryGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  telemetryItem: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    padding: 10,
    borderRadius: radius.sm,
  },
  telemetryLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 4,
  },
  telemetryValue: {
    color: colors.textPrimary,
    fontWeight: 'bold',
    fontSize: 13,
    marginTop: 2,
  },
  // Servonäppäinten tyylit
  servoBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  servoBtn: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  servoOpenBtn: {
    backgroundColor: '#d35400',
  },
  servoCloseBtn: {
    backgroundColor: colors.surfaceAlt,
  },
  servoBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 12,
  },
});

export default BottomBar;