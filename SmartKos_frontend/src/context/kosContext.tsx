import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiRequest, tokenStore } from "../api/client";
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

  const register = useCallback(
    async (
      nama: string,
      username: string,
      email: string,
      password: string,
      nomorHp?: string,
    ): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/auth/register", {
          method: "POST",
          body: {
            nama,
            username,
            email,
            password,
            nomorHp: nomorHp?.trim() || undefined,
          },
          token: null,
        });
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [],
  );

  const lupaPassword = useCallback(
    async (identifier: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/auth/lupa-password", {
          method: "POST",
          body: { identifier },
          token: null,
        });
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [],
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

  const tautkanAkun = useCallback(
    async (nomorHp: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/auth/klaim", {
          method: "POST",
          body: { nomorHp },
        });
        const me = await apiRequest<{ user: User }>("/auth/me");
        setCurrentUser(me.user);
        await muatData(me.user);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData],
  );

  const batalkanKlaim = useCallback(async (): Promise<HasilAksi> => {
    try {
      const hasil = await apiRequest<{ message: string }>("/auth/klaim", {
        method: "DELETE",
      });
      const me = await apiRequest<{ user: User }>("/auth/me");
      setCurrentUser(me.user);
      await muatData(me.user);
      return { success: true, message: hasil.message };
    } catch (error) {
      return { success: false, message: pesanError(error) };
    }
  }, [muatData]);

  const setujuiKlaim = useCallback(
    async (userId: string, setujui: boolean, catatan?: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(`/klaim/${userId}`, {
          method: "POST",
          body: { setujui, catatan },
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const gantiPassword = useCallback(
    async (lama: string, baru: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/auth/password", {
          method: "PATCH",
          body: { lama, baru },
        });
        const me = await apiRequest<{ user: User }>("/auth/me");
        setCurrentUser(me.user);
        // Muat ulang data setelah wajib-ganti-password selesai; sebelumnya
        // endpoint data ditolak backend selama password sementara belum diganti.
        await muatData(me.user);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData],
  );

  const aturEmailPenghuni = useCallback(
    async (penghuniId: string, email: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(
          `/penghuni/${penghuniId}/email-akun`,
          { method: "PATCH", body: { email } },
        );
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const tambahPenghuni = useCallback(
    async (penghuniBaru: InputPenghuni): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/penghuni", {
          method: "POST",
          body: penghuniBaru,
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const editPenghuni = useCallback(
    async (id: string, dataBaru: InputPenghuni): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(`/penghuni/${id}`, {
          method: "PATCH",
          body: dataBaru,
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const keluarPenghuni = useCallback(
    async (penghuniId: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(
          `/penghuni/${penghuniId}/checkout`,
          { method: "POST" },
        );
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const hapusDataPenghuniLama = useCallback(
    async (id: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(`/penghuni/${id}`, {
          method: "DELETE",
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const tambahTransaksi = useCallback(
    async (transaksiBaru: Omit<Transaksi, "id" | "tanggal">): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/transaksi", {
          method: "POST",
          body: transaksiBaru,
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const ubahStatusKeluhan = useCallback(
    async (id: string, status: StatusKeluhan): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(`/keluhan/${id}/status`, {
          method: "PATCH",
          body: { status },
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const tambahKeluhan = useCallback(
    async (
      keluhanBaru: Omit<Keluhan, "id" | "status" | "tanggal">,
    ): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/keluhan", {
          method: "POST",
          body: keluhanBaru,
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const hapusKeluhan = useCallback(
    async (id: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(`/keluhan/${id}`, {
          method: "DELETE",
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const tambahKamar = useCallback(
    async (kamarBaru: InputKamar): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>("/kamar", {
          method: "POST",
          body: kamarBaru,
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const editKamar = useCallback(
    async (id: string, dataBaru: InputKamar): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(`/kamar/${id}`, {
          method: "PATCH",
          body: dataBaru,
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const hapusKamar = useCallback(
    async (id: string): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(`/kamar/${id}`, {
          method: "DELETE",
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const bayarTagihan = useCallback(
    async (
      id: string,
      metode: string,
      catatan?: string,
      bukti?: File | null,
    ): Promise<HasilAksi> => {
      try {
        const form = new FormData();
        form.set("metode", metode);
        if (catatan) form.set("catatan", catatan);
        if (bukti) form.set("bukti", bukti);

        const hasil = await apiRequest<{ message: string }>(`/tagihan/${id}/bayar`, {
          method: "POST",
          form,
        });
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
  );

  const verifikasiTagihan = useCallback(
    async (id: string, setujui: boolean): Promise<HasilAksi> => {
      try {
        const hasil = await apiRequest<{ message: string }>(
          `/tagihan/${id}/verifikasi`,
          { method: "POST", body: { setujui } },
        );
        await muatData(currentUser);
        return { success: true, message: hasil.message };
      } catch (error) {
        return { success: false, message: pesanError(error) };
      }
    },
    [muatData, currentUser],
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
      register,
      login,
      logout,
      lupaPassword,
      perbaruiEmail,
      tautkanAkun,
      batalkanKlaim,
      setujuiKlaim,
      gantiPassword,
      aturEmailPenghuni,
      tambahPenghuni,
      editPenghuni,
      keluarPenghuni,
      hapusDataPenghuniLama,
      tambahTransaksi,
      ubahStatusKeluhan,
      tambahKeluhan,
      hapusKeluhan,
      tambahKamar,
      editKamar,
      hapusKamar,
      bayarTagihan,
      verifikasiTagihan,
      buatTagihanBulanIni,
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
      register,
      login,
      logout,
      lupaPassword,
      perbaruiEmail,
      tautkanAkun,
      batalkanKlaim,
      setujuiKlaim,
      gantiPassword,
      aturEmailPenghuni,
      tambahPenghuni,
      editPenghuni,
      keluarPenghuni,
      hapusDataPenghuniLama,
      tambahTransaksi,
      ubahStatusKeluhan,
      tambahKeluhan,
      hapusKeluhan,
      tambahKamar,
      editKamar,
      hapusKamar,
      bayarTagihan,
      verifikasiTagihan,
      buatTagihanBulanIni,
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
