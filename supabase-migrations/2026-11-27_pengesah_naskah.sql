-- Wewenang memeriksa dan mengesahkan naskah sambutan selain Kabag.
-- Diatur Kabag lewat Kelola Pengguna → "✍️ Pengesah Naskah"
-- (api/room-booking?op=set_pengesah_naskah), sama seperti can_manage_rooms
-- untuk peninjau peminjaman ruangan. Kabag dan PLH Kabag selalu berwenang.
ALTER TABLE users ADD COLUMN IF NOT EXISTS can_sahkan_naskah BOOLEAN DEFAULT FALSE;
