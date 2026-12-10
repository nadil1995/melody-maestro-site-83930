/**
 * Where site content lives, and the one place that writes it.
 *
 * Reads: public JSON and images in the content bucket (unchanged).
 *
 * Writes: switched off for now. The old code signed S3 uploads in the browser
 * with an AWS access key baked into the public JavaScript, so anyone could
 * copy the key. Until a small server-side API (Lambda behind CloudFront)
 * takes over, admin editing, uploads, comments and visit tracking are paused.
 * When that API exists, only `putObject` below needs to change.
 */

export const CONTENT_BUCKET: string = import.meta.env.VITE_S3_BUCKET || "geoapp-build-artifacts";
export const CONTENT_REGION: string = import.meta.env.VITE_S3_REGION || "eu-west-2";
export const CONTENT_BASE = `https://${CONTENT_BUCKET}.s3.${CONTENT_REGION}.amazonaws.com`;

export const EDITING_ENABLED = false;

export const EDITING_DISABLED_MESSAGE =
  "Editing is paused while the site moves to its new hosting. It comes back once the secure admin API is live.";

export class EditingDisabledError extends Error {
  constructor() {
    super(EDITING_DISABLED_MESSAGE);
    this.name = "EditingDisabledError";
  }
}

/** Store an object in the content bucket. Throws until the secure API exists. */
export async function putObject(key: string, body: BodyInit, contentType: string): Promise<void> {
  void key;
  void body;
  void contentType;
  throw new EditingDisabledError();
}

/** Public URL of an object in the content bucket. */
export function contentUrl(key: string): string {
  return `${CONTENT_BASE}/${key}`;
}
