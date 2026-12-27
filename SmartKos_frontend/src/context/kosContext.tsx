import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiRequest, tokenStore, type OpsiPermintaan } from "../api/client";
import type {
  GrafikBulanan,
  Kamar,
  Keluhan,
  Penghuni,
  StatusKeluhan,
  Tagihan,
  Transaksi,
  User,
} from "../types";

interface HasilAksi {
  success: boolean;
  message: string;
}

export interface HasilPembayaranOnline {
  success: boolean;
  message: string;
  /** Token Snap dan client key dari backend untuk membuka popup Midtrans. */
  data?: { orderId: string; token: string; clientKey: string };
}

export interface HasilCekStatus {
  success: boolean;
  message: string;
  /** true bila tagihan sudah berubah menjadi Lunas di server. */
  lunas: boolean;
}

export interface InputPenghuni {
  nama: string;
  nomorHp: string;
  kamarId: string;
  tanggalMasuk?: string;
}

export interface InputKamar {
  nomor: string;
  tipe: string;
  harga: number;
}

/** Baris panel persetujuan klaim di halaman Data Penghuni. */
export interface PermintaanKlaim {
  userId: string;
  nama: string;
  username: string;
  nomorHp: string;
  diajukanPada: string;
  penghuniNama: string | null;
  nomorKamar: string | null;
  statusPenghuni: "Aktif" | "Tidak aktif" | "Tidak ditemukan";
  sudahDipakai: boolean;
}

interface HasilBuatTagihan {
  dibuat: number;
  dilewati: number;
  periode: string;
  message?: string;
  /** true bila permintaan ke server gagal (dibuat = 0 bukan berarti sudah ada). */
  error?: boolean;
}

interface KosContextType {
  kamar: Kamar[];
  penghuni: Penghuni[];
  tagihan: Tagihan[];
  transaksi: Transaksi[];
  keluhan: Keluhan[];
  currentUser: User | null;
  permintaanKlaim: PermintaanKlaim[];

  grafikBulanan: GrafikBulanan[];

  /** true selama permintaan ke API berjalan. */
  memuat: boolean;
  /** false selama sesi awal masih dipulihkan dari token. */
  siap: boolean;

  /** Data penghuni milik akun yang sedang login. */
  penghuniSaya: Penghuni | null;
  kamarSaya: Kamar | null;
  tagihanSaya: Tagihan[];

  login: (username: string, password: string) => Promise<HasilAksi>;
  logout: () => void;
  register: (
    nama: string,
    username: string,
    email: string,
    password: string,
    nomorHp?: string,
  ) => Promise<HasilAksi>;
  lupaPassword: (identifier: string) => Promise<HasilAksi>;
  perbaruiEmail: (email: string) => Promise<HasilAksi>;
  tautkanAkun: (nomorHp: string) => Promise<HasilAksi>;
  batalkanKlaim: () => Promise<HasilAksi>;
  setujuiKlaim: (
    userId: string,
    setujui: boolean,
    catatan?: string,
  ) => Promise<HasilAksi>;
  gantiPassword: (lama: string, baru: string) => Promise<HasilAksi>;
  aturEmailPenghuni: (penghuniId: string, email: string) => Promise<HasilAksi>;

  tambahPenghuni: (penghuniBaru: InputPenghuni) => Promise<HasilAksi>;
  editPenghuni: (id: string, dataBaru: InputPenghuni) => Promise<HasilAksi>;
  keluarPenghuni: (penghuniId: string) => Promise<HasilAksi>;
  hapusDataPenghuniLama: (id: string) => Promise<HasilAksi>;

  tambahTransaksi: (
    transaksiBaru: Omit<Transaksi, "id" | "tanggal">,
  ) => Promise<HasilAksi>;
  ubahStatusKeluhan: (
    id: string,
    status: StatusKeluhan,
  ) => Promise<HasilAksi>;
  tambahKeluhan: (
    keluhanBaru: Omit<Keluhan, "id" | "status" | "tanggal">,
  ) => Promise<HasilAksi>;
  hapusKeluhan: (id: string) => Promise<HasilAksi>;

