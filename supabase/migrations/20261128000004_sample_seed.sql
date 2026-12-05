-- ==============================================================================
-- DURUS — NOOR AL-HUDA (دروس — نور الهدى)
-- Migration 004: Seed Authentic Categories, Teachers, and Initial Lessons
-- ==============================================================================

-- 1. SEED CATEGORIES
INSERT INTO public.categories (id, key, icon, title_en, title_ar, title_am, description_en, description_ar, description_am, display_order)
VALUES
  ('c1000000-0000-0000-0000-000000000001', 'aqeedah', 'shield-checkmark', 'Aqeedah', 'العقيدة', 'አቂዳ', 'Sound Islamic creed and foundations of faith according to the Quran and Sunnah.', 'أصول الإيمان والعقيدة الإسلامية الصافية على منهج أهل السنة والجماعة.', 'ትክክለኛው የእስልምና የእምነት መሰረትና የአቂዳ ትምህርት በቁርአንና በሱና መሰረት።', 1),
  ('c1000000-0000-0000-0000-000000000002', 'tawheed', 'infinite', 'Tawheed', 'التوحيد', 'ተውሂድ', 'The oneness of Allah in His Lordship, Worship, and Names & Attributes.', 'إفراد الله بالربوبية والألوهية والأسماء والصفات.', 'የአላህ ብቸኝነትና የአምልኮ አንድነት ትምህርት።', 2),
  ('c1000000-0000-0000-0000-000000000003', 'fiqh', 'book', 'Fiqh', 'الفقه', 'ፊቅህ', 'Practical jurisprudence: prayer, purification, fasting, zakah, and transactions.', 'الأحكام الشرعية العملية من صلاة وطهارة وصيام وزكاة ومعاملات.', 'ተግባራዊ የእስልምና የህግጋትና የአምልኮ አፈፃፀም ትምህርት (ሶላት፣ ጦሃራ፣ ጾም...)።', 3),
  ('c1000000-0000-0000-0000-000000000004', 'hadith', 'chatbubbles', 'Hadith', 'الحديث', 'ሀዲስ', 'Prophetic traditions, explanations of Sahih collections, and forty Nawawi.', 'شروح الأحاديث النبوية الصحيحة والأربعين النووية.', 'የነብዩ (ሰ.ዐ.ወ) ንግግሮች፣ ተግባሮችና የተረጋገጡ ሀዲሶች ማብራሪያ።', 4),
  ('c1000000-0000-0000-0000-000000000005', 'tafsir', 'open', 'Tafsir', 'التفسير', 'ተፍሲር', 'Exegesis and profound meanings of the Noble Quranic verses.', 'تفسير وبيان معاني آيات القرآن الكريم وتدبرها.', 'የተከበረው የቁርአን አንቀጾች ትርጓሜና ሰፊ ማብራሪያ።', 5),
  ('c1000000-0000-0000-0000-000000000006', 'seerah', 'compass', 'Seerah', 'السيرة النبوية', 'ሲራ', 'The noble life, character, and battles of Prophet Muhammad (ﷺ).', 'سيرة النبي المصطفى ﷺ وأخلاقه وغزواته العطرة.', 'የነቢዩ ሙሐመድ (ሰ.ዐ.ወ) ታሪክ፣ ህይወትና መልካም ስነ-ምግባር።', 6),
  ('c1000000-0000-0000-0000-000000000007', 'manners', 'heart', 'Islamic Manners', 'الآداب الإسلامية', 'ስነ-ምግባር', 'Etiquettes, character development, and heart-softening traditions.', 'آداب المسلم وتزكية النفس ومكارم الأخلاق.', 'የሙስሊሙ ስነ-ምግባር፣ የልብ ንጽህናና ማህበራዊ ስነ-ስርዓቶች።', 7)
ON CONFLICT (key) DO UPDATE SET
  title_en = EXCLUDED.title_en,
  title_ar = EXCLUDED.title_ar,
  title_am = EXCLUDED.title_am,
  description_en = EXCLUDED.description_en,
  description_ar = EXCLUDED.description_ar,
  description_am = EXCLUDED.description_am;

-- 2. SEED TEACHERS
INSERT INTO public.teachers (id, name_en, name_ar, name_am, role_en, role_ar, role_am, bio_en, bio_ar, bio_am)
VALUES
  (
    't1000000-0000-0000-0000-000000000001',
    'Abu Juweyriya',
    'أبو جويرية',
    'አቡ ጁወይሪያ',
    'Teacher & Lecturer at Noor Al-Huda',
    'أستاذ ومحاضر بمنصة نور الهدى',
    'በኑር አል-ሁዳ መምህርና ተርጓሚ',
    'Dedicated educator delivering systematic lessons in Aqeedah, Fiqh, and Hadith across multiple languages.',
    'مربٍ وأستاذ يقدم دروساً منهجية في العقيدة والفقه والحديث بلغات متعددة.',
    'በተለያዩ ቋንቋዎች አቂዳ፣ ፊቅህና ሀዲስን በስርአት የሚያስተምሩ መምህር።'
  ),
  (
    't1000000-0000-0000-0000-000000000002',
    'Sheikh Abdullah Al-Areefe',
    'الشيخ عبد الله العريفي',
    'ሼይኽ አብደላህ አል-አሪፊ',
    'Senior Scholar of Tafsir & Usul',
    'عالم التفسير والأصول',
    'የተፍሲርና የኡሱል ምሁር',
    'Senior scholar specializing in deep Quranic exegesis and principles of jurisprudence.',
    'عالم جليل متخصص في تفسير كتاب الله وأصول الفقه.',
    'በቁርአን ተፍሲርና በፊቅህ መርሆዎች ላይ ያተኮሩ ታዋቂ ምሁር።'
  )
