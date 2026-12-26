-- Pembatalan 2026-12-26_akses_peladen.sql. Pakai HANYA bila aplikasi harus
-- dikembalikan ke versi sebelum perubahan akses peladen.
--
-- Akun yang sandinya sudah tersimpan dalam bentuk baru tidak dikenali versi
-- lama; pemiliknya perlu "Lupa password" atau reset oleh superadmin. Jumlahnya
-- tampil di hasil akhir.

begin;

do $$
declare
  catatan jsonb := (select nilai from public.pengaturan_aplikasi where kunci = 'akses_peladen');
  n text; p jsonb;
begin
  if catatan is null then raise notice 'Migrasi akses peladen belum pernah dijalankan.'; return; end if;

  for n in select distinct jsonb_array_elements_text(catatan->'tanpa_rls') loop
    if to_regclass(format('public.%I', n)) is not null then
      execute format('alter table public.%I disable row level security', n);
      execute format('grant select, insert, update, delete on public.%I to anon, authenticated', n);
    end if;
  end loop;
  grant select on public.pengaturan_aplikasi, public.rooms to anon, authenticated;

  for p in select * from jsonb_array_elements(catatan->'kebijakan') loop
    if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = p->>'nama') then
      execute format('create policy %I on storage.objects as %s for %s to %s', p->>'nama', p->>'sifat', p->>'untuk',
          (select string_agg(case when x = 'public' then x else quote_ident(x) end, ', ') from jsonb_array_elements_text(p->'peran') x))
        || coalesce(' using (' || (p->>'syarat') || ')', '') || coalesce(' with check (' || (p->>'periksa') || ')', '');
    end if;
  end loop;

  delete from public.pengaturan_aplikasi where kunci = 'akses_peladen';
end $$;

commit;

select count(*) as akun_perlu_reset_sandi, string_agg(username, ', ') as akun from public.users where password like '$scrypt$%';
