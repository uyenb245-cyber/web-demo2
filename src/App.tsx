import React, { useState, useEffect } from "react";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { ChatbotModal } from "./components/ChatbotModal";
import { Home } from "./pages/Home";
import { Catalog } from "./pages/Catalog";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { StudentDashboard } from "./pages/StudentDashboard";
import { LibrarianDashboard } from "./pages/LibrarianDashboard";
import { AdminDashboard } from "./pages/AdminDashboard";
import { api } from "./services/api";
import { User, Favorite } from "./types";
import { Heart, Search, X } from "lucide-react";
import { Toaster, toast } from "react-hot-toast";

export default function App() {
  // Navigation states: "home", "catalog", "dashboard", "login", "register"
  const [activeTab, setActiveTab] = useState<string>("home");

  // User Auth States
  const [user, setUser] = useState<User | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isFavsDrawerOpen, setIsFavsDrawerOpen] = useState(false);
  const [favsList, setFavsList] = useState<Favorite[]>([]);

  // Real-time EventSource Subscriber
  useEffect(() => {
    const eventSource = new EventSource("/api/updates/subscribe");

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "CATALOG_UPDATE" || data.type === "BORROW_UPDATE") {
          // Fire a custom event to notify whatever components are currently active/visible
          window.dispatchEvent(new CustomEvent("library-updates", { detail: data }));
          
          // Display a beautiful, non-sticky debounced toast notification
          toast.success("Synchronized: Library catalog updated in real-time!", {
            id: "catalog-sync-toast",
            icon: "🔄",
            duration: 3000,
          });
        }
      } catch (err) {
        // failed parses
      }
    };

    eventSource.onerror = (err) => {
      console.warn("EventSource disconnected or paused. Reconnecting automatically...");
    };

    return () => {
      eventSource.close();
    };
  }, []);

  // Attempt Session Recovery on Mount
  useEffect(() => {
    const savedToken = localStorage.getItem("smart_library_token");
    const savedUser = localStorage.getItem("smart_library_user");

    if (savedToken && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser) as User;
        setUser(parsedUser);
      } catch (e) {
        // clear corrupted sessions
        localStorage.removeItem("smart_library_token");
        localStorage.removeItem("smart_library_user");
      }
    }
  }, []);

  const handleLoginSuccess = (signedUser: User, token: string) => {
    setUser(signedUser);
    localStorage.setItem("smart_library_token", token);
    localStorage.setItem("smart_library_user", JSON.stringify(signedUser));
    
    // Auto-navigate to dashboard or home catalog
    if (signedUser.role === "user") {
      setActiveTab("dashboard");
    } else {
      setActiveTab("dashboard");
    }
    syncFavorites();
  };

  const handleRegisterSuccess = (enlistedUser: User, token: string) => {
    setUser(enlistedUser);
    localStorage.setItem("smart_library_token", token);
    localStorage.setItem("smart_library_user", JSON.stringify(enlistedUser));
    setActiveTab("catalog");
    syncFavorites();
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem("smart_library_token");
    localStorage.removeItem("smart_library_user");
    setActiveTab("home");
    setFavsList([]);
    setIsFavsDrawerOpen(false);
    alert("Signing out. Safe journey!");
  };

  const syncFavorites = async () => {
    if (user && user.role === "user") {
      try {
        const list = await api.favorites.list();
        setFavsList(list);
      } catch (e) {
        console.warn("Could not retrieve favorites lists", e);
      }
    }
  };

  useEffect(() => {
    if (user?.role === "user") {
      syncFavorites();
    }
  }, [user, activeTab]);

  const handleRemoveFavoriteFromDrawer = async (favId: string) => {
    try {
      await api.favorites.delete(favId);
      setFavsList((prev) => prev.filter((f) => f.id !== favId));
    } catch (e: any) {
      alert("Removal failed");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC] text-slate-900 antialiased font-sans">
      {/* Dynamic Header */}
      <Navbar 
        user={user} 
        onLogout={handleLogout} 
        onOpenChat={() => setIsChatOpen(true)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenFavs={() => setIsFavsDrawerOpen(true)}
      />

      {/* Main viewport Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Router Dispatcher */}
        {activeTab === "home" && (
          <Home 
            onExplore={() => setActiveTab("catalog")} 
            onOpenChat={() => setIsChatOpen(true)} 
          />
        )}

        {activeTab === "catalog" && (
          <Catalog 
            user={user} 
            onNavigateToLogin={() => setActiveTab("login")} 
            onOpenChat={() => setIsChatOpen(true)} 
          />
        )}

        {activeTab === "login" && (
          <Login 
            onLoginSuccess={handleLoginSuccess} 
            onNavigateToRegister={() => setActiveTab("register")}
            onOpenChat={() => setIsChatOpen(true)}
          />
        )}

        {activeTab === "register" && (
          <Register 
            onRegisterSuccess={handleRegisterSuccess} 
            onNavigateToLogin={() => setActiveTab("login")} 
          />
        )}

        {activeTab === "dashboard" && user && (
          <>
            {user.role === "user" && (
              <StudentDashboard 
                user={user} 
                onProfileUpdate={(updated) => {
                  setUser(updated);
                  localStorage.setItem("smart_library_user", JSON.stringify(updated));
                }}
                onOpenChat={() => setIsChatOpen(true)}
                setActiveTab={setActiveTab}
              />
            )}
            {user.role === "librarian" && (
              <LibrarianDashboard user={user} />
            )}
            {user.role === "admin" && (
              <AdminDashboard user={user} />
            )}
          </>
        )}
      </main>

      {/* Standard scholastic Footer */}
      <Footer />

      {/* Socrates Interactive Consultant Dialog Modal */}
      <ChatbotModal 
        isOpen={isChatOpen} 
        onClose={() => setIsChatOpen(false)} 
      />

      {/* Favorites Sidebar drawer popup overlay */}
      {isFavsDrawerOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex justify-end z-50 animate-in fade-in duration-200">
          <div className="w-full max-w-xs bg-white text-left h-full shadow-2xl p-6 flex flex-col border-l border-slate-100 animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
              <h3 className="font-sans font-bold text-sm text-slate-950 flex items-center gap-1.5 leading-none">
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                Favorite Shelf Room
              </h3>
              <button 
                onClick={() => setIsFavsDrawerOpen(false)}
                className="p-1 hover:bg-slate-50 text-slate-450 hover:text-slate-950 rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1">
              {favsList.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  Your book star tray is empty. Tap the heart icons in browse catalog.
                </div>
              ) : (
                favsList.map((fav) => (
                  <div key={fav.id} className="flex gap-3 bg-slate-50/50 p-2 border border-slate-100 rounded-xl group relative">
                    <div className="w-9 h-12 rounded bg-slate-100 overflow-hidden shrink-0 shadow-sm">
                      <img src={fav.image} alt={fav.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex-1 text-left min-w-0 pr-4">
                      <span className="block text-[10px] text-slate-400 font-mono uppercase tracking-tight">{fav.category_name}</span>
                      <h4 className="font-sans font-bold text-xs text-slate-950 truncate leading-snug">{fav.title}</h4>
                      <p className="text-[9px] text-slate-400 font-mono truncate">{fav.author}</p>
                    </div>
                    <button
                      onClick={() => handleRemoveFavoriteFromDrawer(fav.id)}
                      className="absolute top-1.5 right-1.5 text-slate-400 hover:text-rose-600 p-0.5"
                      title="unfav"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={() => {
                  setIsFavsDrawerOpen(false);
                  setActiveTab("catalog");
                }}
                className="w-full py-2 bg-slate-900 border border-slate-950 text-white font-bold text-xs rounded-xl hover:bg-slate-850 active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search more titles</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
    </div>
  );
}
