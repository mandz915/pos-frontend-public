import { environment } from '../../environments/environment';

export const api = (path: string): string => environment.apiBase + path;

export function uuid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Turns "field: message" detail strings from a 400 into a field -> message map. */
export function parseFieldErrors(details: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const d of details) {
    const m = /^([A-Za-z_][\w.[\]]*)\s*[:\-]\s*(.+)$/.exec(d);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

export function filenameFromDisposition(header: string | null, fallback: string): string {
  const m = header ? /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header) : null;
  return m ? decodeURIComponent(m[1]) : fallback;
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
