export type Row = Record<string, any>;
export type Field = { key: string; label: string; type?: string; ph?: string };
export type Section = { id: string; label: string; icon: string; fields: Field[]; rows: Row[] };

// 46 cabang olahraga — sumber kebenaran kini di database (tabel `cabor`),
// dimuat via /api/public/cabor saat init. Bisa di-CRUD admin lewat menu Manajemen Cabor.
export const CABOR: string[] = $state([]);

// periode PORPROV (2 tahunan) mulai 2027: 2027, 2029, 2031, ...
export const PERIODE: string[] = Array.from({ length: 9 }, (_, i) => String(2027 + i * 2));

// Astro static site: env ber-prefix PUBLIC_ yang sampai ke client.
// Kosong = same-origin (dev: proxy Vite → :3000, produksi: reverse proxy).
// Trailing slash dibuang agar tidak jadi double-slash saat digabung path.
export const API: string = ((import.meta.env.PUBLIC_API_URL ?? '') as string).replace(/\/+$/, '');

// Domain backend lama yang masih tersimpan di database (foto/dokumen/piagam).
// Semua URL yang mengarah ke host ini diterjemahkan ke backend aktif.
const LEGACY_HOSTS = new Set(['binpres-koni-backend.raybrilliant.my.id']);

// Normalisasi URL berkas upload: database bisa menyimpan URL absolut domain lama
// (atau path relatif). Selalu arahkan bagian /uploads/... ke backend aktif (API),
// sehingga foto/dokumen lama tetap tampil walau domain backend berpindah lagi.
export function assetUrl(url?: string | null): string {
  if (!url) return '';
  const s = String(url).trim();
  if (!s) return '';

  // path relatif atau URL absolut yang memuat /uploads/... → backend aktif
  const i = s.indexOf('/uploads/');
  if (i !== -1) return `${API}${s.slice(i)}`;

  // URL absolut berdomain backend lama → ganti origin, pertahankan path/query/hash
  const m = s.match(/^(?:https?:)?\/\/([^/?#]+)(.*)$/i);
  if (m && LEGACY_HOSTS.has(m[1].toLowerCase())) return `${API}${m[2]}`;

  return s;
}

// mapping id section frontend → nama koleksi di backend
const SHEET: Record<string, string> = {
  atlit: 'atlit',
  pelatih: 'pelatih',
  jadwal: 'jadwal_latihan',
  klub: 'klub',
  medali: 'medali',
  users: 'users',
  pengurus: 'pengurus',
  cabor: 'cabor',
};

let token: string | null = null;
if (typeof localStorage !== 'undefined') token = localStorage.getItem('binpres-token');

async function api(path: string, init: RequestInit = {}): Promise<any> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      ...(init.headers as Record<string, string> | undefined),
      ...(isForm ? {} : { 'content-type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  // sesi kadaluarsa/token invalid → bersihkan sesi
  if (res.status === 401 && token) clearSession();
  return res.json();
}

function clearSession() {
  token = null;
  auth.user = null;
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('binpres-token');
    localStorage.removeItem('binpres-user');
  }
  syncLabels();
}

function seed(): Section[] {
  return [
    {
      id: 'atlit',
      label: 'Atlit',
      icon: '🏃',
      fields: [
        { key: 'nama', label: 'Nama' },
        { key: 'tempatLahir', label: 'Tempat Lahir' },
        { key: 'tanggalLahir', label: 'Tanggal Lahir', type: 'date' },
        { key: 'jenisKelamin', label: 'Jenis Kelamin' },
        { key: 'cabor', label: 'Cabang Olahraga' },
        { key: 'proyeksiPorprov', label: 'Proyeksi Porprov X' },
      ],
      rows: [],
    },
    {
      id: 'pelatih',
      label: 'Pelatih',
      icon: '🎯',
      fields: [
        { key: 'nama', label: 'Nama' },
        { key: 'alamat', label: 'Alamat' },
        { key: 'jenisKelamin', label: 'Jenis Kelamin' },
        { key: 'lisensi', label: 'Lisensi Pelatih' },
        { key: 'cabor', label: 'Cabang Olahraga' },
      ],
      rows: [],
    },
    {
      id: 'jadwal',
      label: 'Jadwal Latihan',
      icon: '📅',
      fields: [
        { key: 'tempat', label: 'Tempat Latihan' },
        { key: 'cabor', label: 'Cabang Olahraga' },
        { key: 'hari', label: 'Hari Latihan' },
        { key: 'jam', label: 'Jam Latihan' },
      ],
      rows: [],
    },
    {
      id: 'klub',
      label: 'Nama Klub/Dojang/Perguruan',
      icon: '🏟️',
      fields: [
        { key: 'nama', label: 'Nama Klub/Dojang/Perguruan' },
        { key: 'cabang', label: 'Cabang Olahraga', ph: 'cth: SEPAK BOLA (PSSI)' },
        { key: 'alamat', label: 'Alamat' },
      ],
      rows: [],
    },
    {
      id: 'medali',
      label: 'Target & Perolehan Medali',
      icon: '🏅',
      fields: [
        { key: 'cabor', label: 'Cabang Olahraga' },
        { key: 'periode', label: 'Periode' },
        { key: 'targetEmas', label: 'Target Emas' },
        { key: 'targetPerak', label: 'Target Perak' },
        { key: 'targetPerunggu', label: 'Target Perunggu' },
        { key: 'hasilEmas', label: 'Emas' },
        { key: 'hasilPerak', label: 'Perak' },
        { key: 'hasilPerunggu', label: 'Perunggu' },
      ],
      rows: [],
    },
    {
      id: 'pengurus',
      label: 'Manajemen Pengurus',
      icon: '👔',
      fields: [
        { key: 'nama', label: 'Nama' },
        { key: 'jabatan', label: 'Jabatan' },
      ],
      rows: [],
    },
    {
      id: 'cabor',
      label: 'Manajemen Cabor',
      icon: '🏆',
      fields: [{ key: 'nama', label: 'Nama Cabang Olahraga' }],
      rows: [],
    },
    {
      id: 'users',
      label: 'Manajemen User',
      icon: '👥',
      fields: [
        { key: 'nama', label: 'Nama' },
        { key: 'username', label: 'Username' },
        { key: 'cabor', label: 'Cabang Olahraga' },
        { key: 'role', label: 'Role' },
      ],
      rows: [],
    },
  ];
}

function loadLocal(): Section[] {
  // mode backend: selalu mulai kosong, data diambil dari server saat refresh()
  return seed().map((s) => ({ ...s, rows: [] }));
}

export const db = $state<{ sections: Section[] }>({ sections: loadLocal() });

// sekali jalan: hapus cache lama yang masih menyimpan data dummy versi lama
if (typeof localStorage !== 'undefined') localStorage.removeItem('binpres-admin-db');

export const ui = $state({ loaded: false, toast: '', refreshing: false });

// Isi data awal dari hasil fetch SSR (index.astro) supaya HTML pertama sudah
// berisi konten nyata (pengurus, statistik, cabor) — terbaca crawler/AI.
// Dipanggil ulang saat hidrasi; refresh() berikutnya menimpa dengan data segar.
export function seedFromServer(summary?: Record<string, any[]> | null, cabor?: string[] | null) {
  if (Array.isArray(cabor) && cabor.length > 0) {
    CABOR.length = 0;
    CABOR.push(...cabor);
  }
  if (summary && typeof summary === 'object') {
    db.sections.forEach((s) => {
      const rows = summary[SHEET[s.id] ?? s.id];
      if (Array.isArray(rows)) s.rows = rows;
    });
    ui.loaded = true;
  }
}

// ==== daftar terpaginasi (server-side: page/q/periode dikirim ke backend) ====
export const PER_PAGE = 10;
export const list = $state({
  section: '',
  page: 1,
  q: '',
  periode: '',
  sort: '',
  dir: 'asc' as 'asc' | 'desc',
  rows: [] as Row[],
  total: 0,
  loading: false,
});
let listSeq = 0;

export async function fetchList(
  sectionId: string,
  opts: { page?: number; q?: string; periode?: string; sort?: string; dir?: 'asc' | 'desc' } = {},
) {
  const seq = ++listSeq; // guard respons lambat menimpa yang baru
  list.section = sectionId;
  list.page = opts.page ?? 1;
  list.q = opts.q ?? '';
  list.periode = opts.periode ?? '';
  list.sort = opts.sort ?? '';
  list.dir = opts.dir === 'desc' ? 'desc' : 'asc';
  list.loading = true;
  try {
    const p = new URLSearchParams({ page: String(list.page), perPage: String(PER_PAGE) });
    if (list.q) p.set('q', list.q);
    if (list.periode) p.set('periode', list.periode);
    if (list.sort) {
      p.set('sort', list.sort);
      p.set('dir', list.dir);
    }
    const j = await api(`/api/${SHEET[sectionId] ?? sectionId}?${p}`);
    if (seq === listSeq && j.ok) {
      list.rows = j.data ?? [];
      list.total = Number(j.total ?? 0);
    }
  } catch {
    /* offline */
  } finally {
    if (seq === listSeq) list.loading = false;
  }
}

// tarik ulang halaman aktif setelah mutasi (tambah/edit/hapus); mundur 1 halaman kalau kosong
export async function refetchList() {
  if (!list.section) return;
  const opts = { q: list.q, periode: list.periode, sort: list.sort, dir: list.dir };
  await fetchList(list.section, { page: list.page, ...opts });
  if (!list.rows.length && list.page > 1) await fetchList(list.section, { page: list.page - 1, ...opts });
}

// unduh seluruh data satu menu sebagai .xlsx (mengikuti filter & urutan tabel aktif)
export async function exportExcel(
  sectionId: string,
  opts: { q?: string; periode?: string; sort?: string; dir?: 'asc' | 'desc' } = {},
): Promise<boolean> {
  const p = new URLSearchParams();
  if (opts.q) p.set('q', opts.q);
  if (opts.periode) p.set('periode', opts.periode);
  if (opts.sort) {
    p.set('sort', opts.sort);
    p.set('dir', opts.dir ?? 'asc');
  }
  try {
    const res = await fetch(`${API}/api/export/${SHEET[sectionId] ?? sectionId}?${p}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      notify(j?.error ?? 'Gagal mengekspor data');
      return false;
    }
    const blob = await res.blob();
    const label = db.sections.find((s) => s.id === sectionId)?.label ?? sectionId;
    const slug = label.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const stamp = new Date().toISOString().slice(0, 10);
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = `${slug}-${stamp}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
    notify('Data berhasil diekspor ke Excel');
    return true;
  } catch {
    notify('Tidak dapat terhubung ke server');
    return false;
  }
}

// ambil satu baris penuh dari server (form edit & modal detail)
export async function fetchRow(sectionId: string, id: string | number): Promise<Row | null> {
  const j = await api(`/api/${SHEET[sectionId] ?? sectionId}/${id}`);
  return j.ok ? (j.data as Row) : null;
}

// ==== statistik dashboard (agregasi GROUP BY di server, khusus admin) ====
export const stats = $state({
  loaded: false,
  totals: {} as Record<string, number>,
  atlitPerCabor: [] as { name: string; count: number }[],
  pelatihPerCabor: [] as { name: string; count: number }[],
  klubPerCabang: [] as { name: string; count: number }[],
  atlitProyeksi: [] as { name: string; count: number }[],
  medaliTotal: { t: { e: 0, p: 0, b: 0 }, h: { e: 0, p: 0, b: 0 } },
  prestasiTingkat: { total: 0, rows: [] as { name: string; count: number }[] },
});

export async function fetchStats() {
  const j = await api('/api/stats');
  if (j.ok) {
    Object.assign(stats, j.stats);
    stats.loaded = true;
  }
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function notify(msg: string) {
  ui.toast = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (ui.toast = ''), 2500);
}

// Tarik data dari backend; dipakai saat init & setelah tiap mutasi
let inflight: Promise<void> | null = null;

export async function refresh() {
  if (typeof fetch === 'undefined') return;
  if (inflight) return inflight; // dedup: panggilan bersamaan share satu request
  ui.refreshing = true;
  inflight = doRefresh().finally(() => {
    inflight = null;
    ui.refreshing = false;
  });
  return inflight;
}

async function doRefresh() {
  try {
    const jobs: Promise<void>[] = [];
    // ringkasan publik selalu dibutuhkan — landing page memakainya walau user masih login
    jobs.push(
      (async () => {
        const j = await api('/api/public/summary');
        if (j.ok) {
          const data = j.data as Record<string, Row[]>;
          db.sections.forEach((s) => {
            const rows = data[SHEET[s.id] ?? s.id] ?? [];
            s.rows = rows;
          });
          syncLabels();
        }
      })(),
    );
    // login → tambah agregasi statistik dashboard
    if (auth.user) jobs.push(fetchStats());
    await Promise.all(jobs);
  } catch {
    /* offline: biarkan data lokal */
  } finally {
    ui.loaded = true;
  }
}

export async function addRow(sectionId: string, row: Row) {
  const r = await api(`/api/${SHEET[sectionId] ?? sectionId}`, { method: 'POST', body: JSON.stringify(row) });
  if (r.ok) {
    notify('Data berhasil ditambahkan');
    await refetchList();
    fetchStats();
  }
  return r;
}

export async function updateRow(sectionId: string, id: string, data: Row) {
  const r = await api(`/api/${SHEET[sectionId] ?? sectionId}/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  if (r.ok) {
    notify('Data berhasil diperbarui');
    await refetchList();
    fetchStats();
  }
  return r;
}

export async function deleteRow(sectionId: string, id: string) {
  const r = await api(`/api/${SHEET[sectionId] ?? sectionId}/${id}`, { method: 'DELETE' });
  if (r.ok) {
    notify('Data berhasil dihapus');
    await refetchList();
    fetchStats();
  }
  return r;
}

// hapus berkas hasil upload di server (tombol Hapus di UploadField utk file sesi ini)
export async function deleteUpload(url: string) {
  return api('/api/upload', { method: 'DELETE', body: JSON.stringify({ url }) });
}

// Unggah gambar/PDF (maks 3MB di server) → { ok, url }
export async function uploadFile(file: File): Promise<{ ok: boolean; url?: string; error?: string }> {
  const fd = new FormData();
  fd.append('file', file);
  try {
    const res = await fetch(`${API}/api/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: fd,
    });
    return await res.json();
  } catch {
    return { ok: false, error: 'Gagal mengunggah berkas' };
  }
}

export type User = { nama: string; username: string; cabor: string; role: string };

function loadUser(): User | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem('binpres-user') || 'null');
  } catch {
    return null;
  }
}

