/** Biggest picture we keep (matches MAX_UPLOAD on the server). */
export const MAX_PICTURE = 500 * 1024;

/** Shrinks a phone photo/screenshot before upload: JPEG, made smaller step by step until it is under ~400 KB. */
export async function shrinkImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo or screenshot.");
  let best: Blob | null = null;
  try {
    const bmp = await createImageBitmap(file);
    for (const [max, q] of [[1600, 0.85], [1400, 0.7], [1200, 0.6], [1000, 0.5], [800, 0.45]] as const) {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
      if (blob) best = blob;
      if (blob && blob.size <= 400 * 1024) break;
    }
  } catch {}
  const out = best ?? file; // browser could not resize it: use the original
  if (out.size > MAX_PICTURE) throw new Error("That picture is too big (max 500 KB). Take a smaller screenshot.");
  return out;
}

export async function uploadImage(url: string, file: File | Blob, token?: string): Promise<{ ok: boolean; data: any }> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": file.type || "image/jpeg", ...(token ? { "x-order-token": token } : {}) }, body: file }).catch(() => null);
  const data = r ? await r.json().catch(() => ({})) : { error: "Could not reach the server. Check your internet." };
  return { ok: !!r?.ok, data };
}
