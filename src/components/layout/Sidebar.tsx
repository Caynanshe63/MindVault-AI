import { NavLink } from "react-router-dom";
import { useCurrentUser } from "../../features/auth/auth.api";
import {
  LayoutDashboard,
  FileText,
  Library,
  Folder,
  Bookmark,
  BrainCircuit,
  Settings,
  Sparkles,
  Tags,
  Files,
  Star,
  History,
  ChartNoAxesColumn,
  X,
  ShieldCheck,
} from "lucide-react";

const navigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Insights", path: "/insights", icon: ChartNoAxesColumn },
  { name: "My Notes", path: "/notes", icon: FileText },
  { name: "Knowledge Library", path: "/library", icon: Library },
  { name: "Collections", path: "/collections", icon: Folder },
  { name: "Tags", path: "/tags", icon: Tags },
  { name: "Documents", path: "/documents", icon: Files },
  { name: "Bookmarks", path: "/bookmarks", icon: Bookmark },
  { name: "Favorites", path: "/favorites", icon: Star },
  { name: "Activity", path: "/activity", icon: History },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
    isActive ? "bg-violet-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
  }`;

type SidebarProps = {
  /** Mobile drawer state; ignored on large screens where the sidebar is always shown. */
  open: boolean;
  onClose: () => void;
};

function Sidebar({ open, onClose }: SidebarProps) {
  const { data: user } = useCurrentUser();
  return (
    <>
      {/* Backdrop behind the mobile drawer */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        id="app-sidebar"
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-slate-800 bg-slate-950 p-5 text-white transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:max-w-none lg:shrink-0 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="mb-8 flex items-center gap-3 lg:mb-10">
          <div className="rounded-xl bg-violet-600 p-2">
            <BrainCircuit size={24} />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold">MindVault AI</h1>
            <p className="text-xs text-slate-400">Your Knowledge Hub</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Workspace</p>

          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.name} to={item.path} end={item.path === "/"} className={linkClass}>
                <Icon size={19} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}

          <p className="mb-3 mt-8 text-xs font-semibold uppercase tracking-wider text-slate-500">Intelligence</p>

          <NavLink to="/ai-assistant" className={linkClass}>
            <Sparkles size={19} />
            <span>AI Assistant</span>
          </NavLink>

          {user?.role === "ADMIN" && (
            <>
              <p className="mb-3 mt-8 text-xs font-semibold uppercase tracking-wider text-slate-500">Admin</p>
              <NavLink to="/admin" className={linkClass}>
                <ShieldCheck size={19} />
                <span>Admin Panel</span>
              </NavLink>
            </>
          )}
        </nav>

        {/* Settings */}
        <div className="mt-6 border-t border-slate-800 pt-4">
          <NavLink to="/settings" className={linkClass}>
            <Settings size={19} />
            <span>Settings</span>
          </NavLink>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
