import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { DEFAULT_VIDEO_CATEGORIES, User, VideoCategory } from '../types';
import { validateNewCategoryInput } from '../utils/categories';

interface CategoryRow {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  is_default: boolean;
  sort_order: number;
  created_at: string;
}

const mapCategoryRow = (row: CategoryRow): VideoCategory => ({
  id: row.id,
  slug: row.slug,
  nameAr: row.name_ar,
  nameEn: row.name_en,
  isDefault: Boolean(row.is_default),
  sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 100,
  createdAt: row.created_at,
});

const sortCategories = (list: VideoCategory[]): VideoCategory[] =>
  [...list].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
  });

export const useCategories = (currentUser: User | null) => {
  const [categories, setCategories] = useState<VideoCategory[]>(DEFAULT_VIDEO_CATEGORIES);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!currentUser) {
      setCategories(DEFAULT_VIDEO_CATEGORIES);
      return;
    }

    setIsLoadingCategories(true);
    const { data, error } = await supabase
      .from('video_categories')
      .select('id, slug, name_ar, name_en, is_default, sort_order, created_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error loading video categories:', error);
      setCategories(DEFAULT_VIDEO_CATEGORIES);
      setIsLoadingCategories(false);
      return;
    }

    const mapped = ((data as CategoryRow[] | null) ?? []).map(mapCategoryRow);
    setCategories(mapped.length > 0 ? mapped : DEFAULT_VIDEO_CATEGORIES);
    setIsLoadingCategories(false);
  }, [currentUser]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (!currentUser) return;

    const channel = supabase
      .channel('video_categories_changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'video_categories' },
        (payload) => {
          const newCat = mapCategoryRow(payload.new as CategoryRow);
          setCategories((prev) => {
            if (prev.some((c) => c.id === newCat.id || c.slug === newCat.slug)) return prev;
            return sortCategories([...prev, newCat]);
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'video_categories' },
        (payload) => {
          const updatedCat = mapCategoryRow(payload.new as CategoryRow);
          setCategories((prev) =>
            sortCategories(prev.map((c) => (c.id === updatedCat.id ? updatedCat : c)))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'video_categories' },
        (payload) => {
          const deleted = payload.old as { id?: string } | null;
          if (!deleted?.id) return;
          setCategories((prev) => prev.filter((c) => c.id !== deleted.id));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUser]);

  const addCategory = async (input: { nameAr: string; nameEn?: string }): Promise<VideoCategory> => {
    const validation = validateNewCategoryInput(input, categories);
    if (!validation.ok) {
      const codeMap = {
        required: 'CATEGORY_NAME_REQUIRED',
        reserved: 'CATEGORY_RESERVED',
        duplicate: 'CATEGORY_DUPLICATE',
      } as const;
      throw new Error(codeMap[validation.error]);
    }

    const { data, error } = await supabase
      .from('video_categories')
      .insert({
        slug: validation.slug,
        name_ar: validation.nameAr,
        name_en: validation.nameEn,
        is_default: false,
        sort_order: 100,
        created_by: currentUser?.id ?? null,
      })
      .select('id, slug, name_ar, name_en, is_default, sort_order, created_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error('CATEGORY_DUPLICATE');
      }
      throw error;
    }

    const created = mapCategoryRow(data as CategoryRow);
    setCategories((prev) => {
      if (prev.some((c) => c.id === created.id || c.slug === created.slug)) return prev;
      return sortCategories([...prev, created]);
    });
    return created;
  };

  const deleteCategory = async (id: string): Promise<void> => {
    const { error } = await supabase.from('video_categories').delete().eq('id', id);
    if (error) throw error;
    setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  return {
    categories,
    isLoadingCategories,
    loadCategories,
    addCategory,
    deleteCategory,
  };
};
