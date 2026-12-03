import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth, fail, json } from "@/server/http";
import { minPhotos } from "@/server/validate";
import { PHOTO_BYTES, PHOTO_TYPES, VIDEO_BYTES, VIDEO_TYPES } from "@/lib/media";

// GET: how many photos a listing needs on this install.
export async function GET(req: Request) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  return json({ minPhotos: minPhotos() });
}

// POST: the Blob client-upload handshake. Files go from the browser straight to Blob (no 4.5 MB request limit, so video works).
// The browser says "photo" or "video" in clientPayload; the token it gets only allows that kind, up to its size limit.
export async function POST(req: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return fail("File storage is not set up.", 503);
  const body = (await req.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) return fail("Bad request.", 400);
  // Vercel's "upload finished" callback has no cookie; it is checked by its signature inside handleUpload.
  if (body.type === "blob.generate-client-token") {
    const u = await auth(req, "admin");
    if (u instanceof Response) return u;
  }
  try {
    return json(await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (_path, payload) => {
        const video = payload === "video";
        return { allowedContentTypes: video ? VIDEO_TYPES : PHOTO_TYPES, maximumSizeInBytes: video ? VIDEO_BYTES : PHOTO_BYTES, addRandomSuffix: true };
      },
    }));
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Upload failed.", 400);
  }
}
