import { useEffect, useRef, useState } from "react";
import { Search, ChevronDown, LogOut, Menu, Settings } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCurrentUser, useLogout } from "../../features/auth/auth.api";
import { useDismiss } from "../../hooks/useDismiss";

function initials(name: string | null, email: string) {
  const source = name?.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : source.slice(0, 2);
  return letters.toUpperCase();
}

function Topbar({ onMenu, menuOpen: navOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd+K focuses the global search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useDismiss(menuRef, menuOpen, () => setMenuOpen(false));

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-800 bg-slate-950/95 px-4 backdrop-blur sm:gap-4 sm:px-6 lg:h-20 lg:px-8">
      {/* Mobile menu button */}
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open menu"
        aria-controls="app-sidebar"
        aria-expanded={navOpen}
        className="-ml-1 rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white lg:hidden"
      >
        <Menu size={22} />
      </button>

      {/* Search */}
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const q = searchRef.current?.value.trim() ?? "";
          navigate(q ? `/library?search=${encodeURIComponent(q)}` : "/library");
          if (searchRef.current) searchRef.current.value = "";
          searchRef.current?.blur();
        }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5 focus-within:border-violet-500 sm:max-w-md sm:px-4 lg:py-3"
      >
        <Search size={18} className="shrink-0 text-slate-400" />
        <input
          ref={searchRef}
          type="search"
          aria-label="Search your knowledge"
          placeholder="Search your knowledge..."
          className="w-full min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
        />
        <kbd className="hidden shrink-0 text-xs text-slate-500 md:inline">Ctrl K</kbd>
      </form>

      {/* Profile */}
      {user && (
        <div className="relative ml-auto shrink-0" ref={menuRef}>
          <button
            type="button"
            className="flex items-center gap-3"
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-sm font-semibold text-white lg:h-10 lg:w-10">
              {initials(user.name, user.email)}
            </div>

            <div className="hidden text-left md:block">
              <p className="max-w-40 truncate text-sm font-medium text-white">{user.name ?? user.email}</p>
              <p className="text-xs text-slate-400">{user.plan === "PRO" ? "Pro Plan" : "Free Plan"}</p>
            </div>

            <ChevronDown size={16} className={`hidden text-slate-400 transition sm:block ${menuOpen ? "rotate-180" : ""}`} />
          </button>

          {menuOpen && (
            <div role="menu" className="absolute right-0 z-20 mt-3 w-60 overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-xl">
              <div className="border-b border-slate-800 px-4 py-3">
                <p className="truncate text-sm font-medium text-white">{user.name}</p>
                <p className="truncate text-xs text-slate-400">{user.email}</p>
              </div>

              <Link
                to="/settings"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <Settings size={16} />
                Settings
              </Link>

              <button
                type="button"
                role="menuitem"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-slate-800 hover:text-red-300 disabled:opacity-60"
              >
                <LogOut size={16} />
                {logout.isPending ? "Logging out..." : "Log out"}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

export default Topbar;