ON CONFLICT (id) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_ar = EXCLUDED.name_ar,
  name_am = EXCLUDED.name_am;

-- 3. SEED INITIAL PUBLISHED LESSONS
INSERT INTO public.lessons (
  id,
  title_en,
  title_ar,
  title_am,
  description_en,
  description_ar,
  description_am,
  category_id,
  teacher_id,
  language,
  original_language,
  duration_seconds,
  telegram_post_url,
  publication_status,
  publication_date,
  is_featured
)
VALUES
  (
    'l1000000-0000-0000-0000-000000000001',
    'Foundations of Islamic Aqeedah — Lesson 01',
    'أصول العقيدة الإسلامية — الدرس الأول',
    'የእስልምና አቂዳ መሰረቶች — ክፍል ፩',
    'A comprehensive introduction to the three fundamental principles every Muslim must know: Knowing Allah, Knowing Islam, and Knowing Prophet Muhammad (ﷺ).',
    'مقدمة جامعة في الأصول الثلاثة الواجب معرفتها: معرفة الله، ومعرفة دين الإسلام بالأدلة، ومعرفة نبيه محمد ﷺ.',
    'እያንዳንዱ ሙስሊም ማወቅ ያለበት ሶስቱ ወሳኝ መርሆዎች፡ አላህን ማወቅ፣ እስልምናን በመረጃ ማወቅ እና ነብዩን (ሰ.ዐ.ወ) ማወቅ።',
    'c1000000-0000-0000-0000-000000000001',
    't1000000-0000-0000-0000-000000000001',
    'ar',
    'ar',
    2100, -- 35 mins
    'https://t.me/UstazAbuzarhassenAbutolha',
    'published',
    now() - interval '2 days',
    true
  ),
  (
    'l1000000-0000-0000-0000-000000000002',
    'The Reality of Tawheed and Its Categories',
    'حقيقة التوحيد وأقسامه الثلاثة',
    'የተውሂድ ምንነትና ሶስቱ ክፍሎቹ',
    'Detailed study of Tawheed ar-Rububiyyah, Tawheed al-Uluhiyyah, and Tawheed al-Asma was-Sifat with textual proofs from the Quran.',
    'دراسة تفصيلية لتوحيد الربوبية وتوحيد الألوهية وتوحيد الأسماء والصفات مع الأدلة القرآنية.',
    'የተውሂድ ሶስቱ ክፍሎች፡ ተውሂድ አር-ሩቡቢያ፣ ተውሂድ አል-ኡሉሂያ እና ተውሂድ አል-አስማእ ወሲፋት ሰፊ ማብራሪያ።',
    'c1000000-0000-0000-0000-000000000002',
    't1000000-0000-0000-0000-000000000001',
    'ar',
    'ar',
    2520, -- 42 mins
    'https://t.me/UstazAbuzarhassenAbutolha',
    'published',
    now() - interval '1 day',
    true
  ),
  (
    'l1000000-0000-0000-0000-000000000003',
    'Fiqh of Purification & Salah — Part 1',
    'فقه الطهارة والصلاة — الجزء الأول',
    'የጦሃራና የሶላት ፊቅህ — ክፍል ፩',
    'Step-by-step guidance on valid purification, wudu according to the Sunnah, nullifiers of wudu, and preparation for prayer.',
    'بيان عملي لأحكام الطهارة وشروط الوضوء ونواقضه على هدي النبي المصطفى ﷺ.',
    'ትክክለኛው የውዱእ አደራረግ፣ የውዱእ ማፍረሻዎችና ለሶላት ዝግጅት በነብዩ (ሰ.ዐ.ወ) ፈለግ መሰረት።',
    'c1000000-0000-0000-0000-000000000003',
    't1000000-0000-0000-0000-000000000002',
    'ar',
    'ar',
    1800, -- 30 mins
    'https://t.me/UstazAbuzarhassenAbutolha',
    'published',
    now() - interval '3 hours',
    false
  )
ON CONFLICT (id) DO UPDATE SET
  title_en = EXCLUDED.title_en,
  title_ar = EXCLUDED.title_ar,
  title_am = EXCLUDED.title_am;

-- 4. SEED LESSON MEDIA
INSERT INTO public.lesson_media (
  id,
  lesson_id,
  media_type,
  storage_path,
  filename,
  mime_type,
  file_size,
  duration_seconds,
  page_count
)
VALUES
  (
    'm1000000-0000-0000-0000-000000000001',
    'l1000000-0000-0000-0000-000000000001',
    'audio',
    'audio/aqeedah_lesson_01.mp3',
    'aqeedah_lesson_01.mp3',
    'audio/mpeg',
    25165824, -- ~24 MB
    2100,
    null
  ),
  (
    'm1000000-0000-0000-0000-000000000002',
    'l1000000-0000-0000-0000-000000000001',
    'pdf',
    'pdfs/aqeedah_lesson_01_notes.pdf',
    'aqeedah_lesson_01_notes.pdf',
    'application/pdf',
    3145728, -- ~3 MB
    null,
    18
  ),
  (
    'm1000000-0000-0000-0000-000000000003',
    'l1000000-0000-0000-0000-000000000002',
    'audio',
    'audio/tawheed_lesson_01.mp3',
    'tawheed_lesson_01.mp3',
    'audio/mpeg',
    30408704, -- ~29 MB
    2520,
    null
  ),
  (
    'm1000000-0000-0000-0000-000000000004',
    'l1000000-0000-0000-0000-000000000002',
    'pdf',
    'pdfs/tawheed_lesson_01_text.pdf',
    'tawheed_lesson_01_text.pdf',
    'application/pdf',
    4194304, -- ~4 MB
    null,
    24
  )
ON CONFLICT (id) DO NOTHING;
