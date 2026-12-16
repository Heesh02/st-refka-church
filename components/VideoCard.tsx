import React, { useEffect, useRef, useState } from 'react';
import { Play, Eye, Trash2, Heart, MessageCircle, Share2, Bookmark, Pencil } from 'lucide-react';
import { Language, Video, VideoCategory } from '../types';
import { TranslationSet } from '../constants';
import { getCategoryLabel } from '../utils/categories';
import { getYoutubeThumbnail } from '../utils/youtube';
import { useToast } from './ToastProvider';

interface VideoCardProps {
  video: Video;
  onPlay: (video: Video) => void;
  onEdit?: (video: Video) => void;
  onDelete?: (id: string) => void;
  onLike?: (videoId: string, isLiked: boolean) => void;
  onComment?: (video: Video) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (videoId: string) => void;
  t: TranslationSet;
  language: Language;
  categories?: VideoCategory[];
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  onPlay,
  onEdit,
  onDelete,
  onLike,
  onComment,
  isFavorite = false,
  onToggleFavorite,
  t,
  language,
  categories,
}) => {
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [thumbnailSrc, setThumbnailSrc] = useState(
    video.thumbnail || getYoutubeThumbnail(video.youtubeId, 'maxresdefault')
  );
  const shareMenuRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();

  useEffect(() => {
    setThumbnailSrc(video.thumbnail || getYoutubeThumbnail(video.youtubeId, 'maxresdefault'));
  }, [video.thumbnail, video.youtubeId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShowShareMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fallbackToHqThumbnail = () => {
    const hq = getYoutubeThumbnail(video.youtubeId, 'hqdefault');
    if (thumbnailSrc !== hq) {
      setThumbnailSrc(hq);
    }
  };

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    onLike?.(video.id, video.isLiked || false);
  };

  const handleComment = (e: React.MouseEvent) => {
    e.stopPropagation();
    onComment?.(video);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowShareMenu((prev) => !prev);
  };

  const getShareUrl = () => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/video/${video.id}`;
    }
    return `https://www.youtube.com/watch?v=${video.youtubeId}`;
  };

  const shareToWhatsApp = () => {
    const url = getShareUrl();
    const text = `🎬 ${video.title}\n\n${video.description}\n\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    setShowShareMenu(false);
  };

  const shareToFacebook = () => {
    const url = getShareUrl();
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      '_blank',
      'noopener,noreferrer'
    );
    setShowShareMenu(false);
  };

  const shareToTelegram = () => {
    const url = getShareUrl();
    const text = `🎬 ${video.title}`;
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
    setShowShareMenu(false);
  };

  const shareNative = async () => {
    const url = getShareUrl();
    try {
      await navigator.share({
        title: video.title,
        text: video.description,
        url,
      });
    } catch {
      // User cancelled or native share unsupported
    } finally {
      setShowShareMenu(false);
    }
  };

  const copyLink = async () => {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.linkCopied, 'success');
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast(t.linkCopied, 'success');
      } catch {
        showToast(t.copyFailed, 'error');
      }
    } finally {
      setShowShareMenu(false);
    }
  };

  const categoryLabel = getCategoryLabel(video.category, language, categories, t);
  const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';

  return (
    <div className="group bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800/50 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all duration-400 ease-smooth hover:shadow-xl hover:shadow-black/5 dark:hover:shadow-black/40 flex flex-col h-full">
      {/* Thumbnail */}
      <div
        onClick={() => onPlay(video)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(video);
          }
        }}
        aria-label={video.title}
        className="relative aspect-video overflow-hidden rounded-t-2xl bg-zinc-200 dark:bg-zinc-950 cursor-pointer"
      >
        <img
          src={thumbnailSrc}
          alt={video.title}
          onError={fallbackToHqThumbnail}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth <= 120) {
              fallbackToHqThumbnail();
            }
          }}
          className="w-full h-full object-cover opacity-100 dark:opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500 ease-smooth"
        />

        {/* Overlay Play Button (visible on touch/mobile, hover-revealed on md+) */}
        <div className="absolute inset-0 bg-black/25 dark:bg-black/40 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-400 ease-smooth backdrop-blur-[1px] md:backdrop-blur-[2px]">
          <span className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-white/25 dark:bg-white/15 border border-white/40 dark:border-white/25 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition-all duration-300 ease-bounce-sm">
            <Play fill="white" className="text-white translate-x-0.5" size={22} />
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex justify-between items-start gap-2 mb-2">
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/20">
            {categoryLabel}
          </span>
          <div className="flex items-center gap-1">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(video.id);
                }}
                className={`transition-colors p-1 ${
                  isFavorite
                    ? 'text-amber-500 dark:text-amber-400'
                    : 'text-zinc-400 dark:text-zinc-500 hover:text-amber-500 dark:hover:text-amber-400'
                }`}
                title={isFavorite ? t.removeFromFavorites : t.addToFavorites}
                aria-label={isFavorite ? t.removeFromFavorites : t.addToFavorites}
              >
                <Bookmark size={16} fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(video);
                }}
                className="text-zinc-400 dark:text-zinc-500 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors p-1"
                title={t.editVideo}
                aria-label={t.editVideo}
              >
                <Pencil size={15} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(video.id);
                }}
                className="text-zinc-400 dark:text-zinc-500 hover:text-red-500 dark:hover:text-red-400 transition-colors p-1"
                title={t.deleteVideoTitle}
                aria-label={t.deleteVideoTitle}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>

        <h3
          onClick={() => onPlay(video)}
          className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-2 line-clamp-2 leading-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors duration-300 cursor-pointer"
        >
          {video.title}
        </h3>

        <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mb-4 flex-1">
          {video.description}
        </p>

        <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800/50 mt-auto space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-zinc-500 text-xs">
              <Eye size={14} />
              <span>{video.views.toLocaleString(locale)}</span>
            </div>
            <span className="text-xs text-zinc-400 dark:text-zinc-600">
              {new Date(video.createdAt).toLocaleDateString(locale)}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLike}
              className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
                video.isLiked
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400'
              }`}
            >
              <Heart
                size={16}
                fill={video.isLiked ? 'currentColor' : 'none'}
                className={video.isLiked ? 'animate-pulse' : ''}
              />
              <span>{video.likesCount || 0}</span>
            </button>
            <button
              type="button"
              onClick={handleComment}
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              <MessageCircle size={16} />
              <span>{video.commentsCount || 0}</span>
            </button>

            <div className="relative ms-auto" ref={shareMenuRef}>
              <button
                type="button"
                onClick={handleShare}
                title={t.shareVia}
                aria-label={t.shareVia}
                className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-green-600 dark:hover:text-green-400 transition-colors"
              >
                <Share2 size={16} />
              </button>

              {showShareMenu && (
                <div className="absolute bottom-full end-0 mb-2 bg-white dark:bg-zinc-800 rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-700 py-2 min-w-[170px] z-50">
                  <button
                    type="button"
                    onClick={shareToWhatsApp}
                    className="w-full px-4 py-2 text-start text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 flex items-center gap-3"
                  >
                    <span aria-hidden="true">📱</span> WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={shareToFacebook}
                    className="w-full px-4 py-2 text-start text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 flex items-center gap-3"
                  >
                    <span aria-hidden="true">📘</span> Facebook
                  </button>
                  <button
                    type="button"
                    onClick={shareToTelegram}
                    className="w-full px-4 py-2 text-start text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 flex items-center gap-3"
                  >
                    <span aria-hidden="true">✈️</span> Telegram
                  </button>
                  {supportsNativeShare && (
                    <button
                      type="button"
                      onClick={shareNative}
                      className="w-full px-4 py-2 text-start text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 flex items-center gap-3"
                    >
                      <Share2 size={14} /> {t.shareMore}
                    </button>
                  )}
                  <hr className="my-1 border-zinc-200 dark:border-zinc-700" />
                  <button
                    type="button"
                    onClick={copyLink}
                    className="w-full px-4 py-2 text-start text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 flex items-center gap-3"
                  >
                    <span aria-hidden="true">🔗</span> {t.copyLink}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
