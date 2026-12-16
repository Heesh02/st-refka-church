import { beforeEach, describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../constants';
import { DEFAULT_VIDEO_CATEGORIES, VideoCategory } from '../types';
import { getCategoryLabel, validateNewCategoryInput } from '../utils/categories';
import { getStoredLanguage, setStoredLanguage } from '../utils/storage';

describe('getStoredLanguage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to Arabic when localStorage has no language saved', () => {
    expect(getStoredLanguage()).toBe('ar');
  });

  it('respects explicit stored language choices', () => {
    setStoredLanguage('en');
    expect(getStoredLanguage()).toBe('en');

    setStoredLanguage('ar');
    expect(getStoredLanguage()).toBe('ar');
  });
});

describe('validateNewCategoryInput', () => {
  it('accepts Arabic-only input and falls back English/slug to Arabic', () => {
    const res = validateNewCategoryInput({ nameAr: '  ترانيم  ', nameEn: '' }, DEFAULT_VIDEO_CATEGORIES);
    expect(res).toEqual({
      ok: true,
      slug: 'ترانيم',
      nameAr: 'ترانيم',
      nameEn: 'ترانيم',
    });
  });

  it('accepts bilingual Arabic + English input using English as slug', () => {
    const res = validateNewCategoryInput({ nameAr: 'تسبحة', nameEn: 'Tasbeha' }, DEFAULT_VIDEO_CATEGORIES);
    expect(res).toEqual({
      ok: true,
      slug: 'Tasbeha',
      nameAr: 'تسبحة',
      nameEn: 'Tasbeha',
    });
  });

  it('rejects empty Arabic name', () => {
    expect(validateNewCategoryInput({ nameAr: '   ', nameEn: 'Hymns' }, DEFAULT_VIDEO_CATEGORIES)).toEqual({
      ok: false,
      error: 'required',
    });
  });

  it('rejects reserved All / الكل names', () => {
    expect(validateNewCategoryInput({ nameAr: 'الكل' }, DEFAULT_VIDEO_CATEGORIES)).toEqual({
      ok: false,
      error: 'reserved',
    });
    expect(validateNewCategoryInput({ nameAr: 'عام', nameEn: 'all' }, DEFAULT_VIDEO_CATEGORIES)).toEqual({
      ok: false,
      error: 'reserved',
    });
  });

  it('rejects case-insensitive duplicate slugs, Arabic names, and English names', () => {
    expect(validateNewCategoryInput({ nameAr: 'ترانيم', nameEn: 'sermons' }, DEFAULT_VIDEO_CATEGORIES)).toEqual({
      ok: false,
      error: 'duplicate',
    });
    expect(validateNewCategoryInput({ nameAr: 'العظات' }, DEFAULT_VIDEO_CATEGORIES)).toEqual({
      ok: false,
      error: 'duplicate',
    });
  });
});

describe('getCategoryLabel', () => {
  const customCategories: VideoCategory[] = [
    ...DEFAULT_VIDEO_CATEGORIES,
    {
      id: 'c-1',
      slug: 'Hymns',
      nameAr: 'ترانيم',
      nameEn: 'Hymns',
      isDefault: false,
      sortOrder: 100,
      createdAt: '',
    },
  ];

  it('resolves All, built-in, custom, and unknown fallback labels in Arabic and English', () => {
    expect(getCategoryLabel('All', 'ar', customCategories, TRANSLATIONS.ar)).toBe('الكل');
    expect(getCategoryLabel('All', 'en', customCategories, TRANSLATIONS.en)).toBe('All');

    expect(getCategoryLabel('Sermons', 'ar', customCategories, TRANSLATIONS.ar)).toBe('العظات');
    expect(getCategoryLabel('Sermons', 'en', customCategories, TRANSLATIONS.en)).toBe('Sermons');

    expect(getCategoryLabel('Hymns', 'ar', customCategories, TRANSLATIONS.ar)).toBe('ترانيم');
    expect(getCategoryLabel('Hymns', 'en', customCategories, TRANSLATIONS.en)).toBe('Hymns');

    expect(getCategoryLabel('LegacyTag', 'ar', customCategories, TRANSLATIONS.ar)).toBe('LegacyTag');
  });
});
