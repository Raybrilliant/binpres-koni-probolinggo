// URL publik backend untuk tautan berkas (hyperlink Excel, dsb).
// Database bisa menyimpan URL absolut ke domain backend lama, sedangkan berkas
// upload selalu dilayani backend aktif. Maka bagian /uploads/... selalu ditulis
// ulang ke basis URL aktif; link eksternal (mis. Google Drive) dibiarkan.
import { ENV } from '../env';

/** Basis URL publik: PUBLIC_BASE_URL bila diisi, selain itu origin request (hormati reverse proxy). */
export function baseUrl(request: Request): string {
  if (ENV.PUBLIC_BASE_URL) return ENV.PUBLIC_BASE_URL;
  const u = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || u.protocol.replace(':', '');
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || u.host;
  return `${proto}://${host}`;
}

/**
 * URL absolut untuk hyperlink: path relatif & URL domain lama diarahkan ke backend aktif.
 * Mengembalikan `null` bila nilainya bukan URL yang bisa dipakai (mis. nama berkas polos).
 */
export function absoluteUrl(value: string, request: Request): string | null {
  const base = baseUrl(request);
  const i = value.indexOf('/uploads/');
  if (i !== -1) return base + value.slice(i);
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return base + value;
  return null;
}
