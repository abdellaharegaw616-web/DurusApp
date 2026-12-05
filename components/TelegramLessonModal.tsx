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
import { localMediaStorage } from '@/services/localMediaStorage';
import { Silsila, SupportedLanguage } from '@/types';
import {
  CreateTelegramLessonInput,
  SavedTelegramLesson,
  TelegramLessonCategory,
  TelegramLessonResourceType,
} from '@/types/telegramLesson';
import { openOfficialTelegram } from '@/utils/openTelegram';
import {
  isOfficialChannelTelegramUrl,
  OFFICIAL_TELEGRAM_URL,
  validateDownloadMediaUrl,
  validateTelegramUrl,
} from '@/utils/telegramUrl';

interface TelegramLessonModalProps {
  visible: boolean;
  editingLesson: SavedTelegramLesson | null;
  initialResourceType?: TelegramLessonResourceType;
  initialSilsilaId?: string;
  initialCategory?: TelegramLessonCategory;
  initialTeacherName?: string;
  initialPartNumber?: number;
  existingSilsilas?: Silsila[];
  existingTeachers?: string[];
  onClose: () => void;
  onSubmit: (
    payload: CreateTelegramLessonInput,
    editingId?: string
  ) => Promise<void>;
}

interface TelegramLessonFormBodyProps {
  editingLesson: SavedTelegramLesson | null;
  initialResourceType?: TelegramLessonResourceType;
  initialSilsilaId?: string;
  initialCategory?: TelegramLessonCategory;
  initialTeacherName?: string;
  initialPartNumber?: number;
  existingSilsilas: Silsila[];
  existingTeachers: string[];
  onClose: () => void;
  onSubmit: (
    payload: CreateTelegramLessonInput,
    editingId?: string
  ) => Promise<void>;
}

