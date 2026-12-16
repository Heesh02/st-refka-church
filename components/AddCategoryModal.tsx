import React, { useEffect, useState } from 'react';
import { Loader2, Tag, Trash2, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { TranslationSet } from '../constants';
import { Language, VideoCategory } from '../types';
import { useToast } from './ToastProvider';

interface AddCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: VideoCategory[];
  onAddCategory: (input: { nameAr: string; nameEn?: string }) => Promise<VideoCategory>;
  onDeleteCategory: (id: string) => Promise<void>;
  translations: TranslationSet;
  language: Language;
}

export const AddCategoryModal: React.FC<AddCategoryModalProps> = ({
  isOpen,
  onClose,
  categories,
  onAddCategory,
  onDeleteCategory,
  translations: t,
  language,
}) => {
  const { showToast } = useToast();
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNameAr('');
    setNameEn('');
    setErrorMsg(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving && !deletingId) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSaving, deletingId, onClose]);

  if (!isOpen) return null;

  const customCategories = categories.filter((c) => !c.isDefault);

  const mapCategoryError = (err: unknown): string => {
    if (err instanceof Error) {
      if (err.message === 'CATEGORY_NAME_REQUIRED') return t.categoryNameRequired;
      if (err.message === 'CATEGORY_RESERVED') return t.categoryReservedName;
      if (err.message === 'CATEGORY_DUPLICATE') return t.categoryAlreadyExists;
      return err.message;
    }
    return t.failedToAddCategory;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onAddCategory({ nameAr, nameEn });
      setNameAr('');
      setNameEn('');
      showToast(t.categoryAdded, 'success');
    } catch (err) {
      setErrorMsg(mapCategoryError(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await onDeleteCategory(id);
      showToast(t.categoryDeleted, 'success');
    } catch {
      showToast(t.failedToDeleteCategory, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-sm"
        onClick={() => {
          if (!isSaving && !deletingId) onClose();
        }}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: 'spring', duration: 0.5 }}
        className="relative w-full max-w-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-6 z-10 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white flex items-center gap-2">
            <Tag size={20} className="text-indigo-500" />
            {t.manageCategories}
          </h2>
          <button
            type="button"
            disabled={isSaving || Boolean(deletingId)}
            onClick={onClose}
            aria-label={t.close}
            className="text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
              {t.categoryNameAr}
            </label>
            <input
              type="text"
              required
              maxLength={80}
              dir="rtl"
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder={t.categoryNameArPlaceholder}
              className="w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
              {t.categoryNameEn} <span className="lowercase text-zinc-400">({t.optional})</span>
            </label>
            <input
              type="text"
              maxLength={80}
              dir="ltr"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder={t.categoryNameEnPlaceholder}
              className="w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isSaving || !nameAr.trim()}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                {t.saving}
              </>
            ) : (
              t.addCategory
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800">
          <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
            {t.customCategories}
          </h3>

          {customCategories.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.noCustomCategories}</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {customCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                      {language === 'ar' ? cat.nameAr : cat.nameEn}
                    </p>
                    {cat.nameAr !== cat.nameEn && (
                      <p className="text-xs text-zinc-500 truncate">
                        {language === 'ar' ? cat.nameEn : cat.nameAr}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(cat.id)}
                    disabled={deletingId === cat.id}
                    aria-label={t.deleteCategory}
                    title={t.deleteCategory}
                    className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50 shrink-0"
                  >
                    {deletingId === cat.id ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
