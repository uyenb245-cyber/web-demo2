import React from "react";
import { 
  LayoutDashboard, 
  BookOpen, 
  Bookmark, 
  GitPullRequest, 
  Users, 
  Sliders, 
  Database, 
  BellRing,
  Award
} from "lucide-react";

interface SidebarProps {
  role: "admin" | "librarian";
  activeSubTab: string;
  onSubTabChange: (tab: string) => void;
  userName: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  role,
  activeSubTab,
  onSubTabChange,
  userName,
}) => {
  const adminMenuItems = [
    { id: "overview", label: "Analytics Overview", icon: LayoutDashboard },
    { id: "users", label: "User Accounts", icon: Users },
    { id: "settings", label: "System Parameters", icon: Sliders },
    { id: "backup", label: "Database Backups", icon: Database },
  ];

  const librarianMenuItems = [
    { id: "overview", label: "Dashboard Overview", icon: LayoutDashboard },
    { id: "books", label: "Books Inventory", icon: BookOpen },
    { id: "categories", label: "Categories Grid", icon: Bookmark },
    { id: "requests", label: "Borrow Transactions", icon: GitPullRequest },
    { id: "shelves", label: "Shelf Layout Mapping", icon: Award },
    { id: "members", label: "Members Roster", icon: Users },
    { id: "announcements", label: "Broadcaster Board", icon: BellRing },
  ];

  const items = role === "admin" ? adminMenuItems : librarianMenuItems;

  return (
    <aside 
      className="w-full md:w-64 bg-[#0F172A] text-white flex flex-col shrink-0 border-r border-slate-700/40 shadow-sm md:min-h-[calc(100vh-4rem)]"
      id="dashboard-sidebar"
    >
      {/* Sidebar Header Block */}
      <div className="p-6 border-b border-slate-700/50 bg-[#0B0F19]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center font-extrabold text-white">SL</div>
          <div>
            <span className="text-base font-bold tracking-tight text-white block leading-tight">SmartLibrary</span>
            <span className="text-[10px] text-slate-400 block font-mono tracking-wider uppercase">Portal Console</span>
          </div>
        </div>
      </div>

      {/* Navigation list */}
      <nav className="flex-1 p-4 space-y-1.5">
        <p className="text-[10px] font-mono font-bold tracking-widest text-slate-500 uppercase px-3 mb-2">
          Management
        </p>
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeSubTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSubTabChange(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition-all ${
                isActive
                  ? "bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-550/25"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* User Session Footer Block */}
      <div className="p-4 border-t border-slate-700/50 bg-[#0B0F19]/50">
        <div className="bg-slate-800/50 p-3 rounded-lg flex items-center gap-3 border border-slate-700/30">
          <div className="w-9 h-9 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-extrabold border-2 border-slate-600 text-white uppercase shrink-0">
            {userName ? userName.substring(0, 2) : "JD"}
          </div>
          <div className="flex-1 min-w-0 text-left">
            <div className="text-xs font-semibold text-white truncate leading-tight">{userName}</div>
            <div className="text-[10px] text-slate-400 font-mono mt-0.5 capitalize">{role} account</div>
          </div>
        </div>
      </div>
    </aside>
  );
};
