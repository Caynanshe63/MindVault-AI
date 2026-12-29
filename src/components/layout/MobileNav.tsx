import { NavLink } from "react-router-dom";
import { FileText, LayoutDashboard, Library, Menu, Sparkles } from "lucide-react";

const tabs = [
  { name: "Home", path: "/", icon: LayoutDashboard },
  { name: "Notes", path: "/notes", icon: FileText },
  { name: "Library", path: "/library", icon: Library },
  { name: "AI", path: "/ai-assistant", icon: Sparkles },
];

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
    isActive ? "text-violet-400" : "text-slate-400 active:text-white"
  }`;

/** Thumb-reachable navigation for phones; the full sidebar opens from "More". Hidden on large screens. */
function MobileNav({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex max-w-lg">
        {tabs.map(({ name, path, icon: Icon }) => (
          <NavLink key={path} to={path} end={path === "/"} className={tabClass}>
            <Icon size={21} aria-hidden />
            {name}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onMenu}
          aria-label="More pages"
          aria-expanded={menuOpen}
          aria-controls="app-sidebar"
          className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-400 active:text-white"
        >
          <Menu size={21} aria-hidden />
          More
        </button>
      </div>
    </nav>
  );
}

export default MobileNav;
