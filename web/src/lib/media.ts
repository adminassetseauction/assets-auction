// A listing's pictures and video, in the order the admin arranged them. Shared by the form and the server.
export type MediaKind = "photo" | "video";
export interface Media { type: MediaKind; url: string }

/** Photos required when photo storage is set up (see minPhotos in server/validate.ts), and the most allowed. */
export const PHOTO_MIN = 1, PHOTO_MAX = 10, VIDEO_MAX = 1;
export const PHOTO_BYTES = 8 * 1024 * 1024, VIDEO_BYTES = 50 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"], VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

export const kindOf = (mime: string): MediaKind | null => (PHOTO_TYPES.includes(mime) ? "photo" : VIDEO_TYPES.includes(mime) ? "video" : null);

/** Why this list cannot be published, or null. */
export function mediaProblem(list: Media[], minPhotos: number): string | null {
  const photos = list.filter((m) => m.type === "photo").length, videos = list.length - photos;
  if (list.length < minPhotos) return "Add at least one photo or a video.";
  if (photos > PHOTO_MAX) return `Up to ${PHOTO_MAX} photos.`;
  if (videos > VIDEO_MAX) return `Up to ${VIDEO_MAX} video.`;
  return null;
}
