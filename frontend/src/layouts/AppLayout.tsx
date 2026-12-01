import { useQuery } from "@tanstack/react-query";
import { Bell, Bot, CalendarDays, HeartPulse, Home, LayoutDashboard, LogOut, Menu, PiggyBank, Settings, ShieldCheck, Sprout, Tractor, Users, X } from "lucide-react";
import * as React from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { FarmSelect } from "@/components/FarmSelect";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/services/api";
import { cn } from "@/utils/cn";

const farmerNav = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/farms", label: "Farms", icon: Tractor },
  { to: "/app/livestock", label: "Livestock", icon: Sprout },
  { to: "/app/breeding", label: "Breeding", icon: Users },
  { to: "/app/breeding/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/app/health", label: "Animal health", icon: HeartPulse },
  { to: "/app/finance", label: "Finance", icon: PiggyBank },
  { to: "/app/assistant", label: "AI assistant", icon: Bot },
  { to: "/app/notifications", label: "Notifications", icon: Bell },
  { to: "/app/settings", label: "Settings", icon: Settings },
];
const adminNav = [
  { to: "/admin", label: "Admin dashboard", icon: ShieldCheck, end: true },
  { to: "/admin/users", label: "User management", icon: Users },
];

export default function AppLayout({ admin = false }: { admin?: boolean }) {
  const { profile, isAdmin, signOut } = useAuth();
  const [open, setOpen] = React.useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  React.useEffect(() => setOpen(false), [loc.pathname]);

  const unread = useQuery({
    queryKey: ["notifications", "unread"], queryFn: () => api.get<{ count: number }>("/notifications/unread-count"),
    enabled: !admin, refetchInterval: 60_000,
  });
  const items = admin ? adminNav : farmerNav;

  const links = (
    <nav aria-label="Main" className="flex flex-col gap-1 p-3">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => cn(
          "flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
          isActive ? "bg-white/15 text-white" : "text-forest-100 hover:bg-white/10 hover:text-white")}>
          <Icon className="h-5 w-5" aria-hidden />{label}
          {label === "Notifications" && !!unread.data?.count && (
            <span className="ml-auto rounded-full bg-gold px-2 text-xs font-bold text-charcoal">{unread.data.count}</span>)}
        </NavLink>
      ))}
      {isAdmin && (
        <NavLink to={admin ? "/app" : "/admin"} className="mt-3 flex min-h-[44px] items-center gap-3 rounded-lg border border-white/20 px-3 text-sm font-medium text-forest-100 hover:bg-white/10">
          {admin ? <Home className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}{admin ? "Back to farm view" : "Administration"}
        </NavLink>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 bg-forest lg:block">
        <div className="p-5"><Link to={admin ? "/admin" : "/app"}><Logo light /></Link></div>
        {links}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-72 max-w-[85vw] overflow-y-auto bg-forest">
            <div className="flex items-center justify-between p-5"><Logo light /><button aria-label="Close menu" onClick={() => setOpen(false)} className="p-2 text-white"><X /></button></div>
            {links}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-gray-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 hover:bg-gray-100 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-6 w-6" /></button>
          {!admin && <FarmSelect />}
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            {!admin && (
              <Link to="/app/notifications" aria-label="Notifications" className="relative rounded-lg p-2 hover:bg-gray-100">
                <Bell className="h-5 w-5" />
                {!!unread.data?.count && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-gold" />}
              </Link>
            )}
            <span className="hidden text-sm font-medium sm:inline">{profile?.full_name}</span>
            <button onClick={async () => { await signOut(); nav("/login"); }} className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-gray-100">
              <LogOut className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
