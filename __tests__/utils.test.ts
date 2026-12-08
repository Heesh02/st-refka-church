import { describe, expect, it } from 'vitest';
import { extractYoutubeId, getYoutubeThumbnail } from '../utils/youtube';
import { validatePassword } from '../utils/password';
import { escapeICS, generateICS } from '../utils/ics';

describe('extractYoutubeId', () => {
  it('extracts IDs from all valid YouTube URL formats and bare IDs', () => {
    expect(extractYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=12s')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://youtu.be/dQw4w9WgXcQ?si=abc')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://www.youtube.com/live/dQw4w9WgXcQ?feature=share')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('rejects non-YouTube URLs and arbitrary strings', () => {
    expect(extractYoutubeId('https://stackoverflow.com/questions/12345678901')).toBeNull();
    expect(extractYoutubeId('https://example.com/abcdefghijk')).toBeNull();
    expect(extractYoutubeId('not-a-valid-youtube-url')).toBeNull();
    expect(extractYoutubeId('')).toBeNull();
  });

  it('builds thumbnail URLs with quality', () => {
    expect(getYoutubeThumbnail('dQw4w9WgXcQ')).toBe('https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg');
    expect(getYoutubeThumbnail('dQw4w9WgXcQ', 'hqdefault')).toBe('https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });
});

describe('validatePassword', () => {
  it('rejects passwords shorter than 8 characters', () => {
    expect(validatePassword('abc123')).toBe('too_short');
    expect(validatePassword('a1b2c3d')).toBe('too_short');
  });

  it('rejects passwords missing either a letter or a number', () => {
    expect(validatePassword('12345678')).toBe('needs_letter_and_number');
    expect(validatePassword('abcdefgh')).toBe('needs_letter_and_number');
  });

  it('accepts valid passwords with >=8 chars, a letter, and a number', () => {
    expect(validatePassword('abc12345')).toBeNull();
    expect(validatePassword('Church2026!')).toBeNull();
  });
});

describe('ICS generation', () => {
  it('includes UID, DTSTAMP, and escapes RFC 5545 special characters', () => {
    expect(escapeICS('Prayer, Youth; & More\nLine 2')).toBe('Prayer\\, Youth\\; & More\\nLine 2');

    const ics = generateICS({
      id: 'evt-42',
      title: 'Liturgy, Praise; & Fellowship',
      eventDate: '2026-12-25T08:00:00.000Z',
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    expect(ics).toContain('UID:evt-42@st-refka-media');
    expect(ics).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
    expect(ics).toContain('DTSTART:20261225T080000Z');
    expect(ics).toContain('DTEND:20261225T090000Z');
    expect(ics).toContain('SUMMARY:Liturgy\\, Praise\\; & Fellowship');
    expect(ics).toContain('DESCRIPTION:Church Event - Liturgy\\, Praise\\; & Fellowship');
  });
});
