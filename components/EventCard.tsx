import React from 'react';
import { CalendarPlus, Clock, Pencil, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { ChurchEvent, Language } from '../types';
import { TranslationSet } from '../constants';
import { downloadICS } from '../utils/ics';

interface EventCardProps {
  event: ChurchEvent;
  onEdit?: (event: ChurchEvent) => void;
  onDelete?: (id: string) => void;
  translations: TranslationSet;
  language: Language;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  onEdit,
  onDelete,
  translations: t,
  language,
}) => {
  const eventDate = new Date(event.eventDate);
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';

  const formattedDate = eventDate.toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const formattedTime = eventDate.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isPast = eventDate < new Date();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`relative group bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-300 ${
        isPast ? 'opacity-60' : ''
      }`}
    >
      {(onEdit || onDelete) && (
        <div className="absolute top-4 end-4 flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(event)}
              title={t.editEvent}
              aria-label={t.editEvent}
              className="p-2 text-zinc-400 hover:text-indigo-500 dark:hover:text-indigo-400 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
            >
              <Pencil size={15} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(event.id)}
              title={t.deleteEventTitle}
              aria-label={t.deleteEventTitle}
              className="p-2 text-zinc-400 hover:text-red-500 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-400/10 transition-colors"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      )}

      <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-4 pe-16">
        {event.title}
      </h3>

      <div className="space-y-2 mb-5">
        <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <CalendarPlus size={16} className="text-indigo-500 shrink-0" />
          <span>{formattedDate}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <Clock size={16} className="text-indigo-500 shrink-0" />
          <span>{formattedTime}</span>
        </div>
      </div>

      {!isPast && (
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => downloadICS(event)}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-xl shadow-lg shadow-indigo-600/20 transition-all text-sm"
        >
          <CalendarPlus size={16} />
          {t.addToCalendar}
        </motion.button>
      )}
    </motion.div>
  );
};
