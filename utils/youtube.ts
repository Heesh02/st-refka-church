/**
 * Extracts a YouTube 11-character video ID from standard YouTube URLs or a bare 11-character ID.
 * Rejects non-YouTube URLs and arbitrary strings.
 */
export const extractYoutubeId = (input: string): string | null => {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const patterns = [
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/,
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{11})(?:[&#]|$)/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/,
    /(?:youtube\.com\/live\/)([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      return match[1];
    }
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
};

/** Returns the YouTube thumbnail URL for a given video ID. */
export const getYoutubeThumbnail = (
  youtubeId: string,
  quality: 'maxresdefault' | 'hqdefault' = 'maxresdefault'
): string => {
  return `https://img.youtube.com/vi/${youtubeId}/${quality}.jpg`;
};
