/**
 * src/lib/ttdScan.js — siapa yang boleh memakai tanda tangan SCAN dan stempel
 * Wali Kota di Generator Undangan. Dipakai peramban (pilihan di generator) dan
 * peladen (api/room-booking?op=aset_ttd), jadi aturannya satu.
 *
 * Boleh: Kabag, kedua Kasubbag, staf protokol, Admin RK, Admin Undangan
 * (termasuk PLH Kabag/Kasubbag), dan superadmin. Pramu tamu tidak.
 */
import { punyaPeran } from "./plh.js";

const PERAN_TTD_SCAN = ["superadmin", "kabag", "kasubbag_protokol", "kasubbag_komdokpim", "staf", "admin_rk", "admin_undangan"];

export function bolehTtdScan(user) {
  if (!user) return false;
  if (PERAN_TTD_SCAN.includes(user.role)) return true;
  return ["kabag", "kasubbag_protokol", "kasubbag_komdokpim"].some((r) => punyaPeran(user, r));
}
