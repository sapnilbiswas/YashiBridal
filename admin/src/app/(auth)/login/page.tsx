"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { signIn } from "@repo/auth/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });

      if (res.error) {
        setError(res.error.message || "Invalid email or password.");
        setLoading(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Unable to sign in right now. Verify server and database connection.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0B0D11] px-4 py-10">
      <div className="w-full max-w-md bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-2xl shadow-lg p-6 sm:p-8 space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto w-11 h-11 rounded-full bg-[#2C1810] dark:bg-[#C8A074] text-[#E5C89B] dark:text-[#0B0D11] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8E6640] dark:text-[#C8A074]">
              Yashi Bridal
            </p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mt-0.5">
              by New Prem Nagar
            </p>
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Administrator Sign In
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Protected catalogue &amp; WhatsApp campaign console. Public registration is disabled.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Administrator Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yashi.in"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0F1218] text-slate-900 dark:text-white focus:outline-none focus:border-[#A67C52]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0F1218] text-slate-900 dark:text-white focus:outline-none focus:border-[#A67C52]"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 rounded-lg"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-sm font-medium hover:bg-[#1C1917] disabled:opacity-60 transition-colors"
          >
            <Lock className="w-4 h-4" />
            {loading ? "Signing In..." : "Sign In to Console"}
          </button>
        </form>
      </div>
    </div>
  );
}
