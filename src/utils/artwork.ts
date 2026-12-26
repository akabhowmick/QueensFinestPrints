import { MAX_DESIGN_NOTE_LENGTH } from "../../shared/address";

// The logo or photos a customer adds before paying. Files live in memory only,
// so they are lost if the page is reloaded.
export interface Artwork {
  files: File[];
  note: string;
}

export const NO_ARTWORK: Artwork = { files: [], note: "" };
export const MAX_ARTWORK_FILES = 5;
// FormSubmit refuses more than 10 MB per email. Stay a little under it, since
// the order details count too.
export const MAX_ARTWORK_BYTES = 9 * 1024 * 1024;
export const ARTWORK_TYPES = ["image/png", "image/jpeg"];
export { MAX_DESIGN_NOTE_LENGTH };

// Adds newly chosen files to the ones already picked. Nothing is added if any
// of them is unusable, so the customer never thinks a refused file was sent.
export function addArtworkFiles(
  current: File[],
  chosen: File[]
): { files: File[]; error: string | null } {
  const isSame = (a: File, b: File) =>
    a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
  const files = [...current, ...chosen.filter((file) => !current.some((f) => isSame(f, file)))];

  if (chosen.some((file) => !ARTWORK_TYPES.includes(file.type))) {
    return { files: current, error: "Please choose JPG or PNG images." };
  }
  if (files.length > MAX_ARTWORK_FILES) {
    return { files: current, error: `You can add up to ${MAX_ARTWORK_FILES} images.` };
  }
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_ARTWORK_BYTES) {
    return {
      files: current,
      error: "Those images are over 9 MB together. Please choose fewer or smaller ones.",
    };
  }
  return { files, error: null };
}

export interface UploadPrefill {
  orderNumber: string;
  name: string;
  email: string;
  phone: string;
}
