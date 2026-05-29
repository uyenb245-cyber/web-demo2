import React, { useState, useEffect } from "react";
import { BookOpen, Bell, MessageSquare, LogOut, User as UserIcon, BookMarked, Sparkles } from "lucide-react";
import { api } from "../services/api";
import { User, Notification } from "../types";

interface NavbarProps {
  user: User | null;
  onLogout: () => void;
  onOpenChat: () => void;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
  onOpenFavs?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  onLogout,
  onOpenChat,
  activeTab,
  setActiveTab,
  onOpenFavs,
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const fetchDocs = async () => {
    if (user) {
      try {
        const list = await api.notifications.list();
        setNotifications(list);
      } catch (e) {
        console.warn("Notifications temporary offline", e);
      }
    }
  };

  useEffect(() => {
    fetchDocs();
    const interval = setInterval(fetchDocs, 12000);
    return () => clearInterval(interval);
  }, [user]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await api.notifications.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearAll = async () => {
    try {
      await api.notifications.clearAll();
      setNotifications([]);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div 
          className="flex items-center gap-3 cursor-pointer select-none" 
          onClick={() => setActiveTab?.("home")}
          id="nav-logo"
        >
          <div className="p-2 bg-indigo-600 text-white rounded-lg shadow-sm">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <span className="font-sans font-bold text-base tracking-tight text-slate-900 block leading-tight">
              Smart Library
            </span>
            <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400 capitalize block">
              University Hub
            </span>
          </div>
        </div>

        {/* Dynamic Nav Tabs */}
        {setActiveTab && (
          <nav className="hidden md:flex gap-1.5">
            <button
              onClick={() => setActiveTab("home")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === "home"
                  ? "bg-indigo-50 text-indigo-700 font-bold"
                  : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              Home
            </button>
            <button
              onClick={() => setActiveTab("catalog")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === "catalog"
                  ? "bg-indigo-50 text-indigo-700 font-bold"
                  : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              Browse Catalog
            </button>
            {user && (
              <button
                onClick={() => setActiveTab("dashboard")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  activeTab === "dashboard"
                    ? "bg-indigo-50 text-indigo-700 font-bold"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                My Control Board
              </button>
            )}
          </nav>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Socrates AI Consultant Button */}
          <button
            onClick={onOpenChat}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold transition-all border border-indigo-100"
            id="ask-socrates-btn"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span className="tracking-wide">Ask Socrates</span>
          </button>

          {user ? (
            <>
              {/* Favorites cart trigger for user */}
              {user.role === "user" && onOpenFavs && (
                <button
                  onClick={onOpenFavs}
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-all relative"
                  title="My Favorites Row"
                >
                  <BookMarked className="w-5 h-5" />
                </button>
              )}

              {/* Notifications Hub */}
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-all relative"
                  id="notifications-bell-btn"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-[10px] font-bold text-white rounded-full flex items-center justify-center animate-pulse">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-3.5 w-80 bg-white border border-slate-100 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-slate-50 animate-in fade-in slide-in-from-top-3 duration-200">
                    <div className="px-4 py-3 bg-slate-50/50 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-slate-400" />
                        In-App Alerts
                      </span>
                      {notifications.length > 0 && (
                        <button
                          onClick={handleClearAll}
                          className="text-[10px] font-semibold text-rose-600 hover:text-rose-700 transition"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-50">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                          No new notifications
                        </div>
                      ) : (
                        notifications.map((notif) => (
                          <div
                            key={notif.id}
                            onClick={() => handleMarkAsRead(notif.id)}
                            className={`p-3 text-left transition-all cursor-pointer hover:bg-slate-50/50 ${
                              !notif.is_read ? "bg-slate-50/80 font-medium" : ""
                            }`}
                          >
                            <p className="text-xs text-slate-700 leading-normal">
                              {notif.message}
                            </p>
                            <span className="text-[9px] font-mono mt-1 text-slate-400 block">
                              {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Log Out */}
              <button
                onClick={onLogout}
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                title="Sign out of system"
                id="sign-out-btn"
              >
                <LogOut className="w-5 h-5" />
              </button>

              {/* Logged in Badge */}
              <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs ring-2 ring-indigo-50 uppercase">
                  {user.full_name?.substring(0, 2)}
                </div>
                <div className="text-left">
                  <span className="block text-xs font-semibold text-slate-900 leading-tight">
                    {user.full_name}
                  </span>
                  <span className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest leading-none">
                    {user.role}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <button
              onClick={() => setActiveTab?.("login")}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50 rounded-lg text-sm font-semibold transition"
              id="nav-login-btn"
            >
              <UserIcon className="w-4 h-4 text-slate-400" />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
