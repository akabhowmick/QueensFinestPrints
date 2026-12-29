// Goes by the file's own first bytes, since its name and type can say anything.
export function imageExtension(content: Buffer): "png" | "jpg" | null {
  if (content.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  if (content.subarray(0, 3).toString("hex") === "ffd8ff") return "jpg";
  return null;
}
