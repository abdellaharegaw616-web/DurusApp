import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View, Text } from 'react-native';
import { useRouter } from 'expo-router';

import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { openOfficialTelegram, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';

export default function ModalScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  return (
    <View style={styles.container}>
      <BrandLogo size={56} showText={true} />
      <View style={styles.separator} />
      <Text style={styles.title}>Durus — Noor Al-Huda</Text>
      <Text style={styles.arabicTitle}>دروس — نور الهدى</Text>
      <Text style={styles.ethiopianTitle}>ዱሩስ — ኑሩል ሁዳ</Text>

      <Text style={styles.description}>
        Authentic Islamic learning platform featuring structured audio durus, PDF
        transcripts, and official telegram community announcements.
      </Text>

      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>Official Telegram Channel</Text>
        <Text style={styles.infoUrl}>{OFFICIAL_TELEGRAM_URL}</Text>
      </View>

      <View style={styles.btnRow}>
        <Button
          title={t('openTelegram')}
          variant="telegram"
          icon="paper-plane"
          onPress={openOfficialTelegram}
          style={styles.actionBtn}
        />
        <Button
          title={t('aboutDurusBtn')}
          variant="outline"
          icon="information-circle-outline"
          onPress={() => {
            router.back();
            router.push('/about');
          }}
          style={styles.actionBtn}
        />
      </View>

      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Palette.warmCream,
  },
  separator: {
    marginVertical: Spacing.lg,
    height: 1,
    width: '80%',
    backgroundColor: Palette.border,
  },
  title: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  arabicTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.gold,
    marginTop: 4,
  },
  ethiopianTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.darkText,
    marginTop: 2,
  },
  description: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    textAlign: 'center',
    marginVertical: Spacing.lg,
    lineHeight: 22,
    maxWidth: 320,
  },
  infoBox: {
    backgroundColor: Palette.white,
    padding: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    width: '100%',
  },
  infoTitle: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
  },
  infoUrl: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: '#229ED9',
    marginTop: 2,
  },
  btnRow: {
    width: '100%',
    gap: Spacing.sm,
  },
  actionBtn: {
    width: '100%',
  },
});
