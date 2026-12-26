import { MAX_DESIGN_NOTE_LENGTH } from "../../shared/address";
import {
  ARTWORK_TYPES,
  MAX_ARTWORK_FILES,
  MAX_ARTWORK_UPLOAD_BYTES,
} from "../../shared/artwork";

// The logo or photos a customer adds before paying. Files live in memory only,
// so they are lost if the page is reloaded.
export interface Artwork {
  files: File[];
  note: string;
}

export const NO_ARTWORK: Artwork = { files: [], note: "" };
export const MAX_ARTWORK_BYTES = 9 * 1024 * 1024;
export { ARTWORK_TYPES, MAX_ARTWORK_FILES, MAX_DESIGN_NOTE_LENGTH };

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

// Photos straight from a phone can be too big to send together. When they are,
// each one that's over its share is resized until it fits.
export async function fitArtworkForUpload(files: File[]): Promise<File[]> {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total <= MAX_ARTWORK_UPLOAD_BYTES) return files;
  const share = Math.floor(MAX_ARTWORK_UPLOAD_BYTES / files.length);
  return Promise.all(files.map((file) => (file.size <= share ? file : shrink(file, share))));
}

async function shrink(file: File, maxBytes: number): Promise<File> {
  const image = await createImageBitmap(file);
  try {
    for (let longestSide = 3000; longestSide >= 750; longestSide *= 0.75) {
      const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext("2d");
      if (!context) break;
      // JPEG has no transparency, so clear areas of a logo become white.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.88)
      );
      if (blob && blob.size <= maxBytes) {
        return new File([blob], file.name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" });
      }
    }
  } finally {
    image.close();
  }
  throw new Error("Image could not be made small enough to send.");
}

export interface UploadPrefill {
  orderNumber: string;
  name: string;
  email: string;
  phone: string;
}
