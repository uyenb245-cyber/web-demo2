import React, { useState, useEffect } from "react";
import { 
  Building, 
  BookOpen, 
  Compass, 
  Award,
  Sparkles,
  Search,
  BellRing,
  ArrowRight
} from "lucide-react";
import { api } from "../services/api";
import { Book, Announcement } from "../types";

interface HomeProps {
  onExplore: () => void;
  onOpenChat: () => void;
}

export const Home: React.FC<HomeProps> = ({ onExplore, onOpenChat }) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHomeData = async () => {
    try {
      const [booksList, annList] = await Promise.all([
        api.books.list({ availableOnly: false }),
        api.announcements.list(),
      ]);
      setBooks(booksList.slice(0, 3)); // spotlight top 3 books
      setAnnouncements(annList.slice(0, 4)); // top 4 announcement notifications
    } catch (e) {
      console.error("Home loading error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHomeData();
  }, []);

  useEffect(() => {
    const handleSync = () => {
      loadHomeData();
    };
    window.addEventListener("library-updates", handleSync);
    return () => {
      window.removeEventListener("library-updates", handleSync);
    };
  }, []);

  return (
    <div className="space-y-12 pb-16 bg-slate-50/30 animate-in fade-in duration-300">
      {/* 1. Scholastic Hero Panel */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white rounded-3xl p-8 sm:p-12 lg:p-16 shadow-xl border border-slate-800">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent opacity-70" />
        <div className="max-w-3xl relative z-10 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-400/10 border border-amber-400/20 text-amber-300 rounded-full text-xs font-semibold mb-6 tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5 fill-amber-300" />
            Empowering Modern Academics
          </div>
          <h1 className="font-sans font-extrabold text-3xl sm:text-4xl lg:text-5xl tracking-tight text-white leading-tight">
            Discover a Universe of <br />
            Knowledge with Digital Speed
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 leading-relaxed max-w-2xl">
            Welcome to the university's automated library catalog. View current book inventories, send checkout requests directly to faculty, track reading logs, or consult with Socrates, our AI assistant, for advanced study guidelines.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 mt-8">
            <button
              onClick={onExplore}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-white text-slate-950 rounded-xl text-sm font-bold hover:bg-slate-100 transition shadow-lg hover:shadow-xl active:scale-95"
              id="hero-explore-books-btn"
            >
              Explore book shelves
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenChat}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-75 text-white rounded-xl text-sm font-semibold border border-slate-700 transition active:scale-95"
              id="hero-ai-chat-btn"
            >
              Consult Socrates (AI)
            </button>
          </div>
        </div>

        {/* Decorative corner metrics */}
        <div className="absolute bottom-6 right-8 hidden lg:flex items-center gap-8 text-neutral-400 font-mono text-xs">
          <div>
            <span className="block text-2xl font-bold text-white tracking-widest leading-none">2026</span>
            <span className="text-[10px] tracking-wider uppercase text-slate-500">Autonomous Core</span>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <span className="block text-2xl font-bold text-emerald-400 tracking-widest leading-none">Online</span>
            <span className="text-[10px] tracking-wider uppercase text-slate-500 font-bold uppercase">System State</span>
          </div>
        </div>
      </section>

      {/* 2. Grid split: Announcements vs Spotlight acquisitions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left column: Announcements panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-sans font-bold text-lg text-slate-900 tracking-tight flex items-center gap-2">
              <span className="p-1.5 bg-slate-100 rounded-lg text-slate-900"><BellRing className="w-4 h-4" /></span>
              Official Announcements
            </h2>
          </div>

          <div className="space-y-4">
            {loading ? (
              [1, 2].map((i) => (
                <div key={i} className="bg-white border border-slate-100 p-5 rounded-2xl h-24 animate-pulse" />
              ))
            ) : announcements.length === 0 ? (
              <div className="text-center p-8 bg-white border border-slate-100 rounded-2xl text-slate-400 text-xs shadow-sm">
                No active announcements on board
              </div>
            ) : (
              announcements.map((ann) => (
                <article 
                  key={ann.id} 
                  className="bg-white border border-slate-100 p-5 rounded-2.5xl shadow-sm text-left relative overflow-hidden group hover:border-slate-200 transition"
                  id={`announcement-${ann.id}`}
                >
                  <div className="absolute top-0 left-0 w-1 h-full bg-slate-900" />
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-sans font-bold text-xs text-slate-950 tracking-tight leading-snug">
                      {ann.title}
                    </h3>
                    <span className="text-[9px] font-mono text-slate-400 shrink-0 uppercase tracking-widest">
                      {new Date(ann.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
                    {ann.content}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>

        {/* Right column: Acquisitions spotlights */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-sans font-bold text-lg text-slate-900 tracking-tight flex items-center gap-2">
              <span className="p-1.5 bg-slate-100 rounded-lg text-slate-900"><BookOpen className="w-4 h-4" /></span>
              Spotlight Acquisitions
            </h2>
            <button
              onClick={onExplore}
              className="text-xs font-semibold text-slate-600 hover:text-slate-950 flex items-center gap-1 hover:underline transition"
            >
              Browse entire shelf
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {loading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="bg-white border border-slate-100 h-64 rounded-2xl animate-pulse" />
              ))
            ) : books.length === 0 ? (
              <div className="col-span-3 text-center p-8 bg-white border border-[1px] border-slate-100 rounded-2xl text-slate-400 text-xs">
                No catalogs visible at this time
              </div>
            ) : (
              books.map((b) => (
                <div
                  key={b.id}
                  onClick={onExplore}
                  className="bg-white border border-slate-100 rounded-2.5xl p-3 shadow-sm hover:shadow-md hover:border-slate-200 transition-all text-left cursor-pointer group flex flex-col h-full"
                  id={`spotlight-book-${b.id}`}
                >
                  <div className="aspect-[4/5] bg-slate-100 rounded-xl overflow-hidden mb-3 relative shrink-0">
                    <img
                      src={b.image}
                      alt={b.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-2 right-2 px-2 py-0.5 bg-slate-950/80 backdrop-blur-md rounded-md text-[9px] font-mono font-medium text-slate-200 tracking-wider">
                      Stock: {b.quantity}
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-sans font-bold text-xs text-slate-950 leading-snug tracking-tight truncate line-clamp-1 group-hover:text-slate-900">
                        {b.title}
                      </h3>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate uppercase">
                        By {b.author}
                      </p>
                    </div>
                    <p className="text-[10px] text-slate-600 font-sans mt-2 line-clamp-2 leading-relaxed">
                      {b.description}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 3. Static informative features banners */}
      <section className="bg-white border border-slate-100 rounded-3xl p-8 grid grid-cols-1 md:grid-cols-3 gap-8 text-left shadow-sm">
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-950 shadow-inner">
            <Building className="w-5 h-5" />
          </div>
          <h4 className="font-sans font-bold text-xs text-slate-950 uppercase tracking-wider">
            Connected Classrooms
          </h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            Faculty checkouts sync with academic class numbers automatically. Direct access points for course materials.
          </p>
        </div>
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-900 shadow-inner">
            <Compass className="w-5 h-5" />
          </div>
          <h4 className="font-sans font-bold text-xs text-slate-950 uppercase tracking-wider">
            Curated Discovery
          </h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            Organized accurately by catalog groups. Easily filters items by Computer Science, Engineering, Stoic Morals, and Cosmogony.
          </p>
        </div>
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-950 shadow-inner">
            <Award className="w-5 h-5" />
          </div>
          <h4 className="font-sans font-bold text-xs text-slate-950 uppercase tracking-wider">
            Eco-conscious Borrowing
          </h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            Strict circular return guidelines reduce physical shelf loss by up to 98% with automated late reminders.
          </p>
        </div>
      </section>
    </div>
  );
};
