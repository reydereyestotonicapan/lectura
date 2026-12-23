/**
 * Extract the 11-character YouTube video id from the link formats stored in
 * day_chapters.youtube_link (youtu.be/<id>, youtube.com/watch?v=<id>,
 * youtube.com/embed/<id>, youtube.com/shorts/<id>). Returns null when the
 * link is not a recognizable YouTube video URL.
 */
export function getYoutubeVideoId(link: string | null | undefined): string | null {
  if (!link) return null;

  const patterns = [
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtube\.com\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = link.match(pattern);
    if (match) return match[1];
  }

  return null;
}
