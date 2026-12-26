-- Pembatalan 2026-12-26_akses_peladen.sql (tahap 1 dan 2). Mengembalikan izin
-- persis seperti yang dicatat tahap 1.
--
-- Bila hanya tahap 1 yang pernah dijalankan, tidak ada sandi yang berubah.
-- Bila tahap 2 sudah berjalan: akun yang sudah masuk sesudahnya tetap bisa
-- dipakai di versi baru, tetapi tidak dikenali versi lama aplikasi. Jumlahnya
-- tampil di hasil akhir.

begin;
set local lock_timeout = '5s';

do $$
declare
  catatan jsonb := (select nilai from public.pengaturan_aplikasi where kunci = 'akses_peladen_catatan');
  n text; p jsonb;
begin
  if catatan is null then raise notice 'Migrasi akses peladen belum pernah dijalankan.'; return; end if;

  for p in select distinct x from jsonb_array_elements(catatan->'hak') x loop
    if to_regclass(format('public.%I', p->>'tabel')) is not null then
      execute format('grant %s on public.%I to %I', p->>'hak', p->>'tabel', p->>'peran');
    end if;
  end loop;
  for n in select distinct jsonb_array_elements_text(catatan->'tanpa_rls') loop
    if to_regclass(format('public.%I', n)) is not null then
      execute format('alter table public.%I disable row level security', n);
    end if;
  end loop;

  for p in select * from jsonb_array_elements(catatan->'kebijakan') loop
    if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = p->>'nama') then
      execute format('create policy %I on storage.objects as %s for %s to %s', p->>'nama', p->>'sifat', p->>'untuk',
          (select string_agg(case when x = 'public' then x else quote_ident(x) end, ', ') from jsonb_array_elements_text(p->'peran') x))
        || coalesce(' using (' || (p->>'syarat') || ')', '') || coalesce(' with check (' || (p->>'periksa') || ')', '');
    end if;
  end loop;

  delete from public.pengaturan_aplikasi where kunci in ('akses_peladen', 'akses_peladen_catatan');
end $$;

commit;

select count(*) as akun_perlu_reset_sandi, string_agg(username, ', ') as akun from public.users where password like '$scrypt$%';
