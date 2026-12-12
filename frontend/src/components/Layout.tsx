import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  CalendarClock,
  FileText,
  LayoutDashboard,
  Menu,
  Stethoscope,
  Users,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/patients", label: "Patients", icon: Users, end: false },
  { to: "/doctors", label: "Doctors", icon: Stethoscope, end: false },
  { to: "/appointments", label: "Appointments", icon: CalendarClock, end: false },
  { to: "/medical-records", label: "Medical Records", icon: FileText, end: false },
];

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="app-shell">
      {menuOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className={`sidebar ${menuOpen ? "open" : ""}`} aria-label="Main navigation">
        <div className="brand-row">
          <div className="brand">
            <p className="brand-title">BMSIT Care HMS</p>
            <p className="brand-subtitle">Staff Operations Portal</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-close-btn"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav className="nav-list">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-menu-btn"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
            <span>Menu</span>
          </button>
          <div style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
            Hospital Management System &middot; Synthetic Demo Data
          </div>
          <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>TZ: Asia/Kolkata</div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
