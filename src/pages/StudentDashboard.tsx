import React, { useState, useEffect } from "react";
import { 
  User as UserIcon, 
  Lock, 
  Heart, 
  Clock, 
  ChevronRight, 
  CheckCircle2, 
  AlertTriangle, 
  Bookmark, 
  Sparkles,
  ArrowRightLeft,
  XCircle,
  Eye,
  Settings,
  Mail,
  ShieldCheck,
  Search,
  BookOpen,
  Calendar,
  X,
  Bell,
  BellOff,
  ChevronLeft
} from "lucide-react";
import { api } from "../services/api";
import { User, BorrowRequest, Favorite, Notification, Book, Category, SystemSetting } from "../types";
import { MemberAnalytics } from "../components/MemberAnalytics";

interface StudentDashboardProps {
  user: User;
  onProfileUpdate: (updatedUser: User) => void;
  onOpenChat: () => void;
  setActiveTab?: (tab: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  onProfileUpdate,
  onOpenChat,
  setActiveTab,
}) => {
  // Tabs: "borrow", "favorites", "profile", "analytics"
  const [activeTab, setActiveTabLocal] = useState<"borrow" | "favorites" | "profile" | "analytics">("borrow");

  // State
  const [borrowLogs, setBorrowLogs] = useState<BorrowRequest[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Searching & Filtering for borrow logs
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // Modals state
  const [selectedBorrow, setSelectedBorrow] = useState<BorrowRequest | null>(null);
  const [borrowToReturn, setBorrowToReturn] = useState<BorrowRequest | null>(null);

  // Profile forms
  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadStudentData = async () => {
    try {
      const [logs, favs, notifs, bList, cList] = await Promise.all([
        api.borrow.list(),
        api.favorites.list(),
        api.notifications.list(),
        api.books.list(),
        api.categories.list(),
      ]);
      setBorrowLogs(logs);
      setFavorites(favs);
      setNotifications(notifs);
      setBooks(bList);
      setCategories(cList);
    } catch (e) {
      console.warn("Could not retrieve user log history", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudentData();
  }, [user]);

  useEffect(() => {
    const handleSync = () => {
      loadStudentData();
    };
    window.addEventListener("library-updates", handleSync);
    return () => {
      window.removeEventListener("library-updates", handleSync);
    };
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess(null);
    setProfileError(null);

    try {
      const res = await api.auth.updateProfile(fullName, email);
      onProfileUpdate(res.user);
      setProfileSuccess(res.message);
    } catch (err: any) {
      setProfileError(err.message || "Email is already taken or invalid");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess(null);
    setProfileError(null);

    if (!currentPassword || !newPassword) {
      setProfileError("Please complete current and new password fields!");
      return;
    }

    try {
      const res = await api.auth.changePassword(currentPassword, newPassword);
      setProfileSuccess(res.message);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      setProfileError(err.message || "Failed to update password keys");
    }
  };

  const handleUnfavorite = async (favId: string) => {
    try {
      await api.favorites.delete(favId);
      setFavorites((prev) => prev.filter((f) => f.id !== favId));
    } catch (e: any) {
      alert(e.message || "Action failed");
    }
  };

  // Helper remaining date calculator
  const getDaysRemaining = (returnDateStr: string) => {
    const returnDate = new Date(returnDateStr);
    const now = new Date();
    // Reset hours to start of day
    returnDate.setHours(0,0,0,0);
    now.setHours(0,0,0,0);
    const diffTime = returnDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Execute return Sequence
  const handleInitiateReturn = async () => {
    if (!borrowToReturn) return;
    try {
      await api.borrow.returnBook(borrowToReturn.id);
      setBorrowToReturn(null);
      await loadStudentData(); // refresh
      alert("Return request submitted! Status shifted to Returning. Sarah Librarian will authorize validation shortly.");
    } catch (err: any) {
      alert(err.message || "Could not process standard return sequence");
    }
  };

  // Execute renew Sequence
  const handleRenewBook = async (reqId: string) => {
    try {
      await api.borrow.renewBook(reqId);
      await loadStudentData(); // refresh
      alert("Success! Borrow duration extended by 7 days.");
    } catch (err: any) {
      alert(err.message || "Could not extend borrow license");
    }
  };

  // Clear notifications
  const handleClearNotifications = async () => {
    try {
      await api.notifications.clearAll();
      setNotifications([]);
    } catch (err: any) {
      alert("Could not clear alerts ledger");
    }
  };

  // Mark single notification read
  const handleMarkRead = async (id: string) => {
    try {
      await api.notifications.markRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err: any) {
      console.warn("Mark read failed", err);
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "approved":
        return { bg: "bg-teal-50 text-teal-700 border-teal-150", label: "Approved" };
      case "borrowed":
        return { bg: "bg-emerald-50 text-emerald-800 border-emerald-150", label: "Borrowed" };
      case "pending":
        return { bg: "bg-amber-50 text-amber-700 border-amber-100", label: "Pending" };
      case "returning":
        return { bg: "bg-indigo-50 text-indigo-700 border-indigo-150 animate-pulse", label: "Returning" };
      case "rejected":
        return { bg: "bg-rose-50 text-rose-700 border-rose-100", label: "Declined" };
      case "returned":
        return { bg: "bg-slate-100 text-slate-700 border-slate-200", label: "Returned" };
      case "overdue":
        return { bg: "bg-rose-150 text-rose-900 border-rose-300 animate-pulse font-semibold", label: "Overdue" };
      case "fined":
        return { bg: "bg-red-50 text-red-800 border-red-200 font-bold", label: "Fines Pending" };
      default:
        return { bg: "bg-slate-50 text-slate-500", label: status };
    }
  };

  // Reminders section lists books due <= 3 days
  const activeReminders = borrowLogs.filter(
    (log) => (log.status === "approved" || log.status === "borrowed" || log.status === "overdue")
  ).map(log => {
    const daysLeft = getDaysRemaining(log.return_date);
    return { log, daysLeft };
  }).filter(item => item.daysLeft <= 3);

  // Unpaid fines list calculation
  const unpaidFines = borrowLogs.filter((l) => l.fine_amount && l.fine_amount > 0 && l.fine_status === "unpaid");
  const totalUnpaidFinesAmount = unpaidFines.reduce((sum, l) => sum + (l.fine_amount || 0), 0);

  // Filter and search borrow requests list
  const filteredLogs = borrowLogs.filter((log) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      (log.book_title || "").toLowerCase().includes(term) ||
      (log.book_author || "").toLowerCase().includes(term) ||
      log.id.toLowerCase().includes(term);

    const matchesStatus = statusFilter === "all" || log.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Paginated list calculation
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredLogs.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);

  const handlePrevPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  return (
    <div className="space-y-8 pb-16 animate-in fade-in duration-200 text-left">
      {/* 1. Greeting Banner */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <span className="text-[10px] uppercase font-mono font-bold tracking-widest text-indigo-650">
            Student Desktop Workspace
          </span>
          <h2 className="font-sans font-bold text-xl text-slate-950 mt-1">
            Welcome back, {user.full_name}
          </h2>
          <p className="text-xs text-slate-500 mt-1.5 max-w-lg leading-relaxed">
            Verify active borrow schedules, return books, manage bookmarks, or ask Socrates to help locate university publications.
          </p>
        </div>

        {/* Quick info badges */}
        <div className="flex flex-wrap items-center gap-3 shrink-0 font-sans text-xs w-full md:w-auto">
          <div className="flex-1 min-w-[120px] md:flex-initial px-4 py-3 border border-slate-200 rounded-2xl bg-slate-50/50">
            <span className="block text-[9px] text-slate-400 font-mono tracking-wider font-semibold uppercase">Active Leases</span>
            <span className="block text-xl font-bold text-slate-900 mt-0.5">
              {borrowLogs.filter((l) => l.status === "approved" || l.status === "borrowed" || l.status === "overdue" || l.status === "returning").length}
            </span>
          </div>
          <div className="flex-1 min-w-[120px] md:flex-initial px-4 py-3 border border-slate-200 rounded-2xl bg-slate-50/50">
            <span className="block text-[9px] text-slate-400 font-mono tracking-wider font-semibold uppercase">Pending Approvals</span>
            <span className="block text-xl font-bold text-slate-900 mt-0.5">
              {borrowLogs.filter((l) => l.status === "pending").length}
            </span>
          </div>
          <div className={`flex-1 min-w-[120px] md:flex-initial px-4 py-3 border rounded-2xl ${totalUnpaidFinesAmount > 0 ? "bg-rose-50 border-rose-250 text-rose-900" : "bg-slate-50/50 border-slate-200"}`}>
            <span className="block text-[9px] text-slate-400 font-mono tracking-wider font-semibold uppercase">Unpaid Fines</span>
            <span className={`block text-xl font-bold mt-0.5 ${totalUnpaidFinesAmount > 0 ? "text-rose-600" : "text-slate-900"}`}>
              ${totalUnpaidFinesAmount.toFixed(2)}
            </span>
          </div>
        </div>
      </section>

      {/* Dynamic Overdue & Unpaid Fine Warnings and Actions */}
      {unpaidFines.length > 0 && (
        <section className="bg-rose-50 border border-rose-100 rounded-3xl p-5 text-rose-900 space-y-4 animate-in slide-in-from-top-3 duration-200">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 font-bold text-rose-950">
              <span className="p-1 px-1.5 bg-rose-600 text-white rounded text-[10px] font-mono leading-none font-bold uppercase tracking-wide">Filing Warning</span>
              <span className="text-sm font-bold">Unpaid Late Penalty Overdue Fines (${totalUnpaidFinesAmount.toFixed(2)})</span>
            </div>
            <div className="text-[10px] text-rose-700 font-mono font-bold bg-white px-2 rounded-lg border border-rose-200">
              {unpaidFines.length} Item{unpaidFines.length > 1 ? "s" : ""}
            </div>
          </div>
          <p className="text-[11px] text-rose-750 leading-relaxed">
            University guidelines require clearing overall outstanding late fees. Please pay these fines directly at the main library desk so a librarian can clear your circulation standing.
          </p>
          <div className="space-y-2">
            {unpaidFines.map((finReq) => (
              <div key={finReq.id} className="bg-white border border-rose-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded uppercase">
                      unpaid fine
                    </span>
                    <strong className="text-slate-800">"{finReq.book_title}"</strong>
                  </div>
                  <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-4">
                    <span>Due Date: {finReq.return_date}</span>
                    <span>Actual Return Date: {finReq.actual_return_date || "Still borrowed"}</span>
                    <span className="text-rose-600 font-semibold">Fine Amount: ${finReq.fine_amount?.toFixed(2)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {finReq.status !== "returning" && finReq.status !== "returned" && finReq.status !== "fined" && (
                    <button
                      onClick={() => setBorrowToReturn(finReq)}
                      className="px-3 py-1.5 bg-slate-900 border border-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold transition"
                    >
                      Return Assets
                    </button>
                  )}
                  <div className="text-xs font-mono font-bold text-slate-400 bg-slate-50 border border-slate-100 rounded-xl px-3 py-1.5 leading-none">
                    Librarian Pay ID: {finReq.id}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Interactive Due Date Reminder Section */}
      {activeReminders.length > 0 && (
        <section className="bg-amber-50/70 border border-amber-200 rounded-3xl p-5 text-xs text-amber-800 space-y-3 animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-center gap-1.5 font-bold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Borrow Due Date Term Warning Indicators ({activeReminders.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeReminders.map(({ log, daysLeft }) => {
              const isOverdue = log.status === "overdue" || daysLeft < 0;
              return (
                <div key={log.id} className="bg-white border border-amber-150 rounded-2xl p-3 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                      {isOverdue ? "OVERDUE" : `IN ${daysLeft} DAYS`}
                    </span>
                    <span className="font-semibold text-slate-800 truncate max-w-[150px]">
                      "{log.book_title}"
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => setBorrowToReturn(log)}
                      className="px-2.5 py-1 bg-slate-950 text-white rounded-lg text-[10px] font-bold hover:bg-slate-900 transition"
                    >
                      Return Asset
                    </button>
                    <button
                      onClick={() => handleRenewBook(log.id)}
                      className="px-2.5 py-1 border border-indigo-200 text-indigo-650 hover:bg-indigo-50 rounded-lg text-[10px] font-semibold transition"
                    >
                      Renew +7d
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Quick Action Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => setActiveTab && setActiveTab("catalog")}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left transition hover:border-slate-400 hover:shadow-md animate-in zoom-in-95 group duration-150"
        >
          <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 mb-3 group-hover:scale-105 transition">
            <BookOpen className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-xs text-slate-900 font-sans">Browse University Catalog</h4>
          <p className="text-[11px] text-slate-400 mt-1">Locate academic records, stack shelves, check virtual quantities.</p>
        </button>

        <button
          onClick={() => {
            setActiveTabLocal("borrow");
            setTimeout(() => {
              const el = document.getElementById("ledger-scroll-anchor");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }, 50);
          }}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left transition hover:border-slate-400 hover:shadow-md animate-in zoom-in-95 group duration-150"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-3 group-hover:scale-105 transition">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-xs text-slate-900 font-sans">Return / Renew Books</h4>
          <p className="text-[11px] text-slate-400 mt-1">Initiate return processing sequence, view due dates immediately.</p>
        </button>

        <button
          onClick={() => setActiveTabLocal("favorites")}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left transition hover:border-slate-400 hover:shadow-md animate-in zoom-in-95 group duration-150"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 mb-3 group-hover:scale-105 transition">
            <Heart className="w-5 h-5 fill-rose-50" />
          </div>
          <h4 className="font-bold text-xs text-slate-900 font-sans">My Favorite Tray</h4>
          <p className="text-[11px] text-slate-400 mt-1">Review bookmarks, curate secondary resource material.</p>
        </button>

        <button
          onClick={onOpenChat}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left transition hover:border-slate-400 hover:shadow-md animate-in zoom-in-95 group duration-150"
        >
          <div className="w-10 h-10 rounded-xl bg-sparkles-50 bg-yellow-50 border border-yellow-100 flex items-center justify-center text-yellow-600 mb-3 group-hover:scale-105 transition">
            <Sparkles className="w-5 h-5 fill-yellow-50" />
          </div>
          <h4 className="font-bold text-xs text-slate-900 font-sans">Ask Socrates AI Assistant</h4>
          <p className="text-[11px] text-slate-400 mt-1">Explain terms, recommend classifications, translate outlines.</p>
        </button>
      </section>

      {/* 4. Sub Horizontal Tabs Navigation */}
      <div className="flex border-b border-slate-200 overflow-x-auto whitespace-nowrap scrollbar-none">
        <button
          onClick={() => setActiveTabLocal("borrow")}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-semibold text-xs tracking-wider uppercase transition-all ${
            activeTab === "borrow"
              ? "border-slate-950 text-slate-950 font-bold"
              : "border-transparent text-slate-400 hover:text-slate-950"
          }`}
        >
          <Clock className="w-4 h-4" />
          Borrowing Ledger ({borrowLogs.length})
        </button>
        <button
          onClick={() => setActiveTabLocal("favorites")}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-semibold text-xs tracking-wider uppercase transition-all ${
            activeTab === "favorites"
              ? "border-slate-950 text-slate-950 font-bold"
              : "border-transparent text-slate-400 hover:text-slate-950"
          }`}
        >
          <Heart className="w-4 h-4" />
          Favorites Bookshelf ({favorites.length})
        </button>
        <button
          onClick={() => setActiveTabLocal("profile")}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-semibold text-xs tracking-wider uppercase transition-all ${
            activeTab === "profile"
              ? "border-slate-950 text-slate-950 font-bold"
              : "border-transparent text-slate-400 hover:text-slate-950"
          }`}
        >
          <Settings className="w-4 h-4" />
          Profile Settings
        </button>
        <button
          onClick={() => setActiveTabLocal("analytics")}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-semibold text-xs tracking-wider uppercase transition-all ${
            activeTab === "analytics"
              ? "border-slate-950 text-slate-950 font-bold"
              : "border-transparent text-slate-400 hover:text-slate-950"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          My Personal Analytics
        </button>
      </div>

      {/* 5. Switch Screens View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Main interactive panel */}
        <div className={`space-y-6 ${activeTab !== "profile" && activeTab !== "analytics" ? "xl:col-span-8" : "xl:col-span-12"}`}>
          {activeTab === "analytics" && (
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
              <MemberAnalytics 
                member={user} 
                requests={borrowLogs} 
                books={books} 
                categories={categories} 
                isSelfView={true} 
              />
            </div>
          )}

          {activeTab === "borrow" && (
            <div id="ledger-scroll-anchor" className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
                <div>
                  <h3 className="font-sans font-bold text-base text-slate-950">Active Checked Out Ledger</h3>
                  <p className="text-xs text-slate-450 mt-1">Trace requested range limits, verify current status, renew leases, or declare returning sequences.</p>
                </div>
              </div>

              {/* Filter and search widget */}
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search ledger by book title, author or Request ID..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full text-xs pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-950"
                  />
                </div>
                
                {/* Status chips layout */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {["all", "pending", "approved", "returning", "overdue", "returned"].map((st) => (
                    <button
                      key={st}
                      onClick={() => {
                        setStatusFilter(st);
                        setCurrentPage(1);
                      }}
                      className={`px-2.5 py-1 text-[10.5px] font-bold rounded-lg border transition ${
                        statusFilter === st
                          ? "bg-slate-950 text-white border-slate-950"
                          : "bg-slate-50 text-slate-500 border-slate-205 hover:bg-slate-100"
                      }`}
                    >
                      {st.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)}
                </div>
              ) : currentItems.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                  No matching borrow logs found on index shelves. Need a resource? Go to Catalog lookup.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs divide-y divide-slate-150">
                      <thead className="bg-slate-50 font-mono text-[9px] text-slate-550 uppercase tracking-wider font-bold">
                        <tr>
                          <th className="px-3 py-3">Book Cover & Details</th>
                          <th className="px-3 py-3">Dates (UTC)</th>
                          <th className="px-3 py-3">Filing State</th>
                          <th className="px-3 py-3 text-right">Operations Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {currentItems.map((log) => {
                          const statusStyle = getStatusStyle(log.status);
                          const remainingDays = getDaysRemaining(log.return_date);
                          const isActionable = log.status === "approved" || log.status === "overdue";
                          
                          return (
                            <tr key={log.id} className="hover:bg-slate-50/40 transition">
                              <td className="px-3 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-13 rounded-lg bg-slate-100 overflow-hidden shadow-sm shrink-0 border border-slate-200/50">
                                    <img src={log.book_image || "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80"} alt={log.book_title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                  </div>
                                  <div className="text-left">
                                    <h5 className="font-bold text-slate-900 leading-snug line-clamp-1">{log.book_title}</h5>
                                    <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">{log.book_author}</p>
                                    <p className="text-[8.5px] font-mono text-slate-400 mt-1">ID: {log.id}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3.5 font-mono text-[10px] text-slate-800 leading-relaxed text-left">
                                <div className="flex flex-col gap-0.5">
                                  <span>Start: {log.borrow_date}</span>
                                  <span className="text-slate-450 font-semibold">Till: {log.return_date}</span>
                                </div>
                              </td>
                              <td className="px-3 py-3.5 text-left">
                                <div className="space-y-1">
                                  <span className={`inline-block px-2 py-0.5 border rounded-md text-[9px] font-bold tracking-wide ${statusStyle.bg}`}>
                                    {statusStyle.label}
                                  </span>
                                  {isActionable && (
                                    <span className={`block text-[9px] font-mono ${remainingDays <= 2 ? "text-rose-600 font-bold" : "text-slate-400"}`}>
                                      {remainingDays < 0 ? `Overdue by ${Math.abs(remainingDays)} days` : `Due in ${remainingDays} days`}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3.5 text-right w-fit">
                                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                  <button
                                    onClick={() => setSelectedBorrow(log)}
                                    className="p-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg max-w-fit flex items-center justify-center"
                                    title="View complete circulation file"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>

                                  {isActionable && (
                                    <>
                                      <button
                                        onClick={() => handleRenewBook(log.id)}
                                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-850 rounded-lg border border-slate-200"
                                        title="Renew lease for +7 Days"
                                      >
                                        Renew
                                      </button>
                                      <button
                                        onClick={() => setBorrowToReturn(log)}
                                        className="px-2 py-1 bg-slate-950 hover:bg-slate-900 text-[10px] font-bold text-white rounded-lg shadow-sm"
                                        title="Declare return process"
                                      >
                                        Return Book
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination control */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                      <span className="text-slate-500 font-mono">
                        Page {currentPage} of {totalPages}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={handlePrevPage}
                          disabled={currentPage === 1}
                          className="p-1 px-2.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-650 disabled:opacity-50 transition"
                        >
                          Prev
                        </button>
                        <button
                          onClick={handleNextPage}
                          disabled={currentPage === totalPages}
                          className="p-1 px-2.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-650 disabled:opacity-50 transition"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "favorites" && (
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm">
              <h3 className="font-sans font-bold text-base text-slate-950 mb-1">My Favorites Bookshelf</h3>
              <p className="text-xs text-slate-400 mb-6">Curate secondary academic resources or spotlight references you want to reserve and read later.</p>

              {favorites.length === 0 ? (
                <div className="text-center py-12 text-slate-450 text-xs bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                  Your book star tray is empty. Tap the heart icons on book items in Catalog mode to star them.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {favorites.map((fav) => (
                    <div
                      key={fav.id}
                      className="border border-slate-150 rounded-2xl p-2.5 flex flex-col h-full bg-slate-50/10 group relative text-left"
                    >
                      <div className="aspect-[4/5] bg-slate-100 rounded-xl overflow-hidden mb-3 relative shrink-0">
                        <img src={fav.image || "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80"} alt={fav.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        <button
                          onClick={() => handleUnfavorite(fav.id)}
                          className="absolute top-2 right-2 p-1.5 bg-rose-50 border border-rose-100 rounded-lg text-rose-500 hover:bg-rose-500 hover:text-white transition active:scale-95 shadow-md"
                          title="Remove from bookmark bookshelf"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex-1 flex flex-col justify-between">
                        <div>
                          <span className="inline-block text-[8px] font-semibold text-slate-400 uppercase font-mono tracking-wider">
                            {fav.category_name}
                          </span>
                          <h4 className="font-sans font-bold text-[11px] text-slate-950 leading-snug line-clamp-1 truncate mt-0.5">
                            {fav.title}
                          </h4>
                          <p className="text-[9px] text-slate-450 font-mono uppercase mt-0.5 truncate">
                            {fav.author}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "profile" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left">
              {/* Box 1: Update metadata info */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
                <h3 className="font-sans font-bold text-sm text-slate-900 flex items-center gap-1.5 mb-2">
                  <UserIcon className="w-4 h-4 text-slate-400" />
                  Enrollment Profile Details
                </h3>

                {(profileSuccess || profileError) && (
                  <div className={`p-3 text-xs rounded-xl border ${
                    profileSuccess ? "bg-emerald-50 border-emerald-100 text-emerald-800" : "bg-rose-50 border-rose-150 text-rose-800"
                  }`}>
                    {profileSuccess || profileError}
                  </div>
                )}

                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Registered Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-650 hover:bg-indigo-750 text-white text-xs font-bold rounded-xl transition active:scale-95 shadow-sm"
                  >
                    Save profile credentials
                  </button>
                </form>
              </div>

              {/* Box 2: Update passwords */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4 text-left">
                <h3 className="font-sans font-bold text-sm text-slate-900 flex items-center gap-1.5 mb-2">
                  <Lock className="w-4 h-4 text-slate-400" />
                  Change Account Password
                </h3>

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Current Password</label>
                    <input
                      type="password"
                      required
                      placeholder="••••••••••••"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password</label>
                    <input
                      type="password"
                      required
                      placeholder="Minimum 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-650 hover:bg-indigo-750 text-white text-xs font-bold rounded-xl transition shadow-sm"
                  >
                    Configure new security key
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Alerts / Notification Feed Segment */}
        {activeTab !== "profile" && (
          <div className="xl:col-span-4 bg-slate-50/40 border border-slate-205 rounded-3xl p-5 space-y-5 animate-in slide-in-from-right duration-250">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/50">
              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900">
                <Bell className="w-4 h-4 text-indigo-600" />
                <span>My In-App Status Alerts</span>
                {notifications.some(n => !n.is_read) && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 block animate-ping" />
                )}
              </div>
              
              {notifications.length > 0 && (
                <button
                  onClick={handleClearNotifications}
                  className="text-[9px] font-mono uppercase text-slate-400 hover:text-rose-600 font-bold transition"
                >
                  Clear Feed
                </button>
              )}
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => <div key={i} className="h-14 bg-slate-100 rounded-xl animate-pulse" />)}
              </div>
            ) : notifications.length === 0 ? (
              <div className="text-center py-10 space-y-1 bg-white border border-slate-150 rounded-2xl">
                <BellOff className="w-5 h-5 text-slate-300 mx-auto" />
                <p className="text-[10px] text-slate-400 italic">No warnings or inbox news detected on log indices.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleMarkRead(n.id)}
                    className={`p-3 text-[11px] rounded-2xl border transition text-left cursor-pointer relative group ${
                      n.is_read 
                        ? "bg-white border-slate-150 text-slate-500" 
                        : "bg-indigo-50/40 border-indigo-100 text-indigo-950 font-semibold shadow-sm"
                    }`}
                  >
                    <p className="leading-relaxed leading-snug">{n.message}</p>
                    <div className="flex items-center justify-between font-mono text-[8px] text-slate-400 pt-2 mt-1.5 border-t border-slate-100/55">
                      <span>{new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {!n.is_read && <span className="text-[8px] font-bold text-indigo-600 uppercase">Unread</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl p-4 text-xs font-sans space-y-2">
              <span className="block font-bold text-slate-900 leading-none">Security Shield</span>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Checkouts requires Sarah Librarian's permission. Standard limit is 14 days, fines are $0.50 daily for late returns.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* CONFIRMATION RETURN MODAL */}
      {borrowToReturn && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-40">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-3xl p-6 max-w-sm w-full animate-in zoom-in duration-150">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0 text-amber-600">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-950 font-sans leading-none">Book Return Confirmation</h4>
                <p className="text-[11px] text-slate-450 mt-1.5 leading-relaxed">
                  Are you sure you want to return this book?
                </p>
                <div className="bg-slate-50 rounded-xl p-2.5 mt-3 border border-slate-100">
                  <p className="text-xs font-bold text-slate-850">"{borrowToReturn.book_title}"</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">Author: {borrowToReturn.book_author}</p>
                </div>
                <p className="text-[10.5px] text-indigo-650 mt-3 font-semibold font-sans">
                  The checkout entry status changes from "Approved" to "Returning". Sarah Librarian will perform a physical book inspection at desk.
                </p>
              </div>
            </div>

            <div className="flex gap-2 mt-6 border-t border-slate-100 pt-4">
              <button
                onClick={() => setBorrowToReturn(null)}
                className="flex-1 py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold rounded-xl transition"
              >
                Go Back
              </button>
              <button
                onClick={handleInitiateReturn}
                className="flex-1 py-2 bg-slate-950 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition shadow-md"
              >
                Confirm Return
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL WORKSPACE SLIDE OUT MODAL */}
      {selectedBorrow && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-40">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-3xl p-6 max-w-sm w-full animate-in zoom-in duration-150 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <span className="text-[8.5px] font-mono text-slate-400 uppercase font-bold tracking-widest">Circulation Log Card</span>
                <h4 className="font-bold text-xs text-slate-950 font-sans mt-0.5">Checkout File details</h4>
              </div>
              <button onClick={() => setSelectedBorrow(null)} className="p-1 hover:bg-slate-50 rounded-full text-slate-400 hover:text-slate-950">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-4 items-start mb-4">
              <div className="w-16 h-22 rounded-xl bg-slate-100 overflow-hidden shrink-0 shadow border border-slate-205">
                <img src={selectedBorrow.book_image || "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80"} alt={selectedBorrow.book_title} className="w-full h-full object-cover" />
              </div>
              <div className="text-left font-sans">
                <h5 className="font-bold text-xs text-slate-955 leading-snug">"{selectedBorrow.book_title}"</h5>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5 uppercase tracking-wide">{selectedBorrow.book_author}</p>
                <div className="mt-2.5">
                  <span className={`inline-block px-1.5 py-0.5 rounded text-[8.5px] font-mono font-bold ${
                    selectedBorrow.status === "approved" ? "bg-emerald-50 text-emerald-700" :
                    selectedBorrow.status === "pending" ? "bg-amber-50 text-amber-700" :
                    selectedBorrow.status === "returning" ? "bg-indigo-50 text-indigo-700" :
                    selectedBorrow.status === "returned" ? "bg-slate-100 text-slate-600" : "bg-rose-100 text-rose-700"
                  }`}>
                    {selectedBorrow.status.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 font-mono text-[10px] border-y border-slate-100 py-3 text-slate-600">
              <div className="flex justify-between">
                <span>Request Core ID:</span>
                <span className="font-bold text-slate-900">{selectedBorrow.id}</span>
              </div>
              <div className="flex justify-between">
                <span>Leased Date:</span>
                <span className="font-bold text-slate-900">{selectedBorrow.borrow_date}</span>
              </div>
              <div className="flex justify-between">
                <span>Due Date deadline:</span>
                <span className="font-bold text-slate-900">{selectedBorrow.return_date}</span>
              </div>
              <div className="flex justify-between">
                <span>Current Overdue Days:</span>
                <span className="font-bold text-slate-900">
                  {getDaysRemaining(selectedBorrow.return_date) < 0 
                    ? Math.abs(getDaysRemaining(selectedBorrow.return_date)) 
                    : 0} days
                </span>
              </div>
            </div>

            <div className="pt-3.5 flex gap-2">
              <button
                onClick={() => setSelectedBorrow(null)}
                className="w-full py-2 bg-slate-950 hover:bg-slate-900 text-white font-bold text-xs rounded-xl"
              >
                Dismiss File Card
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
