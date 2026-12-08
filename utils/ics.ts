import { ChurchEvent } from '../types';

/** Escapes special characters per RFC 5545 text property rules. */
export const escapeICS = (value: string): string => {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
};

const formatICSDate = (date: Date): string => {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
};

/**
 * Generates an RFC 5545 compliant .ics calendar file string for a church event.
 * Defaults to a 1-hour event duration.
 */
export const generateICS = (event: ChurchEvent): string => {
  const start = new Date(event.eventDate);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const now = new Date();
  const escapedTitle = escapeICS(event.title);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//St. Refka Church//Media Center//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@st-refka-media`,
    `DTSTAMP:${formatICSDate(now)}`,
    `DTSTART:${formatICSDate(start)}`,
    `DTEND:${formatICSDate(end)}`,
    `SUMMARY:${escapedTitle}`,
    `DESCRIPTION:${escapeICS(`Church Event - ${event.title}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
};

/** Triggers browser download of an .ics file for the given event. */
export const downloadICS = (event: ChurchEvent): void => {
  const icsContent = generateICS(event);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${event.title.replace(/[^a-zA-Z0-9\u0600-\u06FF ]/g, '_')}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
