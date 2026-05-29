import React, { useState } from "react";
import { ShieldCheck, Mail, Lock, User as UserIcon, BookOpen, UserPlus } from "lucide-react";
import { api } from "../services/api";
import { User } from "../types";

interface RegisterProps {
  onRegisterSuccess: (user: User, token: string) => void;
  onNavigateToLogin: () => void;
}

export const Register: React.FC<RegisterProps> = ({
  onRegisterSuccess,
  onNavigateToLogin,
}) => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName || !email || !password || !confirmPassword) {
      setError("Please fill out all registration fields");
      return;
    }

    if (password !== confirmPassword) {
      setError("Security passwords do not match");
      return;
    }

    if (password.length < 6) {
      setError("Password is too simple. Minimum length is 6 characters");
      return;
    }

    setLoading(true);

    try {
      const data = await api.auth.register(fullName, email, password);
      onRegisterSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message || "Failed to create user account. Try another email address");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4 animate-in fade-in duration-200">
      <div 
        className="bg-white border border-slate-150 rounded-3xl p-8 shadow-xl text-left"
        id="register-card-container"
      >
        {/* Title */}
        <div className="text-center mb-8">
          <h2 className="font-sans font-bold text-2xl tracking-tight text-slate-950">
            Create Reader Account
          </h2>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            Enroll inside the university's autonomous library portal to unlock borrowing request privileges and catalog folders immediately.
          </p>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-5 p-3.5 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-snug">{error}</p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">
              Reader Full Name
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 pointer-events-none">
                <UserIcon className="w-4 h-4" />
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Reader"
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-none transition"
                id="register-fullname"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">
              Email Address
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
                placeholder="student@library.com"
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-none transition"
                id="register-email"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">
              Create Password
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
                placeholder="Minimum 6 characters"
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-none transition"
                id="register-password"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">
              Confirm Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 pointer-events-none">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Verify password key matches"
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-none transition"
                id="register-confirm-password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 bg-slate-950 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition shadow-md active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 mt-2"
            id="register-submit-btn"
          >
            {loading ? (
              <span>Broadcasting enrollment metrics...</span>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Enlist Standard Reader profile</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-50 pt-5 text-center text-xs text-slate-400">
          Already registered?{" "}
          <button
            onClick={onNavigateToLogin}
            className="font-bold text-slate-950 hover:underline transition"
            id="nav-to-login-btn"
          >
            Access existing key
          </button>
        </div>
      </div>
    </div>
  );
};
