import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

interface BackLinkProps {
  to?: string;
  children?: string;
}

/** Tautan kembali ke halaman sebelumnya di dalam aplikasi. */
export default function BackLink({
  to = "/dashboard",
  children = "Ringkasan",
}: BackLinkProps) {
  return (
    <Link to={to} className="back-link">
      <ArrowLeft size={16} aria-hidden="true" />
      <span>{children}</span>
    </Link>
  );
}