const TelegramLessonFormBody: React.FC<TelegramLessonFormBodyProps> = ({
  editingLesson,
  initialResourceType,
  initialSilsilaId,
  initialCategory,
  initialTeacherName,
  initialPartNumber,
  existingSilsilas,
  existingTeachers,
  onClose,
  onSubmit,
}) => {
  const { t, language } = useLanguage();

  const [telegramUrl, setTelegramUrl] = useState(editingLesson?.telegramUrl ?? '');
  const [title, setTitle] = useState(editingLesson?.title ?? '');
  const [teacherName, setTeacherName] = useState(
    editingLesson?.teacherName ?? initialTeacherName ?? ''
  );
  const [category, setCategory] = useState<TelegramLessonCategory>(
    editingLesson?.category ?? initialCategory ?? 'aqeedah'
  );
  const [lessonLanguage, setLessonLanguage] = useState<SupportedLanguage>(
    editingLesson?.language ?? language
  );
  const [resourceType, setResourceType] = useState<TelegramLessonResourceType>(
    editingLesson?.resourceType ?? initialResourceType ?? 'telegram_post'
  );
  const [silsilaId, setSilsilaId] = useState(
    editingLesson?.silsilaId ?? initialSilsilaId ?? ''
  );
  const [partNumberText, setPartNumberText] = useState(
    editingLesson?.partNumber
      ? String(editingLesson.partNumber)
      : initialPartNumber
      ? String(initialPartNumber)
      : ''
  );
  const [description, setDescription] = useState(editingLesson?.description ?? '');
  const [mediaUrl, setMediaUrl] = useState(editingLesson?.mediaUrl ?? '');
  const [pickedAudioPath, setPickedAudioPath] = useState<string | undefined>(
    editingLesson?.localAudioRelativePath
  );
  const [pickedPdfPath, setPickedPdfPath] = useState<string | undefined>(
    editingLesson?.localPdfRelativePath
  );
  const [pickedFilename, setPickedFilename] = useState<string | undefined>(
    editingLesson?.localFilename
  );
  const [pickedSizeBytes, setPickedSizeBytes] = useState<number | undefined>(
    editingLesson?.fileSizeBytes
  );
  const [isPickingFile, setIsPickingFile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const urlCheck = telegramUrl.trim() ? validateTelegramUrl(telegramUrl) : null;
  const isOfficialChannel =
    urlCheck && urlCheck.isValid ? isOfficialChannelTelegramUrl(telegramUrl) : true;

  const resourceTypeOptions: {
    key: TelegramLessonResourceType;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { key: 'telegram_post', label: t('resourceTelegramPost'), icon: 'paper-plane-outline' },
    { key: 'audio', label: t('resourceAudio'), icon: 'headset-outline' },
    { key: 'pdf', label: t('resourcePdf'), icon: 'document-text-outline' },
    { key: 'book', label: t('kitabPdfBtn'), icon: 'library-outline' },
    { key: 'other', label: t('resourceOther'), icon: 'folder-outline' },
  ];

  const categoryOptions: { key: TelegramLessonCategory; label: string }[] = [
    ...SAMPLE_CATEGORIES.map((cat) => ({
      key: cat.key as TelegramLessonCategory,
      label:
        language === 'ar'
          ? cat.titleAr
          : language === 'am'
          ? cat.titleAm
          : cat.titleEn,
    })),
    { key: 'other', label: t('categoryOther') },
  ];

  const handlePickDeviceFile = async () => {
    setFormError(null);
    setIsPickingFile(true);
    try {
      const targetId = editingLesson?.id || `import_${Date.now()}`;
      const pickKind =
        resourceType === 'audio'
          ? 'audio'
          : resourceType === 'book'
          ? 'book'
          : resourceType === 'pdf'
          ? 'pdf'
          : 'other';

      const picked = await localMediaStorage.pickAndCopyAuthorizedFile(
        pickKind,
        targetId
      );
      if (picked.canceled) return;
      if (!picked.success || !picked.relativePath) {
        setFormError(picked.error || 'Could not import selected file.');
        return;
      }

      if (pickKind === 'audio') {
        setPickedAudioPath(picked.relativePath);
        setPickedPdfPath(undefined);
      } else {
        setPickedPdfPath(picked.relativePath);
        setPickedAudioPath(undefined);
      }
      setPickedFilename(picked.originalName || picked.relativePath.split('/').pop());
      setPickedSizeBytes(picked.sizeBytes);

      if (!title.trim() && picked.originalName) {
        setTitle(picked.originalName.replace(/\.[^/.]+$/, ''));
      }
    } finally {
      setIsPickingFile(false);
    }
  };

  const handleSave = async () => {
    setFormError(null);

    const urlValidation = validateTelegramUrl(telegramUrl);
    if (!urlValidation.isValid) {
      setFormError(urlValidation.errorMessage || 'Please enter a valid Telegram URL.');
      return;
    }
    if (!isOfficialChannelTelegramUrl(telegramUrl)) {
      setFormError('Only links from https://t.me/UstazAbuzarhassenAbutolha are allowed.');
      return;
    }

    if (!title.trim()) {
      setFormError('Lesson title is required.');
      return;
    }

    const mediaValidation = validateDownloadMediaUrl(mediaUrl);
    if (!mediaValidation.isValid) {
      setFormError(mediaValidation.errorMessage || 'Invalid direct download URL.');
      return;
    }

    const parsedPart = partNumberText.trim()
      ? parseInt(partNumberText.trim(), 10)
      : undefined;

    setIsSubmitting(true);
    try {
      await onSubmit(
        {
          telegramUrl: urlValidation.originalUrl,
          title: title.trim(),
          teacherName: teacherName.trim(),
          attribution:
            editingLesson?.attribution ||
            (teacherName.trim()
              ? `${teacherName.trim()} • ${OFFICIAL_TELEGRAM_URL}`
              : `Source: ${OFFICIAL_TELEGRAM_URL}`),
          category,
          language: lessonLanguage,
          description: description.trim(),
          resourceType,
          silsilaId: silsilaId.trim() || undefined,
          partNumber:
            parsedPart && !Number.isNaN(parsedPart) && parsedPart > 0
              ? parsedPart
              : undefined,
          mediaUrl: mediaValidation.cleanUrl,
          localAudioRelativePath: pickedAudioPath,
          localPdfRelativePath: pickedPdfPath,
          localFilename: pickedFilename,
          fileSizeBytes: pickedSizeBytes,
        },
        editingLesson?.id
      );
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Could not save lesson.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={t('cancelBtn')}
          >
            <Ionicons name="close" size={22} color={Palette.darkText} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {editingLesson ? t('editTelegramLesson') : t('addTelegramLesson')}
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity onPress={openOfficialTelegram} style={styles.channelShortcutCard}>
            <Ionicons name="paper-plane" size={16} color="#0284C7" />
            <Text style={styles.channelShortcutText}>{t('openChannelShortcut')}</Text>
            <Ionicons name="open-outline" size={15} color="#0284C7" />
          </TouchableOpacity>

          {formError && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={18} color="#DC2626" />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          )}

          {/* Telegram URL */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('telegramUrlLabel')}</Text>
            <TextInput
              style={[
                styles.input,
                ((urlCheck && !urlCheck.isValid) || !isOfficialChannel) &&
                  styles.inputInvalid,
              ]}
              value={telegramUrl}
              onChangeText={(text) => {
                setTelegramUrl(text);
                if (formError) setFormError(null);
              }}
              placeholder={t('telegramUrlPlaceholder')}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel={t('telegramUrlLabel')}
            />
            {urlCheck && !urlCheck.isValid ? (
              <Text style={styles.fieldErrorText}>{urlCheck.errorMessage}</Text>
            ) : !isOfficialChannel ? (
              <Text style={styles.fieldErrorText}>
                Only links from https://t.me/UstazAbuzarhassenAbutolha are allowed.
              </Text>
            ) : (
              <Text style={styles.helperText}>{t('telegramUrlHelper')}</Text>
            )}
          </View>

          {/* Title */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('lessonTitleLabel')}</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (formError) setFormError(null);
              }}
              placeholder={t('lessonTitlePlaceholder')}
              placeholderTextColor="#9CA3AF"
              accessibilityLabel={t('lessonTitleLabel')}
            />
          </View>

          {/* Teacher / Ustaz */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('teacherOptionalLabel')}</Text>
            <TextInput
              style={styles.input}
              value={teacherName}
              onChangeText={setTeacherName}
              placeholder={t('teacherPlaceholder')}
              placeholderTextColor="#9CA3AF"
              accessibilityLabel={t('teacherOptionalLabel')}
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

          {/* Resource Type Selector */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('resourceTypeLabel')}</Text>
            <View style={styles.chipWrap}>
              {resourceTypeOptions.map((opt) => {
                const selected = resourceType === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    onPress={() => setResourceType(opt.key)}
                    style={[styles.chip, selected && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={15}
                      color={selected ? Palette.white : Palette.forestGreen}
                    />
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Path A Manual Import: Copy Audio/PDF from Device */}
          {!editingLesson && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t('pickDeviceFileBtn')}</Text>
              <Button
                title={t('pickDeviceFileBtn')}
                icon="folder-open-outline"
                variant="outline"
                loading={isPickingFile}
                onPress={handlePickDeviceFile}
              />
              {(pickedAudioPath || pickedPdfPath) && (
                <View style={styles.pickedBox}>
                  <Ionicons name="checkmark-circle" size={16} color={Palette.forestGreen} />
                  <Text style={styles.pickedText} numberOfLines={2}>
                    {t('pickedFileReady')}: {pickedAudioPath || pickedPdfPath} (
                    {pickedSizeBytes
                      ? `${(pickedSizeBytes / (1024 * 1024)).toFixed(2)} MB`
                      : 'verified'}
                    )
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Language Selector */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('languageSection')}</Text>
            <View style={styles.chipWrap}>
              {(
                [
                  { key: 'am', label: 'አማርኛ' },
                  { key: 'ar', label: 'العربية' },
                  { key: 'en', label: 'English' },
                ] as { key: SupportedLanguage; label: string }[]
              ).map((langOpt) => {
                const selected = lessonLanguage === langOpt.key;
                return (
                  <TouchableOpacity
                    key={langOpt.key}
                    onPress={() => setLessonLanguage(langOpt.key)}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {langOpt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Category Selector (10 categories) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('categoryLabel')}</Text>
            <View style={styles.chipWrap}>
              {categoryOptions.map((cat) => {
                const selected = category === cat.key;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    onPress={() => setCategory(cat.key)}
                    style={[styles.chip, selected && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Optional Silsila & Part Number */}
          {existingSilsilas.length > 0 && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t('silsilasTab')}</Text>
              <View style={styles.quickChipWrap}>
                {existingSilsilas.map((s) => {
                  const selected = silsilaId === s.id;
                  const sTitle =
                    language === 'ar'
                      ? s.titleAr
                      : language === 'am'
                      ? s.titleAm
                      : s.titleEn;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => {
                        if (selected) {
                          setSilsilaId('');
                        } else {
                          setSilsilaId(s.id);
                          if (!teacherName.trim() && s.teacherName) {
                            setTeacherName(s.teacherName);
                          }
                          setCategory(s.categoryKey);
                        }
                      }}
                      style={[styles.quickChip, selected && styles.quickChipActive]}
                    >
                      <Text
                        style={[
                          styles.quickChipText,
                          selected && styles.quickChipTextActive,
                        ]}
                      >
                        {sTitle}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.rowTwoCol}>
            <View style={[styles.fieldGroup, styles.colWide]}>
              <Text style={styles.label}>{t('silsilasTab')} (Optional)</Text>
              <TextInput
                style={styles.input}
                value={silsilaId}
                onChangeText={setSilsilaId}
                placeholder="e.g., Kitab At-Tawheed"
                placeholderTextColor="#9CA3AF"
              />
            </View>
            <View style={[styles.fieldGroup, styles.colNarrow]}>
              <Text style={styles.label}>Part #</Text>
              <TextInput
                style={styles.input}
                value={partNumberText}
                onChangeText={setPartNumberText}
                placeholder="1"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
              />
            </View>
          </View>

          {/* Description / Matn */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('descriptionOptionalLabel')}</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={description}
              onChangeText={setDescription}
              placeholder={t('descriptionPlaceholder')}
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              accessibilityLabel={t('descriptionOptionalLabel')}
            />
          </View>

          {/* Optional Direct Download Media URL */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('directMediaUrlLabel')}</Text>
            <TextInput
              style={styles.input}
              value={mediaUrl}
              onChangeText={(text) => {
                setMediaUrl(text);
                if (formError) setFormError(null);
              }}
              placeholder={t('directMediaUrlPlaceholder')}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel={t('directMediaUrlLabel')}
            />
            <Text style={styles.helperText}>{t('directMediaUrlHelper')}</Text>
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
            title={editingLesson ? t('updateLessonBtn') : t('saveLessonBtn')}
            onPress={handleSave}
            variant="primary"
            loading={isSubmitting}
            style={styles.footerBtn}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export const TelegramLessonModal: React.FC<TelegramLessonModalProps> = ({
  visible,
  editingLesson,
  initialResourceType,
  initialSilsilaId,
  initialCategory,
  initialTeacherName,
  initialPartNumber,
  existingSilsilas = [],
  existingTeachers = [],
  onClose,
  onSubmit,
}) => {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? (
        <TelegramLessonFormBody
          key={
            editingLesson?.id ??
            `new_${initialSilsilaId ?? ''}_${initialResourceType ?? ''}_${initialPartNumber ?? ''}`
          }
          editingLesson={editingLesson}
          initialResourceType={initialResourceType}
          initialSilsilaId={initialSilsilaId}
          initialCategory={initialCategory}
          initialTeacherName={initialTeacherName}
          initialPartNumber={initialPartNumber}
          existingSilsilas={existingSilsilas}
          existingTeachers={existingTeachers}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      ) : null}
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Palette.warmCream,
  },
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
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: Palette.creamMuted,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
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
  colWide: {
    flex: 3,
  },
  colNarrow: {
    flex: 1,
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
    paddingVertical: Spacing.md,
    fontSize: Typography.fontSizes.base,
    color: Palette.darkText,
    minHeight: 46,
  },
  inputInvalid: {
    borderColor: '#DC2626',
  },
  multilineInput: {
    minHeight: 88,
  },
  helperText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: Spacing.xs,
    lineHeight: 16,
  },
  fieldErrorText: {
    fontSize: Typography.fontSizes.xs,
    color: '#DC2626',
    marginTop: Spacing.xs,
    fontWeight: Typography.fontWeights.medium,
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
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    minHeight: 40,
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
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    fontWeight: Typography.fontWeights.medium,
  },
  chipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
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
});
