import { Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import { Notification as NotificationType, User, Video } from '../types';
import { supabase } from '../supabaseClient';

const VIEW_COOLDOWN_MS = 30000;

interface MediaItemRow {
  id: string;
  youtube_id: string;
  title: string;
  description?: string | null;
  category: string;
  thumbnail_url?: string | null;
  views?: number | null;
  likes_count?: number | null;
  comments_count?: number | null;
  is_liked?: boolean | null;
  created_at: string;
  created_by?: string | null;
}

const mapMediaRow = (item: MediaItemRow): Video => ({
  id: item.id,
  youtubeId: item.youtube_id,
  title: item.title,
  description: item.description || '',
  category: item.category,
  thumbnail: item.thumbnail_url || '',
  views: item.views ?? 0,
  likesCount: item.likes_count ?? 0,
  commentsCount: item.comments_count ?? 0,
  isLiked: item.is_liked ?? false,
  createdAt: item.created_at,
});

export const useMedia = (
  currentUser: User | null,
  setNotifications: Dispatch<SetStateAction<NotificationType[]>>
) => {
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [playingVideo, setPlayingVideo] = useState<Video | null>(null);
  const recentViewsRef = useRef<Set<string>>(new Set());

  const loadMedia = useCallback(async () => {
    if (!currentUser) {
      setVideos([]);
      setPlayingVideo(null);
      return;
    }
    setIsLoadingMedia(true);
    const { data, error } = await supabase.rpc('load_media_with_stats', {
      p_user_id: currentUser.id,
    });
    if (error) {
      console.error('Error loading media items via RPC', error);
      setVideos([]);
      setIsLoadingMedia(false);
      return;
    }
    setVideos(((data as MediaItemRow[] | null) ?? []).map(mapMediaRow));
    setIsLoadingMedia(false);
  }, [currentUser]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  useEffect(() => {
    if (!currentUser) return;
    const channel = supabase
      .channel('media_items_changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'media_items' }, (payload) => {
        const newItem = payload.new as MediaItemRow;
        const newVideo: Video = {
          ...mapMediaRow(newItem),
          likesCount: 0,
          commentsCount: 0,
          isLiked: false,
        };
        setVideos((prev) => (prev.some((v) => v.id === newVideo.id) ? prev : [newVideo, ...prev]));

        if (newItem.created_by !== currentUser.id) {
          setNotifications((prev) => [
            {
              id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              type: 'new_video',
              title: 'New Video Added',
              message: `${newVideo.title} has been added to the library`,
              videoTitle: newVideo.title,
              videoId: newVideo.id,
              read: false,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ]);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'media_items' }, (payload) => {
        const updated = payload.new as MediaItemRow;
        if (typeof updated?.id !== 'string') return;
        const patchVideo = (v: Video): Video => ({
          ...v,
          youtubeId: updated.youtube_id ?? v.youtubeId,
          title: updated.title ?? v.title,
          description: updated.description ?? v.description,
          category: updated.category ?? v.category,
          thumbnail: updated.thumbnail_url ?? v.thumbnail,
          views: typeof updated.views === 'number' ? updated.views : v.views,
        });
        setVideos((prev) => prev.map((v) => (v.id === updated.id ? patchVideo(v) : v)));
        setPlayingVideo((prev) => (prev && prev.id === updated.id ? patchVideo(prev) : prev));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'media_items' }, (payload) => {
        const deleted = payload.old as { id?: string } | null;
        if (!deleted?.id) return;
        setVideos((prev) => prev.filter((v) => v.id !== deleted.id));
        setPlayingVideo((prev) => (prev && prev.id === deleted.id ? null : prev));
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUser, setNotifications]);

  const playVideo = async (video: Video) => {
    const isCoolingDown = recentViewsRef.current.has(video.id);
    if (isCoolingDown) {
      setPlayingVideo(video);
      return;
    }

    const nextViews = (video.views ?? 0) + 1;
    setPlayingVideo({ ...video, views: nextViews });
    setVideos((prev) => prev.map((v) => (v.id === video.id ? { ...v, views: nextViews } : v)));

    recentViewsRef.current.add(video.id);
    window.setTimeout(() => {
      recentViewsRef.current.delete(video.id);
    }, VIEW_COOLDOWN_MS);

    try {
      const { error } = await supabase.rpc('increment_media_views', { p_id: video.id });
      if (error) {
        console.warn('Failed to increment views via RPC', error.message);
      }
    } catch (err) {
      console.warn('Failed to increment views via RPC', err);
    }
  };

  const addVideo = async (
    currentUserId: string,
    newVideoData: Omit<Video, 'id' | 'createdAt' | 'views'>
  ): Promise<Video> => {
    const { data, error } = await supabase
      .from('media_items')
      .insert({
        youtube_id: newVideoData.youtubeId,
        title: newVideoData.title,
        description: newVideoData.description,
        category: newVideoData.category,
        thumbnail_url: newVideoData.thumbnail,
        created_by: currentUserId,
      })
      .select('*')
      .single();
    if (error) throw error;
    const newVideo = mapMediaRow(data as MediaItemRow);
    setVideos((prev) => (prev.some((v) => v.id === newVideo.id) ? prev : [newVideo, ...prev]));
    return newVideo;
  };

  const updateVideo = async (
    id: string,
    updates: Omit<Video, 'id' | 'createdAt' | 'views'>
  ) => {
    const { data, error } = await supabase
      .from('media_items')
      .update({
        youtube_id: updates.youtubeId,
        title: updates.title,
        description: updates.description,
        category: updates.category,
        thumbnail_url: updates.thumbnail,
      })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    const updatedRow = data as MediaItemRow;
    const mergeUpdate = (v: Video): Video => ({
      ...v,
      youtubeId: updatedRow.youtube_id,
      title: updatedRow.title,
      description: updatedRow.description || '',
      category: updatedRow.category,
      thumbnail: updatedRow.thumbnail_url || '',
    });
    setVideos((prev) => prev.map((v) => (v.id === id ? mergeUpdate(v) : v)));
    setPlayingVideo((prev) => (prev && prev.id === id ? mergeUpdate(prev) : prev));
  };

  const deleteVideo = async (id: string) => {
    const { error } = await supabase.from('media_items').delete().eq('id', id);
    if (error) throw error;
    setVideos((prev) => prev.filter((v) => v.id !== id));
    setPlayingVideo((prev) => (prev && prev.id === id ? null : prev));
  };

  const likeVideo = async (videoId: string, isLiked: boolean, userId: string) => {
    if (isLiked) {
      const { error } = await supabase
        .from('video_likes')
        .delete()
        .eq('video_id', videoId)
        .eq('user_id', userId);
      if (error) throw error;
      const updateLike = (v: Video): Video => ({
        ...v,
        isLiked: false,
        likesCount: Math.max(0, (v.likesCount || 0) - 1),
      });
      setVideos((prev) => prev.map((v) => (v.id === videoId ? updateLike(v) : v)));
      setPlayingVideo((prev) => (prev && prev.id === videoId ? updateLike(prev) : prev));
      return;
    }

    const { error } = await supabase.from('video_likes').insert({ video_id: videoId, user_id: userId });
    if (error) throw error;
    const updateLike = (v: Video): Video => ({
      ...v,
      isLiked: true,
      likesCount: (v.likesCount || 0) + 1,
    });
    setVideos((prev) => prev.map((v) => (v.id === videoId ? updateLike(v) : v)));
    setPlayingVideo((prev) => (prev && prev.id === videoId ? updateLike(prev) : prev));
  };

  return {
    videos,
    isLoadingMedia,
    playingVideo,
    setPlayingVideo,
    loadMedia,
    playVideo,
    addVideo,
    updateVideo,
    deleteVideo,
    likeVideo,
  };
};
