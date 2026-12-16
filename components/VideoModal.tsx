import React, { useEffect, useRef } from 'react';
import { X, ExternalLink, Heart, Bookmark, MessageCircle, Share2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Language, Video, VideoCategory } from '../types';
import { TranslationSet } from '../constants';
import { getCategoryLabel } from '../utils/categories';

interface VideoModalProps {
  video: Video | null;
  onClose: () => void;
  t: TranslationSet;
  language: Language;
  categories?: VideoCategory[];
  isFavorite?: boolean;
  onLike?: (videoId: string, isLiked: boolean) => void;
  onToggleFavorite?: (videoId: string) => void;
  onComment?: (video: Video) => void;
  onCopyLink?: (video: Video) => void;
}

export const VideoModal: React.FC<VideoModalProps> = ({
  video,
  onClose,
  t,
  language,
  categories,
  isFavorite = false,
  onLike,
  onToggleFavorite,
  onComment,
  onCopyLink,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    if (video) document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = 'unset';
    };
  }, [video, onClose]);

  if (!video) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const embedUrl = `https://www.youtube.com/embed/${video.youtubeId}?autoplay=1&origin=${origin}&rel=0&modestbranding=1`;
  const categoryLabel = getCategoryLabel(video.category, language, categories, t);
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="absolute inset-0 bg-black/90 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        ref={modalRef}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: 'spring', duration: 0.5, bounce: 0.3 }}
        className="relative w-full max-w-5xl bg-zinc-900 rounded-2xl shadow-2xl shadow-black overflow-hidden border border-zinc-800 flex flex-col max-h-[90vh] z-10"
      >
        <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900">
          <h3 className="text-lg font-semibold text-white truncate pe-4">
            {video.title}
          </h3>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 text-zinc-400 hover:text-indigo-400 hover:bg-zinc-800 rounded-lg transition-all"
              title={t.openInYoutube}
              aria-label={t.openInYoutube}
            >
              <ExternalLink size={20} />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
              aria-label={t.close}
            >
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="relative aspect-video bg-black w-full">
          <iframe
            className="absolute inset-0 w-full h-full"
            src={embedUrl}
            title={video.title}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>

        <div className="p-6 overflow-y-auto bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-600 text-white">
                {categoryLabel}
              </span>
              <span className="text-zinc-400 text-sm">
                {video.views.toLocaleString(locale)} {t.views}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {onLike && (
                <button
                  type="button"
                  onClick={() => onLike(video.id, video.isLiked || false)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    video.isLiked
                      ? 'bg-red-500/15 border-red-500/30 text-red-400'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-red-400'
                  }`}
                >
                  <Heart size={15} fill={video.isLiked ? 'currentColor' : 'none'} />
                  <span>{video.likesCount || 0}</span>
                </button>
              )}
              {onComment && (
                <button
                  type="button"
                  onClick={() => onComment(video)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-indigo-400 transition-colors"
                >
                  <MessageCircle size={15} />
                  <span>{video.commentsCount || 0}</span>
                </button>
              )}
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(video.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    isFavorite
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-amber-400'
                  }`}
                  title={isFavorite ? t.removeFromFavorites : t.addToFavorites}
                >
                  <Bookmark size={15} fill={isFavorite ? 'currentColor' : 'none'} />
                </button>
              )}
              {onCopyLink && (
                <button
                  type="button"
                  onClick={() => onCopyLink(video)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-emerald-400 transition-colors"
                  title={t.copyLink}
                >
                  <Share2 size={15} />
                  <span className="hidden sm:inline">{t.copyLink}</span>
                </button>
              )}
            </div>
          </div>
          <p className="text-zinc-300 leading-relaxed whitespace-pre-wrap">
            {video.description}
          </p>
        </div>
      </motion.div>
    </div>
  );
};
