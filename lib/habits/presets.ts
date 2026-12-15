import type { Locale, Weekday } from './types'

/**
 * Presets are application constants, not user data (SPECS §6.2, §10.2).
 * Slugs are permanent: a habit stores the slug it came from.
 *
 * DRAFT: the Arabic wording below has not been reviewed by a native speaker.
 * SPECS §17 asks for review before shipping — the terminology is religious.
 * `أذكار الصباح` is taken from the spec; everything else is a first draft.
 */
export type Preset = {
  slug: string
  titleEn: string
  titleAr: string
  descriptionEn?: string
  descriptionAr?: string
  daysOfWeek: Weekday[]
}

export const PRESETS: readonly Preset[] = [
  {
    slug: 'quran',
    titleEn: 'Read Qur’an',
    titleAr: 'قراءة القرآن',
    descriptionEn: 'A little each day',
    descriptionAr: 'ورد يومي',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    slug: 'adhkar-morning',
    titleEn: 'Morning Adhkar',
    titleAr: 'أذكار الصباح',
    descriptionEn: 'Start the day with remembrance',
    descriptionAr: 'ابدأ يومك بالذكر',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    slug: 'adhkar-evening',
    titleEn: 'Evening Adhkar',
    titleAr: 'أذكار المساء',
    descriptionEn: 'End the day with remembrance',
    descriptionAr: 'اختم يومك بالذكر',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    slug: 'kahf',
    titleEn: 'Read Surah Al-Kahf',
    titleAr: 'قراءة سورة الكهف',
    descriptionEn: 'A weekly habit for Friday',
    descriptionAr: 'عادة أسبوعية ليوم الجمعة',
    daysOfWeek: [5],
  },
  {
    slug: 'fast-mon-thu',
    titleEn: 'Fast Monday & Thursday',
    titleAr: 'صيام الاثنين والخميس',
    descriptionEn: 'A weekly voluntary fast',
    descriptionAr: 'صيام تطوّع أسبوعي',
    daysOfWeek: [1, 4],
  },
]

export function presetTitle(preset: Preset, locale: Locale): string {
  return locale === 'ar' ? preset.titleAr : preset.titleEn
}

export function presetDescription(preset: Preset, locale: Locale): string | undefined {
  return locale === 'ar' ? preset.descriptionAr : preset.descriptionEn
}

export function getPreset(slug: string): Preset | undefined {
  return PRESETS.find((p) => p.slug === slug)
}
