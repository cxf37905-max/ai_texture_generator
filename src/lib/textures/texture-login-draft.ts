import { z } from 'zod';
import { aiTextureResolutionSchema } from './ai-texture-types';
import {
  AI_TEXTURE_MAX_PROMPT_LENGTH,
  getAiTextureImageError,
} from './ai-texture-input-rules';

const draftKey = 'texture-login-draft:v1';
const databaseName = 'texture-login-drafts';
const draftSchema = z.object({
  method: z.enum(['description', 'image', 'photo']),
  resolution: aiTextureResolutionSchema.optional(),
  prompt: z.string().max(AI_TEXTURE_MAX_PROMPT_LENGTH),
  originalName: z.string(),
  pathname: z.string().startsWith('/'),
  file: z
    .custom<File>(
      (value) => value instanceof File && !getAiTextureImageError(value)
    )
    .optional(),
});

export type TextureLoginDraft = z.infer<typeof draftSchema>;

function openDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('无法打开登录草稿存储'));
    request.onblocked = () => reject(new Error('登录草稿存储被其他页面占用'));
  });
}

async function accessDraft<T>(
  operation: (store: IDBObjectStore) => IDBRequest<T>
) {
  const db = await openDraftDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction('drafts', 'readwrite');
    const request = operation(transaction.objectStore('drafts'));
    transaction.oncomplete = () => {
      db.close();
      resolve(request.result);
    };
    transaction.onabort = transaction.onerror = () => {
      db.close();
      reject(
        transaction.error ?? request.error ?? new Error('登录草稿存储失败')
      );
    };
  });
}

// 图片保留在本机 IndexedDB，不上传服务器；标记仅保留在当前标签页。
export async function saveTextureLoginDraft(draft: TextureLoginDraft) {
  const valid = draftSchema.parse(draft);
  const id = sessionStorage.getItem(draftKey) ?? crypto.randomUUID();
  await accessDraft((store) => store.put(valid, id));
  sessionStorage.setItem(draftKey, id);
}

export async function discardTextureLoginDraft() {
  const id = sessionStorage.getItem(draftKey);
  if (!id) return;
  await accessDraft((store) => store.delete(id));
  if (sessionStorage.getItem(draftKey) === id)
    sessionStorage.removeItem(draftKey);
}

export async function takeTextureLoginDraft(pathname: string) {
  const id = sessionStorage.getItem(draftKey);
  if (!id) return null;
  const stored = await accessDraft((store) => store.get(id));
  if (!stored) {
    sessionStorage.removeItem(draftKey);
    return null;
  }
  const draft = draftSchema.parse(stored);
  if (draft.pathname !== pathname) return null;
  await accessDraft((store) => store.delete(id));
  if (sessionStorage.getItem(draftKey) === id)
    sessionStorage.removeItem(draftKey);
  return draft;
}
