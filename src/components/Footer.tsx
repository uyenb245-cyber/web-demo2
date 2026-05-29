import React from "react";
import { Database, ShieldCheck, Heart } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-slate-200 py-4 mt-auto w-full text-[11px] text-slate-400 font-medium">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span>SmartLibrary v2.4.1 Build 2026.10</span>
          <span className="hidden sm:inline text-slate-200">|</span>
          <span className="hidden sm:inline">SQLite & RBAC Secured</span>
        </div>
        <div className="flex gap-4 items-center">
          <a href="#" className="hover:text-slate-600 transition">API Documentation</a>
          <a href="#" className="hover:text-slate-600 transition">System Logs</a>
          <a href="#" className="text-indigo-600 font-bold hover:text-indigo-700 transition">Help & Support</a>
        </div>
      </div>
    </footer>
  );
};