export const auth = $state<{ user: User | null }>({ user: loadUser() });

export async function login(username: string, password: string): Promise<string | null> {
  try {
    const r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    if (!r.ok) return r.error ?? 'Login gagal';
    if (!r.token) return 'Login gagal: token tidak diterima';
    token = r.token;
    auth.user = { nama: r.user.nama, username: r.user.username, cabor: r.user.cabor, role: r.user.role };
    localStorage.setItem('binpres-token', token!);
    localStorage.setItem('binpres-user', JSON.stringify(auth.user));
    syncLabels();
    await refresh(); // setelah login tarik data lengkap (sebelumnya hanya ringkasan publik)
  } catch {
    return 'Tidak dapat terhubung ke server';
  }
  return null;
}

export function logout() {
  clearSession();
  // CSS anti-flash bergantung pada atribut ini — hapus agar login terlihat lagi
  if (typeof document !== 'undefined') document.documentElement.removeAttribute('data-auth');
  refresh(); // kembali ke ringkasan publik
}

// Label section klub menyesuaikan cabor user yang login
export function clubLabel(cabor: string): string {
  if (cabor === 'Pencak Silat') return 'Perguruan';
  if (cabor === 'Taekwondo' || cabor === 'Karate') return 'Dojang';
  return 'Klub';
}

export function syncLabels() {
  const k = db.sections.find((s) => s.id === 'klub');
  if (!k) return;
  k.label = !auth.user || auth.user.cabor === 'Semua'
    ? 'Nama Klub/Dojang/Perguruan'
    : 'Tambah ' + clubLabel(auth.user.cabor);
}
syncLabels();

// muat daftar cabor dari database (publik — dipakai combobox & footer landing)
export async function fetchCabor() {
  try {
    const j = await api('/api/public/cabor');
    if (j.ok && Array.isArray(j.data)) {
      CABOR.length = 0;
      CABOR.push(...j.data);
    }
  } catch {
    /* offline */
  }
}

if (typeof window !== 'undefined') {
  refresh();
  fetchCabor();
}
