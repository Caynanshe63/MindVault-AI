
import { NavLink } from "react-router-dom";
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
} from "lucide-react";

const navigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "My Notes", path: "/notes", icon: FileText },
  { name: "Knowledge Library", path: "/library", icon: Library },
  { name: "Collections", path: "/collections", icon: Folder },
  { name: "Tags", path: "/tags", icon: Tags },
  { name: "Documents", path: "/documents", icon: Files },
  { name: "Bookmarks", path: "/bookmarks", icon: Bookmark },
  { name: "Favorites", path: "/favorites", icon: Star },
  { name: "Activity", path: "/activity", icon: History },
];

function Sidebar() {
  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-800 bg-slate-950 p-5 text-white">
      {/* Brand */}
      <div className="mb-10 flex items-center gap-3">
        <div className="rounded-xl bg-violet-600 p-2">
          <BrainCircuit size={24} />
        </div>

        <div>
          <h1 className="text-lg font-bold">MindVault AI</h1>
          <p className="text-xs text-slate-400">
            Your Knowledge Hub
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>

        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "bg-violet-600 text-white"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`
              }
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}

        <p className="mb-3 mt-8 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Intelligence
        </p>

        <NavLink
          to="/ai-assistant"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
              isActive
                ? "bg-violet-600 text-white"
                : "text-slate-400 hover:bg-slate-800 hover:text-white"
            }`
          }
        >
          <Sparkles size={19} />
          <span>AI Assistant</span>
        </NavLink>
      </nav>

      {/* Settings */}
      <div className="border-t border-slate-800 pt-4">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
              isActive
                ? "bg-violet-600 text-white"
                : "text-slate-400 hover:bg-slate-800 hover:text-white"
            }`
          }
        >
          <Settings size={19} />
          <span>Settings</span>
        </NavLink>
      </div>
    </aside>
  );
}

export default Sidebar;
