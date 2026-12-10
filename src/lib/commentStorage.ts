import type { Comment } from "@/types/comment";
import { CONTENT_BASE as S3_BASE, postComment, putObject } from "@/lib/contentApi";

function commentKey(slug: string) {
  return `data/articles/comments/${slug}.json`;
}

async function s3Put(key: string, body: string) {
  await putObject(key, body, "application/json");
}

export async function fetchComments(slug: string): Promise<Comment[]> {
  try {
    // Use no-cors-style: if S3 returns 403/404 (file not yet created) treat as empty.
    const res = await fetch(`${S3_BASE}/${commentKey(slug)}?t=${Date.now()}`);
    if (res.status === 403 || res.status === 404 || !res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

/**
 * Admin-only: creates an empty comments file for a slug if one doesn't exist.
 * Eliminates 403 console noise for readers visiting that article.
 */
export async function ensureCommentsFile(slug: string): Promise<Comment[]> {
  try {
    const res = await fetch(`${S3_BASE}/${commentKey(slug)}?t=${Date.now()}`);
    if (res.ok) return res.json();
    await s3Put(commentKey(slug), "[]");
    return [];
  } catch {
    return [];
  }
}

/** Public: post a comment through the site API (validated and stored server-side). */
export async function addComment(
  slug: string,
  username: string,
  content: string
): Promise<Comment[]> {
  return postComment<Comment>(slug, username, content);
}

/** Admin only. */
export async function deleteComment(slug: string, commentId: string): Promise<Comment[]> {
  const current = await fetchComments(slug);
  const updated = current.filter((c) => c.id !== commentId);
  await s3Put(commentKey(slug), JSON.stringify(updated, null, 2));
  return updated;
}
