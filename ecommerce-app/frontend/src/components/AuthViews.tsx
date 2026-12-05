import React, { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, User as UserIcon } from "lucide-react";
import { marketApi } from "../api";
import type { User } from "../types";

export type AuthMode = "login" | "register" | "verify" | "forgot" | "reset";

interface Props {
  initialMode?: AuthMode;
  onSuccess: (user: User) => void;
  onClose: () => void;
}

export const AuthViews: React.FC<Props> = ({ initialMode = "login", onSuccess, onClose }) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("elena@nuve.shop");
  const [password, setPassword] = useState("Customer123!");
  const [newPassword, setNewPassword] = useState("");
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await marketApi.login(email, password);
      onSuccess(user);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setError(msg || "Invalid email or password.");
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await marketApi.register(name, email, password);
      setInfo(`Account created! Verification code: ${res.verificationCode} (or use 123456).`);
      setCode(res.verificationCode);
      setMode("verify");
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setError(msg || "Registration failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await marketApi.verifyEmail(email, code);
      const user = await marketApi.me();
      onSuccess(user);
    } catch {
      setError("Invalid verification code. Try the code shown above or 123456.");
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await marketApi.forgotPassword(email);
      setInfo(`Reset code generated: ${res.resetCode}. Enter it below to set a new password.`);
      setCode(res.resetCode);
      setMode("reset");
    } catch {
      setError("Could not start password reset.");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await marketApi.resetPassword(email, code, newPassword);
      setInfo("Password updated! You can now sign in with your new password.");
      setPassword(newPassword);
      setMode("login");
    } catch {
      setError("Invalid email or reset code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">
              {mode === "login"
                ? "Sign In to Nuvé. Market"
                : mode === "register"
                ? "Create Customer Account"
                : mode === "verify"
                ? "Verify Your Email"
                : mode === "forgot"
                ? "Forgot Password"
                : "Reset Password"}
            </h2>
            <p className="text-xs text-violet-100 mt-0.5">
              Persistent marketplace account, order tracking &amp; wishlist
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("elena@nuve.shop");
                    setPassword("Customer123!");
                  }}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-violet-50 border border-violet-200 text-[11px] font-semibold text-[#6D28D9] cursor-pointer"
                >
                  Fill Customer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@nuve.shop");
                    setPassword("Admin123!");
                  }}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-semibold text-indigo-700 cursor-pointer"
                >
                  Fill Admin
                </button>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#6D28D9]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#6D28D9]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-1.5 text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="accent-[#6D28D9]"
                  />
                  <span>Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode("forgot");
                  }}
                  className="text-[#6D28D9] font-semibold hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
              >
                {busy ? "Signing in..." : "Sign In"}
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("elena@nuve.shop");
                    setPassword("Customer123!");
                  }}
                  className="py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Continue with Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@nuve.shop");
                    setPassword("Admin123!");
                  }}
                  className="py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Continue with SSO
                </button>
              </div>

              <div className="text-center text-xs text-slate-500 pt-1">
                New to Nuvé. Market?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode("register");
                  }}
                  className="text-[#6D28D9] font-semibold hover:underline cursor-pointer"
                >
                  Create account
                </button>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Full Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#6D28D9]"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#6D28D9]"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Password</label>
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#6D28D9]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold cursor-pointer"
              >
                {busy ? "Creating..." : "Create Account"}
              </button>
              <div className="text-center text-xs text-slate-500">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-[#6D28D9] font-semibold hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerify} className="space-y-3.5">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-[#6D28D9]" />
                <span>Enter the 6-digit verification code sent to {email}</span>
              </div>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit code"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:border-[#6D28D9]"
                required
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#6D28D9] text-white text-sm font-semibold cursor-pointer"
              >
                Verify &amp; Continue
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-3.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter registered email"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#6D28D9]"
                required
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#6D28D9] text-white text-sm font-semibold cursor-pointer"
              >
                Send Reset Code
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-xs text-slate-500 hover:underline cursor-pointer"
              >
                Back to login
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-3.5">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Reset code"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono"
                required
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                minLength={6}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                required
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#6D28D9] text-white text-sm font-semibold cursor-pointer"
              >
                Update Password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
