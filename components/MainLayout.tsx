import React, { useState } from 'react';
import { Bell, LogOut, Menu, Plus, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { NotificationDropdown } from './NotificationDropdown';
import { Language, Notification as NotificationType, User } from '../types';
import { TranslationSet } from '../constants';

interface MainLayoutProps {
  children: React.ReactNode;
  user: User;
  t: TranslationSet;
  language: Language;
  isAdmin: boolean;
  isRtl: boolean;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void | Promise<void>;
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  unreadCount: number;
  notifications: NotificationType[];
  isNotificationOpen: boolean;
  setIsNotificationOpen: (v: boolean) => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onNotificationClick: (notification: NotificationType) => void;
  onAddClick: () => void;
  topBanner?: React.ReactNode;
  showPushPrompt?: boolean;
  isPushLoading?: boolean;
  onEnablePush?: () => void;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  user,
  t,
  language,
  isAdmin,
  isRtl,
  activeTab,
  setActiveTab,
  onLogout,
  searchQuery,
  setSearchQuery,
  unreadCount,
  notifications,
  isNotificationOpen,
  setIsNotificationOpen,
  onMarkAsRead,
  onMarkAllAsRead,
  onNotificationClick,
  onAddClick,
  topBanner,
  showPushPrompt = false,
  isPushLoading = false,
  onEnablePush,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const searchPlaceholder =
    activeTab === 'events'
      ? t.searchEventsPlaceholder
      : isAdmin
      ? t.searchPlaceholderAdmin
      : t.searchPlaceholder;

  const navItems = [
    { id: 'library', label: t.mediaLibrary },
    { id: 'favorites', label: t.favorites },
    { id: 'studies', label: t.bibleStudies },
    { id: 'events', label: t.churchEvents },
    ...(isAdmin ? [{ id: 'dashboard', label: t.dashboard }, { id: 'users', label: t.users }] : []),
    { id: 'settings', label: t.settings },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-sans flex selection:bg-indigo-500/30 transition-colors duration-500 ease-smooth">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
        translations={t}
      />

      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-40 md:hidden"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: isRtl ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: isRtl ? '100%' : '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={`fixed top-0 h-full w-72 bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 z-50 md:hidden flex flex-col ${
                isRtl ? 'right-0 border-l' : 'left-0 border-r'
              }`}
            >
              <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img src="/st-refka.png" alt={t.churchName} className="w-10 h-10 rounded-full object-cover" />
                  <span className="font-bold text-sm">{t.churchName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label={t.close}
                  className="p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="p-4 space-y-2 flex-1 overflow-y-auto">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-start px-4 py-3 rounded-xl transition-all ${
                      activeTab === item.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              <div className="p-4 border-t border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0 ${
                      isAdmin ? 'bg-indigo-600 dark:bg-indigo-900' : 'bg-zinc-600 dark:bg-zinc-800'
                    }`}
                  >
                    {user.name.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-zinc-900 dark:text-white truncate">{user.name}</h4>
                    <p className="text-xs text-zinc-500 truncate">{isAdmin ? t.admin : t.user}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      void onLogout();
                    }}
                    title={t.signOut}
                    aria-label={t.signOut}
                    className="text-zinc-400 hover:text-red-500 transition-colors p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-400/10"
                  >
                    <LogOut size={18} />
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {topBanner}
        <header className="px-4 md:px-8 border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md sticky top-0 z-20 transition-colors duration-500 ease-smooth">
          <div className="h-16 md:h-20 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open menu"
              className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white md:hidden shrink-0"
            >
              <Menu size={24} />
            </button>

            <div className="hidden md:flex items-center gap-4 flex-1 max-w-xl">
              <div className="relative w-full group">
                <Search
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-500 transition-colors"
                  size={18}
                />
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 ms-auto md:ms-0">
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen((prev) => !prev)}
                aria-label={searchPlaceholder}
                className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-lg transition-all md:hidden"
              >
                <Search size={20} />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                  aria-label={t.notifications}
                  className="p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-lg transition-all relative"
                >
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute top-2 end-2.5 w-2 h-2 bg-indigo-500 rounded-full border border-white dark:border-zinc-950" />
                  )}
                </button>
                <NotificationDropdown
                  isOpen={isNotificationOpen}
                  onClose={() => setIsNotificationOpen(false)}
                  notifications={notifications}
                  onMarkAsRead={onMarkAsRead}
                  onMarkAllAsRead={onMarkAllAsRead}
                  onNotificationClick={onNotificationClick}
                  translations={t}
                  language={language}
                  showPushPrompt={showPushPrompt}
                  isPushLoading={isPushLoading}
                  onEnablePush={onEnablePush}
                />
              </div>

              {isAdmin && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onAddClick}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-3 sm:px-4 py-2.5 rounded-xl font-medium text-sm transition-colors shadow-lg shadow-indigo-600/20 shrink-0"
                >
                  <Plus size={18} />
                  <span className="hidden sm:inline">{activeTab === 'events' ? t.addEvent : t.addMedia}</span>
                </motion.button>
              )}
            </div>
          </div>

          {isMobileSearchOpen && (
            <div className="pb-3 md:hidden">
              <div className="relative w-full">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl py-2 ps-9 pe-9 text-sm focus:outline-none focus:border-indigo-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                    aria-label={t.close}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
          <div className="max-w-7xl mx-auto">{children}</div>
        </div>
      </main>
    </div>
  );
};
