import React, { useEffect, useState } from 'react';
import { X, Link as LinkIcon, Film, Type, Loader2, Bell } from 'lucide-react';
import { motion } from 'framer-motion';
import { Video, CATEGORIES, Category } from '../types';
import { TranslationSet } from '../constants';
import { extractYoutubeId, getYoutubeThumbnail } from '../utils/youtube';

interface AddVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    video: Omit<Video, 'id' | 'createdAt' | 'views'>,
    options?: { sendPush: boolean }
  ) => Promise<void>;
  initialVideo?: Video | null;
  translations: TranslationSet;
}

export const AddVideoModal: React.FC<AddVideoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialVideo = null,
  translations: t,
}) => {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Sermons');
  const [sendPush, setSendPush] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isEditMode = Boolean(initialVideo);

  useEffect(() => {
    if (!isOpen) return;
    if (initialVideo) {
      setUrl(`https://www.youtube.com/watch?v=${initialVideo.youtubeId}`);
      setTitle(initialVideo.title);
      setDescription(initialVideo.description || '');
      const validCat = CATEGORIES.find((c) => c === initialVideo.category && c !== 'All');
      setCategory(validCat ?? 'Sermons');
      setSendPush(false);
    } else {
      setUrl('');
      setTitle('');
      setDescription('');
      setCategory('Sermons');
      setSendPush(true);
    }
    setErrorMsg(null);
  }, [isOpen, initialVideo]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const youtubeId = extractYoutubeId(url);
    if (!youtubeId) {
      setErrorMsg(t.invalidYoutubeUrl);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(
        {
          youtubeId,
          title: title.trim() || 'New Video',
          description: description.trim() || '',
          category,
          thumbnail: getYoutubeThumbnail(youtubeId, 'maxresdefault'),
        },
        { sendPush: isEditMode ? false : sendPush }
      );
      setUrl('');
      setTitle('');
      setDescription('');
      setCategory('Sermons');
      setSendPush(true);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.failedToSave);
    } finally {
      setIsSaving(false);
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
          if (!isSaving) onClose();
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
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
            {isEditMode ? t.editVideo : t.addNewContent}
          </h2>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label={t.close}
            className="text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-2">
              <LinkIcon size={14} /> {t.youtubeUrl}
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or /shorts/..."
              className="w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-2">
              <Type size={14} /> {t.title}
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.videoTitlePlaceholder}
              className="w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-2">
              <Film size={14} /> {t.category}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-all ${
                    category === cat
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  {t.categories[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              {t.description}
            </label>
            <textarea
              value={description}
              maxLength={1000}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.descriptionPlaceholder}
              className="w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all h-24 resize-none"
            />
          </div>

          {!isEditMode && (
            <label className="flex items-center gap-3 p-3 rounded-xl bg-zinc-100/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sendPush}
                onChange={(e) => setSendPush(e.target.checked)}
                className="w-4 h-4 rounded border-zinc-300 dark:border-zinc-700 text-indigo-600 focus:ring-indigo-500"
              />
              <Bell size={16} className="text-indigo-500 shrink-0" />
              <span className="text-sm text-zinc-700 dark:text-zinc-300">
                {t.notifySubscribersOnAdd}
              </span>
            </label>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="pt-2">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={isSaving}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  {t.saving}
                </>
              ) : isEditMode ? (
                t.saveChanges
              ) : (
                t.addToLibrary
              )}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
