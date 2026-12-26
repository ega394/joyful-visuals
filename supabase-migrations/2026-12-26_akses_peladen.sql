-- 2026-12-26 — Data hanya lewat peladen (tahap 1 dari 2)
--
-- Sejak versi ini aplikasi mengambil akun, agenda, dan berkas lewat peladen
-- (api/_data.mjs), tidak lagi langsung dari peramban. Migrasi ini mencabut izin
-- langsung yang sudah tidak dipakai. Sandi dan cara masuk tidak berubah, jadi
-- perangkat yang masih memakai versi lama pulih sendiri sesudah aplikasinya
-- ditutup dan dibuka lagi.
--
-- URUTAN: jalankan SESUDAH versi baru tayang. Tahap 2
-- (2026-12-26_akses_peladen_2.sql) menyusul 1-2 hari kerja kemudian.
-- Semua atau tidak sama sekali; aman dijalankan berulang.
-- Pembatalan: 2026-12-26_akses_peladen_BATAL.sql.

begin;
-- Bila ada proses lain yang sedang memegang tabel, berhenti daripada mengantre.
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $$
declare
  t record; p record;
  lama jsonb := coalesce((select nilai from public.pengaturan_aplikasi where kunci = 'akses_peladen_catatan'), '{}');
  tanpa_rls jsonb := '[]'; hak jsonb; kebijakan jsonb := '[]'; gagal jsonb := '[]';
begin
  -- 0. Catat hak yang berlaku sekarang, untuk pembatalan.
  select coalesce(jsonb_agg(jsonb_build_object('tabel', c.relname, 'peran', r.rolname, 'hak', a.privilege_type)), '[]') into hak
    from pg_class c cross join lateral aclexplode(c.relacl) a join pg_roles r on r.oid = a.grantee
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm') and r.rolname in ('anon', 'authenticated');

  -- 1. Semua tabel dan view: hanya kunci layanan milik peladen yang bisa membuka.
  for t in select c.relname, c.relkind, c.relrowsecurity from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm') loop
    if t.relkind in ('r', 'p') and not t.relrowsecurity then
      tanpa_rls := tanpa_rls || to_jsonb(t.relname);
      execute format('alter table public.%I enable row level security', t.relname);
    end if;
    execute format('revoke all on public.%I from anon, authenticated', t.relname);
  end loop;

  -- 2. Berkas: unggah dan hapus hanya lewat peladen. Membuka berkas lewat
  --    tautannya tetap bisa. Susunan lama dicatat untuk pembatalan.
  if to_regclass('storage.objects') is not null then
    for p in select * from pg_policies where schemaname = 'storage' and tablename = 'objects'
               and roles && array['anon', 'authenticated', 'public']::name[] loop
      begin
        execute format('drop policy %I on storage.objects', p.policyname);
        kebijakan := kebijakan || jsonb_build_object('nama', p.policyname, 'sifat', p.permissive, 'untuk', p.cmd,
          'peran', to_jsonb(p.roles::text[]), 'syarat', p.qual, 'periksa', p.with_check);
      exception when insufficient_privilege then
        gagal := gagal || to_jsonb(p.policyname);
      end;
    end loop;
  end if;

  -- 3. Sesi model lama tidak dipakai lagi.
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name = 'session_token') then
    execute 'update public.users set session_token = null, session_expires = null where session_token is not null';
  end if;

  insert into public.pengaturan_aplikasi (kunci, nilai, diubah_oleh, diubah_pada)
  values ('akses_peladen_catatan', jsonb_build_object(
      'tanpa_rls', coalesce(lama->'tanpa_rls', '[]') || tanpa_rls,
      'hak', coalesce(lama->'hak', '[]') || hak,
      'kebijakan', coalesce(lama->'kebijakan', '[]') || kebijakan,
      'gagal', gagal), 'migrasi', now())
  on conflict (kunci) do update set nilai = excluded.nilai, diubah_pada = excluded.diubah_pada;
end $$;

commit;

-- Hasil yang diharapkan: kolom "jumlah" semuanya 0, kecuali baris terakhir.
select 'tabel atau view yang masih terbuka' as pemeriksaan, count(*) as jumlah, string_agg(c.relname, ', ') as rincian
  from pg_class c where c.relnamespace = 'public'::regnamespace
   and (c.relkind in ('r', 'p') and (not c.relrowsecurity or has_table_privilege('anon', c.oid, 'select,insert,update,delete'))
     or c.relkind in ('v', 'm') and has_table_privilege('anon', c.oid, 'select'))
union all
select 'kebijakan berkas yang tersisa', count(*), string_agg(policyname, ', ')
  from pg_policies where schemaname = 'storage' and tablename = 'objects'
   and roles && array['anon', 'authenticated', 'public']::name[]
union all
select 'tabel yang tidak bisa dibaca peladen', count(*), string_agg(c.relname, ', ')
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
   and not has_table_privilege('service_role', c.oid, 'select')
union all
select 'tabel yang dicatat untuk pembatalan', count(distinct x->>'tabel'), null
  from public.pengaturan_aplikasi, jsonb_array_elements(nilai->'hak') x where kunci = 'akses_peladen_catatan';
