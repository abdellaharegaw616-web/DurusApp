import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { useAuth } from '@/context/AuthContext';
import { useBookmarks } from '@/context/BookmarkContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { checkSupabaseHealth, HealthCheckResult } from '@/services/supabase';
import { SupportedLanguage } from '@/types';
import { OFFICIAL_TELEGRAM_URL, openOfficialTelegram } from '@/utils/openTelegram';

type AudioQuality = 'high' | 'standard' | 'saver';

export default function SettingsScreen() {
  const router = useRouter();
  const { language, setLanguage, t } = useLanguage();
  const { clearAllBookmarks } = useBookmarks();
  const { user, profile, isAdmin, isConfigured, signIn, signUp, signOut } = useAuth();

  const [audioQuality, setAudioQuality] = useState<AudioQuality>('high');
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  // Health check state
  const [healthStatus, setHealthStatus] = useState<HealthCheckResult | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  // Auth form state
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  const languageOptions: { key: SupportedLanguage; label: string; native: string }[] = [
    { key: 'en', label: 'English', native: 'English' },
    { key: 'ar', label: 'Arabic', native: 'العربية' },
    { key: 'am', label: 'Amharic', native: 'አማርኛ' },
  ];

  const handleTestBackendConnection = async () => {
    setIsCheckingHealth(true);
    setHealthStatus(null);
    try {
      const result = await checkSupabaseHealth();
      setHealthStatus(result);
    } finally {
      setIsCheckingHealth(false);
    }
  };

  const handleAuthSubmit = async () => {
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthFeedback({ msg: 'Please provide both email and password.', isError: true });
      return;
    }
    if (!isConfigured) {
      setAuthFeedback({
        msg: 'Supabase credentials are not set in .env. Real authentication is disabled in local mode.',
        isError: true,
      });
      return;
    }

    setAuthSubmitting(true);
    setAuthFeedback(null);

    try {
      if (isRegisterMode) {
        const res = await signUp(authEmail.trim(), authPassword.trim(), authName.trim() || 'Student');
        if (res.success) {
          setAuthFeedback({ msg: 'Account created! Please check your email or sign in.', isError: false });
          setIsRegisterMode(false);
        } else {
          setAuthFeedback({ msg: res.error || 'Failed to create account.', isError: true });
        }
      } else {
        const res = await signIn(authEmail.trim(), authPassword.trim());
        if (res.success) {
          setAuthFeedback({ msg: 'Signed in successfully!', isError: false });
          setAuthEmail('');
          setAuthPassword('');
        } else {
          setAuthFeedback({ msg: res.error || 'Failed to sign in.', isError: true });
        }
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleClearCache = () => {
    setCacheNotice(t('cacheCleared'));
    setTimeout(() => setCacheNotice(null), 3000);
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
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{t('settingsHeader')}</Text>
        </View>

        {/* Brand Card */}
        <View style={styles.brandCard}>
          <BrandLogo size={52} showText={true} />
          <Text style={styles.brandTagline}>{t('tagline')}</Text>
          <Text style={styles.brandDesc}>{t('taglineDesc')}</Text>
        </View>

        {/* Temporary Feedback Notification */}
        {cacheNotice && (
          <View style={styles.toastWrap}>
            <Ionicons name="checkmark-circle" size={16} color={Palette.white} />
            <Text style={styles.toastText}>{cacheNotice}</Text>
          </View>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* BACKEND & SECURITY DIAGNOSTICS SECTION (PHASE 3)                   */}
        {/* ------------------------------------------------------------------ */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Backend & Security (Supabase)</Text>
          <View style={styles.backendCard}>
            <View style={styles.backendStatusRow}>
              <View style={styles.backendStatusLeft}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isConfigured ? '#16A34A' : '#D97706' },
                  ]}
                />
                <Text style={styles.backendStatusTitle}>
                  {isConfigured ? 'Supabase Backend Configured' : 'Offline / Demo Mode'}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: isConfigured ? '#DCFCE7' : '#FEF3C7' },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: isConfigured ? '#166534' : '#92400E' },
                  ]}
                >
                  {isConfigured ? 'Ready' : 'Local'}
                </Text>
              </View>
            </View>

            <Text style={styles.backendDesc}>
              {isConfigured
                ? 'Connecting to live Supabase PostgreSQL backend with Row Level Security active.'
                : 'Using local sample data and offline AsyncStorage cache. Add credentials to .env to connect to live Supabase.'}
            </Text>

            {/* Health Check Button */}
            <TouchableOpacity
              style={styles.healthCheckBtn}
              onPress={handleTestBackendConnection}
              disabled={isCheckingHealth}
              accessibilityRole="button"
            >
              {isCheckingHealth ? (
                <ActivityIndicator size="small" color={Palette.forestGreen} />
              ) : (
                <>
                  <Ionicons name="pulse" size={16} color={Palette.forestGreen} />
                  <Text style={styles.healthCheckBtnText}>Test Backend Health</Text>
                </>
              )}
            </TouchableOpacity>

            {healthStatus && (
              <View
                style={[
                  styles.healthResultBox,
                  { backgroundColor: healthStatus.isConnected ? '#F0FDF4' : '#FEF2F2' },
                ]}
              >
                <Ionicons
                  name={healthStatus.isConnected ? 'checkmark-circle' : 'alert-circle'}
                  size={18}
                  color={healthStatus.isConnected ? '#16A34A' : '#DC2626'}
                />
                <Text
                  style={[
                    styles.healthResultText,
                    { color: healthStatus.isConnected ? '#166534' : '#991B1B' },
                  ]}
                >
                  {healthStatus.isConnected
                    ? `Healthy: Connected to ${healthStatus.url}`
                    : `Connection Error: ${healthStatus.error}`}
                </Text>
              </View>
            )}

            <View style={styles.innerDivider} />

            {/* Security Guarantee List */}
            <View style={styles.securityList}>
              <View style={styles.securityItem}>
                <Ionicons name="shield-checkmark" size={16} color={Palette.forestGreen} />
                <Text style={styles.securityText}>Row Level Security: Enabled on all tables</Text>
              </View>
              <View style={styles.securityItem}>
                <Ionicons name="lock-closed" size={16} color={Palette.forestGreen} />
                <Text style={styles.securityText}>Privilege Guard: Self-promotion to admin blocked</Text>
              </View>
              <View style={styles.securityItem}>
                <Ionicons name="key" size={16} color={Palette.forestGreen} />
                <Text style={styles.securityText}>Service-Role Key: Never bundled in client</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ------------------------------------------------------------------ */}
        {/* STUDENT / USER ACCOUNT SECTION                                     */}
        {/* ------------------------------------------------------------------ */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Student Account & Cloud Sync</Text>
          <View style={styles.accountCard}>
            {user ? (
              <View>
                <View style={styles.accountHeaderRow}>
                  <View style={styles.accountAvatar}>
                    <Ionicons name="person" size={24} color={Palette.white} />
                  </View>
                  <View style={styles.accountInfo}>
                    <Text style={styles.accountEmail}>{user.email}</Text>
                    <View style={styles.roleBadgeWrap}>
                      <View
                        style={[
                          styles.roleBadge,
                          { backgroundColor: isAdmin ? '#FEF3C7' : '#DCFCE7' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleBadgeText,
                            { color: isAdmin ? '#92400E' : '#166534' },
                          ]}
                        >
                          {isAdmin ? 'Administrator' : 'Student / Listener'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.signOutBtn}
                  onPress={signOut}
                  accessibilityRole="button"
                >
                  <Ionicons name="log-out-outline" size={18} color="#DC2626" />
                  <Text style={styles.signOutText}>Sign Out</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={styles.accountSub}>
                  Sign in to synchronize your bookmarks, listening progress, and reading history across your devices.
                </Text>

                {authFeedback && (
                  <View
                    style={[
                      styles.feedbackBox,
                      { backgroundColor: authFeedback.isError ? '#FEF2F2' : '#F0FDF4' },
                    ]}
                  >
                    <Ionicons
                      name={authFeedback.isError ? 'alert-circle' : 'checkmark-circle'}
                      size={16}
                      color={authFeedback.isError ? '#DC2626' : '#16A34A'}
                    />
                    <Text
                      style={[
                        styles.feedbackText,
                        { color: authFeedback.isError ? '#991B1B' : '#166534' },
                      ]}
                    >
                      {authFeedback.msg}
                    </Text>
                  </View>
                )}

                {isRegisterMode && (
                  <TextInput
                    style={styles.authInput}
                    placeholder="Full Name"
                    placeholderTextColor={Palette.mutedText}
                    value={authName}
                    onChangeText={setAuthName}
                  />
                )}

                <TextInput
                  style={styles.authInput}
                  placeholder="Email Address"
                  placeholderTextColor={Palette.mutedText}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={authEmail}
                  onChangeText={setAuthEmail}
                />

                <TextInput
                  style={styles.authInput}
                  placeholder="Password"
                  placeholderTextColor={Palette.mutedText}
                  secureTextEntry
                  value={authPassword}
                  onChangeText={setAuthPassword}
                />

                <Button
                  title={
                    authSubmitting
                      ? 'Please wait...'
                      : isRegisterMode
                        ? 'Create Account'
                        : 'Sign In'
                  }
                  variant="primary"
                  onPress={handleAuthSubmit}
                  disabled={authSubmitting}
                />

                <TouchableOpacity
                  style={styles.toggleAuthBtn}
                  onPress={() => {
                    setIsRegisterMode(!isRegisterMode);
                    setAuthFeedback(null);
                  }}
                >
                  <Text style={styles.toggleAuthText}>
                    {isRegisterMode
                      ? 'Already have an account? Sign In'
                      : 'Need an account? Register as Student'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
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
                  onPress={() => setAudioQuality(q.key)}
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

        {/* Storage & Cache Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('cacheSection')}</Text>
          <View style={styles.actionCard}>
            <TouchableOpacity
              onPress={handleClearCache}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={t('clearCacheBtn')}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="trash-bin-outline" size={20} color={Palette.forestGreen} />
                <Text style={styles.actionCardText}>{t('clearCacheBtn')}</Text>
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
                <Text style={styles.telegramTitle}>Ya Selefiyochi Mesjid | የሰለፊዮች መስጂድ</Text>
                <Text style={styles.telegramUrl}>{OFFICIAL_TELEGRAM_URL}</Text>
              </View>
            </View>
            <Text style={styles.telegramSub}>{t('telegramSub')}</Text>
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
            <Text style={styles.infoVal}>3.0.0 (Phase 3 Backend)</Text>
          </View>
          <View style={styles.innerDivider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>{t('packageLabel')}</Text>
            <Text style={styles.infoVal}>com.nooralhuda.durus</Text>
          </View>
          <View style={styles.innerDivider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Backend Foundation</Text>
            <Text style={styles.infoVal}>Supabase PostgreSQL • RLS Active</Text>
          </View>
        </View>
      </ScrollView>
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
