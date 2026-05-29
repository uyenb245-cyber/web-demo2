import React, { useState } from "react";
import { ShieldAlert, Mail, Lock, LogIn, Sparkles, UserCheck } from "lucide-react";
import { api } from "../services/api";
import { User } from "../types";

interface LoginProps {
  onLoginSuccess: (user: User, token: string) => void;
  onNavigateToRegister: () => void;
  onOpenChat: () => void;
}

export const Login: React.FC<LoginProps> = ({
  onLoginSuccess,
  onNavigateToRegister,
  onOpenChat,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const demoAccounts = [
    {
      role: "User / Student",
      email: "student@library.com",
      pass: "student123",
      color: "bg-slate-50 border-slate-200 text-slate-800",
      desc: " Alex student view",
    },
    {
      role: "Librarian",
      email: "librarian@library.com",
      pass: "librarian123",
      color: "bg-slate-90 hover:bg-slate-80 text-white",
      desc: "Sarah book inventory control",
    },
    {
      role: "System Admin",
      email: "admin@library.com",
      pass: "admin123",
      color: "bg-amber-400 border-amber-300 hover:bg-amber-500 hover:border-amber-400 text-slate-950",
      desc: "Fines & account panel",
    },
  ];

  const handlePresetSelect = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please complete all fields");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const data = await api.auth.login(email, password);
      // Save credentials if Remember me ticked
      if (rememberMe) {
        localStorage.setItem("smart_library_remembered_email", email);
      } else {
        localStorage.removeItem("smart_library_remembered_email");
      }
      onLoginSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message || "Invalid authentication credentials");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4 animate-in fade-in duration-200">
      <div 
        className="bg-white border border-slate-100 rounded-3xl p-8 shadow-xl text-left"
        id="login-card-container"
      >
        {/* Title */}
        <div className="text-center mb-8">
          <h2 className="font-sans font-bold text-2xl tracking-tight text-slate-950">
            Sign In to Smart Library
          </h2>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            Specify your registered credentials or select one of the academic presets below for fast evaluation.
          </p>
        </div>

        {/* Demo Fast Account selector */}
        <div className="mb-6 bg-slate-50 border border-slate-100 rounded-2xl p-4">
          <p className="text-[10px] font-mono font-bold tracking-widest text-slate-500 uppercase flex items-center gap-1.5 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            Instant Sandbox Presets
          </p>
          <div className="space-y-1.5">
            {demoAccounts.map((acct, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePresetSelect(acct.email, acct.pass)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold border transition active:scale-95 shadow-sm text-left ${acct.color}`}
              >
                <span className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  {acct.role}
                </span>
                <span className="text-[10px] font-normal opacity-80 italic pr-1">
                  {acct.desc}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Form alerts */}
        {error && (
          <div className="mb-5 p-3.5 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-snug">{error}</p>
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">
              Email Address / Username
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 pointer-events-none">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="registered@library.com"
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-none transition"
                id="login-email-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">
              Account Security Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 pointer-events-none">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-none transition"
                id="login-password-input"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 text-slate-500 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-200 text-slate-900 focus:ring-slate-900 cursor-pointer"
              />
              Remember my email
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-3 bg-slate-950 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition shadow-md active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 mt-2"
            id="login-submit-btn"
          >
            {submitting ? (
              <span>Decrypting profile keys...</span>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Execute System Verification</span>
              </>
            )}
          </button>
        </form>

        {/* Navigation bottom trigger */}
        <div className="mt-6 border-t border-slate-50 pt-5 text-center text-xs text-slate-400">
          Not yet enrolled?{" "}
          <button
            onClick={onNavigateToRegister}
            className="font-bold text-slate-950 hover:underline transition"
            id="nav-to-register-btn"
          >
            Enroll standard user profile
          </button>
        </div>
      </div>
    </div>
  );
};