  tambahKamar: (kamarBaru: InputKamar) => Promise<HasilAksi>;
  editKamar: (id: string, dataBaru: InputKamar) => Promise<HasilAksi>;
  hapusKamar: (id: string) => Promise<HasilAksi>;

  bayarTagihan: (
    id: string,
    metode: string,
    catatan?: string,
    bukti?: File | null,
  ) => Promise<HasilAksi>;
  /** Minta token Snap Midtrans untuk tagihan ini. */
  bayarOnline: (id: string) => Promise<HasilPembayaranOnline>;
  /** Tanya status pesanan Midtrans lalu muat ulang tagihan. */
  cekStatusTagihan: (id: string) => Promise<HasilCekStatus>;
  /** Ambil ulang semua data dari API. */
  muatUlang: () => Promise<void>;
  verifikasiTagihan: (id: string, setujui: boolean) => Promise<HasilAksi>;
  buatTagihanBulanIni: () => Promise<HasilBuatTagihan>;
}

const KosContext = createContext<KosContextType | undefined>(undefined);

const pesanError = (error: unknown): string =>
  error instanceof ApiError
    ? error.message
    : "Terjadi kesalahan. Coba lagi beberapa saat lagi.";

interface ResponsData<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const KosProvider = ({ children }: { children: ReactNode }) => {
  const [kamar, setKamar] = useState<Kamar[]>([]);
  const [penghuni, setPenghuni] = useState<Penghuni[]>([]);
  const [tagihan, setTagihan] = useState<Tagihan[]>([]);
  const [transaksi, setTransaksi] = useState<Transaksi[]>([]);
  const [keluhan, setKeluhan] = useState<Keluhan[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [permintaanKlaim, setPermintaanKlaim] = useState<PermintaanKlaim[]>([]);
  const [grafikBulanan, setGrafikBulanan] = useState<GrafikBulanan[]>([]);
  const [memuat, setMemuat] = useState(false);
  const [siap, setSiap] = useState(false);

  /** Ambil ulang semua data dari API sesuai peran user yang login. */
  const muatData = useCallback(async (user: User | null) => {
    if (!user) {
      setKamar([]);
      setPenghuni([]);
      setTagihan([]);
      setTransaksi([]);
      setKeluhan([]);
      setPermintaanKlaim([]);
      setGrafikBulanan([]);
      return;
    }

    setMemuat(true);
    try {
      const [kamarRes, penghuniRes, tagihanRes, transaksiRes, keluhanRes] =
        await Promise.all([
          apiRequest<ResponsData<Kamar[]>>("/kamar"),
          apiRequest<ResponsData<Penghuni[]>>("/penghuni"),
          apiRequest<ResponsData<Tagihan[]>>("/tagihan"),
          apiRequest<ResponsData<Transaksi[]>>("/transaksi"),
          apiRequest<ResponsData<Keluhan[]>>("/keluhan"),
        ]);

      setKamar(kamarRes.data);
      setPenghuni(penghuniRes.data);
      setTagihan(tagihanRes.data);
      setTransaksi(transaksiRes.data);
      setKeluhan(keluhanRes.data);

      if (user.role === "admin") {
        const [klaimRes, grafikRes] = await Promise.all([
          apiRequest<ResponsData<PermintaanKlaim[]>>("/klaim"),
          apiRequest<ResponsData<GrafikBulanan[]>>("/dashboard/grafik"),
        ]);
        setPermintaanKlaim(klaimRes.data);
        setGrafikBulanan(grafikRes.data);
      } else {
        setPermintaanKlaim([]);
        setGrafikBulanan([]);
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        tokenStore.clear();
        setCurrentUser(null);
      } else {
        console.error("Gagal memuat data SmartKos:", error);
      }
    } finally {
      setMemuat(false);
    }
  }, []);

  // Pulihkan sesi dari token yang tersimpan saat aplikasi dibuka.
  useEffect(() => {
    let aktif = true;

    (async () => {
      try {
        if (tokenStore.get()) {
          const hasil = await apiRequest<{ user: User }>("/auth/me");
          if (!aktif) return;
          setCurrentUser(hasil.user);
          await muatData(hasil.user);
        }
      } catch {
        tokenStore.clear();
      } finally {
        if (aktif) setSiap(true);
      }
    })();

    return () => {
      aktif = false;
    };
  }, [muatData]);

  const login = useCallback(
    async (username: string, password: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ token: string; user: User; message?: string }>(
          "/auth/login",
          { method: "POST", body: { username, password }, token: null },
        );
        tokenStore.set(hasil.token);
        setCurrentUser(hasil.user);
        await muatData(hasil.user);
        return { success: true, message: hasil.message ?? "Login berhasil." };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData],
  );

