/**
 * Normalisasi URL berkas di database: URL absolut ke domain backend lama
 * (https://<host>/uploads/<file>) diganti path relatif (/uploads/<file>).
 * Dengan begitu domain backend bisa berpindah tanpa membuat berkas lama mati —
 * frontend (assetUrl) dan export Excel sama-sama mengarahkan /uploads/... ke
 * backend aktif. Link eksternal (mis. Google Drive) tidak disentuh.
 *
 * Jalankan dari mesin yang bisa mengakses DB_URL:
 *   bun run fix:urls          # dry-run, hanya menampilkan perubahan
 *   bun run fix:urls --apply  # tulis perubahan
 * Aman dijalankan ulang: baris yang sudah relatif tidak ikut terpilih.
 */
import { SQL } from 'bun';

const apply = process.argv.includes('--apply');
const url = Bun.env.DB_URL;
if (!url) {
  console.error('❌ DB_URL wajib diisi (lihat .env)');
  process.exit(1);
}

// nama tabel/kolom di-hardcode di sini (bukan input pengguna)
const TARGETS: { table: string; columns: string[] }[] = [
  { table: 'atlit', columns: ['kk', 'akte', 'ktp', 'foto'] },
  { table: 'prestasi', columns: ['piagam'] },
  { table: 'pelatih', columns: ['file_lisensi', 'foto'] },
  { table: 'pengurus', columns: ['foto'] },
];

/** https://domain-lama/uploads/x.webp?sig=1 → /uploads/x.webp */
function normalize(value: string): string | null {
  const i = value.indexOf('/uploads/');
  if (i === -1) return null;
  const name = value.slice(i + '/uploads/'.length).split(/[?#]/)[0];
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name.includes('..')) return null;
  return `/uploads/${name}`;
}

const sql = new SQL({ url });
let changed = 0;
let skipped = 0;

for (const { table, columns } of TARGETS) {
  for (const col of columns) {
    const rows = (await sql.unsafe(
      `select id, ${col} as v from ${table} where ${col} ~* '^https?://' and ${col} ilike '%/uploads/%'`,
    )) as { id: number; v: string }[];

    for (const row of rows) {
      const next = normalize(row.v);
      if (!next) {
        skipped++;
        console.warn(`⚠️  lewati ${table}.${col} #${row.id} (nama berkas tidak valid): ${row.v}`);
        continue;
      }
      if (apply) await sql.unsafe(`update ${table} set ${col} = $1 where id = $2`, [next, row.id]);
      changed++;
      console.log(`${apply ? '✔' : '•'} ${table}.${col} #${row.id}: ${row.v} → ${next}`);
    }
  }
}

await sql.close();
console.log(
  `\n${apply ? '✅ diterapkan' : 'ℹ️  dry-run'} — ${changed} tautan ${
    apply ? 'dinormalisasi' : 'akan diubah'
  }, ${skipped} dilewati.` + (apply ? '' : ' Jalankan ulang dengan --apply untuk menulis.'),
);
