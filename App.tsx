import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Filter, Loader2, Plus } from 'lucide-react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AddCategoryModal } from './components/AddCategoryModal';
import { AddEventModal } from './components/AddEventModal';
import { AddVideoModal } from './components/AddVideoModal';
import { AuthScreen } from './components/AuthScreen';
import { CommentModal } from './components/CommentModal';
import { ConfirmModal } from './components/ConfirmModal';
import { EventCard } from './components/EventCard';
import { MainLayout } from './components/MainLayout';
import { OfflineBanner } from './components/OfflineBanner';
import { useToast } from './components/ToastProvider';
import { VideoGrid } from './components/VideoGrid';
import { VideoModal } from './components/VideoModal';
import { TRANSLATIONS } from './constants';
import { useAuth } from './hooks/useAuth';
import { useCategories } from './hooks/useCategories';
import { useEvents } from './hooks/useEvents';
import { useFavorites } from './hooks/useFavorites';
import { useMedia } from './hooks/useMedia';
import { usePushNotifications } from './hooks/usePushNotifications';
import { Category, ChurchEvent, Language, Notification as NotificationType, Theme, Video } from './types';
import { getCategoryLabel } from './utils/categories';
import { notifySubscribersOfNewVideo } from './utils/push';
import {
  getStoredLanguage,
  getStoredNotifications,
  getStoredTheme,
  setStoredLanguage,
  setStoredNotifications,
  setStoredTheme,
} from './utils/storage';

