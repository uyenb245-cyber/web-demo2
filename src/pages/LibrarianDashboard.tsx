import React, { useState, useEffect } from "react";
import { 
  BarChart, 
  BookOpen, 
  Bookmark, 
  GitPullRequest, 
  Plus, 
  Edit2, 
  Trash2, 
  Check, 
  X, 
  AlertTriangle,
  Award,
  Clock,
  ExternalLink,
  Save,
  Megaphone,
  Download,
  Users,
  Upload,
  Search,
  Lock,
  Unlock,
  Key,
  Sparkles
} from "lucide-react";
import { Sidebar } from "../components/Sidebar";
import { api } from "../services/api";
import { Book, Category, BorrowRequest, Announcement, User } from "../types";
import { toast } from "react-hot-toast";
import { OverviewDashboard } from "../components/OverviewDashboard";
import { MemberAnalytics } from "../components/MemberAnalytics";
import { BorrowImportPanel } from "../components/BorrowImportPanel";
import { AnimatePresence, motion } from "motion/react";

interface LibrarianDashboardProps {
  user: User;
}

export const LibrarianDashboard: React.FC<LibrarianDashboardProps> = ({ user }) => {
  const [subTab, setSubTab] = useState("overview");

  // State hooks
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [requests, setRequests] = useState<BorrowRequest[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBorrowImport, setShowBorrowImport] = useState(false);

  // CSV State & Warnings
  const [csvWarnings, setCsvWarnings] = useState<string[] | null>(null);

  // Forms
  const [categoryName, setCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  // Announcement Form
  const [annTitle, setAnnTitle] = useState("");
  const [annContent, setAnnContent] = useState("");

  // Book Form State (Add / Edit Modals)
  const [showBookModal, setShowBookModal] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [bookForm, setBookForm] = useState({
    title: "",
    author: "",
    category_id: "",
    quantity: 5,
    image: "",
    description: "",
    floor: "",
    row: "",
    shelf: "",
    position_code: "",
  });

  // Members Management State
  const [memberSearch, setMemberSearch] = useState("");
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState<User | null>(null);
  const [selectedHistoryMember, setSelectedHistoryMember] = useState<User | null>(null);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState<User | null>(null);
  const [memberForm, setMemberForm] = useState({
    full_name: "",
    email: "",
    role: "user" as "admin" | "librarian" | "user",
    password: "",
  });

  const loadLibrarianData = async () => {
    try {
      const [bList, cList, rList, aList, mList] = await Promise.all([
        api.books.list(),
        api.categories.list(),
        api.borrow.list(),
        api.announcements.list(),
        api.users.list(),
      ]);
      setBooks(bList);
      setCategories(cList);
      setRequests(rList);
      setAnnouncements(aList);
      setMembers(mList);
    } catch (e) {
      console.error("Librarian data sync offline", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLibrarianData();
  }, []);

  useEffect(() => {
    const handleSync = () => {
      loadLibrarianData();
    };
    window.addEventListener("library-updates", handleSync);
    return () => {
      window.removeEventListener("library-updates", handleSync);
    };
  }, []);

  // Category Actions
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) return;

    try {
      if (editingCategory) {
        await api.categories.update(editingCategory.id, categoryName);
      } else {
        await api.categories.create(categoryName);
      }
      setCategoryName("");
      setEditingCategory(null);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Failed to catalog category");
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!window.confirm("Verify deleting category folder? Ref books will have null categories.")) return;
    try {
      await api.categories.delete(id);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Delete category failure");
    }
  };

  // Announcement Actions
  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    try {
      await api.announcements.create(annTitle, annContent);
      setAnnTitle("");
      setAnnContent("");
      alert("Announcement broadcasted successfully across student journals!");
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Failed to broadcast");
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!window.confirm("Delete broadcast item?")) return;
    try {
      await api.announcements.delete(id);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Failed to delete announcement record");
    }
  };

  // Book CRUD submit handlers
  const handleOpenBookModal = (book: Book | null) => {
    if (book) {
      setEditingBook(book);
      setBookForm({
        title: book.title,
        author: book.author,
        category_id: book.category_id,
        quantity: book.quantity,
        image: book.image,
        description: book.description,
        floor: book.floor || "",
        row: book.row || "",
        shelf: book.shelf || "",
        position_code: book.position_code || "",
      });
    } else {
      setEditingBook(null);
      setBookForm({
        title: "",
        author: "",
        category_id: categories[0]?.id || "",
        quantity: 5,
        image: "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80",
        description: "",
        floor: "",
        row: "",
        shelf: "",
        position_code: "",
      });
    }
    setShowBookModal(true);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingBook) {
        await api.books.update(editingBook.id, bookForm);
        alert(`Book "${bookForm.title}" modified successfully.`);
      } else {
        await api.books.create(bookForm);
        alert(`Book "${bookForm.title}" filed into index successfully.`);
      }
      setShowBookModal(false);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Book verification details failed");
    }
  };

  const handleDeleteBook = async (id: string) => {
    if (!window.confirm("Danger: Remove book entirely from catalog ledger? Active checkouts for this title will be cascade deleted.")) return;
    try {
      await api.books.delete(id);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Failed to delete catalog indexed book");
    }
  };

  // Borrow Flow Updates
  const handleUpdateBorrowStatus = async (reqId: string, status: "approved" | "borrowed" | "rejected" | "returning" | "returned" | "overdue" | "fined") => {
    try {
      await api.borrow.updateStatus(reqId, status);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Filing status transits failed");
    }
  };

  const handlePayFine = async (id: string) => {
    if (!window.confirm("Confirm fine payment received at desk physically? This settles outstanding liabilities.")) return;
    try {
      await api.borrow.payFine(id);
      alert("Fine payment successfully applied!");
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Fine payment failed");
    }
  };

  const handleWaiveFine = async (id: string) => {
    if (!window.confirm("Are you sure you want to completely waive/clear this late fee penalty?")) return;
    try {
      await api.borrow.waiveFine(id);
      alert("Fine waived successfully!");
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Waiver failed");
    }
  };

  const handleExtendDueDate = async (id: string) => {
    if (!window.confirm("Are you sure you want to extend this borrowing due date by 7 days?")) return;
    try {
      await api.borrow.renewBook(id);
      alert("Due date successfully extended by 7 days!");
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Failed to extend due date");
    }
  };

  // ==========================================
  // PREMIUM CSV & MEMBER ACTIONS FOR LIBRARIANS
  // ==========================================

  // Books CSV
  const handleExportBooksCsv = async () => {
    try {
      const csvStr = await api.books.exportCsv();
      const blob = new Blob([csvStr], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "books_catalog.csv";
      a.click();
    } catch (err: any) {
      alert("Failed to export books catalog CSV: " + err.message);
    }
  };

  const handleImportBooksCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size === 0) {
      toast.error("The selected CSV file is empty!");
      e.target.value = "";
      return;
    }

    const toastId = toast.loading("Analyzing and importing books CSV...");
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;

      // Ensure that there is at least a header and another row
      const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
      if (lines.length < 2) {
        toast.dismiss(toastId);
        toast.error("Invalid CSV format: Must include a header and at least one data row.", { duration: 4000 });
        e.target.value = "";
        return;
      }

      try {
        const res = await api.books.importCsv(text);
        toast.dismiss(toastId);

        const imported = res.importedCount || 0;
        const skipped = (res as any).skippedCount || 0;

        if (imported > 0) {
          if (skipped > 0) {
            toast.success(`${imported} books imported successfully, ${skipped} invalid rows skipped.`, { duration: 3000 });
          } else {
            toast.success(`${imported} books imported successfully!`, { duration: 3000 });
          }
          setCsvWarnings(res.errors || null);
        } else {
          setCsvWarnings(res.errors || null);
          const customErrorMsg = res.errors && res.errors.length > 0 
            ? `Import skipped: ${res.errors[0]}` 
            : "No new book records were imported (rows are empty or already exists).";
          toast.error(customErrorMsg, { duration: 4000 });
        }

        // Auto-refetch data/refresh table
        await loadLibrarianData();
      } catch (err: any) {
        toast.dismiss(toastId);
        toast.error("Backend Error: " + (err.message || "Failed to process CSV on server."), { duration: 4000 });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Members CSV
  const handleExportMembersCsv = async () => {
    try {
      const csvStr = await api.users.exportCsv();
      const blob = new Blob([csvStr], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "library_members.csv";
      a.click();
    } catch (err: any) {
      alert("Failed to export members roster CSV: " + err.message);
    }
  };

  const handleImportMembersCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size === 0) {
      toast.error("The selected CSV file is empty!");
      e.target.value = "";
      return;
    }

    const toastId = toast.loading("Analyzing and importing member profiles...");
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;

      // Ensure that there is at least a header and another row
      const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
      if (lines.length < 2) {
        toast.dismiss(toastId);
        toast.error("Invalid CSV format: Must include a header and at least one member row.", { duration: 4000 });
        e.target.value = "";
        return;
      }

      try {
        const res = await api.users.importCsv(text);
        toast.dismiss(toastId);

        const imported = res.importedCount || 0;
        const skipped = (res as any).skippedCount || 0;

        if (imported > 0) {
          if (skipped > 0) {
            toast.success(`${imported} member profiles imported successfully, ${skipped} invalid rows skipped.`, { duration: 3000 });
          } else {
            toast.success(`${imported} member profiles imported successfully!`, { duration: 3000 });
          }
          setCsvWarnings(res.errors || null);
        } else {
          setCsvWarnings(res.errors || null);
          const customErrorMsg = res.errors && res.errors.length > 0 
            ? `Import skipped: ${res.errors[0]}` 
            : "No new member profiles were imported.";
          toast.error(customErrorMsg, { duration: 4000 });
        }

        // Auto-refetch data/refresh table
        await loadLibrarianData();
      } catch (err: any) {
        toast.dismiss(toastId);
        toast.error("Backend Error: " + (err.message || "Failed to process CSV on server."), { duration: 4000 });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Member CRUD
  const handleOpenMemberModal = (m: User | null) => {
    if (m) {
      setEditingMember(m);
      setMemberForm({
        full_name: m.full_name,
        email: m.email,
        role: m.role,
        password: "", 
      });
    } else {
      setEditingMember(null);
      setMemberForm({
        full_name: "",
        email: "",
        role: "user",
        password: "student123", 
      });
    }
    setShowMemberModal(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberForm.full_name || !memberForm.email) {
      alert("Name and email are required fields");
      return;
    }
    try {
      if (editingMember) {
        await api.users.update(editingMember.id, {
          full_name: memberForm.full_name,
          email: memberForm.email,
        });
        if (memberForm.password.trim()) {
          await api.users.resetPassword(editingMember.id, memberForm.password);
        }
        alert(`Member "${memberForm.full_name}" updated successfully.`);
      } else {
        await api.users.create({
          full_name: memberForm.full_name,
          email: memberForm.email,
          role: "user",
          password: memberForm.password || "student123",
        });
        alert(`Member profile "${memberForm.full_name}" created successfully with default password.`);
      }
      setShowMemberModal(false);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Failed to save member files");
    }
  };

  const handleDeleteMember = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this library member? This will clear all their borrow records, requests, and favorites history.")) {
      return;
    }
    try {
      await api.users.delete(id);
      alert("Member account purged successfully from the database system.");
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Termination request failed");
    }
  };

  const handleToggleMemberStatus = async (id: string, currentStatus?: "active" | "locked") => {
    const nextStatus = currentStatus === "locked" ? "active" : "locked";
    const confirmMsg = nextStatus === "locked" 
      ? "Really Lock / Suspend this library member? They will be blocked from logging in or borrowing."
      : "Unlock / Reinstate this library member account?";
    if (!window.confirm(confirmMsg)) return;

    try {
      await api.users.updateStatus(id, nextStatus);
      alert(`Account state updated to ${nextStatus}.`);
      loadLibrarianData();
    } catch (err: any) {
      alert(err.message || "Toggle account locks failed");
    }
  };

  const handleResetMemberPasswordManual = async (id: string) => {
    const newPass = window.prompt("Enter new custom password for this library member:");
    if (!newPass || !newPass.trim()) return;

    try {
      await api.users.resetPassword(id, newPass);
      alert("Custom password registered successfully.");
    } catch (err: any) {
      alert(err.message || "Failed to replace credential password file");
    }
  };

  return (
    <div className="flex flex-col md:flex-row min-h-[calc(100vh-4rem)]">
      {/* Sidebar controls */}
      <Sidebar 
        role="librarian" 
        activeSubTab={subTab} 
        onSubTabChange={(tab) => setSubTab(tab)} 
        userName={user.full_name}
      />

      {/* Primary Dashboard Panel */}
      <main className="flex-1 p-6 sm:p-8 bg-slate-50/55 text-left overflow-y-auto">
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-28 bg-white border border-slate-200 rounded-xl" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl" />)}
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-200">
            
            {/* SUB-TAB 1: LIBRARIAN OVERVIEW METRICS */}
            {subTab === "overview" && (
              <OverviewDashboard
                user={user}
                books={books}
                requests={requests}
                users={members}
                categories={categories}
                onUpdateBorrowStatus={handleUpdateBorrowStatus}
                onPayFine={handlePayFine}
                onWaiveFine={handleWaiveFine}
                onAddBook={() => handleOpenBookModal(null)}
                onImportBooksCsv={() => {
                  setSubTab("requests");
                  setShowBorrowImport(true);
                  toast.success("Navigated to Borrow Transactions interface with bulk CSV Importer open!");
                }}
                onImportMembersCsv={() => {
                  setSubTab("members");
                  toast.success("Navigated to Members roster.");
                }}
                onExportBackup={handleExportBooksCsv}
                onAddMember={() => {
                  setSubTab("members");
                  setShowMemberModal(true);
                  setEditingMember(null);
                  setMemberForm({
                    full_name: "",
                    email: "",
                    role: "user",
                    password: "",
                  });
                }}
              />
            )}

            {/* SUB-TAB 2: BOOK INVENTORY CRUD TABLE */}
            {subTab === "books" && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
                  <div>
                    <h3 className="font-sans font-bold text-base text-slate-950">Physical Book Catalog Control</h3>
                    <p className="text-xs text-slate-400 mt-1">Registered books on shelves, quantities, classifications, and custom thumbnail files.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1 px-3 py-2 border border-slate-200 hover:bg-slate-55 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-slate-400" />
                      Import CSV
                      <input
                        type="file"
                        accept=".csv"
                        className="hidden"
                        onChange={handleImportBooksCsv}
                      />
                    </label>
                    <button
                      onClick={handleExportBooksCsv}
                      className="flex items-center gap-1 px-3 py-2 border border-slate-200 hover:bg-slate-55 text-slate-600 rounded-xl text-xs font-bold transition"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      Export CSV
                    </button>
                    <button
                      onClick={() => handleOpenBookModal(null)}
                      className="flex items-center gap-1 px-4 py-2 bg-slate-950 text-white rounded-xl text-xs font-bold active:scale-95 transition"
                      id="trigger-add-book-modal"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add New Asset
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs divide-y divide-slate-100">
                    <thead className="bg-slate-50 font-mono text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Catalog Image & Title</th>
                        <th className="px-4 py-3">Classification</th>
                        <th className="px-4 py-3">Stock Counter</th>
                        <th className="px-4 py-3">Created Date</th>
                        <th className="px-4 py-3 text-right">Operations</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {books.map((b) => {
                        const catLabel = categories.find((c) => c.id === b.category_id)?.category_name || "Uncategorized";
                        return (
                          <tr key={b.id} className="hover:bg-slate-50/40 transition">
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-14 bg-slate-100 border border-slate-200/50 rounded overflow-hidden shadow-sm shrink-0">
                                  <img src={b.image} alt={b.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                </div>
                                <div className="text-left font-sans">
                                  <span className="block font-bold text-slate-900 leading-tight truncate max-w-[200px]" title={b.title}>
                                    {b.title}
                                  </span>
                                  <span className="block text-[10px] text-slate-400 font-mono uppercase mt-0.5">
                                    By {b.author}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-mono rounded font-semibold whitespace-nowrap uppercase">
                                {catLabel}
                              </span>
                            </td>
                            <td className="px-4 py-4 font-mono font-semibold text-slate-800">
                              {b.quantity > 0 ? (
                                <span className="text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded text-[10.5px]">
                                  {b.quantity} copies
                                </span>
                              ) : (
                                <span className="text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded text-[10.5px]">
                                  Locked / Empty
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-4 text-slate-400 font-mono text-[10px]">
                              {new Date(b.created_at).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-4 text-right shrink-0">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleOpenBookModal(b)}
                                  className="p-1 px-2 border hover:bg-slate-50 border-slate-150 text-slate-500 hover:text-slate-900 rounded-lg text-xs"
                                >
                                  Modify
                                </button>
                                <button
                                  onClick={() => handleDeleteBook(b.id)}
                                  className="p-1 px-2 border hover:bg-rose-50 border-slate-150 text-slate-400 hover:text-rose-600 rounded-lg text-xs"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SUB-TAB 3: CATEGORIES LIST CRUD */}
            {subTab === "categories" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Form to Create/Edit */}
                <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                  <h3 className="font-sans font-bold text-sm text-slate-950">
                    {editingCategory ? "Rename Shelf Category" : "Add New Classification"}
                  </h3>
                  <form onSubmit={handleSaveCategory} className="space-y-4 text-left">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Category Name</label>
                      <input
                        type="text"
                        required
                        value={categoryName}
                        onChange={(e) => setCategoryName(e.target.value)}
                        placeholder="e.g. Cognitive Neurology"
                        className="w-full text-xs p-2.5 bg-slate-50 shadow-inner border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 outline-none"
                        id="category-name-input"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold transition shadow-sm"
                      >
                        {editingCategory ? "Apply Rename" : "Generate Category"}
                      </button>
                      {editingCategory && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategory(null);
                            setCategoryName("");
                          }}
                          className="px-4 py-2 bg-slate-50 text-slate-500 rounded-xl text-xs font-semibold hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </div>

                {/* Categories Table View */}
                <div className="lg:col-span-7 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                  <h3 className="font-sans font-bold text-sm text-slate-950">Classification Folders</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs divide-y divide-slate-100">
                      <thead className="bg-slate-50 font-mono text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Classification UID</th>
                          <th className="px-4 py-3">Label</th>
                          <th className="px-4 py-3">Linked books count</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {categories.map((c) => {
                          const linkedCount = books.filter((b) => b.category_id === c.id).length;
                          return (
                            <tr key={c.id} className="hover:bg-slate-50/20">
                              <td className="px-4 py-3.5 font-mono text-[10px] text-slate-400 font-medium">
                                {c.id}
                              </td>
                              <td className="px-4 py-3.5 font-bold text-slate-800">
                                {c.category_name}
                              </td>
                              <td className="px-4 py-3.5 text-slate-500 font-mono text-[11px]">
                                {linkedCount} titles
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => {
                                      setEditingCategory(c);
                                      setCategoryName(c.category_name);
                                    }}
                                    className="p-1 text-slate-500 hover:text-slate-900"
                                    title="Edit category"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteCategory(c.id)}
                                    className="p-1 text-slate-400 hover:text-rose-600"
                                    title="Delete folder"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 4: APPRROVE AND MANAGE BORROWS CHANNELS */}
            {subTab === "requests" && (
              <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
                  <div className="text-left">
                    <h3 className="font-sans font-bold text-base text-slate-950">Circulation Records & Transactions Ledger</h3>
                    <p className="text-xs text-slate-400 mt-1">Approve checkout applications, track active leases, audit late returns and flag overdue items.</p>
                  </div>
                  <button
                    onClick={() => setShowBorrowImport(!showBorrowImport)}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition duration-150 shadow-sm shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    {showBorrowImport ? "Close Importer" : "Import Borrow CSV"}
                  </button>
                </div>

                <AnimatePresence>
                  {showBorrowImport && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <BorrowImportPanel 
                        onImportSuccess={loadLibrarianData} 
                        onClose={() => setShowBorrowImport(false)} 
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs divide-y divide-slate-100">
                    <thead className="bg-slate-50 font-mono text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Member Email</th>
                        <th className="px-4 py-3">Book Title</th>
                        <th className="px-4 py-3">Borrow Date</th>
                        <th className="px-4 py-3">Due Date</th>
                        <th className="px-4 py-3">Actual Return Date</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Overdue Days</th>
                        <th className="px-4 py-3">Fine Amount</th>
                        <th className="px-4 py-3">Fine Status</th>
                        <th className="px-4 py-3 text-right">Audit Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {requests.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/20">
                          <td className="px-4 py-4 font-mono text-xs text-slate-700">
                            {r.user_email}
                          </td>
                          <td className="px-4 py-4 font-sans font-bold text-slate-800">
                            {r.book_title}
                          </td>
                          <td className="px-4 py-4 font-mono text-xs text-slate-600">
                            {r.borrow_date}
                          </td>
                          <td className="px-4 py-4 font-mono text-xs text-slate-600">
                            {r.due_date || r.return_date}
                          </td>
                          <td className="px-4 py-4 font-mono text-xs text-slate-600">
                            {r.actual_return_date ? r.actual_return_date : "-"}
                          </td>
                          <td className="px-4 py-4">
                            <span className={`inline-block px-2.5 py-1 border rounded-lg text-[10px] font-bold ${
                              r.status === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                              r.status === "borrowed" ? "bg-teal-50 text-teal-705 border-teal-150" :
                              r.status === "pending" ? "bg-amber-50 text-amber-700 border-amber-100 animate-pulse" :
                              r.status === "returning" ? "bg-indigo-50 text-indigo-700 border-indigo-100 animate-pulse font-semibold" :
                              r.status === "rejected" ? "bg-rose-50 text-rose-700 border-rose-100" :
                              r.status === "returned" ? "bg-slate-100 text-slate-700 border-slate-200" :
                              r.status === "overdue" ? "bg-rose-50 text-rose-700 border-rose-200" :
                              r.status === "fined" ? "bg-rose-100 text-rose-850 border-rose-250 font-extrabold" :
                              "bg-slate-50 text-slate-600 border-slate-150"
                            }`}>
                              {r.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-4 py-4 font-mono text-xs font-bold text-slate-700">
                            {r.overdue_days || 0} days
                          </td>
                          <td className="px-4 py-4 font-mono text-xs font-bold text-slate-900">
                            ${(r.fine_amount || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-4">
                            <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                              r.fine_status === "paid" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                              r.fine_status === "waived" ? "bg-slate-50 text-slate-550 border-slate-200" :
                              r.fine_status === "unpaid" ? "bg-rose-50 text-rose-750 border-rose-200" :
                              "bg-slate-50 text-slate-400 border-slate-100"
                            }`}>
                              {r.fine_status || "none"}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-right shrink-0">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {r.status === "pending" && (
                                <div className="flex gap-1 justify-end">
                                  <button
                                    onClick={() => handleUpdateBorrowStatus(r.id, "rejected")}
                                    className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-[10.5px] transition"
                                  >
                                    Decline
                                  </button>
                                  <button
                                    onClick={() => handleUpdateBorrowStatus(r.id, "approved")}
                                    className="px-2 py-1 bg-slate-900 hover:bg-slate-950 text-white font-bold rounded-lg text-[10.5px] transition"
                                  >
                                    Approve
                                  </button>
                                </div>
                              )}

                              {r.status === "approved" && (
                                <div className="flex gap-1 justify-end">
                                  <button
                                    onClick={() => handleUpdateBorrowStatus(r.id, "borrowed")}
                                    className="px-2 py-1 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg text-[10.5px] transition"
                                  >
                                    Disburse Book
                                  </button>
                                  <button
                                    onClick={() => handleExtendDueDate(r.id)}
                                    className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-750 border border-indigo-200 font-bold rounded-lg text-[10.5px] transition"
                                  >
                                    Extend Due Date
                                  </button>
                                </div>
                              )}

                              {(r.status === "borrowed" || r.status === "returning" || r.status === "overdue" || r.status === "fined") && (
                                <div className="flex flex-wrap gap-1.5 justify-end">
                                  {/* Check-in Book */}
                                  <button
                                    onClick={() => handleUpdateBorrowStatus(r.id, "returned")}
                                    className="px-2 py-1 bg-slate-950 hover:bg-slate-900 text-white font-bold rounded-lg text-[10.5px] transition"
                                    title="Check-in physical copies to index system"
                                  >
                                    Check-in Book
                                  </button>

                                  {/* Extend Due Date */}
                                  {(r.status === "borrowed" || r.status === "overdue") && (
                                    <button
                                      onClick={() => handleExtendDueDate(r.id)}
                                      className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-750 border border-indigo-200 font-bold rounded-lg text-[10.5px] transition"
                                    >
                                      Extend Due Date
                                    </button>
                                  )}

                                  {/* Collect Fine */}
                                  {r.fine_amount && r.fine_amount > 0 && r.fine_status === "unpaid" && (
                                    <button
                                      onClick={() => handlePayFine(r.id)}
                                      className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[10.5px] transition"
                                    >
                                      Collect Fine
                                    </button>
                                  )}

                                  {/* Waive Fine */}
                                  {r.fine_amount && r.fine_amount > 0 && r.fine_status === "unpaid" && (
                                    <button
                                      onClick={() => handleWaiveFine(r.id)}
                                      className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg text-[10.5px] border border-rose-200 transition"
                                    >
                                      Waive Fine
                                    </button>
                                  )}
                                </div>
                              )}

                              {r.status === "returned" && (
                                <div className="space-y-0.5 text-right">
                                  <span className="block text-[10px] text-emerald-600 font-bold">Returned</span>
                                  {r.actual_return_date && (
                                    <span className="block text-[9px] text-slate-400 font-mono">Ret: {r.actual_return_date}</span>
                                  )}
                                </div>
                              )}

                              {r.status === "rejected" && (
                                <span className="text-[10px] text-slate-400 font-mono font-semibold">Rejected</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SUB-TAB: MEMBERS ROSTER & STATUS CONTROLS */}
            {subTab === "members" && (
              <div className="space-y-6">
                {/* CSV Warnings Banner if present */}
                {csvWarnings && (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800 space-y-2 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        CSV Parser Warning Logs ({csvWarnings.length})
                      </span>
                      <button onClick={() => setCsvWarnings(null)} className="text-amber-500 hover:text-amber-800 font-bold">Dismiss</button>
                    </div>
                    <ul className="list-disc pl-5 max-h-24 overflow-y-auto font-mono text-[11px] space-y-0.5">
                      {csvWarnings.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6">
                  {/* Top Header of Members tab */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
                    <div>
                      <h3 className="font-sans font-bold text-base text-slate-950">Library Members Directory</h3>
                      <p className="text-xs text-slate-400 mt-1">Edit member credentials, suspend borrowing privileges, trace borrower logs, or run roster backups.</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1 px-3 py-2 border border-slate-200 hover:bg-slate-55 text-slate-650 rounded-xl text-xs font-bold transition cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-slate-400" />
                        Import CSV
                        <input
                          type="file"
                          accept=".csv"
                          className="hidden"
                          onChange={handleImportMembersCsv}
                        />
                      </label>
                      <button
                        onClick={handleExportMembersCsv}
                        className="flex items-center gap-1 px-3 py-2 border border-slate-200 hover:bg-slate-55 text-slate-650 rounded-xl text-xs font-bold transition"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-400" />
                        Export CSV
                      </button>
                      <button
                        onClick={() => handleOpenMemberModal(null)}
                        className="flex items-center gap-1.5 px-4 py-2 bg-slate-950 text-white rounded-xl text-xs font-bold hover:bg-slate-900 active:scale-95 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Provision Member
                      </button>
                    </div>
                  </div>

                  {/* Filter and Search Bar */}
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="relative w-full sm:max-w-md text-left">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search by full name or email address..."
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        className="w-full text-xs pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-1 focus:ring-slate-950"
                      />
                    </div>
                    {memberSearch && (
                      <button
                        onClick={() => setMemberSearch("")}
                        className="text-xs text-slate-500 hover:text-slate-900 font-semibold"
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                    {/* Membership Table Grid */}
                    <div className={`${selectedHistoryMember ? "xl:col-span-7" : "xl:col-span-12"} space-y-4`}>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs divide-y divide-slate-150">
                          <thead className="bg-slate-50 font-mono text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                            <tr>
                              <th className="px-4 py-3">Member Details</th>
                              <th className="px-4 py-3">Authorization</th>
                              <th className="px-4 py-3">Account Status</th>
                              <th className="px-4 py-3 text-right">Operations</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {members
                              .filter((m) => {
                                const q = memberSearch.toLowerCase();
                                return m.full_name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q);
                              })
                              .map((m) => {
                                const isSelf = m.id === user.id;
                                const isLocked = m.status === "locked";
                                return (
                                  <tr 
                                    key={m.id} 
                                    className={`hover:bg-slate-50/50 transition cursor-pointer ${
                                      selectedHistoryMember?.id === m.id ? "bg-indigo-50/20" : ""
                                    }`}
                                    onClick={() => setSelectedHistoryMember(m)}
                                  >
                                    <td className="px-4 py-3.5">
                                      <div className="font-sans text-left">
                                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                                          {m.full_name}
                                          {isSelf && (
                                            <span className="px-1.5 py-0.5 text-[8.5px] uppercase font-mono font-bold bg-slate-100 text-slate-600 rounded">You</span>
                                          )}
                                        </p>
                                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">{m.email}</p>
                                      </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-left">
                                      <span className={`inline-block px-1.5 py-0.5 text-[9px] uppercase font-mono font-bold rounded ${
                                        m.role === "admin" ? "bg-rose-50 text-rose-700" :
                                        m.role === "librarian" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"
                                      }`}>
                                        {m.role}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3.5 text-left">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (isSelf) return;
                                          handleToggleMemberStatus(m.id, m.status);
                                        }}
                                        disabled={isSelf}
                                        className={`flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-lg border focus:outline-none transition ${
                                          isLocked 
                                            ? "bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100" 
                                            : "bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100"
                                        } ${isSelf ? "opacity-60 cursor-not-allowed" : ""}`}
                                        title={isLocked ? "Suspended. Click to reinstate." : "Active checkout rights. Click to suspend."}
                                      >
                                        {isLocked ? (
                                          <>
                                            <Lock className="w-3 h-3 text-rose-500" />
                                            LOCKED
                                          </>
                                        ) : (
                                          <>
                                            <Unlock className="w-3 h-3 text-emerald-500" />
                                            ACTIVE
                                          </>
                                        )}
                                      </button>
                                    </td>
                                    <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                                      <div className="flex items-center justify-end gap-1">
                                        <button
                                          onClick={() => setSelectedHistoryMember(m)}
                                          className="p-1 px-2 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-600 text-slate-650 text-[10px] uppercase font-mono font-bold rounded"
                                          title="Trace borrowing journals"
                                        >
                                          Loan Logs
                                        </button>
                                        <button
                                          onClick={() => handleResetMemberPasswordManual(m.id)}
                                          className="p-1 text-slate-400 hover:text-slate-800"
                                          title="Override security pass"
                                        >
                                          <Key className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => handleOpenMemberModal(m)}
                                          className="p-1 text-slate-400 hover:text-slate-800"
                                          title="Edit metadata file"
                                        >
                                          <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        {!isSelf && (
                                          <button
                                            onClick={() => handleDeleteMember(m.id)}
                                            className="p-1 text-slate-400 hover:text-rose-600"
                                            title="Purge member logs"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Member borrowing history pane (Conditional) */}
                    {selectedHistoryMember && (
                      <div className="xl:col-span-5 bg-slate-50/60 border border-slate-200/50 rounded-2xl p-5 space-y-4 animate-in slide-in-from-right-4 duration-300">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                          <div className="text-left">
                            <span className="text-[10px] font-mono uppercase font-bold text-slate-400">Circulation Records Tracker</span>
                            <h4 className="font-bold text-xs text-slate-900 font-sans mt-0.5">{selectedHistoryMember.full_name}</h4>
                          </div>
                          <button 
                            onClick={() => setSelectedHistoryMember(null)}
                            className="p-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-900"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Summary metrics for this specific user */}
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-white p-3 rounded-lg border border-slate-150 text-center">
                            <span className="text-[9px] uppercase font-mono font-bold text-slate-400 block pb-1">Requested</span>
                            <span className="text-sm font-bold text-slate-805 block">
                              {requests.filter(r => r.user_id === selectedHistoryMember.id).length}
                            </span>
                          </div>
                          <div className="bg-white p-3 rounded-lg border border-slate-150 text-center">
                            <span className="text-[9px] uppercase font-mono font-bold text-emerald-500 block pb-1">Leased</span>
                            <span className="text-sm font-bold text-emerald-600 block">
                              {requests.filter(r => r.user_id === selectedHistoryMember.id && r.status === "approved").length}
                            </span>
                          </div>
                          <div className="bg-white p-3 rounded-lg border border-slate-150 text-center">
                            <span className="text-[9px] uppercase font-mono font-bold text-rose-500 block pb-1">Late Return</span>
                            <span className="text-sm font-bold text-rose-650 block">
                              {requests.filter(r => r.user_id === selectedHistoryMember.id && r.status === "overdue").length}
                            </span>
                          </div>
                        </div>

                        {/* Interactive Deep Analytics Trigger */}
                        <button
                          onClick={() => setShowAnalyticsModal(selectedHistoryMember)}
                          className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-650 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold active:scale-95 transition shadow-sm border border-indigo-700/20"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          View Complete Member Analytics
                        </button>

                        {/* Actual list of books held or asked by them */}
                        <div className="space-y-3">
                          <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block text-left">Filing logs queue</span>
                          {requests.filter(r => r.user_id === selectedHistoryMember.id).length === 0 ? (
                            <p className="text-xs text-slate-400 bg-white border border-slate-150 rounded-xl py-6 text-center">No borrowing/leasing records detected on index files.</p>
                          ) : (
                            <div className="space-y-2.5 max-h-80 overflow-y-auto">
                              {requests
                                .filter(r => r.user_id === selectedHistoryMember.id)
                                .map((r) => (
                                  <div key={r.id} className="bg-white border border-slate-150 rounded-xl p-3 text-xs text-left text-slate-705 space-y-1.5 shadow-sm">
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="font-bold text-slate-900 leading-snug">"{r.book_title}"</span>
                                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold ${
                                        r.status === "approved" ? "bg-emerald-50 text-emerald-700" :
                                        r.status === "pending" ? "bg-amber-50 text-amber-700" :
                                        r.status === "returned" ? "bg-slate-100 text-slate-600" : "bg-rose-100 text-rose-700"
                                      }`}>
                                        {r.status.toUpperCase()}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-50 font-mono">
                                      <span>Date: {r.borrow_date}</span>
                                      <span>ID: {r.id.split("-")[1] || r.id}</span>
                                    </div>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB: SHELF MANAGEMENT & PHYSICAL MAP */}
            {subTab === "shelves" && (
              <div className="space-y-8">
                {/* Visual Header */}
                <div className="bg-white border border-slate-150 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-mono font-bold tracking-widest text-[#6366F1]">
                      Facilities Operations
                    </span>
                    <h2 className="font-sans font-bold text-xl text-slate-950 mt-1">
                      Campus Library Physical Shelf Mapping
                    </h2>
                    <p className="text-xs text-slate-500 max-w-lg leading-relaxed mt-1">
                      Control storage floor mappings, shelf coordinates, and room allocation. Track book copy populations on shelves and audit virtual physical occupancy levels.
                    </p>
                  </div>
                  <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center gap-3.5 shrink-0 self-stretch md:self-auto">
                    <div className="p-2 bg-indigo-600 rounded-xl text-white">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400 font-mono uppercase font-bold tracking-wide">Storage Systems</span>
                      <strong className="block text-slate-800 text-sm">3 Main Floors • 4 Custom Rows</strong>
                    </div>
                  </div>
                </div>

                {/* Grid Mapping & Interactive Floor map */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {/* Interactive Mini-map (Column 5) */}
                  <div className="lg:col-span-5 bg-[#0F172A] border border-slate-800 rounded-3xl p-6 text-white space-y-4">
                    <div className="space-y-1">
                      <span className="text-[9px] font-mono text-indigo-400 font-bold uppercase tracking-widest">Interactive Cad Drawing</span>
                      <h4 className="text-sm font-sans font-semibold text-slate-200">Shelf Stack Matrix Overview</h4>
                    </div>
                    <p className="text-[10.5px] text-slate-400 leading-normal">
                      Click rows below to filter physical book catalog titles in the inventory table. Red points indicate crowded shelves.
                    </p>

                    {/* Visual Floor Layout Renderer */}
                    <div className="border border-slate-800 rounded-2xl p-4 bg-[#0B0F19] flex flex-col gap-3">
                      <div className="flex justify-between items-center text-[9px] font-mono text-slate-500 uppercase pb-2 border-b border-slate-800">
                        <span>Exit / Lobby</span>
                        <span>Archival Row A - D</span>
                      </div>
                      
                      {/* Grid representation */}
                      <div className="grid grid-cols-4 gap-2 text-center h-48 select-none">
                        {["Row A", "Row B", "Row C", "Row D"].map((rowName) => {
                          const rowChar = rowName.replace("Row ", "");
                          const matches = books.filter(b => b.row?.toUpperCase() === rowChar);
                          const totalS_copies = matches.reduce((sum, b) => sum + (b.quantity || 0), 0);
                          const isCrowded = totalS_copies > 12;
                          return (
                            <div 
                              key={rowName}
                              className={`flex flex-col justify-between p-2 rounded-xl transition border ${
                                isCrowded 
                                  ? "bg-rose-500/10 border-rose-500/30 text-rose-300" 
                                  : "bg-slate-800/40 border-slate-700/50 text-indigo-200"
                              }`}
                            >
                              <span className="text-[10px] font-mono font-bold">{rowName}</span>
                              <div className="space-y-1">
                                <div className={`w-2 h-2 rounded-full mx-auto ${isCrowded ? "bg-rose-500 animate-ping" : "bg-teal-400"}`} />
                                <span className="text-[8.5px] font-mono block text-slate-400 leading-none">{totalS_copies} units</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="text-[9.5px] text-slate-400 leading-relaxed font-sans pt-1">
                        💡 Stack layout dynamically scales based on index registrations. Red rows contain &gt;12 aggregate book units.
                      </div>
                    </div>
                  </div>

                  {/* Shelves Summary list (Column 7) */}
                  <div className="lg:col-span-7 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-sans font-bold text-slate-950">
                      Shelf Inventory Occupancy Ledger
                    </h3>
                    
                    {/* Aggregated Shelves list calculation */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs divide-y divide-slate-100">
                        <thead className="bg-slate-50 font-mono text-[9px] text-slate-500 uppercase tracking-wider font-bold">
                          <tr>
                            <th className="px-3 py-2.5">Placement Index</th>
                            <th className="px-3 py-2.5">Assigned Books</th>
                            <th className="px-3 py-2.5 text-center">Aggregate Units</th>
                            <th className="px-3 py-2.5 text-right">Crowding Risk</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(() => {
                            // Group books by positions
                            const groups: { [key: string]: { floor: string; row: string; shelf: string; count: number; quantity: number; books: Book[] } } = {};
                            books.forEach(b => {
                              const f = b.floor || "Unassigned";
                              const r = b.row || "-";
                              const s = b.shelf || "-";
                              const key = `${f} | ${r} | ${s}`;
                              if (!groups[key]) {
                                groups[key] = { floor: f, row: r, shelf: s, count: 0, quantity: 0, books: [] };
                              }
                              groups[key].count += 1;
                              groups[key].quantity += b.quantity || 0;
                              groups[key].books.push(b);
                            });

                            const list = Object.entries(groups).map(([key, value]) => ({ key, ...value }));

                            if (list.length === 0) {
                              return (
                                <tr>
                                  <td colSpan={4} className="text-center py-8 text-xs text-slate-400 font-mono">
                                    No shelves have books assigned yet. Edit books to associate physical rows.
                                  </td>
                                </tr>
                              );
                            }

                            return list.map((g) => {
                              const isUnassigned = g.floor === "Unassigned" || g.floor === "";
                              const score = g.quantity;
                              let statusLabel = "Safe";
                              let dotBg = "bg-emerald-500";
                              if (score === 0) {
                                statusLabel = "Empty";
                                dotBg = "bg-slate-300";
                              } else if (score > 12) {
                                statusLabel = "Crowded";
                                dotBg = "bg-rose-500 animate-pulse";
                              } else if (score > 8) {
                                statusLabel = "Warning";
                                dotBg = "bg-amber-400";
                              }

                              return (
                                <tr key={g.key} className="hover:bg-slate-50/40 transition">
                                  <td className="px-3 py-3">
                                    {isUnassigned ? (
                                      <span className="font-mono text-[10px] text-slate-400 italic">Unassigned Units</span>
                                    ) : (
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-mono font-bold text-[10px] text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                          FL {g.floor}
                                        </span>
                                        <span className="font-mono text-[10px] text-[#6366F1] font-semibold bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                                          Row {g.row}-SH{g.shelf}
                                        </span>
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-3 py-3">
                                    <div className="text-[11px] font-sans text-slate-800">
                                      <span className="font-semibold">{g.count}</span> unique title{g.count > 1 ? "s" : ""}
                                    </div>
                                    <div className="text-[9px] text-slate-450 truncate max-w-[200px]" title={g.books.map(b => b.title).join(", ")}>
                                      {g.books.map(b => b.title).join(", ")}
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 text-center font-mono font-bold text-[11px] text-slate-900">
                                    {g.quantity} units
                                  </td>
                                  <td className="px-3 py-3 text-right">
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold">
                                      <span className={`w-1.5 h-1.5 rounded-full ${dotBg}`} />
                                      {statusLabel}
                                    </span>
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 5: SYSTEM ANNOUNCEMENT POSTER */}
            {subTab === "announcements" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8text-left">
                {/* Announcement builder */}
                <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                  <h3 className="font-sans font-bold text-sm text-slate-950 flex items-center gap-1.5 leading-snug">
                    <Megaphone className="w-4 h-4 text-slate-400" />
                    Write General Announcement
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-normal">
                    Drafting a post broadcasts automated alerts straight into student dashboards on catalog refresh.
                  </p>

                  <form onSubmit={handleSaveAnnouncement} className="space-y-4 text-left">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Announcement Title</label>
                      <input
                        type="text"
                        required
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        placeholder="e.g. Dynamic catalog upgrades this weekend"
                        className="w-full text-xs p-2.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-950 Outline-none focus:border-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Message Content</label>
                      <textarea
                        required
                        rows={4}
                        value={annContent}
                        onChange={(e) => setAnnContent(e.target.value)}
                        placeholder="Brief overview explaining course index listings or adjustments..."
                        className="w-full text-xs p-2.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-950 Outline-none focus:border-slate-950"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2.5 bg-slate-900 border border-slate-950 font-bold text-white rounded-xl text-xs shadow-md"
                    >
                      Broadcast Announcement
                    </button>
                  </form>
                </div>

                {/* Announcement list table */}
                <div className="lg:col-span-7 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                  <h3 className="font-sans font-bold text-sm text-slate-950">Broadcast History Ledger</h3>
                  <div className="space-y-3.5 max-h-[450px] overflow-y-auto">
                    {announcements.map((ann) => (
                      <div key={ann.id} className="p-4 border border-slate-100 rounded-2xl bg-slate-50/30 text-left flex justify-between gap-4">
                        <div>
                          <h4 className="font-bold text-xs text-slate-950 leading-snug">{ann.title}</h4>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5">{new Date(ann.created_at).toLocaleString()}</p>
                          <p className="text-xs text-slate-600 mt-2 leading-relaxed">{ann.content}</p>
                        </div>
                        <button
                          onClick={() => handleDeleteAnnouncement(ann.id)}
                          className="p-1 px-2 self-start border border-slate-100 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg text-[10.5px]"
                          title="Wipe broadcast"
                        >
                          Wipe
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* BOOK INVENTORY FORM DIALOG POPUP */}
      {showBookModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div 
            className="bg-white border border-slate-10 rounded-3xl p-6 w-full max-w-lg shadow-2xl h-[520px] flex flex-col text-left"
            id="book-form-overlay"
          >
            <h3 className="font-sans font-bold text-sm text-slate-950 mb-1 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-slate-400" />
              {editingBook ? `Modify catalog: "${editingBook.title}"` : "Register New Book Record"}
            </h3>
            <p className="text-[11px] text-slate-400 mb-4 leading-normal font-sans">
              Populate appropriate index criteria. Registered items display inside student search results instantly.
            </p>

            <form onSubmit={handleSaveBook} className="flex-1 flex flex-col justify-between overflow-y-auto space-y-4 pr-1">
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Book Title</label>
                    <input
                      type="text"
                      required
                      value={bookForm.title}
                      onChange={(e) => setBookForm((p) => ({ ...p, title: e.target.value }))}
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg"
                      placeholder="Introduction to Relativity"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Author Name</label>
                    <input
                      type="text"
                      required
                      value={bookForm.author}
                      onChange={(e) => setBookForm((p) => ({ ...p, author: e.target.value }))}
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg"
                      placeholder="Albert Einstein"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Shelf Classification</label>
                    <select
                      value={bookForm.category_id}
                      onChange={(e) => setBookForm((p) => ({ ...p, category_id: e.target.value }))}
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg outline-none"
                    >
                      <option value="">UNCATEGORIZED</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.category_name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Total Stock counts</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={bookForm.quantity}
                      onChange={(e) => setBookForm((p) => ({ ...p, quantity: Number(e.target.value) }))}
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg text-left"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Cover Picture URL (Mime: PNG, JPG)</label>
                  <input
                    type="text"
                    required
                    value={bookForm.image}
                    onChange={(e) => setBookForm((p) => ({ ...p, image: e.target.value }))}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg text-left"
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  <div className="col-span-2 md:col-span-4">
                    <span className="text-[10px] font-sans font-bold text-slate-650 block uppercase mb-1">Physical Location Assignment</span>
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-0.5">Floor</label>
                    <input
                      type="text"
                      placeholder="e.g. 1"
                      value={bookForm.floor}
                      onChange={(e) => setBookForm((p) => ({ ...p, floor: e.target.value }))}
                      className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg text-left"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-0.5">Row</label>
                    <input
                      type="text"
                      placeholder="e.g. B"
                      value={bookForm.row}
                      onChange={(e) => setBookForm((p) => ({ ...p, row: e.target.value }))}
                      className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg text-left"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-0.5">Shelf</label>
                    <input
                      type="text"
                      placeholder="e.g. 12"
                      value={bookForm.shelf}
                      onChange={(e) => setBookForm((p) => ({ ...p, shelf: e.target.value }))}
                      className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg text-left"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-0.5">Custom Code</label>
                    <input
                      type="text"
                      placeholder="e.g. F1-B-12"
                      value={bookForm.position_code}
                      onChange={(e) => setBookForm((p) => ({ ...p, position_code: e.target.value }))}
                      className="w-full text-xs p-2 bg-indigo-50 border border-indigo-150 rounded-lg text-left text-indigo-700 font-mono font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Scholarly Summary / Overview</label>
                  <textarea
                    rows={3}
                    value={bookForm.description}
                    onChange={(e) => setBookForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Provide overview details referencing reading themes and chapters..."
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="flex-1 py-2 bg-slate-50 hover:bg-slate-100 text-slate-550 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-md"
                >
                  {editingBook ? "Apply mod changes" : "Register book asset"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. PREMIUM MEMBER MANAGEMENT PROVISION MODAL */}
      {showMemberModal && (
        <div className="fixed inset-0 bg-slate-910/60 backdrop-blur-xs flex items-center justify-center p-4 z-40 text-left">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-3xl p-6 max-w-sm w-full animate-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-105 pb-3">
              <div className="text-left">
                <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">Archive Record Profile</span>
                <h4 className="font-bold text-sm text-slate-950 font-sans mt-0.5">
                  {editingMember ? "Modify Member Credentials" : "Provision New Library Member"}
                </h4>
              </div>
              <button
                onClick={() => setShowMemberModal(false)}
                className="p-1 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-4 pt-4">
              <div className="space-y-3.5 animate-slide-up">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Full Legal Name</label>
                  <input
                    type="text"
                    required
                    value={memberForm.full_name}
                    onChange={(e) => setMemberForm((p) => ({ ...p, full_name: e.target.value }))}
                    placeholder="E.g., Johnathan Doe"
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Contact Email Address</label>
                  <input
                    type="email"
                    required
                    value={memberForm.email}
                    onChange={(e) => setMemberForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="jdoe@school.edu"
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">
                    {editingMember ? "New Custom Password (Leave blank to keep current)" : "Standard Access Password"}
                  </label>
                  <input
                    type="password"
                    value={memberForm.password}
                    onChange={(e) => setMemberForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder={editingMember ? "••••••••" : "student123"}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowMemberModal(false)}
                  className="flex-1 py-2 bg-slate-50 hover:bg-slate-100 text-slate-550 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-md"
                >
                  {editingMember ? "Commit Changes" : "Provision Profile"}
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
              requests={requests} 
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
