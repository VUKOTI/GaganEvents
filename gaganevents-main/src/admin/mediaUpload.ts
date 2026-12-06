import { useQuery } from "@tanstack/react-query";
import { API_BASE_URL, ApiError, type ApiErrorDetail } from "@/lib/api";
import { adminApi, getCsrfToken, notifyUnauthorized, type AdminMedia } from "./adminApi";

/** Cloudinary's per-image limit (free plan) and the server's upload limit. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** Aim a little under the limit so the re-encoded file always fits. */
const TARGET_BYTES = Math.floor(MAX_UPLOAD_BYTES * 0.95);
/** Larger photos are scaled down before upload; Cloudinary caps stored images at 3000px anyway. */
const MAX_DIMENSION = 4000;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

export const ACCEPT_ATTR = ACCEPTED.join(",");

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export class UploadError extends Error {}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to <img>, which handles a few more formats */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Make an image fit Cloudinary's 10 MB limit.
 *
 * Small, already-web-sized files are sent untouched. Anything over the limit
 * (or wider/taller than 4000px) is redrawn and re-encoded as WebP (keeps
 * transparency) or JPEG, lowering quality and then size step by step until it
 * fits. Returns the blob to upload and whether it was changed.
 */
export async function prepareImage(file: File): Promise<{ blob: Blob; compressed: boolean }> {
  if (!file.type.startsWith("image/")) throw new UploadError("Choose an image file (JPG, PNG, WebP, GIF or AVIF).");
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)) {
    throw new UploadError("HEIC photos aren't supported by browsers. Export the photo as JPG first.");
  }
  if (!ACCEPTED.includes(file.type)) throw new UploadError("Upload a JPG, PNG, WebP, GIF or AVIF image.");
  // Re-encoding an animated GIF would keep only its first frame.
  if (file.type === "image/gif") {
    if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(`GIFs must be 10 MB or smaller (this one is ${formatBytes(file.size)}).`);
    return { blob: file, compressed: false };
  }

  let image: ImageBitmap | HTMLImageElement;
  try {
    image = await decode(file);
  } catch {
    throw new UploadError("This image couldn't be read. It may be damaged or in an unsupported format.");
  }
  const width = "naturalWidth" in image ? image.naturalWidth : image.width;
  const height = "naturalHeight" in image ? image.naturalHeight : image.height;

  if (file.size <= MAX_UPLOAD_BYTES && Math.max(width, height) <= MAX_DIMENSION) {
    if ("close" in image) image.close();
    return { blob: file, compressed: false };
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new UploadError("Your browser couldn't compress this image.");

  const mayHaveAlpha = file.type !== "image/jpeg";
  let scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.9, 0.82, 0.72]) {
        let blob = mayHaveAlpha ? await canvasToBlob(canvas, "image/webp", quality) : null;
        // Browsers without WebP encoding hand back PNG; use JPEG then.
        if (!blob || blob.type !== "image/webp") blob = await canvasToBlob(canvas, "image/jpeg", quality);
        if (blob && blob.size <= TARGET_BYTES) return { blob, compressed: true };
      }
      scale *= 0.75;
    }
  } finally {
    if ("close" in image) image.close();
  }
  throw new UploadError("This image is too large to compress under 10 MB. Try a smaller photo.");
}

/** Upload prepared image bytes, reporting progress (0–1). */
export function uploadImage(blob: Blob, filename: string, onProgress?: (fraction: number) => void, signal?: AbortSignal) {
  return new Promise<AdminMedia>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/admin/media`);
    xhr.withCredentials = true;
    xhr.responseType = "json";
    xhr.setRequestHeader("Content-Type", blob.type || "application/octet-stream");
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(filename.slice(0, 200)));
    const csrf = getCsrfToken();
    if (csrf) xhr.setRequestHeader("X-CSRF-Token", csrf);

    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      const body = xhr.response as { data?: AdminMedia; error?: { code?: string; message?: string; details?: ApiErrorDetail[] } } | null;
      if (xhr.status >= 200 && xhr.status < 300 && body?.data) return resolve(body.data);
      if (xhr.status === 401) notifyUnauthorized();
      const e = body?.error;
      reject(new ApiError(xhr.status, e?.code ?? `HTTP_${xhr.status}`, e?.message ?? (xhr.status === 413 ? "Images must be 10 MB or smaller." : "The upload failed. Please try again."), e?.details ?? []));
    };
    xhr.onerror = () => reject(new ApiError(0, "NETWORK_ERROR", "We couldn't reach the server. Check your connection and try again."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(blob);
  });
}

/** Compress if needed, then upload. */
export async function prepareAndUpload(file: File, onProgress?: (stage: "compressing" | "uploading", fraction: number) => void, signal?: AbortSignal) {
  onProgress?.("compressing", 0);
  const { blob, compressed } = await prepareImage(file);
  const name = compressed ? file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/webp" ? ".webp" : ".jpg") : file.name;
  const media = await uploadImage(blob, name, (f) => onProgress?.("uploading", f), signal);
  return { media, compressed, originalBytes: file.size, uploadedBytes: blob.size };
}

/** Whether this server can upload to Cloudinary (cached for the session). */
export function useMediaConfig() {
  return useQuery({ queryKey: ["admin", "media-config"], queryFn: ({ signal }) => adminApi.mediaConfig(signal), staleTime: Infinity, retry: 1 });
}
