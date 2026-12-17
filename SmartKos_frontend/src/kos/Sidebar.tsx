import {
  Building2,
  LayoutDashboard,
  DoorOpen,
  Users,
  Wallet,
  MessageSquare,
  LogOut,
  Receipt,
  UserRound,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useKos } from "../context/kosContext";
import { daftarPengingat } from "../utils/pengingat";

const adminMenus = [
  ["/dashboard", "Ringkasan", LayoutDashboard],
  ["/kamar", "Manajemen kamar", DoorOpen],
  ["/penghuni", "Data penghuni", Users],
  ["/keuangan", "Keuangan", Wallet],
  ["/keluhan", "Laporan penghuni", MessageSquare],
] as const;

const penghuniMenus = [
  ["/dashboard", "Ringkasan", LayoutDashboard],
  ["/tagihan-saya", "Tagihan saya", Receipt],
  ["/keluhan-saya", "Lapor keluhan", MessageSquare],
  ["/profil", "Profil saya", UserRound],
] as const;

export default function Sidebar() {
  const { currentUser, logout, tagihan, tagihanSaya } = useKos();

  const isAdmin = currentUser?.role === "admin";
  const displayMenus = isAdmin ? adminMenus : penghuniMenus;
  const menuPengingat = isAdmin ? "/keuangan" : "/tagihan-saya";
  const jumlahPengingat = daftarPengingat(isAdmin ? tagihan : tagihanSaya).length;
  return (
    <aside className="sidebar">
      <NavLink
        to="/dashboard"
        className="brand"
        aria-label="SmartKos: Ringkasan"
      >
        <span className="brand-icon">
          <Building2 size={20} aria-hidden="true" />
        </span>
        <span>
          smartkos<span className="brand-dot">.</span>
        </span>
      </NavLink>
      <p className="nav-label">{isAdmin ? "Ruang kerja" : "Ruang penghuni"}</p>
      <nav aria-label="Menu dashboard" className="sidebar-nav">
        {displayMenus.map(([path, label, Icon]) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
            {jumlahPengingat > 0 && path === menuPengingat && (
              <span
                className="nav-badge"
                aria-label={`${jumlahPengingat} tagihan jatuh tempo`}
              >
                {jumlahPengingat}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-account">
        <span className="avatar">
          {currentUser?.username?.slice(0, 1).toUpperCase() || "U"}
        </span>
        <div>
          <strong>{currentUser?.nama || currentUser?.username}</strong>
          <small>{isAdmin ? "Pengelola" : "Penghuni"}</small>
        </div>
      </div>
      <button type="button" onClick={logout} className="logout-button">
        <LogOut size={15} aria-hidden="true" />
        <span>Keluar</span>
      </button>
    </aside>
  );
}
