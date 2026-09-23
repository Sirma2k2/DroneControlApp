import React, { useRef, useMemo } from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from './Theme';

const BottomBar = ({ targetCoords, onConfirm, onReturnHome }) => {
  const bottomSheetRef = useRef(null);

  // 12% = alhaalla vain pikkupalkki näkyvissä (kartta vapaana)
  // 55% = auki vedettynä, jolloin kartan yläosa ja telemetria näkyvät yhä
  const snapPoints = useMemo(() => ['12%', '60%'], []);

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={0} // Alkaa alimmasta snapPointista (12%)
      snapPoints={snapPoints}
      enablePanDownToClose={false} // Estää levyn katoamisen kokonaan ruudulta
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
              !targetCoords && styles.btnDisabled,
              pressed && targetCoords && styles.btnPressed,
            ]}
            onPress={onConfirm}
            disabled={!targetCoords}
          >
            <Ionicons name="navigate" size={16} color={colors.background} style={styles.btnIcon} />
            <Text style={styles.btnText}>Pudota syötti</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.btn, styles.rtlBtn, pressed && styles.btnPressed]}
            onPress={onReturnHome}
          >
            <Ionicons name="home" size={16} color={colors.textPrimary} style={styles.btnIcon} />
            <Text style={[styles.btnText, styles.rtlBtnText]}>RTL</Text>
          </Pressable>
        </View>

        {/* Tänne voi lisätä lisäosioita, jotka paljastuvat kun levyä vedetään ylöspäin */}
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
    marginBottom: spacing.lg,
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
  extraSection: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginTop: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    color: colors.accent,
    fontWeight: 'bold',
    fontSize: 13,
    marginBottom: 6,
  },
  infoText: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});

export default BottomBar;