  const logout = useCallback(() => {
    void apiRequest("/auth/logout", { method: "POST" }).catch(() => undefined);
    tokenStore.clear();
    setCurrentUser(null);
    void muatData(null);
  }, [muatData]);

  /** Kirim aksi ke API lalu muat ulang data; galat diubah menjadi pesan. */
  const jalankan = useCallback(
    async (path: string, opsi: OpsiPermintaan = {}): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message?: string }>(path, opsi);
        await muatData(currentUser);
        return { success: true, message: hasil.message ?? "Berhasil." };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  /** Aksi yang mengubah akun sendiri: ambil ulang user dari /auth/me. */
  const jalankanSesi = useCallback(
    async (path: string, opsi: OpsiPermintaan): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message?: string }>(path, opsi);
        const me = await apiRequest<{ user: User }>("/auth/me");
        setCurrentUser(me.user);
        await muatData(me.user);
        return { success: true, message: hasil.message ?? "Berhasil." };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData],
  );

  const perbaruiEmail = useCallback(
    async (email: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string; user: User }>(
          "/auth/email",
          { method: "PATCH", body: { email } },
        );
        setCurrentUser(hasil.user);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [],
  );

  const buatTagihanBulanIni = useCallback(async (): Promise<HasilBuatTagihan> => {
    try {
      const hasil = await apiRequest<HasilBuatTagihan>("/tagihan/generate", {
        method: "POST",
      });
      await muatData(currentUser);
      return hasil;
    } catch (error) {
      return {
        dibuat: 0,
        dilewati: 0,
        periode: "",
        message: pesanError(error),
        error: true,
      };
    }
  }, [muatData, currentUser]);

  const bayarOnline = useCallback(
    async (id: string): Promise<HasilPembayaranOnline> => {
      try {
        const hasil = await apiRequest<
          ResponsData<{ orderId: string; token: string; clientKey: string }>
        >(`/tagihan/${id}/midtrans`, { method: "POST" });
        return {
          success: true,
          message: hasil.message ?? "Pesanan pembayaran online dibuat.",
          data: hasil.data,
        };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [],
  );

  const cekStatusTagihan = useCallback(
    async (id: string): Promise<HasilCekStatus> => {
      try {
        const hasil = await apiRequest<{ message?: string; data?: Tagihan }>(
          `/tagihan/${id}/cek-status`,
          { method: "POST" },
        );
        await muatData(currentUser);
        return {
          success: true,
          message: hasil.message ?? "Status tagihan diperbarui.",
          lunas: hasil.data?.status === "Lunas",
        };
      } catch (error) {
        return { success: false, message: pesanError(error), lunas: false };
      }
    },
    [muatData, currentUser],
  );

  const muatUlang = useCallback(async () => {
    await muatData(currentUser);
  }, [muatData, currentUser]);

  const penghuniSaya = useMemo<Penghuni | null>(() => {
    if (!currentUser?.penghuniId) return null;
    return penghuni.find((p) => p.id === currentUser.penghuniId) ?? null;
  }, [currentUser, penghuni]);

  const kamarSaya = useMemo<Kamar | null>(
    () =>
      penghuniSaya?.statusAktif
        ? (kamar.find((k) => k.id === penghuniSaya.kamarId) ?? null)
        : null,
    [penghuniSaya, kamar],
  );

  const tagihanSaya = useMemo<Tagihan[]>(() => {
    if (!penghuniSaya) return [];
    return tagihan
      .filter((t) => t.penghuniId === penghuniSaya.id)
      .sort((a, b) => b.periode.localeCompare(a.periode));
  }, [penghuniSaya, tagihan]);

  const value = useMemo<KosContextType>(
    () => ({
      kamar,
      penghuni,
      tagihan,
      transaksi,
      keluhan,
      currentUser,
      permintaanKlaim,
      grafikBulanan,
      memuat,
      siap,
      penghuniSaya,
      kamarSaya,
      tagihanSaya,
      login,
      logout,
      perbaruiEmail,
      buatTagihanBulanIni,
      register: (nama, username, email, password, nomorHp) =>
        jalankan("/auth/register", {
          method: "POST",
          body: { nama, username, email, password, nomorHp: nomorHp?.trim() || undefined },
          token: null,
        }),
      lupaPassword: (identifier) =>
        jalankan("/auth/lupa-password", {
          method: "POST",
          body: { identifier },
          token: null,
        }),
      tautkanAkun: (nomorHp) =>
        jalankanSesi("/auth/klaim", { method: "POST", body: { nomorHp } }),
      batalkanKlaim: () => jalankanSesi("/auth/klaim", { method: "DELETE" }),
      gantiPassword: (lama, baru) =>
        jalankanSesi("/auth/password", { method: "PATCH", body: { lama, baru } }),
      setujuiKlaim: (userId, setujui, catatan) =>
        jalankan(`/klaim/${userId}`, { method: "POST", body: { setujui, catatan } }),
      aturEmailPenghuni: (penghuniId, email) =>
        jalankan(`/penghuni/${penghuniId}/email-akun`, {
          method: "PATCH",
          body: { email },
        }),
      tambahPenghuni: (penghuniBaru) =>
        jalankan("/penghuni", { method: "POST", body: penghuniBaru }),
      editPenghuni: (id, dataBaru) =>
        jalankan(`/penghuni/${id}`, { method: "PATCH", body: dataBaru }),
      keluarPenghuni: (penghuniId) =>
        jalankan(`/penghuni/${penghuniId}/checkout`, { method: "POST" }),
      hapusDataPenghuniLama: (id) =>
        jalankan(`/penghuni/${id}`, { method: "DELETE" }),
      tambahTransaksi: (transaksiBaru) =>
        jalankan("/transaksi", { method: "POST", body: transaksiBaru }),
      ubahStatusKeluhan: (id, status) =>
        jalankan(`/keluhan/${id}/status`, { method: "PATCH", body: { status } }),
      tambahKeluhan: (keluhanBaru) =>
        jalankan("/keluhan", { method: "POST", body: keluhanBaru }),
      hapusKeluhan: (id) => jalankan(`/keluhan/${id}`, { method: "DELETE" }),
      tambahKamar: (kamarBaru) =>
        jalankan("/kamar", { method: "POST", body: kamarBaru }),
      editKamar: (id, dataBaru) =>
        jalankan(`/kamar/${id}`, { method: "PATCH", body: dataBaru }),
      hapusKamar: (id) => jalankan(`/kamar/${id}`, { method: "DELETE" }),
      bayarTagihan: (id, metode, catatan, bukti) => {
        const form = new FormData();
        form.set("metode", metode);
        if (catatan) form.set("catatan", catatan);
        if (bukti) form.set("bukti", bukti);
        return jalankan(`/tagihan/${id}/bayar`, { method: "POST", form });
      },
      bayarOnline,
      cekStatusTagihan,
      muatUlang,
      verifikasiTagihan: (id, setujui) =>
        jalankan(`/tagihan/${id}/verifikasi`, { method: "POST", body: { setujui } }),
    }),
    [
      kamar,
      penghuni,
      tagihan,
      transaksi,
      keluhan,
      currentUser,
      permintaanKlaim,
      grafikBulanan,
      memuat,
      siap,
      penghuniSaya,
      kamarSaya,
      tagihanSaya,
      login,
      logout,
      perbaruiEmail,
      buatTagihanBulanIni,
      bayarOnline,
      cekStatusTagihan,
      muatUlang,
      jalankan,
      jalankanSesi,
    ],
  );

  return <KosContext.Provider value={value}>{children}</KosContext.Provider>;
};

export const useKos = () => {
  const context = useContext(KosContext);
  if (!context) {
    throw new Error("useKos harus digunakan didalam KosProvider");
  }
  return context;
};

export default KosProvider;
