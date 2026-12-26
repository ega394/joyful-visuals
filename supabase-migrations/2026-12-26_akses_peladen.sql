-- 2026-12-26 — Data hanya lewat peladen
--
-- Sejak versi ini aplikasi mengambil akun, agenda, dan berkas lewat peladen
-- (api/_data.mjs), tidak lagi langsung dari peramban. Migrasi ini mencabut izin
-- langsung yang sudah tidak dipakai.
--
-- URUTAN: jalankan SESUDAH versi baru tayang dan dipastikan bisa dipakai masuk.
-- Perangkat yang masih memakai versi lama perlu menutup dan membuka aplikasi.
-- Aman dijalankan berulang. Pembatalan: 2026-12-26_akses_peladen_BATAL.sql.

begin;

do $$
declare
  t record; p record;
  lama jsonb := (select nilai from public.pengaturan_aplikasi where kunci = 'akses_peladen');
  tanpa_rls jsonb := '[]'; kebijakan jsonb := '[]'; gagal jsonb := '[]';
begin
  -- 1. Semua tabel aplikasi: hanya kunci layanan milik peladen yang bisa membuka.
  for t in select c.relname, c.relrowsecurity from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') loop
    if not t.relrowsecurity then tanpa_rls := tanpa_rls || to_jsonb(t.relname); end if;
    execute format('alter table public.%I enable row level security', t.relname);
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

  -- 4. Penanda: peladen mulai menyimpan sandi dalam bentuk baru.
  insert into public.pengaturan_aplikasi (kunci, nilai, diubah_oleh, diubah_pada)
  values ('akses_peladen', jsonb_build_object(
      'tanpa_rls', coalesce(lama->'tanpa_rls', '[]') || tanpa_rls,
      'kebijakan', coalesce(lama->'kebijakan', '[]') || kebijakan,
      'gagal', gagal), 'migrasi', now())
  on conflict (kunci) do update set nilai = excluded.nilai, diubah_pada = excluded.diubah_pada;
end $$;

commit;

-- Hasil yang diharapkan: kolom "jumlah" semuanya 0.
select 'tabel yang masih terbuka' as pemeriksaan, count(*) as jumlah, string_agg(c.relname, ', ') as rincian
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
   and (not c.relrowsecurity or has_table_privilege('anon', c.oid, 'select,insert,update,delete'))
union all
select 'view yang masih terbuka', count(*), string_agg(c.relname, ', ')
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm')
   and has_table_privilege('anon', c.oid, 'select')
union all
select 'kebijakan berkas yang tersisa', count(*), string_agg(policyname, ', ')
  from pg_policies where schemaname = 'storage' and tablename = 'objects'
   and roles && array['anon', 'authenticated', 'public']::name[];
