/** Browser-safe artwork limits shared with server upload validation. */
export const ARTWORK_MAX_BYTES = 10 * 1024 * 1024;
export const ARTWORK_SIZE_ERROR = "Artwork must be 10 MB or smaller. Choose a smaller file before submitting.";

export function artworkFileError(file: { size: number; type: string }): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "Artwork must be JPEG, PNG, or WebP.";
  if (file.size <= 0) return "The artwork file is empty. Choose another image.";
  return file.size > ARTWORK_MAX_BYTES ? ARTWORK_SIZE_ERROR : null;
}
