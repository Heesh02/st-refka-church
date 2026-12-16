import { TranslationSet } from '../constants';
import { Language, VideoCategory } from '../types';

export const getCategoryLabel = (
  slug: string,
  language: Language,
  categories: VideoCategory[] | undefined,
  t: TranslationSet
): string => {
  if (slug === 'All') {
    return t.categories.All;
  }

  const matched = categories?.find((cat) => cat.slug === slug);
  if (matched) {
    return language === 'ar' ? matched.nameAr : matched.nameEn;
  }

  return t.categories[slug as keyof typeof t.categories] ?? slug;
};

export type CategoryValidationError = 'required' | 'reserved' | 'duplicate';

export type CategoryValidationResult =
  | {
      ok: true;
      slug: string;
      nameAr: string;
      nameEn: string;
    }
  | {
      ok: false;
      error: CategoryValidationError;
    };

export const validateNewCategoryInput = (
  { nameAr, nameEn }: { nameAr: string; nameEn?: string },
  existing: VideoCategory[]
): CategoryValidationResult => {
  const trimmedAr = nameAr.trim();
  const trimmedEn = (nameEn ?? '').trim();

  if (!trimmedAr) {
    return { ok: false, error: 'required' };
  }

  const finalEn = trimmedEn || trimmedAr;
  const slug = trimmedEn || trimmedAr;

  const reserved = new Set(['all', 'الكل']);
  if (
    reserved.has(slug.toLowerCase()) ||
    reserved.has(trimmedAr.toLowerCase()) ||
    reserved.has(finalEn.toLowerCase())
  ) {
    return { ok: false, error: 'reserved' };
  }

  const normalizedSlug = slug.toLowerCase();
  const normalizedAr = trimmedAr.toLowerCase();
  const normalizedEn = finalEn.toLowerCase();

  const isDuplicate = existing.some(
    (cat) =>
      cat.slug.toLowerCase() === normalizedSlug ||
      cat.nameAr.toLowerCase() === normalizedAr ||
      cat.nameEn.toLowerCase() === normalizedEn
  );

  if (isDuplicate) {
    return { ok: false, error: 'duplicate' };
  }

  return {
    ok: true,
    slug,
    nameAr: trimmedAr,
    nameEn: finalEn,
  };
};
