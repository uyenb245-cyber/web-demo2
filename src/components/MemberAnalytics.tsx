import React, { useMemo } from "react";
import { motion } from "motion/react";
import {
  TrendingUp,
  BookOpen,
  Clock,
  AlertTriangle,
  DollarSign,
  Award,
  Sparkles,
  LineChart as LucideLineChart,
  Calendar,
  Activity,
  ArrowRight,
  ShieldCheck,
  Percent,
  History,
  X,
  MapPin
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area
} from "recharts";
import { User, Book, BorrowRequest, Category } from "../types";

interface MemberAnalyticsProps {
  member: User;
  requests: BorrowRequest[];
  books: Book[];
  categories: Category[];
  onClose?: () => void;
  isSelfView?: boolean;
}

export const MemberAnalytics: React.FC<MemberAnalyticsProps> = ({
  member,
  requests,
  books,
  categories,
  onClose,
  isSelfView = false
}) => {
  // 1. FILTER REQUESTS TO CURRENT MEMBER
  const memberRequests = useMemo(() => {
    return requests.filter((r) => r.user_id === member.id);
  }, [requests, member.id]);

  // Create a helper to map book id to category name
  const bookCategoryMap = useMemo(() => {
    const map: { [bookId: string]: string } = {};
    books.forEach((b) => {
      const cat = categories.find((c) => c.id === b.category_id);
      map[b.id] = cat ? cat.category_name : "General Literature";
    });
    return map;
  }, [books, categories]);

  // Helper date parsing
  const getDaysDiff = (dateStr1: string, dateStr2: string) => {
    try {
      const d1 = new Date(dateStr1);
      const d2 = new Date(dateStr2);
      if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 14; // Default to standard fortnight
      const diffTime = d2.getTime() - d1.getTime();
      const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return days > 0 ? days : 1;
    } catch {
      return 14;
    }
  };

  const todayStr = new Date().toISOString().split("T")[0];

  // 2. COMPUTE THE 10 DYNAMIC METRICS FOR MEMBER ANALYTICS
  const metrics = useMemo(() => {
    const totalBorrowed = memberRequests.filter((r) =>
      ["approved", "borrowed", "returning", "returned", "overdue", "fined"].includes(r.status)
    ).length;

    // Total Overdue cases
    const overdueCases = memberRequests.filter((r) => {
      const isExplicitOverdue = r.status === "overdue" || r.status === "fined";
      const actualDueDate = r.return_date;
      const isLateReturned = r.actual_return_date && r.actual_return_date > r.return_date;
      const isCurrentlyPassedDue = !r.actual_return_date && todayStr > r.return_date && !["returned", "rejected", "pending"].includes(r.status);
      return isExplicitOverdue || isLateReturned || isCurrentlyPassedDue;
    }).length;

    // Average Borrow Duration (past or currently active)
    let totalDays = 0;
    let countedDurationRequests = 0;
    memberRequests.forEach((r) => {
      if (["approved", "borrowed", "returning", "returned", "overdue", "fined"].includes(r.status)) {
        const endDay = r.actual_return_date || todayStr;
        const days = getDaysDiff(r.borrow_date, endDay);
        totalDays += days;
        countedDurationRequests++;
      }
    });
    const avgBorrowDuration = countedDurationRequests > 0 ? Math.round(totalDays / countedDurationRequests) : 0;

    // Fine calculations
    let totalFine = 0;
    let paidFine = 0;
    let unpaidFine = 0;
    memberRequests.forEach((r) => {
      const fine = r.fine_amount || 0;
      totalFine += fine;
      if (r.fine_status === "paid") {
        paidFine += fine;
      } else if (r.fine_status === "unpaid") {
        unpaidFine += fine;
      }
    });

    // Favorite Category
    const categoryCounts: { [cat: string]: number } = {};
    memberRequests.forEach((r) => {
      const catName = bookCategoryMap[r.book_id] || "General Reading";
      categoryCounts[catName] = (categoryCounts[catName] || 0) + 1;
    });

    let favoriteCategory = "None";
    let favoriteCount = 0;
    Object.entries(categoryCounts).forEach(([cat, count]) => {
      if (count > favoriteCount) {
        favoriteCount = count;
        favoriteCategory = cat;
      }
    });

    const categoryStats = Object.entries(categoryCounts).map(([name, count]) => ({
      name,
      value: count,
      percentage: totalBorrowed > 0 ? Math.round((count / totalBorrowed) * 100) : 0
    })).sort((a, b) => b.value - a.value);

    // Overdue rate
    const overdueRate = totalBorrowed > 0 ? Math.round((overdueCases / totalBorrowed) * 100) : 0;

    // Reading Frequency index
    let readingFrequency = "Inactive Reader 💤";
    let freqColor = "text-slate-400 bg-slate-50";
    if (totalBorrowed >= 10) {
      readingFrequency = "Scholarly Bibliophile 🔥";
      freqColor = "text-indigo-700 bg-indigo-50 border-indigo-100";
    } else if (totalBorrowed >= 6) {
      readingFrequency = "Avid Reader 📚";
      freqColor = "text-emerald-700 bg-emerald-50 border-emerald-100";
    } else if (totalBorrowed >= 3) {
      readingFrequency = "Regular Explorer 📖";
      freqColor = "text-amber-700 bg-amber-50 border-amber-100";
    } else if (totalBorrowed > 0) {
      readingFrequency = "Casual Grazier 🌱";
      freqColor = "text-blue-700 bg-blue-50 border-blue-100";
    }

    // Library standing Score credit (Base of 100)
    let score = 100;
    // penalty for overdue occurrences
    score -= overdueCases * 12;
    // penalty for currently outstanding unpaid fines
    score -= unpaidFine > 0 ? Math.min(25, Math.ceil(unpaidFine * 2)) : 0;
    // rewards for successful returned items on-time
    const onTimeReturns = memberRequests.filter(r => r.status === "returned" && (!r.actual_return_date || r.actual_return_date <= r.return_date)).length;
    score += onTimeReturns * 4;

    // ensure bound limits [30, 100]
    score = Math.max(30, Math.min(100, score));

    let scoreGrade = "Elite Standing (Grade A+)";
    let scoreColor = "text-indigo-600";
    let scoreBg = "bg-indigo-50/50";
    let scoreBorder = "border-indigo-100";
    let scoreDesc = "Flawless credit standing. Eligible for maximum loan caps and premier reserves.";

    if (score < 50) {
      scoreGrade = "Probation Risk (Grade F)";
      scoreColor = "text-rose-600";
      scoreBg = "bg-rose-50/75";
      scoreBorder = "border-rose-100";
      scoreDesc = "Privileges suspended. Satisfy all unpaid penalties and return late items to restore account standing.";
    } else if (score < 70) {
      scoreGrade = "Desk Warning (Grade C)";
      scoreColor = "text-amber-600";
      scoreBg = "bg-amber-50/75";
      scoreBorder = "border-amber-100";
      scoreDesc = "Excessive late occurrences. Return items promptly to prevent status locking.";
    } else if (score < 90) {
      scoreGrade = "Good Standings (Grade B)";
      scoreColor = "text-emerald-600";
      scoreBg = "bg-emerald-50/75";
      scoreBorder = "border-emerald-100";
      scoreDesc = "Consistent academic standing. Active borrow privileges are operating fully.";
    }

    // Recent events chronological timeline log
    const timelineEvents: Array<{
      date: string;
      title: string;
      description: string;
      type: "borrow" | "return" | "fine" | "overdue" | "pending";
    }> = [];

    memberRequests.forEach((r) => {
      // Event: Request created
      timelineEvents.push({
        date: r.borrow_date,
        title: `Requested lease for "${r.book_title || "Unknown Book"}"`,
        description: `Scheduled return by ${r.return_date}. Request status is currently: ${r.status}.`,
        type: r.status === "pending" ? "pending" : "borrow"
      });

      // Event: Approved/Borrowed
      if (["approved", "borrowed", "returned", "returning", "overdue", "fined"].includes(r.status)) {
        timelineEvents.push({
          date: r.borrow_date,
          title: `Lease Cleared: "${r.book_title || "Unknown Book"}"`,
          description: `Dispatched to student repository. Shelf location checked-out.`,
          type: "borrow"
        });
      }

      // Event: Passed due/Overdue
      const isLate = r.actual_return_date && r.actual_return_date > r.return_date;
      const isCurrentLate = !r.actual_return_date && todayStr > r.return_date && !["returned", "rejected", "pending"].includes(r.status);
      if (isLate || isCurrentLate || r.status === "overdue" || r.status === "fined") {
        timelineEvents.push({
          date: r.return_date,
          title: `Overdue Flag Triggered`,
          description: `"${r.book_title || "Unknown Book"}" missed scheduled return checkpoint of ${r.return_date}. Accumulated penalty calculated.`,
          type: "overdue"
        });
      }

      // Event: Returned
      if (r.actual_return_date || r.status === "returned") {
        timelineEvents.push({
          date: r.actual_return_date || r.return_date,
          title: `Catalog Return Audited`,
          description: `"${r.book_title || "Unknown Book"}" catalog item returned on-shelf. Circulation files updated successfully.`,
          type: "return"
        });
      }

      // Event: Fine Payment
      if (r.fine_amount && r.fine_amount > 0) {
        timelineEvents.push({
          date: r.actual_return_date || r.return_date,
          title: `Late Fine Calculated ($${r.fine_amount})`,
          description: `Account Fine ledger charged. Standing status: ${r.fine_status?.toUpperCase() || "UNPAID"}.`,
          type: "fine"
        });
      }
    });

    const sortedTimeline = timelineEvents
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);

    return {
      totalBorrowed,
      avgBorrowDuration,
      overdueCases,
      totalFine,
      paidFine,
      unpaidFine,
      favoriteCategory,
      readingFrequency,
      freqColor,
      overdueRate,
      score,
      scoreGrade,
      scoreColor,
      scoreBg,
      scoreBorder,
      scoreDesc,
      categoryStats,
      timelineEvents: sortedTimeline
    };
  }, [memberRequests, bookCategoryMap, todayStr]);

  // 3. CHARTS DATA COMPILING
  const monthlyTrendsData = useMemo(() => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const groups: { [key: string]: { month: string; Borrows: number; Returns: number; Overdues: number } } = {};

    // Get last 6 months list dynamically
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = `${months[d.getMonth()]} ${d.getFullYear()}`;
      groups[label] = { month: label, Borrows: 0, Returns: 0, Overdues: 0 };
    }

    memberRequests.forEach((r) => {
      try {
        const d = new Date(r.borrow_date);
        const label = `${months[d.getMonth()]} ${d.getFullYear()}`;
        if (groups[label]) {
          groups[label].Borrows += 1;
          if (r.status === "returned") {
            groups[label].Returns += 1;
          }
          if (r.status === "overdue" || r.status === "fined" || (r.actual_return_date && r.actual_return_date > r.return_date)) {
            groups[label].Overdues += 1;
          }
        }
      } catch {}
    });

    return Object.values(groups);
  }, [memberRequests]);

  const readingActivityData = useMemo(() => {
    // Generate cumulative reading volume curves over last 6 months
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const now = new Date();
    const data: Array<{ month: string; CumulativeBooks: number; ActiveLoans: number }> = [];

    let runningTotal = 0;
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = `${months[d.getMonth()]} ${d.getFullYear()}`;
      
      const borrowsThisMonth = memberRequests.filter((r) => {
        const bd = new Date(r.borrow_date);
        return bd.getMonth() === d.getMonth() && bd.getFullYear() === d.getFullYear();
      });

      const activeThisMonth = borrowsThisMonth.filter(r => ["approved", "borrowed", "overdue", "fined", "returning"].includes(r.status)).length;
      runningTotal += borrowsThisMonth.length;

      data.push({
        month: label,
        CumulativeBooks: runningTotal,
        ActiveLoans: activeThisMonth
      });
    }

    return data;
  }, [memberRequests]);

  const COLORS = ["#4338ca", "#0d9488", "#e11d48", "#b45309", "#06b6d4", "#8b5cf6", "#ec4899"];

  return (
    <div className="space-y-6 text-left">
      {/* Header Panel with Profile & Dismiss Trigger */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-900 text-white p-6 rounded-3xl relative overflow-hidden shadow-md">
        {/* Decorative ambient background */}
        <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
        <div className="absolute left-1/3 bottom-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl -ml-16 pointer-events-none" />

        <div className="space-y-1.5 z-10">
          <div className="flex items-center gap-2">
            <span className="p-1 px-2.5 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded-xl text-[9.5px] font-mono uppercase tracking-widest font-bold">
              {isSelfView ? "My Analytics Dashboard" : "Academic Member dossier"}
            </span>
            <span className={`p-0.5 px-2 text-[9.5px] rounded-lg font-mono font-bold uppercase ${metrics.freqColor}`}>
              {metrics.readingFrequency}
            </span>
          </div>
          <h2 className="text-xl font-bold font-sans tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-indigo-400" />
            {member.full_name}
          </h2>
          <p className="text-xs text-slate-400 font-mono flex items-center gap-2">
            <span>Email: {member.email}</span>
            <span>•</span>
            <span>Role: <span className="uppercase font-bold text-indigo-300">{member.role}</span></span>
            <span>•</span>
            <span>ID: <span className="font-bold">{member.id.substring(0, 8)}</span></span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 z-10 self-stretch md:self-auto justify-end">
          {onClose && (
            <button
              onClick={onClose}
              className="p-2.5 bg-slate-800 hover:bg-slate-755 text-slate-300 rounded-xl transition font-semibold text-xs flex items-center gap-1 border border-slate-700/50"
            >
              <X className="w-4 h-4" />
              <span>Dismiss Dossier</span>
            </button>
          )}
        </div>
      </div>

      {/* GAUGE & STANDING CRITICAL ADVICE BOX */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Score Radial indicator card */}
        <div className="lg:col-span-4 bg-white border border-slate-200 p-6 rounded-3xl shadow-sm flex flex-col justify-between items-center text-center space-y-4">
          <div className="w-full text-left">
            <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-slate-400" />
              Smart Library Score
            </h3>
          </div>

          <div className="relative flex items-center justify-center my-2 select-none h-40">
            {/* SVG custom gauge meter */}
            <svg className="w-36 h-36 transform -rotate-90">
              <circle
                cx="72"
                cy="72"
                r="64"
                className="stroke-slate-100"
                strokeWidth="10"
                fill="transparent"
              />
              <circle
                cx="72"
                cy="72"
                r="64"
                className={`transition-all duration-1000 ${
                  metrics.score >= 90 ? "stroke-indigo-650" :
                  metrics.score >= 70 ? "stroke-emerald-600" :
                  metrics.score >= 50 ? "stroke-amber-500" : "stroke-rose-600"
                }`}
                strokeWidth="10"
                strokeDasharray={`${2 * Math.PI * 64}`}
                strokeDashoffset={`${2 * Math.PI * 64 * (1 - metrics.score / 100)}`}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-4xl font-black text-slate-900 leading-none">{metrics.score}</span>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mt-1">out of 100</span>
            </div>
          </div>

          <div className="space-y-1.5 w-full">
            <span className={`block text-xs font-bold font-mono tracking-tight text-center ${metrics.scoreColor}`}>
              {metrics.scoreGrade}
            </span>
          </div>
        </div>

        {/* Detailed dynamic Standing Advice & status alerts */}
        <div className={`lg:col-span-8 p-6 rounded-3xl border flex flex-col justify-between shadow-sm ${metrics.scoreBg} ${metrics.scoreBorder}`}>
          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className={`w-5 h-5 ${metrics.scoreColor}`} />
              <span className={`text-[10px] uppercase font-mono tracking-widest font-bold ${metrics.scoreColor}`}>
                Intelligent Standing Valuation
              </span>
            </div>
            
            <p className="text-sm font-sans font-medium text-slate-800 leading-relaxed">
              {metrics.scoreDesc}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4">
              <div className="bg-white/80 p-3 rounded-2xl border border-slate-150 text-xs">
                <span className="block text-slate-400 font-mono tracking-tight mb-1 text-[9px] uppercase font-bold">Category alignment</span>
                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  Fav Category: <span className="text-indigo-650">{metrics.favoriteCategory}</span>
                </p>
              </div>

              <div className="bg-white/80 p-3 rounded-2xl border border-slate-150 text-xs">
                <span className="block text-slate-400 font-mono tracking-tight mb-1 text-[9px] uppercase font-bold">Fine penalty posture</span>
                <p className="font-bold text-slate-800 flex items-center gap-1">
                  Penalty:{" "}
                  {metrics.unpaidFine > 0 ? (
                    <span className="text-rose-650 font-mono font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100 flex items-center gap-0.5 animate-pulse">
                      <AlertTriangle className="w-3 h-3 text-rose-500" />
                      ${metrics.unpaidFine.toFixed(2)} Outstanding
                    </span>
                  ) : (
                    <span className="text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-mono text-[10.5px]">
                      Compliant ($0.00 due)
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200/50 pt-4 mt-6 flex justify-between items-center text-[10px] font-mono text-slate-400">
            <span>Standing dynamic updates hourly based on circulation checks.</span>
            <span>UTC Clock: {new Date().toISOString().split("T")[0]}</span>
          </div>
        </div>
      </div>

      {/* KPI METRICS ROW */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* 1. Total Borrowed */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm space-y-1.5 text-left">
          <span className="text-[9px] uppercase font-mono tracking-widest text-slate-400 font-bold block">Borrow Events count</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-850">{metrics.totalBorrowed}</span>
            <span className="text-xs text-slate-400 font-medium">books</span>
          </div>
          <p className="text-[9.5px] text-slate-405 font-mono">Cumulative checkouts lifecycle</p>
        </div>

        {/* 2. Avg Duration */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm space-y-1.5 text-left">
          <span className="text-[9px] uppercase font-mono tracking-widest text-slate-400 font-bold block">Average keep lease</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-850">{metrics.avgBorrowDuration}</span>
            <span className="text-xs text-slate-400 font-medium">days</span>
          </div>
          <p className="text-[9.5px] text-slate-405 font-mono">Checkouts cycle to shelf return</p>
        </div>

        {/* 3. Overdue occurrences */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm space-y-1.5 text-left">
          <span className="text-[9px] uppercase font-mono tracking-widest text-slate-400 font-bold block">OverdueIncidents count</span>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-2xl font-black ${metrics.overdueCases > 0 ? "text-rose-600" : "text-emerald-600"}`}>
              {metrics.overdueCases}
            </span>
            <span className="text-xs text-slate-400 font-medium font-mono">{metrics.overdueRate}% rate</span>
          </div>
          <p className="text-[9.5px] text-slate-405 font-sans">Incidents flag history record</p>
        </div>

        {/* 4. Fine post status */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm space-y-1.5 text-left">
          <span className="text-[9px] uppercase font-mono tracking-widest text-slate-400 font-bold block">Late Penalties ledger</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-850">${metrics.totalFine.toFixed(2)}</span>
            <span className="text-[10px] text-emerald-600 font-bold font-mono">${metrics.paidFine.toFixed(2)} paid</span>
          </div>
          <p className="text-[9.5px] text-slate-405 font-mono">Unpaid penalty balance: ${metrics.unpaidFine.toFixed(2)}</p>
        </div>
      </div>

      {/* CHARTS CONTAINER - VISUAL STATS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trend chart: Monthly checkouts volumes */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4">
          <div>
            <h3 className="font-sans font-bold text-[13px] text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
              <LucideLineChart className="w-4 h-4 text-indigo-550" />
              Monthly Borrow & Overdue Trends
            </h3>
            <p className="text-xs text-slate-405">Leasing operations, returned items, and late penalties timeline distribution.</p>
          </div>

          <div className="h-64 pt-2">
            {metrics.totalBorrowed === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 font-mono text-[11px] border border-dashed border-slate-200 rounded-2xl">
                <span>Blank ledger. Borrow books to populate trends.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrendsData} margin={{ left: -15, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12, border: "1px solid #e2e8f0" }} />
                  <Legend wrapperStyle={{ fontSize: 11, marginTop: 10 }} />
                  <Bar dataKey="Borrows" fill="#4338ca" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Returns" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Overdues" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Trend Curve: Cumulative reading growth and active loans */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4">
          <div>
            <h3 className="font-sans font-bold text-[13px] text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
              <Activity className="w-4 h-4 text-emerald-580" />
              Intellectual Velocity Curve
            </h3>
            <p className="text-xs text-slate-405">Cumulative books acquired vs. active circulation held index records.</p>
          </div>

          <div className="h-64 pt-2">
            {metrics.totalBorrowed === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 font-mono text-[11px] border border-dashed border-slate-200 rounded-2xl">
                <span>No active loans to compute acceleration indices.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={readingActivityData} margin={{ left: -15, right: 10, top: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorBooks" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4338ca" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#4338ca" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12, border: "1px solid #e2e8f0" }} />
                  <Legend wrapperStyle={{ fontSize: 11, marginTop: 10 }} />
                  <Area type="monotone" dataKey="CumulativeBooks" name="Cumulative Library Acquisitions" stroke="#4338ca" fillOpacity={1} fill="url(#colorBooks)" strokeWidth={2.5} />
                  <Area type="monotone" dataKey="ActiveLoans" name="Active Leases Held" stroke="#10b981" fillOpacity={1} fill="url(#colorActive)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category distribution donut chart */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="font-sans font-bold text-[13px] text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
              <Percent className="w-4 h-4 text-indigo-500" />
              Favored Topical Distribution
            </h3>
            <p className="text-xs text-slate-405">Subject fields registered in checkout history files.</p>
          </div>

          <div className="h-48 my-2 flex items-center justify-center relative">
            {metrics.categoryStats.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 font-mono text-[11px] border border-dashed border-slate-200 rounded-2xl">
                <span>Classroom data empty.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.categoryStats}
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {metrics.categoryStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} times borrowed`, "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            )}
            {metrics.categoryStats.length > 0 && (
              <div className="absolute flex flex-col items-center">
                <span className="text-xl font-extrabold text-slate-800 font-mono">{metrics.totalBorrowed}</span>
                <span className="text-[8.5px] uppercase font-mono text-slate-400 tracking-wider">Leases</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5 max-h-36 overflow-y-auto divide-y divide-slate-100 pr-1">
            {metrics.categoryStats.length === 0 ? (
              <p className="text-[11px] text-slate-400 text-center font-mono py-4">No categories trace registered.</p>
            ) : (
              metrics.categoryStats.map((cat, idx) => (
                <div key={cat.name} className="flex items-center justify-between text-xs py-1.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                    <span className="font-medium text-slate-700">{cat.name}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono font-bold">
                    <span className="text-slate-450 text-[10.5px]">{cat.value} logs</span>
                    <span className="text-indigo-600 bg-indigo-50 px-1 rounded text-[10.5px]">{cat.percentage}%</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent timeline actions audit */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="font-sans font-bold text-[13px] text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
              <History className="w-4 h-4 text-emerald-600" />
              Member Action Audit History
            </h3>
            <p className="text-xs text-slate-450">Chronological list representing borrow request statuses, payment updates, and checkpoints.</p>
          </div>

          <div className="space-y-3.5 divide-y divide-slate-100 max-h-[340px] overflow-y-auto pr-1 flex-1 py-1 text-left">
            {metrics.timelineEvents.length === 0 ? (
              <div className="py-24 text-center text-xs text-slate-400 font-mono">
                No history events logged on University ledger file.
              </div>
            ) : (
              metrics.timelineEvents.map((ev, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs pt-3 first:pt-0">
                  <div className={`mt-0.5 p-1 rounded-lg border ${
                    ev.type === "borrow" ? "bg-indigo-50 text-indigo-700 border-indigo-120" :
                    ev.type === "return" ? "bg-emerald-50 text-emerald-700 border-emerald-120" :
                    ev.type === "overdue" ? "bg-rose-50 text-rose-700 border-rose-120 animate-pulse" :
                    ev.type === "pending" ? "bg-amber-50 text-amber-700 border-amber-120" : "bg-slate-50 text-slate-700"
                  }`}>
                    <Calendar className="w-3.5 h-3.5" />
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2.5">
                      <span className="font-bold text-slate-900 leading-snug">{ev.title}</span>
                      <span className="text-[9.5px] font-mono text-slate-400 shrink-0 font-semibold">{ev.date}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-relaxed font-medium">
                      {ev.description}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
