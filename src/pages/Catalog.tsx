import React, { useState, useEffect } from "react";
import { 
  Search, 
  Bookmark, 
  BookOpen, 
  Clock, 
  Calendar, 
  ArrowRightLeft, 
  User as UserIcon,
  Sparkles,
  Heart,
  ChevronRight,
  CheckCircle,
  HelpCircle,
  FolderOpen
} from "lucide-react";
import { api } from "../services/api";
import { Book, Category, User } from "../types";

interface CatalogProps {
  user: User | null;
  onNavigateToLogin: () => void;
  onOpenChat: () => void;
}

export const Catalog: React.FC<CatalogProps> = ({
  user,
  onNavigateToLogin,
  onOpenChat,
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filters, setFilters] = useState({
    search: "",
    category_id: "",
    availableOnly: false,
  });
  const [loading, setLoading] = useState(true);

  // Favorites state tracking
  const [favorites, setFavorites] = useState<any[]>([]);

  // Borrow booking overlay
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [borrowDate, setBorrowDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [bookingMessage, setBookingMessage] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);

  const loadCatalogData = async () => {
    try {
      const [bList, cList] = await Promise.all([
        api.books.list(filters),
        api.categories.list(),
      ]);
      setBooks(bList);
      setCategories(cList);

      if (user && user.role === "user") {
        const favList = await api.favorites.list();
        setFavorites(favList);
      }
    } catch (e) {
      console.warn("Could not load catalog grid", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalogData();
  }, [filters, user]);

  useEffect(() => {
    const handleLiveSync = () => {
      loadCatalogData();
    };
    window.addEventListener("library-updates", handleLiveSync);
    return () => {
      window.removeEventListener("library-updates", handleLiveSync);
    };
  }, [filters, user]);

  const toggleFavorite = async (bId: string) => {
    if (!user) {
      alert("Please login first to curate your favorites bookshelf!");
      onNavigateToLogin();
      return;
    }
    try {
      const isFav = favorites.find((f) => f.book_id === bId);
      if (isFav) {
        await api.favorites.delete(isFav.id);
        setFavorites((prev) => prev.filter((f) => f.book_id !== bId));
      } else {
        const res = await api.favorites.add(bId);
        setFavorites((prev) => [...prev, { ...res.favorite, book_id: bId }]);
      }
    } catch (e: any) {
      alert(e.message || "Failed to alter shelf favorites");
    }
  };

  const handleOpenBorrow = (book: Book) => {
    if (!user) {
      onNavigateToLogin();
      return;
    }
    if (user.role !== "user") {
      alert("Librarians and Admins modify book counts from their respective dashboards rather than borrowing!");
      return;
    }
    
    setSelectedBook(book);
    setBookingMessage(null);
    setBookingError(null);

    // Default dates values: today to today + 14 days
    const today = new Date();
    const returnDay = new Date();
    returnDay.setDate(today.getDate() + 14);

    setBorrowDate(today.toISOString().split("T")[0]);
    setReturnDate(returnDay.toISOString().split("T")[0]);
  };

  const handleConfirmBorrow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBook) return;

    setBookingLoading(true);
    setBookingMessage(null);
    setBookingError(null);

    try {
      const res = await api.borrow.create({
        book_id: selectedBook.id,
        borrow_date: borrowDate,
        return_date: returnDate,
      });
      setBookingMessage(`Successfully submitted! Sarah Librarian will evaluate request: "${res.borrow_request.id}".`);
      
      // reload inventory counts representing queue changes
      setTimeout(() => {
        setSelectedBook(null);
        loadCatalogData();
      }, 2500);
    } catch (err: any) {
      setBookingError(err.message || "Borrowing threshold reached or item is locked");
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-16 animate-in fade-in duration-200">
      {/* Search Header Banner */}
      <section className="bg-white border border-slate-100 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6 text-left">
        <div className="space-y-1.5 max-w-xl">
          <h2 className="font-sans font-extrabold text-xl sm:text-2xl text-slate-950 flex items-center gap-2">
            <span className="p-2 bg-slate-900 text-white rounded-xl"><BookOpen className="w-5 h-5" /></span>
            Scholastic Books Index
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Search physical and digital copies available in campus zones. Standard borrowing terms grant exactly 14 checkout days before late penalties accrue.
          </p>
        </div>

        {/* Quick query row */}
        <div className="flex w-full md:w-auto items-stretch gap-2 shrink-0">
          <div className="relative flex-1 md:w-72">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="w-3.5 h-3.5" />
            </span>
            <input
              type="text"
              placeholder="Search title, author..."
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-none transition"
              id="catalog-search-text"
            />
          </div>
          <button
            onClick={() => setFilters({ search: "", category_id: "", availableOnly: false })}
            className="px-3 py-2 border border-slate-150 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold transition"
          >
            Reset
          </button>
        </div>
      </section>

      {/* Categories Horizontal Scrubber & Available Toggle */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        {/* Category triggers */}
        <div className="flex flex-wrap items-center gap-1.5" id="category- scrubber">
          <button
            onClick={() => setFilters((p) => ({ ...p, category_id: "" }))}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              filters.category_id === ""
                ? "bg-slate-950 text-white shadow-sm"
                : "bg-slate-50 text-slate-500 hover:text-slate-900"
            }`}
          >
            All Shelf categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilters((p) => ({ ...p, category_id: c.id }))}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filters.category_id === c.id
                  ? "bg-slate-950 text-white shadow-sm"
                  : "bg-slate-50 text-slate-500 hover:text-slate-900"
              }`}
            >
              {c.category_name}
            </button>
          ))}
        </div>

        {/* Hide Out-of-Stock checkbox */}
        <label className="flex items-center gap-2 text-xs font-medium text-slate-500 self-start sm:self-center cursor-pointer select-none">
          <input
            type="checkbox"
            checked={filters.availableOnly}
            onChange={(e) => setFilters((p) => ({ ...p, availableOnly: e.target.checked }))}
            className="rounded border-slate-200 text-slate-900 focus:ring-slate-900 cursor-pointer"
          />
          Only show on-shelf books
        </label>
      </div>

      {/* Main Books Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="bg-white border border-slate-100 p-4 h-80 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-3xl p-16 text-center max-w-md mx-auto space-y-4">
          <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-100 text-slate-400 flex items-center justify-center mx-auto shadow-sm">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-sm text-slate-950">Book match not found</h3>
            <p className="text-xs text-slate-400 mt-1">
              There lists no item matching filters. Ask Socrates if we are ordering this standard catalog soon!
            </p>
          </div>
          <button
            onClick={onOpenChat}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            Talk to Socrates (AI)
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {books.map((b) => {
            const isFavourited = favorites.some((f) => f.book_id === b.id);
            const categoryName = categories.find((c) => c.id === b.category_id)?.category_name || "General Literature";
            
            return (
              <div
                key={b.id}
                className="bg-white border border-slate-100 rounded-2.5xl p-4 shadow-sm hover:shadow-md hover:border-slate-200 transition-all flex flex-col h-full text-left relative group"
                id={`catalog-book-card-${b.id}`}
              >
                {/* Image panel */}
                <div className="aspect-[4/5] bg-slate-100 rounded-xl overflow-hidden mb-3.5 relative shrink-0">
                  <img
                    src={b.image}
                    alt={b.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                    referrerPolicy="no-referrer"
                  />

                  {/* Favourites Star Toggle */}
                  {(!user || user.role === "user") && (
                    <button
                      onClick={() => toggleFavorite(b.id)}
                      className={`absolute top-2 right-2 p-1.5 rounded-lg backdrop-blur-md transition-all shadow-sm ${
                        isFavourited
                          ? "bg-rose-50 text-rose-500 hover:bg-rose-100 border border-rose-200/50"
                          : "bg-white/90 text-slate-400 hover:text-rose-500 hover:bg-white"
                      }`}
                      title={isFavourited ? "Remove Favorite" : "Add Favorite"}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFavourited ? "fill-rose-500" : ""}`} />
                    </button>
                  )}

                  {/* Category overlay */}
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-slate-950/85 backdrop-blur-sm rounded text-[9px] font-semibold text-slate-100 leading-none">
                    {categoryName}
                  </span>
                </div>

                {/* Info and buttons */}
                <div className="flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <h3 className="font-sans font-bold text-xs text-slate-950 tracking-tight leading-snug line-clamp-1 truncate" title={b.title}>
                      {b.title}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-mono tracking-tight uppercase truncate">
                      By {b.author}
                    </p>
                    <p className="text-[10px] text-slate-500 leading-normal font-sans line-clamp-2 pt-1">
                      {b.description}
                    </p>
                  </div>

                  {/* Operations bottom line */}
                  <div className="pt-4 mt-auto border-t border-slate-50 flex items-center justify-between">
                    <div className="flex flex-col gap-1 items-start">
                      {b.quantity > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-600 font-bold bg-emerald-50 border border-emerald-100 rounded px-1.5 py-0.5">
                          {b.quantity} copies
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-600 font-bold bg-rose-50 border border-rose-100 rounded px-1.5 py-0.5">
                          Out of stock
                        </span>
                      )}
                      {b.position_code && (
                        <span 
                          className="inline-flex items-center gap-1 text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50 border border-indigo-100 rounded px-1.5 py-0.5"
                          title={`Floor ${b.floor || "?"}, Row ${b.row || "?"}, Shelf ${b.shelf || "?"}`}
                        >
                          📍 {b.position_code}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => handleOpenBorrow(b)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 border border-slate-900 text-white hover:bg-slate-850 rounded-xl text-xs font-bold active:scale-95 transition"
                    >
                      <span>Reserve</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking date validation OverlayModal */}
      {selectedBook && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div 
            className="bg-white rounded-2xl border border-slate-10 shadow-2xl p-6 w-full max-w-sm text-left relative"
            id="borrow-overlay-modal"
          >
            <h3 className="font-sans font-bold text-sm text-slate-950 flex items-center gap-1.5 mb-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              Borrow Request Schedule
            </h3>
            <p className="text-[11px] text-slate-400 leading-normal mb-4">
              Submit your dates for reserving <strong>"{selectedBook.title}"</strong>. The standard lease duration cannot exceed 14 days.
            </p>

            {bookingMessage && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs rounded-xl flex items-start gap-2">
                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{bookingMessage}</p>
              </div>
            )}

            {bookingError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{bookingError}</p>
              </div>
            )}

            {selectedBook.position_code && (
              <div className="mb-4 p-3 bg-indigo-50/50 border border-indigo-100 rounded-xl flex items-center justify-between gap-2.5">
                <div className="space-y-0.5">
                  <span className="text-[9px] font-mono font-bold text-indigo-500 uppercase tracking-widest leading-none block">Shelf Index Location</span>
                  <p className="text-xs font-bold text-slate-700 leading-snug">
                    Floor {selectedBook.floor || "?"}, Row {selectedBook.row || "?"}, Shelf {selectedBook.shelf || "?"}
                  </p>
                </div>
                <span className="px-2 py-1 bg-indigo-100 border border-indigo-200 rounded-lg text-xs font-mono font-bold text-indigo-700 shrink-0 select-all">
                  📍 {selectedBook.position_code}
                </span>
              </div>
            )}

            <form onSubmit={handleConfirmBorrow} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Lease Commencement Date
                </label>
                <input
                  type="date"
                  required
                  value={borrowDate}
                  onChange={(e) => setBorrowDate(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg outline-none focus:ring-1 focus:ring-slate-900"
                  id="borrow-commence-date"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Required Return Date
                </label>
                <input
                  type="date"
                  required
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-150 rounded-lg outline-none focus:ring-1 focus:ring-slate-900"
                  id="borrow-due-date"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  className="flex-1 py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="flex-1 py-2 bg-slate-950 text-white rounded-xl text-xs font-bold transition shadow"
                >
                  {bookingLoading ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