const DashboardScreen = lazy(() =>
  import('./components/DashboardScreen').then((m) => ({ default: m.DashboardScreen }))
);
const UserManagementScreen = lazy(() =>
  import('./components/UserManagementScreen').then((m) => ({ default: m.UserManagementScreen }))
);
const SettingsScreen = lazy(() =>
  import('./components/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);
const ResetPasswordScreen = lazy(() =>
  import('./components/ResetPasswordScreen').then((m) => ({ default: m.ResetPasswordScreen }))
);
const AuthCallbackScreen = lazy(() =>
  import('./components/AuthCallbackScreen').then((m) => ({ default: m.AuthCallbackScreen }))
);
const EmailConfirmationScreen = lazy(() =>
  import('./components/EmailConfirmationScreen').then((m) => ({ default: m.EmailConfirmationScreen }))
);
const PrivacyPolicyScreen = lazy(() =>
  import('./components/PrivacyPolicyScreen').then((m) => ({ default: m.PrivacyPolicyScreen }))
);
const TermsOfServiceScreen = lazy(() =>
  import('./components/TermsOfServiceScreen').then((m) => ({ default: m.TermsOfServiceScreen }))
);

const TAB_ROUTES: Record<string, string> = {
  library: '/',
  favorites: '/favorites',
  studies: '/studies',
  events: '/events',
  dashboard: '/dashboard',
  users: '/users',
  settings: '/settings',
};

const pathToTab = (pathname: string): string => {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = Object.entries(TAB_ROUTES).find(([, route]) => route === clean);
  return match ? match[0] : 'library';
};

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-white dark:bg-zinc-950 flex items-center justify-center text-zinc-900 dark:text-white">
    <Loader2 className="animate-spin text-indigo-600 dark:text-indigo-500" size={32} />
  </div>
);

const AppShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [language, setLanguage] = useState<Language>(() => getStoredLanguage());
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme());
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isAddEventModalOpen, setIsAddEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<ChurchEvent | null>(null);
  const [commentVideo, setCommentVideo] = useState<Video | null>(null);
  const [notifications, setNotifications] = useState<NotificationType[]>([]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'mostViewed'>('newest');
  const [currentPage, setCurrentPage] = useState(1);

  const [pendingDeleteVideoId, setPendingDeleteVideoId] = useState<string | null>(null);
  const [pendingDeleteEventId, setPendingDeleteEventId] = useState<string | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  const videosPerPage = 12;
  const t = TRANSLATIONS[language];
  const activeTab = useMemo(() => pathToTab(location.pathname), [location.pathname]);

  const setActiveTab = (tab: string) => {
    const target = TAB_ROUTES[tab] || '/';
    if (location.pathname !== target) {
      navigate(target);
    }
  };

  const {
    currentUser,
    isAuthChecking,
    handleLogin,
    handleRegister,
    handleForgotPassword,
    handleLogout,
    handleGoogleSignIn,
    updateProfileName,
  } = useAuth({
    passwordTooShort: t.passwordTooShort,
    passwordNeedsNumber: t.passwordNeedsNumber,
    registrationSuccess: t.registrationSuccess,
    enterEmailFirst: t.enterEmailFirst,
    emailAlreadyRegistered: t.emailAlreadyRegistered,
  });

  const {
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
  } = useMedia(currentUser, setNotifications);
  const { events, addEvent, updateEvent, deleteEvent } = useEvents(currentUser);
  const { categories, addCategory, deleteCategory } = useCategories(currentUser);
  const { favoriteIds, toggleFavorite } = useFavorites(currentUser);
  const push = usePushNotifications({ user: currentUser, language });
  const deepLinkRefetchedRef = useRef<Set<string>>(new Set());

  const handleLanguageChange = (nextLang: Language) => {
    setLanguage(nextLang);
    setStoredLanguage(nextLang);
  };

  // Load persisted notifications when user logs in
  useEffect(() => {
    if (currentUser?.id) {
      setNotifications(getStoredNotifications(currentUser.id));
    } else {
      setNotifications([]);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    if (currentUser?.id) {
      setStoredNotifications(currentUser.id, notifications);
    }
  }, [currentUser?.id, notifications]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    setStoredTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (selectedCategory !== 'All' && !categories.some((c) => c.slug === selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [categories, selectedCategory]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, searchQuery, activeTab, sortBy]);

  const isAdmin = currentUser?.role === 'admin';
  const isRtl = language === 'ar';

  useEffect(() => {
    if (currentUser && !isAdmin && (activeTab === 'dashboard' || activeTab === 'users')) {
      navigate('/', { replace: true });
    }
  }, [currentUser, isAdmin, activeTab, navigate]);

  // Open deep-linked video `/video/:id` once videos are loaded (refetch once if missing)
  useEffect(() => {
    if (!currentUser) return;
    const match = location.pathname.match(/^\/video\/([^/]+)$/);
    if (!match) return;
    const targetId = match[1];
    const targetVideo = videos.find((v) => v.id === targetId);
    if (targetVideo) {
      void playVideo(targetVideo);
      return;
    }
    if (!isLoadingMedia && !deepLinkRefetchedRef.current.has(targetId)) {
      deepLinkRefetchedRef.current.add(targetId);
      void loadMedia();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, location.pathname, videos, isLoadingMedia]);

  // Navigate when a push notification is clicked while the app is already open
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      if (data?.type === 'PUSH_NOTIFICATION_CLICK' && typeof data.url === 'string') {
        navigate(data.url);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [navigate]);

  const filteredVideos = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const result = videos.filter((video) => {
      const matchesCategory = selectedCategory === 'All' || video.category === selectedCategory;
      const matchesSearch =
        video.title.toLowerCase().includes(query) ||
        video.description.toLowerCase().includes(query);

      let matchesTab = true;
      if (activeTab === 'studies' && video.category !== 'Bible Study') matchesTab = false;
      if (activeTab === 'favorites') matchesTab = favoriteIds.includes(video.id);
      if (
        activeTab === 'events' ||
        activeTab === 'settings' ||
        activeTab === 'dashboard' ||
        activeTab === 'users'
      ) {
        matchesTab = false;
      }

      return matchesCategory && matchesSearch && matchesTab;
    });

    return [...result].sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'mostViewed':
          return b.views - a.views;
        default:
          return 0;
      }
    });
  }, [videos, selectedCategory, searchQuery, activeTab, sortBy, favoriteIds]);

  const filteredSortedEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...events]
      .filter((ev) => !query || ev.title.toLowerCase().includes(query))
      .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
  }, [events, searchQuery]);

  const totalPages = Math.ceil(filteredVideos.length / videosPerPage);
  const paginatedVideos = useMemo(() => {
    const startIndex = (currentPage - 1) * videosPerPage;
    return filteredVideos.slice(startIndex, startIndex + videosPerPage);
  }, [filteredVideos, currentPage, videosPerPage]);

  const handleCommentClick = (video: Video) => {
    setCommentVideo(video);
  };

  const handleCommentModalClose = () => {
    setCommentVideo(null);
    if (currentUser) {
      void loadMedia();
    }
  };

  const handleCopyVideoLink = async (video: Video) => {
    const url = `${window.location.origin}/video/${video.id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.linkCopied, 'success');
    } catch {
      showToast(t.copyFailed, 'error');
    }
  };

  const handleMarkAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const handleMarkAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleNotificationClick = (notification: NotificationType) => {
    if (notification.videoId) {
      const video = videos.find((v) => v.id === notification.videoId);
      if (video) {
        void playVideo(video);
        setActiveTab('library');
      }
    }
    setIsNotificationOpen(false);
  };

  const executeDeleteVideo = async () => {
    if (!pendingDeleteVideoId) return;
    setIsDeletingItem(true);
    try {
      await deleteVideo(pendingDeleteVideoId);
      showToast(t.videoDeleted, 'success');
      setPendingDeleteVideoId(null);
    } catch {
      showToast(t.failedToDeleteVideo, 'error');
    } finally {
      setIsDeletingItem(false);
    }
  };

  const executeDeleteEvent = async () => {
    if (!pendingDeleteEventId) return;
    setIsDeletingItem(true);
    try {
      await deleteEvent(pendingDeleteEventId);
      showToast(t.eventDeleted, 'success');
      setPendingDeleteEventId(null);
    } catch {
      showToast(t.failedToDeleteEvent, 'error');
    } finally {
      setIsDeletingItem(false);
    }
  };

  const handleLogoutWithPushCleanup = async () => {
    await push.cleanupOnLogout();
    await handleLogout();
  };

  const handleEnablePushFromDropdown = async () => {
    const res = await push.subscribe();
    if (res.ok) {
      showToast(t.pushEnabledSuccess, 'success');
    } else if (res.reason === 'ios_install_required') {
      showToast(t.pushIosHint, 'info');
    } else if (res.reason === 'permission_denied') {
      showToast(t.pushBlockedHint, 'error');
    } else if (res.reason === 'not_configured') {
      showToast(t.pushNotConfigured, 'error');
    } else {
      showToast(res.error || t.pushEnableFailed, 'error');
    }
  };

  const showPushPromptInDropdown =
    push.isSupported &&
    push.isConfigured &&
    !push.isSubscribed &&
    !push.isIosInstallRequired &&
    push.permission !== 'denied';

  const unreadCount = notifications.filter((n) => !n.read).length;

  if (isAuthChecking) {
    return <RouteFallback />;
  }

  if (!currentUser) {
    return (
      <AuthScreen
        onLogin={handleLogin}
        onRegister={handleRegister}
        onForgotPassword={handleForgotPassword}
        onGoogleSignIn={handleGoogleSignIn}
        translations={t}
        language={language}
        onLanguageChange={handleLanguageChange}
      />
    );
  }

  return (
    <>
      <MainLayout
        user={currentUser}
        t={t}
        language={language}
        isAdmin={isAdmin}
        isRtl={isRtl}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogoutWithPushCleanup}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        unreadCount={unreadCount}
        notifications={notifications}
        isNotificationOpen={isNotificationOpen}
        setIsNotificationOpen={setIsNotificationOpen}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
        onNotificationClick={handleNotificationClick}
        showPushPrompt={showPushPromptInDropdown}
        isPushLoading={push.isLoading}
        onEnablePush={() => {
          void handleEnablePushFromDropdown();
        }}
        topBanner={<OfflineBanner message={t.offlineMessage} />}
        onAddClick={() => {
          if (activeTab === 'events') {
            setEditingEvent(null);
            setIsAddEventModalOpen(true);
          } else {
            setEditingVideo(null);
            setIsAddModalOpen(true);
          }
        }}
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <motion.h1
              key={activeTab}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-3xl font-bold text-zinc-900 dark:text-white tracking-tight mb-2"
            >
              {activeTab === 'dashboard'
                ? t.dashboard
                : activeTab === 'studies'
                ? t.bibleStudies
                : activeTab === 'events'
                ? t.churchEvents
                : activeTab === 'settings'
                ? t.settings
                : activeTab === 'users'
                ? t.users
                : activeTab === 'favorites'
                ? t.favorites
                : t.mediaLibrary}
            </motion.h1>
            <p className="text-zinc-500 dark:text-zinc-400">
              {isAdmin ? t.welcomeAdmin : t.welcomeUser}
            </p>
          </div>

          {activeTab === 'library' && (
            <div className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-900/50 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto max-w-full">
              {(['All', ...categories.map((c) => c.slug)] as Category[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  {getCategoryLabel(cat, language, categories, t)}
                </button>
              ))}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  title={t.addCategory}
                  aria-label={t.addCategory}
                  className="px-2.5 py-2 rounded-lg text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors shrink-0 flex items-center gap-1"
                >
                  <Plus size={16} />
                </button>
              )}
            </div>
          )}

          {(activeTab === 'library' || activeTab === 'favorites') && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-zinc-500 dark:text-zinc-400">{t.sortBy}:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'mostViewed')}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="newest">{t.newest}</option>
                <option value="oldest">{t.oldest}</option>
                <option value="mostViewed">{t.mostViewed}</option>
              </select>
            </div>
          )}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <Suspense
              fallback={
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="animate-spin text-indigo-600 dark:text-indigo-500" size={32} />
                </div>
              }
            >
              {activeTab === 'settings' && (
                <SettingsScreen
                  theme={theme}
                  language={language}
                  setTheme={setTheme}
                  setLanguage={handleLanguageChange}
                  translations={t}
                  user={currentUser}
                  onUpdateProfileName={updateProfileName}
                  pushNotifications={{
                    isSupported: push.isSupported,
                    isIosInstallRequired: push.isIosInstallRequired,
                    isConfigured: push.isConfigured,
                    permission: push.permission,
                    isSubscribed: push.isSubscribed,
                    isLoading: push.isLoading,
                    isSendingTest: push.isSendingTest,
                    onEnable: push.subscribe,
                    onDisable: push.unsubscribe,
                    onSendTest: push.sendTestPush,
                  }}
                />
              )}

              {isAdmin && activeTab === 'dashboard' && (
                <DashboardScreen
                  videos={videos}
                  translations={t}
                  categories={categories}
                  language={language}
                />
              )}

              {isAdmin && activeTab === 'users' && (
                <UserManagementScreen translations={t} currentUserId={currentUser.id} />
              )}
            </Suspense>

            {activeTab === 'events' &&
              (filteredSortedEvents.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-6">
                  {filteredSortedEvents.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      onEdit={
                        isAdmin
                          ? (ev) => {
                              setEditingEvent(ev);
                              setIsAddEventModalOpen(true);
                            }
                          : undefined
                      }
                      onDelete={isAdmin ? (id) => setPendingDeleteEventId(id) : undefined}
                      translations={t}
                      language={language}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-zinc-400 dark:text-zinc-500">
                  <Filter size={48} className="mb-4 opacity-50" />
                  <p className="text-lg font-medium">{t.noEvents}</p>
                  <p className="text-sm">{t.noEventsDesc}</p>
                </div>
              ))}

            <VideoGrid
              activeTab={activeTab}
              paginatedVideos={paginatedVideos}
              isLoadingMedia={isLoadingMedia}
              totalPages={totalPages}
              currentPage={currentPage}
              setCurrentPage={setCurrentPage}
              t={t}
              language={language}
              categories={categories}
              isAdmin={isAdmin}
              favoriteIds={favoriteIds}
              onPlay={playVideo}
              onEdit={
                isAdmin
                  ? (video) => {
                      setEditingVideo(video);
                      setIsAddModalOpen(true);
                    }
                  : undefined
              }
              onDelete={async (id) => setPendingDeleteVideoId(id)}
              onLike={async (videoId, isLiked) => {
                if (!currentUser) return;
                await likeVideo(videoId, isLiked, currentUser.id);
              }}
              onComment={handleCommentClick}
              onToggleFavorite={toggleFavorite}
            />
          </motion.div>
        </AnimatePresence>
      </MainLayout>

      <AnimatePresence>
        {playingVideo && (
          <VideoModal
            video={playingVideo}
            onClose={() => {
              setPlayingVideo(null);
              if (location.pathname.startsWith('/video/')) {
                navigate('/', { replace: true });
              }
            }}
            t={t}
            language={language}
            categories={categories}
            isFavorite={favoriteIds.includes(playingVideo.id)}
            onLike={(videoId, isLiked) => {
              void likeVideo(videoId, isLiked, currentUser.id);
            }}
            onToggleFavorite={(videoId) => {
              void toggleFavorite(videoId);
            }}
            onComment={handleCommentClick}
            onCopyLink={(v) => {
              void handleCopyVideoLink(v);
            }}
          />
        )}
        {isAddModalOpen && (
          <AddVideoModal
            isOpen={isAddModalOpen}
            initialVideo={editingVideo}
            categories={categories}
            language={language}
            onAddCategory={isAdmin ? addCategory : undefined}
            onClose={() => {
              setIsAddModalOpen(false);
              setEditingVideo(null);
            }}
            onSave={async (videoData, options) => {
              if (editingVideo) {
                await updateVideo(editingVideo.id, videoData);
                showToast(t.videoUpdated, 'success');
              } else {
                const createdVideo = await addVideo(currentUser.id, videoData);
                showToast(t.videoAdded, 'success');
                if (options?.sendPush !== false) {
                  void notifySubscribersOfNewVideo(createdVideo.id).then((res) => {
                    if (res.sent > 0) {
                      showToast(
                        t.pushSentToDevices.replace('{count}', String(res.sent)),
                        'info'
                      );
                    }
                  });
                }
              }
            }}
            translations={t}
          />
        )}
        {isAdmin && isCategoryModalOpen && (
          <AddCategoryModal
            isOpen={isCategoryModalOpen}
            onClose={() => setIsCategoryModalOpen(false)}
            categories={categories}
            onAddCategory={addCategory}
            onDeleteCategory={deleteCategory}
            translations={t}
            language={language}
          />
        )}
        {isAddEventModalOpen && (
          <AddEventModal
            isOpen={isAddEventModalOpen}
            initialEvent={editingEvent}
            onClose={() => {
              setIsAddEventModalOpen(false);
              setEditingEvent(null);
            }}
            onSave={async (eventData) => {
              if (editingEvent) {
                await updateEvent(editingEvent.id, eventData);
                showToast(t.eventUpdated, 'success');
              } else {
                await addEvent(eventData);
                showToast(t.eventAdded, 'success');
              }
            }}
            translations={t}
          />
        )}
        {commentVideo && currentUser && (
          <CommentModal
            isOpen={!!commentVideo}
            onClose={handleCommentModalClose}
            videoId={commentVideo.id}
            videoTitle={commentVideo.title}
            currentUserId={currentUser.id}
            isAdmin={isAdmin}
            translations={t}
            language={language}
          />
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteVideoId)}
        title={t.deleteVideoTitle}
        message={t.deleteConfirm}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        isLoading={isDeletingItem}
        onConfirm={executeDeleteVideo}
        onCancel={() => setPendingDeleteVideoId(null)}
      />

      <ConfirmModal
        isOpen={Boolean(pendingDeleteEventId)}
        title={t.deleteEventTitle}
        message={t.deleteEventConfirm}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        isLoading={isDeletingItem}
        onConfirm={executeDeleteEvent}
        onCancel={() => setPendingDeleteEventId(null)}
      />
    </>
  );
};

const App: React.FC = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordScreen />} />
        <Route path="/auth/callback" element={<AuthCallbackScreen />} />
        <Route path="/auth/confirm" element={<EmailConfirmationScreen />} />
        <Route path="/privacy" element={<PrivacyPolicyScreen />} />
        <Route path="/terms" element={<TermsOfServiceScreen />} />
        <Route path="*" element={<AppShell />} />
      </Routes>
    </Suspense>
  );
};

export default App;
