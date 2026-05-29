import React, { useState, useEffect } from "react";
import { 
  Users, 
  Sliders, 
  Database, 
  Trash2, 
  Shield, 
  Key, 
  RefreshCw, 
  Download, 
  Upload, 
  CheckCircle,
  HelpCircle,
  AlertTriangle,
  Award,
  Wallet,
  Settings,
  ChevronRight,
  Sparkles
} from "lucide-react";
import { Sidebar } from "../components/Sidebar";
import { api } from "../services/api";
import { User, SystemSetting, Book, Category } from "../types";
import { OverviewDashboard } from "../components/OverviewDashboard";
import { MemberAnalytics } from "../components/MemberAnalytics";
import { toast } from "react-hot-toast";

interface AdminDashboardProps {
  user: User;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user }) => {
  const [subTab, setSubTab] = useState("overview");

  // System States
  const [users, setUsers] = useState<User[]>([]);
  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [borrowRequests, setBorrowRequests] = useState<any[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState<User | null>(null);

  // Stats
  const [stats, setStats] = useState({
    booksCount: 0,
    requestsCount: 0,
    pendingCount: 0,
    overdueCount: 0,
  });

  // Action states
  const [resettingUser, setResettingUser] = useState<User | null>(null);
  const [newPass, setNewPass] = useState("");
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [alertErr, setAlertErr] = useState<string | null>(null);

  // JSON Import Backup
  const [importLoading, setImportLoading] = useState(false);

  const loadAdminMetrics = async () => {
    try {
      const [uList, sList, bList, rList, cList] = await Promise.all([
        api.users.list(),
        api.system.getSettings(),
        api.books.list(),
        api.borrow.list(),
        api.categories.list(),
      ]);
      setUsers(uList);
      
      const requiredKeys = [
        { key: "library_name", value: "Smart Library System" },
        { key: "max_borrow_days", value: "14" },
        { key: "fine_per_day", value: "2.00" },
        { key: "grace_period", value: "0" },
        { key: "currency", value: "$" },
        { key: "enable_ai_assistant", value: "true" }
      ];
      
      const mergedSettings = [...sList];
      requiredKeys.forEach(req => {
        if (!mergedSettings.some(s => s.key === req.key)) {
          mergedSettings.push({ key: req.key, value: req.value });
        }
      });
      setSettings(mergedSettings);
      
      setBorrowRequests(rList);
      setBooks(bList);
      setCategories(cList);

      setStats({
        booksCount: bList.length,
        requestsCount: rList.length,
        pendingCount: rList.filter((r) => r.status === "pending").length,
        overdueCount: rList.filter((r) => r.status === "overdue").length,
      });
    } catch (e) {
      console.error("Admin data sync offline", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminMetrics();
  }, [subTab]);

  useEffect(() => {
    const handleSync = () => {
      loadAdminMetrics();
    };
    window.addEventListener("library-updates", handleSync);
    return () => {
      window.removeEventListener("library-updates", handleSync);
    };
  }, [subTab]);

  // Handle Mutating Roles
  const handleRoleChange = async (userId: string, targetRole: "admin" | "librarian" | "user") => {
    try {
      await api.users.update(userId, { role: targetRole });
      setAlertMsg("User role updated successfully");
      loadAdminMetrics();
      setTimeout(() => setAlertMsg(null), 2500);
    } catch (err: any) {
      setAlertErr(err.message || "Failed to alter privileges");
      setTimeout(() => setAlertErr(null), 2500);
    }
  };

  // Handle Password Resets
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser || !newPass) return;

    try {
      await api.users.resetPassword(resettingUser.id, newPass);
      setAlertMsg(`Credentials reset successfully for "${resettingUser.full_name}"`);
      setResettingUser(null);
      setNewPass("");
      setTimeout(() => setAlertMsg(null), 2500);
    } catch (err: any) {
      setAlertErr(err.message || "Credential override failure");
      setTimeout(() => setAlertErr(null), 2500);
    }
  };

  // Handle Deleting Users
  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm("Verify deleting account? Active borrow histories will be cleared.")) return;

    try {
      await api.users.delete(userId);
      setAlertMsg("User account deleted and cascade files cleaned");
      loadAdminMetrics();
      setTimeout(() => setAlertMsg(null), 2500);
    } catch (err: any) {
      setAlertErr(err.message || "Deletions failed");
      setTimeout(() => setAlertErr(null), 2500);
    }
  };

  // Settings modification
  const handleSettingChange = (key: string, value: string) => {
    setSettings((prev) =>
      prev.map((s) => (s.key === key ? { ...s, value } : s))
    );
  };

  const handleSaveSettings = async () => {
    try {
      await api.system.updateSettings(settings);
      setAlertMsg("Global parameters applied successfully!");
      setTimeout(() => setAlertMsg(null), 2500);
    } catch (err: any) {
      setAlertErr(err.message || "Verify permissions error");
    }
  };

  // Database Restores JSON Import
  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportLoading(true);
    setAlertMsg(null);
    setAlertErr(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        const res = await api.system.restore(json);
        setAlertMsg(res.message);
        loadAdminMetrics();
      } catch (err: any) {
        setAlertErr(err.message || "Invalid database file format");
      } finally {
        setImportLoading(false);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col md:flex-row min-h-[calc(100vh-4rem)]">
      {/* Sidebar widgets links */}
      <Sidebar 
        role="admin" 
        activeSubTab={subTab} 
        onSubTabChange={(tab) => setSubTab(tab)} 
        userName={user.full_name}
      />

      {/* Main Container */}
      <main className="flex-1 p-6 sm:p-8 bg-slate-50/55 text-left overflow-y-auto">
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-28 bg-white border border-slate-200 rounded-xl" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl" />)}
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-200">
            
            {/* Action Alert labels */}
            {(alertMsg || alertErr) && (
              <div className={`p-4 rounded-xl border flex items-center gap-2 text-xs leading-normal ${
                alertMsg ? "bg-emerald-50 border-emerald-100 text-emerald-800" : "bg-rose-50 border-rose-100 text-rose-800"
               }`}>
                <CheckCircle className="w-4 h-4 shrink-0" />
                <p>{alertMsg || alertErr}</p>
              </div>
            )}

            {/* TAB 1: SYSTEM REPORT & ANALYTICS OVERVIEW */}
            {subTab === "overview" && (
              <OverviewDashboard
                user={user}
                books={books}
                requests={borrowRequests}
                users={users}
                categories={categories}
                onAddBook={() => {
                  toast.success("Tip: Switch to your librarian role or contact the desk receptionist to register library items.");
                }}
                onImportBooksCsv={() => {
                  toast.success("Delegate permissions: Librarians can run CSV sync actions under the Circulation control panel.");
                }}
                onImportMembersCsv={() => {
                  setSubTab("users");
                  toast.success("Quick route: Navigate to the User tab directly to review system enrollment records.");
                }}
                onExportBackup={() => {
                  setSubTab("backup");
                  toast.success("Quick route: Navigated to Database Snapshot backups page.");
                }}
                onAddMember={() => {
                  setSubTab("users");
                  toast.success("Enrollment: Assign client privileges in the user catalog grid.");
                }}
              />
            )}

            {/* TAB 2: USER PRIVILEGES CONTROL WORKSPACE */}
            {subTab === "users" && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
                <div>
                  <h3 className="font-sans font-bold text-base text-slate-900">System Enrollment & Role Controls</h3>
                  <p className="text-xs text-slate-400 mt-1">Audit active accounts, change administrative privileges, update passwords, or terminate users.</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs divide-y divide-slate-100">
                    <thead className="bg-slate-50 font-mono text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                      <tr>
                        <th className="px-4 py-3">User ID</th>
                        <th className="px-4 py-3">Full Academic Name</th>
                        <th className="px-4 py-3">Email Address</th>
                        <th className="px-4 py-3">Active Role Badge</th>
                        <th className="px-4 py-3 text-right">Administrative controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/20">
                          <td className="px-4 py-4 font-mono text-[10px] text-slate-400 font-semibold">{u.id}</td>
                          <td className="px-4 py-4 font-bold text-slate-900">{u.full_name}</td>
                          <td className="px-4 py-4 font-mono text-slate-600 font-semibold">{u.email}</td>
                          <td className="px-4 py-4">
                            <select
                              value={u.role}
                              onChange={(e) => handleRoleChange(u.id, e.target.value as any)}
                              className="text-xs p-1 bg-slate-50 border border-slate-150 rounded-lg outline-none font-bold"
                            >
                              <option value="user">USER (STUDENT)</option>
                              <option value="librarian">LIBRARIAN</option>
                              <option value="admin">SYSTEM ADMIN</option>
                            </select>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setShowAnalyticsModal(u)}
                                className="p-1 px-2 border hover:bg-indigo-50 border-indigo-150 text-indigo-700 rounded-lg flex items-center gap-1 text-[11px]"
                                title="Intellectual standing metrics and charts"
                              >
                                <Sparkles className="w-3 h-3 text-indigo-505" />
                                Analytics
                              </button>
                              <button
                                onClick={() => setResettingUser(u)}
                                className="p-1 px-2 border hover:bg-slate-50 border-slate-150 text-slate-500 rounded-lg flex items-center gap-1 text-[11px]"
                                title="Override key"
                              >
                                <Key className="w-3 h-3 text-slate-400" />
                                Reset Pass
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u.id)}
                                className="p-1 px-2 border hover:bg-rose-50 border-slate-150 text-slate-400 hover:text-rose-600 rounded-lg text-[11px]"
                                title="Terminate user"
                              >
                                Terminate
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: CONFIGURE SYSTEM PARAMETERS */}
            {subTab === "settings" && (
              <div className="space-y-6 text-left">
                {/* Global Settings */}
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
                  <div>
                    <h3 className="font-sans font-bold text-base text-slate-900 flex items-center gap-2">
                      <Settings className="w-5 h-5 text-indigo-500" />
                      Global Library Configurations
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">Specify brand identity. Changes apply immediately across all modules.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
                    {/* Library Name */}
                    {settings.filter(s => ["library_name", "enable_ai_assistant"].includes(s.key)).map((setting) => (
                      <div key={setting.key} className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                          {setting.key.replace(/_/g, " ")}
                        </label>
                        <input
                          type="text"
                          value={setting.value}
                          onChange={(e) => handleSettingChange(setting.key, e.target.value)}
                          className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg font-medium"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Overdue & Fine Policies Settings Card */}
                <div className="bg-white border border-indigo-150 rounded-3xl p-6 shadow-sm space-y-6 border-l-4 border-l-indigo-600 animate-in fade-in duration-250">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-600 mb-2">
                      Rules Engine
                    </span>
                    <h3 className="font-sans font-bold text-base text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-indigo-600" />
                      Fine & Overdue Management Policies
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Configure parameters for automatic fine computation. When borrowers exceed tenure guidelines, these policies calculate cumulative penalties.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {/* Fine Per Day */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Fine Per Day
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">
                          {settings.find(s => s.key === "currency")?.value || "$"}
                        </span>
                        <input
                          type="text"
                          value={settings.find(s => s.key === "fine_per_day")?.value || "0.50"}
                          onChange={(e) => handleSettingChange("fine_per_day", e.target.value)}
                          className="w-full text-xs p-2.5 pl-8 bg-slate-50 border border-slate-200 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg font-mono font-medium text-slate-800"
                          placeholder="0.50"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400">Charge per late calendar day.</p>
                    </div>

                    {/* Currency Symbol */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Currency Symbol
                      </label>
                      <input
                        type="text"
                        value={settings.find(s => s.key === "currency")?.value || "$"}
                        onChange={(e) => handleSettingChange("currency", e.target.value)}
                        className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg font-mono font-medium text-slate-800"
                        placeholder="$"
                      />
                      <p className="text-[10px] text-slate-400">Prefix displayed on fine bills.</p>
                    </div>

                    {/* Max Borrow Duration */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Max Borrow Duration
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={settings.find(s => s.key === "max_borrow_days")?.value || "14"}
                          onChange={(e) => handleSettingChange("max_borrow_days", e.target.value)}
                          className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg font-mono font-medium text-slate-800"
                          placeholder="14"
                        />
                        <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 font-semibold">Days</span>
                      </div>
                      <p className="text-[10px] text-slate-400">Default standard loan tenure.</p>
                    </div>

                    {/* Grace Period */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Grace Period
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={settings.find(s => s.key === "grace_period")?.value || "0"}
                          onChange={(e) => handleSettingChange("grace_period", e.target.value)}
                          className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg font-mono font-medium text-slate-800"
                          placeholder="0"
                        />
                        <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 font-semibold">Days</span>
                      </div>
                      <p className="text-[10px] text-slate-400">Days late allowed with zero penalty.</p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleSaveSettings}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm hover:shadow active:scale-95 flex items-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Save policies and parameters
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: FILE BACKUPS & BACKWARD MYSQL RESTORES */}
            {subTab === "backup" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left">
                {/* Export section */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
                  <h3 className="font-sans font-bold text-base text-slate-900">Backup Database Utilities</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Download consistent snapshots of active database metrics representing tables for books, users, borrow requests, favorites, and announcements. snap exports as compact JSON.
                  </p>
                  <div className="flex gap-2.5 pt-2">
                    <a
                      href="/api/system/backup"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-sm active:scale-95"
                    >
                      <Download className="w-4 h-4 text-white/80" />
                      Download schema snapshot (JSON)
                    </a>
                  </div>
                </div>

                {/* Import section */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
                  <h3 className="font-sans font-bold text-base text-slate-900">Restore Schema Snapshot</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Import existing database files to restore library metrics, catalog registries, accounts, and histories instantly.
                  </p>

                  <div className="border border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-6 text-center transition cursor-pointer relative bg-slate-50/50">
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportBackup}
                      disabled={importLoading}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <span className="block text-xs font-bold text-slate-900">
                      {importLoading ? "Restoring system blocks..." : "Upload backup .json file"}
                    </span>
                    <span className="block text-[10px] text-slate-400 mt-1 font-mono">Accepts native Smart Snap format only</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* OVERRIDE PASSWORD DIALOG */}
      {resettingUser && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm text-left relative">
            <h3 className="font-sans font-bold text-sm text-slate-950 flex items-center gap-1.5 mb-2">
              <Key className="w-4 h-4 text-slate-400" />
              Secret Override Credentials
            </h3>
            <p className="text-[11px] text-slate-400 leading-normal mb-4">
              Write a temporary password for <strong>"{resettingUser.full_name}"</strong>. The password hash registers immediately.
            </p>

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  New Password Key
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. TempSec123"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-150 rounded-lg outline-none"
                  id="admin-reset-pw-text"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResettingUser(null);
                    setNewPass("");
                  }}
                  className="flex-1 py-2 bg-slate-50 hover:bg-slate-105 text-slate-600 rounded-xl text-xs font-semibold transition animate-in font-sans"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-slate-950 text-white rounded-xl text-xs font-bold transition hover:bg-slate-900 shadow-sm"
                >
                  Confirm Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. INTERACTIVE MEMBER DEEP ANALYTICS MODAL */}
      {showAnalyticsModal && (
        <div className="fixed inset-0 bg-slate-910/70 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 md:p-10 z-50 overflow-y-auto text-left">
          <div className="bg-slate-50 border border-slate-200 shadow-2xl rounded-3xl p-6 md:p-8 max-w-5xl w-full max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-250">
            <MemberAnalytics 
              member={showAnalyticsModal} 
              requests={borrowRequests} 
              books={books} 
              categories={categories} 
              onClose={() => setShowAnalyticsModal(null)} 
            />
          </div>
        </div>
      )}
    </div>
  );
};
