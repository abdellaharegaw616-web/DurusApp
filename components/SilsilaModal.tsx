import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { SAMPLE_CATEGORIES } from '@/constants/sampleData';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import { CategoryKey, Silsila } from '@/types';
import { OFFICIAL_TELEGRAM_URL, openOfficialTelegram } from '@/utils/openTelegram';
import {
  isOfficialChannelTelegramUrl,
  validateDownloadMediaUrl,
  validateTelegramUrl,
} from '@/utils/telegramUrl';

interface SilsilaModalProps {
  visible: boolean;
  editingSilsila?: Silsila | null;
  initialCategory?: CategoryKey;
  existingTeachers?: string[];
  onClose: () => void;
  onSaved: (silsila: Silsila) => void;
}

const SilsilaFormBody: React.FC<{
  editingSilsila?: Silsila | null;
  initialCategory?: CategoryKey;
  existingTeachers: string[];
  onClose: () => void;
  onSaved: (silsila: Silsila) => void;
}> = ({ editingSilsila, initialCategory, existingTeachers, onClose, onSaved }) => {
  const { t, language } = useLanguage();

  const [title, setTitle] = useState(editingSilsila?.titleEn ?? '');
  const [teacherName, setTeacherName] = useState(editingSilsila?.teacherName ?? '');
  const [categoryKey, setCategoryKey] = useState<CategoryKey>(
    editingSilsila?.categoryKey ?? initialCategory ?? 'aqeedah'
  );
  const [telegramPostUrl, setTelegramPostUrl] = useState(
    editingSilsila?.telegramPostUrl ?? OFFICIAL_TELEGRAM_URL
  );
  const [totalLessonsText, setTotalLessonsText] = useState(
    editingSilsila?.totalLessons ? String(editingSilsila.totalLessons) : ''
  );
  const [description, setDescription] = useState(editingSilsila?.descriptionEn ?? '');
  const [kitabPdfRelativePath, setKitabPdfRelativePath] = useState<string | undefined>(
    editingSilsila?.kitabPdfRelativePath
  );
  const [kitabPdfUrl, setKitabPdfUrl] = useState(editingSilsila?.kitabPdfUrl ?? '');
  const [isPickingPdf, setIsPickingPdf] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handlePickKitabPdf = async () => {
    setFormError(null);
    setIsPickingPdf(true);
    try {
      const targetId = editingSilsila?.id || `silsila_kitab_${Date.now()}`;
      const picked = await localMediaStorage.pickAndCopyAuthorizedFile('book', targetId);
      if (picked.canceled) return;
      if (!picked.success || !picked.relativePath) {
        setFormError(picked.error || 'Could not import Kitab PDF.');
        return;
      }
      setKitabPdfRelativePath(picked.relativePath);
    } finally {
      setIsPickingPdf(false);
    }
  };

  const handleSave = async () => {
    setFormError(null);
    if (!title.trim()) {
      setFormError('Series title is required.');
      return;
    }

    const urlValidation = validateTelegramUrl(telegramPostUrl);
    if (!urlValidation.isValid || !isOfficialChannelTelegramUrl(telegramPostUrl)) {
      setFormError('Series link must belong to https://t.me/UstazAbuzarhassenAbutolha.');
      return;
    }

    const pdfUrlValidation = validateDownloadMediaUrl(kitabPdfUrl);
    if (!pdfUrlValidation.isValid) {
      setFormError(pdfUrlValidation.errorMessage || 'Invalid Kitab PDF HTTPS URL.');
      return;
    }

    const cleanTitle = title.trim();
    const id =
      editingSilsila?.id ||
      `silsila_${cleanTitle.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF\u1200-\u137F]+/g, '_').replace(/^_|_$/g, '').slice(0, 40)}_${Date.now().toString(36)}`;

    const parsedTotal = totalLessonsText.trim()
      ? parseInt(totalLessonsText.trim(), 10)
      : 0;

    const silsila: Silsila = {
      id,
      titleEn: cleanTitle,
      titleAr: cleanTitle,
      titleAm: cleanTitle,
      teacherName: teacherName.trim(),
      categoryKey,
      descriptionEn: description.trim(),
      descriptionAr: description.trim(),
      descriptionAm: description.trim(),
      telegramPostUrl: urlValidation.originalUrl,
      kitabPdfRelativePath,
      kitabPdfUrl: pdfUrlValidation.cleanUrl,
      totalLessons:
        !Number.isNaN(parsedTotal) && parsedTotal > 0 ? parsedTotal : 0,
      createdAt: editingSilsila?.createdAt || new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      await localManifestService.upsertSilsila(silsila);
      onSaved(silsila);
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Could not save series.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={Palette.darkText} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {editingSilsila ? t('editBtn') : t('newSeriesBtn')}
          </Text>
          <TouchableOpacity
            onPress={openOfficialTelegram}
            style={styles.telegramPillBtn}
            accessibilityRole="button"
            accessibilityLabel={t('openChannelBtn')}
          >
            <Ionicons name="paper-plane" size={16} color="#0284C7" />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity onPress={openOfficialTelegram} style={styles.channelShortcutCard}>
            <Ionicons name="paper-plane" size={18} color="#0284C7" />
            <Text style={styles.channelShortcutText}>{t('openChannelShortcut')}</Text>
            <Ionicons name="open-outline" size={16} color="#0284C7" />
          </TouchableOpacity>

          {formError && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color="#DC2626" />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('seriesTitleLabel')}</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Kitab Series from @UstazAbuzarhassenAbutolha"
              placeholderTextColor="#9CA3AF"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('teacherOptionalLabel')}</Text>
            <TextInput
              style={styles.input}
              value={teacherName}
              onChangeText={setTeacherName}
              placeholder={t('teacherPlaceholder')}
              placeholderTextColor="#9CA3AF"
            />
            {existingTeachers.length > 0 && (
              <View style={styles.quickChipWrap}>
                {existingTeachers.map((name) => (
                  <TouchableOpacity
                    key={name}
                    onPress={() => setTeacherName(name)}
                    style={[
                      styles.quickChip,
                      teacherName === name && styles.quickChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.quickChipText,
                        teacherName === name && styles.quickChipTextActive,
                      ]}
                    >
                      {name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('categoryLabel')}</Text>
            <View style={styles.chipWrap}>
              {SAMPLE_CATEGORIES.map((cat) => {
                const selected = categoryKey === cat.key;
                const label =
                  language === 'ar'
                    ? cat.titleAr
                    : language === 'am'
                    ? cat.titleAm
                    : cat.titleEn;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    onPress={() => setCategoryKey(cat.key)}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.rowTwoCol}>
            <View style={[styles.fieldGroup, { flex: 2 }]}>
              <Text style={styles.label}>{t('telegramUrlLabel')}</Text>
              <TextInput
                style={styles.input}
                value={telegramPostUrl}
                onChangeText={setTelegramPostUrl}
                placeholder={OFFICIAL_TELEGRAM_URL}
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>{t('totalPartsLabel')}</Text>
              <TextInput
                style={styles.input}
                value={totalLessonsText}
                onChangeText={setTotalLessonsText}
                placeholder="e.g., 20"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('attachKitabPdfBtn')}</Text>
            <Button
              title={t('attachKitabPdfBtn')}
              icon="document-text-outline"
              variant="outline"
              loading={isPickingPdf}
              onPress={handlePickKitabPdf}
            />
            {kitabPdfRelativePath && (
              <View style={styles.pickedBox}>
                <Ionicons name="checkmark-circle" size={16} color={Palette.forestGreen} />
                <Text style={styles.pickedText} numberOfLines={1}>
                  {kitabPdfRelativePath}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('directMediaUrlLabel')}</Text>
            <TextInput
              style={styles.input}
              value={kitabPdfUrl}
              onChangeText={setKitabPdfUrl}
              placeholder="https://example.com/kitab.pdf"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('descriptionOptionalLabel')}</Text>
            <TextInput
              style={[styles.input, { minHeight: 76 }]}
              value={description}
              onChangeText={setDescription}
              placeholder={t('descriptionPlaceholder')}
              placeholderTextColor="#9CA3AF"
              multiline
              textAlignVertical="top"
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title={t('cancelBtn')}
            onPress={onClose}
            variant="secondary"
            style={styles.footerBtn}
          />
          <Button
            title={t('saveLessonBtn')}
            onPress={handleSave}
            variant="primary"
            loading={isSaving}
            style={styles.footerBtn}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export const SilsilaModal: React.FC<SilsilaModalProps> = ({
  visible,
  editingSilsila,
  initialCategory,
  existingTeachers = [],
  onClose,
  onSaved,
}) => (
  <Modal
    visible={visible}
    animationType="slide"
    presentationStyle="pageSheet"
    onRequestClose={onClose}
  >
    {visible ? (
      <SilsilaFormBody
        key={editingSilsila?.id ?? `new_silsila_${initialCategory ?? ''}`}
        editingSilsila={editingSilsila}
        initialCategory={initialCategory}
        existingTeachers={existingTeachers}
        onClose={onClose}
        onSaved={onSaved}
      />
    ) : null}
  </Modal>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: Palette.warmCream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.white,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.creamMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  telegramPillBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  channelShortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: Spacing.md,
  },
  channelShortcutText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.semibold,
    color: '#0369A1',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Spacing.buttonRadius,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    flex: 1,
    color: '#991B1B',
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
  },
  fieldGroup: {
    marginBottom: Spacing.lg,
  },
  rowTwoCol: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  label: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.darkText,
    marginBottom: Spacing.xs + 2,
  },
  input: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Spacing.buttonRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: Typography.fontSizes.base,
    color: Palette.darkText,
    minHeight: 44,
  },
  quickChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: Spacing.xs + 2,
  },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: Palette.lightGreen,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  quickChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  quickChipText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.semibold,
  },
  quickChipTextActive: {
    color: Palette.white,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Spacing.chipRadius,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  chipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  chipText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    fontWeight: Typography.fontWeights.medium,
  },
  chipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.bold,
  },
  pickedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.lightGreen,
    padding: Spacing.sm,
    borderRadius: Spacing.buttonRadius,
    marginTop: Spacing.xs,
  },
  pickedText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.medium,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.lg,
    backgroundColor: Palette.white,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  footerBtn: {
    flex: 1,
  },
});
