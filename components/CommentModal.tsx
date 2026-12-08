import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Send, Trash2, Edit2, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Comment, Language } from '../types';
import { TranslationSet } from '../constants';
import { supabase } from '../supabaseClient';
import { useToast } from './ToastProvider';
import { ConfirmModal } from './ConfirmModal';

interface CommentModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string;
  videoTitle: string;
  currentUserId: string;
  isAdmin: boolean;
  translations: TranslationSet;
  language: Language;
}

interface CommentRow {
  id: string;
  video_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export const CommentModal: React.FC<CommentModalProps> = ({
  isOpen,
  onClose,
  videoId,
  videoTitle,
  currentUserId,
  isAdmin,
  translations: t,
  language,
}) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { showToast } = useToast();

  const loadComments = useCallback(async () => {
    setIsFetching(true);
    try {
      const { data, error } = await supabase
        .from('video_comments')
        .select('id, video_id, user_id, content, created_at, updated_at')
        .eq('video_id', videoId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = (data as CommentRow[] | null) ?? [];
      if (rows.length === 0) {
        setComments([]);
        return;
      }

      const userIds = [...new Set(rows.map((item) => item.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds);

      const profileMap = new Map<string, string>();
      (profiles as Array<{ id: string; full_name: string | null }> | null)?.forEach((profile) => {
        if (profile.full_name) {
          profileMap.set(profile.id, profile.full_name);
        }
      });

      const mappedComments: Comment[] = rows.map((item) => ({
        id: item.id,
        userId: item.user_id,
        userName: profileMap.get(item.user_id) || t.anonymousUser,
        videoId: item.video_id,
        content: item.content,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
      }));

      setComments(mappedComments);
    } catch {
      showToast(t.failedToAddComment, 'error');
    } finally {
      setIsFetching(false);
    }
  }, [videoId, showToast, t.anonymousUser, t.failedToAddComment]);

  useEffect(() => {
    if (isOpen) {
      void loadComments();
    }
  }, [isOpen, loadComments]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmDeleteId) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, confirmDeleteId, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('video_comments').insert({
        video_id: videoId,
        user_id: currentUserId,
        content: newComment.trim(),
      });

      if (error) throw error;

      setNewComment('');
      showToast(t.commentAdded, 'success');
      void loadComments();
    } catch (error) {
      const msg = error instanceof Error ? error.message : t.failedToAddComment;
      showToast(`${t.failedToAddComment}: ${msg}`, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDeleteId) return;
    setIsDeleting(true);
    try {
      let query = supabase
        .from('video_comments')
        .delete()
        .eq('id', confirmDeleteId);

      if (!isAdmin) {
        query = query.eq('user_id', currentUserId);
      }

      const { error } = await query;
      if (error) throw error;

      setConfirmDeleteId(null);
      showToast(t.commentDeleted, 'success');
      void loadComments();
    } catch {
      showToast(t.failedToDeleteComment, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleStartEdit = (comment: Comment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editContent.trim()) return;

    try {
      const { error } = await supabase
        .from('video_comments')
        .update({ content: editContent.trim(), updated_at: new Date().toISOString() })
        .eq('id', commentId)
        .eq('user_id', currentUserId);

      if (error) throw error;

      setEditingId(null);
      setEditContent('');
      void loadComments();
    } catch {
      showToast(t.failedToUpdateComment, 'error');
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditContent('');
  };

  if (!isOpen) return null;

  const locale = language === 'ar' ? 'ar-EG' : 'en-US';

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', duration: 0.5 }}
          className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] z-10"
        >
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold text-zinc-900 dark:text-white">{t.comments}</h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-1">
                {videoTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {isFetching ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-indigo-500" size={28} />
              </div>
            ) : comments.length === 0 ? (
              <div className="text-center py-12 text-zinc-500 dark:text-zinc-400">
                <p className="text-sm">{t.noCommentsYet}</p>
              </div>
            ) : (
              <AnimatePresence>
                {comments.map((comment) => {
                  const canEdit = comment.userId === currentUserId;
                  const canDelete = canEdit || isAdmin;
                  return (
                    <motion.div
                      key={comment.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl"
                    >
                      {editingId === comment.id ? (
                        <div className="space-y-2">
                          <textarea
                            ref={textareaRef}
                            value={editContent}
                            maxLength={500}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            rows={3}
                            autoFocus
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSaveEdit(comment.id)}
                              className="px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-500 transition-colors"
                            >
                              {t.save}
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="px-3 py-1.5 bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-white text-sm rounded-lg hover:bg-zinc-300 dark:hover:bg-zinc-600 transition-colors"
                            >
                              {t.cancel}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex-1">
                              <p className="font-semibold text-sm text-zinc-900 dark:text-white">
                                {comment.userName}
                              </p>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                {new Date(comment.createdAt).toLocaleString(locale, {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}
                              </p>
                            </div>
                            {(canEdit || canDelete) && (
                              <div className="flex gap-1">
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(comment)}
                                    className="p-1.5 text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                                    title={t.edit}
                                    aria-label={t.edit}
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(comment.id)}
                                    className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                    title={t.delete}
                                    aria-label={t.delete}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                          <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
                            {comment.content}
                          </p>
                        </>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>

          <div className="p-6 border-t border-zinc-200 dark:border-zinc-800">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <textarea
                value={newComment}
                maxLength={500}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={t.writeCommentPlaceholder}
                className="flex-1 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-500 dark:placeholder:text-zinc-400 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                rows={2}
              />
              <button
                type="submit"
                disabled={!newComment.trim() || isSubmitting}
                aria-label={t.save}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} className="rtl:rotate-180" />}
              </button>
            </form>
          </div>
        </motion.div>
      </div>

      <ConfirmModal
        isOpen={Boolean(confirmDeleteId)}
        title={t.deleteCommentTitle}
        message={t.deleteCommentConfirm}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        isLoading={isDeleting}
        onConfirm={executeDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </>
  );
};
