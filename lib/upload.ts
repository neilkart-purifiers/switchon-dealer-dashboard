import "server-only";

export const MAX_UPLOAD = 500 * 1024; // 500 KB: keeps the database small. Phones compress pictures to fit before upload (see lib/image.ts).
const OK = ["image/jpeg", "image/png", "image/webp"];

/** Reads an image sent as the raw request body. Returns an error text or the file. */
export async function readImage(req: Request): Promise<{ error: string } | { mime: string; data: Buffer }> {
  const mime = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!OK.includes(mime)) return { error: "Send a photo or screenshot (JPG, PNG or WebP)." };
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_UPLOAD) return { error: "The picture is too large (max 500 KB)." };
  const data = Buffer.from(await req.arrayBuffer());
  if (!data.length) return { error: "The picture is empty." };
  if (data.length > MAX_UPLOAD) return { error: "The picture is too large (max 500 KB)." };
  // check the file really is the image type it claims
  const sig = data.subarray(0, 12);
  const real =
    sig[0] === 0xff && sig[1] === 0xd8 ? "image/jpeg" :
    sig.subarray(0, 4).toString("hex") === "89504e47" ? "image/png" :
    sig.subarray(0, 4).toString() === "RIFF" && sig.subarray(8, 12).toString() === "WEBP" ? "image/webp" : "";
  if (!real) return { error: "That file is not a picture." };
  return { mime: real, data };
}
