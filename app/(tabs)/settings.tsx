import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { SHEIKH_ABU_DHAR_SCHOLAR } from '@/constants/scholar';
import { Spacing, Typography } from '@/constants/Theme';
import { useBookmarks } from '@/context/BookmarkContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import { preferencesService } from '@/services/preferencesService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { SupportedLanguage } from '@/types';
import { OFFICIAL_TELEGRAM_URL, openOfficialTelegram } from '@/utils/openTelegram';

type AudioQuality = 'high' | 'standard' | 'saver';

function formatStorageBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function SettingsScreen() {
  const router = useRouter();
  const { language, setLanguage, t } = useLanguage();
  const { clearAllBookmarks } = useBookmarks();

  const [audioQuality, setAudioQuality] = useState<AudioQuality>('high');
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [localMediaBytes, setLocalMediaBytes] = useState<number>(0);
  const [lessonCount, setLessonCount] = useState<number>(0);
  const [silsilaCount, setSilsilaCount] = useState<number>(0);

  const [manifestModalVisible, setManifestModalVisible] = useState(false);
  const [manifestInput, setManifestInput] = useState('');
  const [manifestBusy, setManifestBusy] = useState(false);
  const [manifestFeedback, setManifestFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  const loadLocalStats = useCallback(async () => {
    try {
      const [prefs, manifest, saved] = await Promise.all([
        preferencesService.getPreferences(),
        localManifestService.loadManifest(),
        telegramLessonService.loadLessons(),
      ]);
      setAudioQuality(prefs.audioQuality);
      setLocalMediaBytes(localMediaStorage.getTotalLocalMediaBytes());
      setLessonCount(saved.length);
      setSilsilaCount(manifest.silsilas.length);
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLocalStats();
    }, [loadLocalStats])
  );

  const languageOptions: { key: SupportedLanguage; label: string; native: string }[] = [
    { key: 'en', label: 'English', native: 'English (LTR)' },
    { key: 'ar', label: 'Arabic', native: 'العربية (RTL)' },
    { key: 'am', label: 'Amharic', native: 'አማርኛ (LTR)' },
  ];

  const handleExportManifest = async () => {
    try {
      const json = await localManifestService.exportManifestJson();
      await Share.share({
        message: json,
        title: 'Durus Local Catalog Manifest (JSON)',
      });
    } catch (err: any) {
      Alert.alert(t('errorTitle'), err?.message || 'Could not export manifest.');
    }
  };

  const handleImportTelegramExport = async () => {
    try {
      const picked = await localMediaStorage.pickJsonFileText();
      if (picked.canceled) return;
      if (!picked.success || !picked.text) {
        Alert.alert(t('errorTitle'), picked.error || 'Could not read Telegram export file.');
        return;
      }
      const res = await localManifestService.importTelegramChannelExport(picked.text);
      await loadLocalStats();
      Alert.alert(
        res.channelName || 'Telegram Export',
        `Imported ${res.importedSilsilas} series and ${res.importedLessons} lessons from @UstazAbuzarhassenAbutolha (${res.skippedDuplicates} duplicates skipped).`
      );
    } catch (err: any) {
      Alert.alert(t('errorTitle'), err?.message || 'Could not import Telegram export.');
    }
  };

  const handleImportManifest = async () => {
    if (!manifestInput.trim()) {
      setManifestFeedback({ msg: 'Paste JSON manifest text before importing.', isError: true });
      return;
    }
    setManifestBusy(true);
    setManifestFeedback(null);
    try {
      const res = await localManifestService.importManifestJson(manifestInput);
      if (res.success) {
        await loadLocalStats();
        setManifestFeedback({
          msg: `Imported ${res.importedCount} new lesson(s) into local manifest.`,
          isError: false,
        });
        setManifestInput('');
      } else {
        setManifestFeedback({
          msg: res.errors.join(' ') || 'Manifest validation failed.',
          isError: true,
        });
      }
    } catch (err: any) {
      setManifestFeedback({
        msg: err?.message || 'Malformed JSON manifest.',
        isError: true,
      });
    } finally {
      setManifestBusy(false);
    }
  };

  const handleResetBookmarks = () => {
    Alert.alert(
      t('clearAll'),
      t('clearConfirm'),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: t('clearAll'),
          style: 'destructive',
          onPress: async () => {
            await clearAllBookmarks();
            setCacheNotice(t('bookmarksCleared'));
            setTimeout(() => setCacheNotice(null), 3000);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <AppHeader />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Student Summary Card matching More Sample Screen */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/(tabs)/library')}
          style={styles.brandCard}
          accessibilityRole="button"
        >
          <BrandLogo size={52} showText={true} />
          <Text style={styles.brandTagline}>ተማሪ (Offline Learner) • {lessonCount} Lessons</Text>
          <Text style={styles.brandDesc}>
            Saved Library, Bookmarks & Study Goals • {formatStorageBytes(localMediaBytes)} stored locally
          </Text>
        </TouchableOpacity>

        {/* Temporary Feedback Notification */}
        {cacheNotice && (
          <View style={styles.toastWrap}>
            <Ionicons name="checkmark-circle" size={16} color={Palette.white} />
            <Text style={styles.toastText}>{cacheNotice}</Text>
          </View>
        )}

        {/* Local-Only Storage & Catalog Manifest */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Local-Only Storage & Manifest</Text>
          <View style={styles.backendCard}>
            <View style={styles.backendStatusRow}>
              <View style={styles.backendStatusLeft}>
                <View style={[styles.statusDot, { backgroundColor: '#16A34A' }]} />
                <Text style={styles.backendStatusTitle}>Device File Storage Active</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: '#DCFCE7' }]}>
                <Text style={[styles.statusBadgeText, { color: '#166534' }]}>Local-Only</Text>
              </View>
            </View>

            <Text style={styles.backendDesc}>
              {t('localOnlyStatus')}. Saved lessons: {lessonCount} • Silsilas: {silsilaCount} • Media used:{' '}
              {formatStorageBytes(localMediaBytes)}.
            </Text>

            <Text style={[styles.backendDesc, { marginBottom: Spacing.sm }]}>
              Manifest: {localManifestService.getManifestPathLabel()}
            </Text>

            <TouchableOpacity
              style={styles.healthCheckBtn}
              onPress={handleImportTelegramExport}
              accessibilityRole="button"
            >
              <Ionicons name="paper-plane-outline" size={16} color={Palette.forestGreen} />
              <Text style={styles.healthCheckBtnText}>{t('importTelegramExportBtn')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.healthCheckBtn}
              onPress={() => {
                setManifestFeedback(null);
                setManifestModalVisible(true);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="document-text-outline" size={16} color={Palette.forestGreen} />
              <Text style={styles.healthCheckBtnText}>{t('importManifestBtn')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.healthCheckBtn, { marginBottom: Spacing.sm }]}
              onPress={handleExportManifest}
              accessibilityRole="button"
            >
              <Ionicons name="share-outline" size={16} color={Palette.forestGreen} />
              <Text style={styles.healthCheckBtnText}>{t('exportManifestBtn')}</Text>
            </TouchableOpacity>

            <View style={styles.innerDivider} />

            <View style={styles.securityList}>
              <View style={styles.securityItem}>
                <Ionicons name="phone-portrait-outline" size={16} color={Palette.forestGreen} />
                <Text style={styles.securityText}>{t('localRetentionNotice')}</Text>
              </View>
              <View style={styles.securityItem}>
                <Ionicons name="paper-plane-outline" size={16} color={Palette.forestGreen} />
                <Text style={styles.securityText}>Exclusive Source: {OFFICIAL_TELEGRAM_URL}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Language Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('languageSection')}</Text>
          <View style={styles.optionsCard}>
            {languageOptions.map((opt) => {
              const isSelected = language === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  onPress={() => setLanguage(opt.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={styles.optionTextWrap}>
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.optionNative}>{opt.native}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={isSelected ? Palette.forestGreen : Palette.mutedText}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Audio Streaming Quality */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('audioQualitySection')}</Text>
          <View style={styles.optionsCard}>
            {[
              { key: 'high' as AudioQuality, label: t('qualityHigh'), desc: 'Best fidelity' },
              { key: 'standard' as AudioQuality, label: t('qualityStandard'), desc: 'Balanced bandwidth' },
              { key: 'saver' as AudioQuality, label: t('qualitySaver'), desc: 'Saves mobile data' },
            ].map((q) => {
              const isSelected = audioQuality === q.key;
              return (
                <TouchableOpacity
                  key={q.key}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  onPress={() => {
                    setAudioQuality(q.key);
                    preferencesService.updatePreferences({ audioQuality: q.key }).catch(() => {});
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View>
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                      {q.label}
                    </Text>
                    <Text style={styles.optionNative}>{q.desc}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={isSelected ? Palette.forestGreen : Palette.mutedText}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Storage & Bookmarks Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('cacheSection')}</Text>
          <View style={styles.actionCard}>
            <TouchableOpacity
              onPress={() => router.push('/telegram-sync' as any)}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={t('telegramSyncTitle')}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="sync-outline" size={20} color={Palette.forestGreen} />
                <Text style={styles.actionCardText}>{t('telegramSyncTitle')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.mutedText} />
            </TouchableOpacity>

            <View style={styles.innerDivider} />

            <TouchableOpacity
              onPress={() => router.push('/telegram-lessons' as any)}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={t('telegramLessonsTitle')}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="paper-plane-outline" size={20} color={Palette.forestGreen} />
                <Text style={styles.actionCardText}>{t('telegramLessonsTitle')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.mutedText} />
            </TouchableOpacity>

            <View style={styles.innerDivider} />

            <TouchableOpacity
              onPress={() => router.push('/scholar' as any)}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={SHEIKH_ABU_DHAR_SCHOLAR.displayName}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="mic-outline" size={20} color={Palette.forestGreen} />
                <Text style={styles.actionCardText}>{SHEIKH_ABU_DHAR_SCHOLAR.nameAm}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.mutedText} />
            </TouchableOpacity>

            <View style={styles.innerDivider} />

            <TouchableOpacity
              onPress={() => router.push('/fatwa' as any)}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={t('fatwaArchiveTitle')}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="help-circle-outline" size={20} color={Palette.forestGreen} />
                <Text style={styles.actionCardText}>{t('fatwaArchiveTitle')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.mutedText} />
            </TouchableOpacity>

            <View style={styles.innerDivider} />

            <TouchableOpacity
              onPress={handleResetBookmarks}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={t('clearAll')}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="bookmark-outline" size={20} color="#DC2626" />
                <Text style={[styles.actionCardText, { color: '#DC2626' }]}>
                  {t('clearAll')} ({t('tabSaved')})
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.mutedText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Official Telegram Channel */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('telegramSection')}</Text>
          <View style={styles.telegramCard}>
            <View style={styles.telegramHeaderRow}>
              <View style={styles.telegramIconCircle}>
                <Ionicons name="paper-plane" size={24} color={Palette.white} />
              </View>
              <View style={styles.telegramInfo}>
                <Text style={styles.telegramTitle}>
                  {SHEIKH_ABU_DHAR_SCHOLAR.dualHeaderTitle}
                </Text>
                <Text style={styles.telegramUrl}>{OFFICIAL_TELEGRAM_URL}</Text>
              </View>
            </View>
            <Text style={styles.telegramSub}>
              {SHEIKH_ABU_DHAR_SCHOLAR.officialBioAr}
            </Text>
            <Button
              title={t('telegramButtonText')}
              variant="telegram"
              icon="open-outline"
              iconPosition="right"
              onPress={openOfficialTelegram}
            />
          </View>
        </View>

        {/* About App Screen Navigation */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('aboutSection')}</Text>
          <TouchableOpacity
            style={styles.aboutNavCard}
            onPress={() => router.push('/about')}
            accessibilityRole="button"
            accessibilityLabel={t('aboutDurusBtn')}
          >
            <View style={styles.aboutNavLeft}>
              <Ionicons name="information-circle" size={24} color={Palette.forestGreen} />
              <View style={styles.aboutNavTexts}>
                <Text style={styles.aboutNavTitle}>{t('aboutDurusBtn')}</Text>
                <Text style={styles.aboutNavSub}>Mission, scholarly attributions, and app info</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </TouchableOpacity>
        </View>

        {/* App Info Box */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>{t('versionLabel')}</Text>
            <Text style={styles.infoVal}>4.0.0 (Local-Only Offline)</Text>
          </View>
          <View style={styles.innerDivider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>{t('packageLabel')}</Text>
            <Text style={styles.infoVal}>com.nooralhuda.durus</Text>
          </View>
          <View style={styles.innerDivider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Local Persistence</Text>
            <Text style={styles.infoVal}>JSON Manifest • AsyncStorage • FileSystem</Text>
          </View>
        </View>
      </ScrollView>

      {/* Import JSON Manifest Modal */}
      <Modal
        visible={manifestModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setManifestModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            justifyContent: 'center',
            padding: Spacing.lg,
          }}
        >
          <View
            style={{
              backgroundColor: Palette.warmCream,
              borderRadius: Spacing.cardRadius,
              padding: Spacing.lg,
              borderWidth: 1,
              borderColor: '#E5E7EB',
            }}
          >
            <Text style={[styles.sectionTitle, { fontSize: Typography.fontSizes.lg }]}>
              {t('importManifestBtn')}
            </Text>
            <Text style={[styles.backendDesc, { marginBottom: Spacing.sm }]}>
              Paste a verified JSON catalog manifest sourced only from {OFFICIAL_TELEGRAM_URL}. Malformed manifests are rejected without altering saved data.
            </Text>
            {manifestFeedback && (
              <View
                style={[
                  styles.feedbackBox,
                  { backgroundColor: manifestFeedback.isError ? '#FEF2F2' : '#F0FDF4' },
                ]}
              >
                <Ionicons
                  name={manifestFeedback.isError ? 'alert-circle' : 'checkmark-circle'}
                  size={16}
                  color={manifestFeedback.isError ? '#DC2626' : '#16A34A'}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    { color: manifestFeedback.isError ? '#991B1B' : '#166534' },
                  ]}
                >
                  {manifestFeedback.msg}
                </Text>
              </View>
            )}
            <TextInput
              style={[styles.authInput, { height: 140, textAlignVertical: 'top' }]}
              multiline
              placeholder='{"manifestVersion": 1, "officialChannelUrl": "https://t.me/UstazAbuzarhassenAbutolha", "lessons": []}'
              placeholderTextColor={Palette.mutedText}
              value={manifestInput}
              onChangeText={setManifestInput}
            />
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm }}>
              <TouchableOpacity
                onPress={() => setManifestModalVisible(false)}
                style={[
                  styles.healthCheckBtn,
                  { flex: 1, backgroundColor: Palette.white, borderColor: '#D1D5DB', marginBottom: 0 },
                ]}
              >
                <Text style={[styles.healthCheckBtnText, { color: Palette.darkText }]}>
                  {t('cancelBtn')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleImportManifest}
                disabled={manifestBusy}
                style={[
                  styles.healthCheckBtn,
                  { flex: 1, backgroundColor: Palette.forestGreen, borderColor: Palette.forestGreen, marginBottom: 0 },
                ]}
              >
                {manifestBusy ? (
                  <ActivityIndicator size="small" color={Palette.white} />
                ) : (
                  <Text style={[styles.healthCheckBtnText, { color: Palette.white }]}>
                    {t('importManifestBtn')}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.warmCream,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl + 40,
  },
  header: {
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  brandCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.lg,
  },
  brandTagline: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.gold,
    marginTop: Spacing.md,
    letterSpacing: 0.5,
  },
  brandDesc: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 290,
  },
  toastWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    gap: 6,
    marginBottom: Spacing.md,
  },
  toastText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '600',
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.xs + 2,
  },
  backendCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  backendStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  backendStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  backendStatusTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: '700',
    color: Palette.darkText,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
  },
  backendDesc: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  healthCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: Spacing.buttonRadius,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginBottom: Spacing.sm,
  },
  healthCheckBtnText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: '600',
    color: Palette.forestGreen,
  },
  healthResultBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: Spacing.sm,
    borderRadius: 8,
    marginBottom: Spacing.sm,
  },
  healthResultText: {
    fontSize: Typography.fontSizes.xs + 1,
    flex: 1,
    fontWeight: '500',
  },
  securityList: {
    gap: 8,
    marginTop: Spacing.sm,
  },
  securityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  securityText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
  },
  accountCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  accountHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  accountAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountInfo: {
    flex: 1,
  },
  accountEmail: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: '700',
    color: Palette.darkText,
  },
  roleBadgeWrap: {
    marginTop: 4,
    flexDirection: 'row',
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  roleBadgeText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: Spacing.buttonRadius,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: Spacing.sm,
  },
  signOutText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: '600',
    color: '#DC2626',
  },
  accountSub: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  authInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: Spacing.buttonRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    marginBottom: Spacing.sm,
  },
  toggleAuthBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    marginTop: Spacing.xs,
  },
  toggleAuthText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '600',
    color: Palette.forestGreen,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: Spacing.sm,
    borderRadius: 8,
    marginBottom: Spacing.sm,
  },
  feedbackText: {
    fontSize: Typography.fontSizes.xs + 1,
    flex: 1,
  },
  optionsCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  optionRowSelected: {
    backgroundColor: '#F0FDF4',
  },
  optionTextWrap: {
    gap: 2,
  },
  optionLabel: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.darkText,
  },
  optionLabelSelected: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  optionNative: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  actionCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
  },
  actionCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md + 2,
  },
  actionIconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  actionCardText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.darkText,
  },
  telegramCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  telegramHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  telegramIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0088CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  telegramInfo: {
    flex: 1,
  },
  telegramTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  telegramUrl: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  telegramSub: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  aboutNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  aboutNavLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  aboutNavTexts: {
    flex: 1,
  },
  aboutNavTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  aboutNavSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  infoCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  infoKey: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
  },
  infoVal: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  innerDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 4,
  },
});
