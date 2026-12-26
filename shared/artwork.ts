export const MAX_ARTWORK_FILES = 5;
export const ARTWORK_TYPES = ["image/png", "image/jpeg"];
// Netlify refuses requests over 6 MB, and files grow by a third on the way to
// the function. The browser shrinks bigger photos to fit under this.
export const MAX_ARTWORK_UPLOAD_BYTES = 4 * 1024 * 1024;
