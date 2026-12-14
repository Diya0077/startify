"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Eye, EyeOff, GraduationCap, Loader2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface LearnerAuthBranding {
  slug: string;
  businessName: string;
  logoUrl?: string;
  tagline?: string;
  primaryColor: string;
  mode: "light" | "dark";
}

export function LearnerAuthForm({
  flow,
  nextPath,
  siteBranding,
}: {
  flow: "sign-in" | "sign-up";
  nextPath: string;
  siteBranding?: LearnerAuthBranding | null;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignUp = flow === "sign-up";
  const accent = siteBranding?.primaryColor || "#2563EB";
  const isDark = siteBranding?.mode === "dark";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isSignUp) {
        await apiFetch("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name,
            email,
            password,
            accountType: "LEARNER",
          }),
        });
        toast.success("Student account created!");
      } else {
        await apiFetch("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        toast.success("Signed in successfully!");
      }
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : isSignUp
            ? "Failed to create student account"
            : "Failed to sign in";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const alternateHref = (() => {
    const base = isSignUp ? "/learn/sign-in" : "/learn/sign-up";
    const qs = new URLSearchParams();
    if (nextPath !== "/learn") qs.set("next", nextPath);
    if (siteBranding?.slug) qs.set("site", siteBranding.slug);
    const qStr = qs.toString();
    return qStr ? `${base}?${qStr}` : base;
  })();

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col items-center justify-center p-4",
        isDark ? "bg-slate-950 text-slate-50" : "bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/60"
      )}
      style={{
        backgroundImage: `radial-gradient(circle at top, ${accent}1a, transparent 55%)`,
      }}
    >
      <Card
        className={cn(
          "w-full max-w-md rounded-3xl p-8 shadow-xl",
          isDark
            ? "border border-slate-800 bg-slate-900 text-slate-100"
            : "border border-slate-200/80 bg-white text-slate-900"
        )}
      >
        <div className="mb-6 flex flex-col items-center text-center">
          {siteBranding?.logoUrl ? (
            <Image
              src={siteBranding.logoUrl}
              alt={siteBranding.businessName}
              width={52}
              height={52}
              className="mb-3 h-13 w-13 rounded-2xl object-cover shadow-sm ring-1 ring-black/10"
              unoptimized
            />
          ) : (
            <div
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: accent }}
            >
              {siteBranding ? (
                <span className="text-lg font-black">{siteBranding.businessName.slice(0, 1).toUpperCase()}</span>
              ) : (
                <GraduationCap className="h-6 w-6" />
              )}
            </div>
          )}

          <div
            className="mb-1 text-xs font-bold uppercase tracking-wider"
            style={{ color: accent }}
          >
            {siteBranding ? siteBranding.businessName : "Startify Learn"}
          </div>

          <h1 className="text-2xl font-bold tracking-tight">
            {isSignUp
              ? siteBranding
                ? `Join ${siteBranding.businessName}`
                : "Create Student Account"
              : siteBranding
                ? `Sign in to ${siteBranding.businessName}`
                : "Student Sign In"}
          </h1>
          <p className={cn("mt-1 text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
            {siteBranding?.tagline ||
              "Use one global Startify learner account to enroll and learn seamlessly."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div className="space-y-1.5">
              <Label htmlFor="learner-name">Full Name</Label>
              <Input
                id="learner-name"
                required
                minLength={2}
                placeholder="Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={cn("h-10 rounded-xl", isDark && "border-slate-700 bg-slate-950 text-white")}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="learner-email">Email Address</Label>
            <Input
              id="learner-email"
              type="email"
              required
              placeholder="student@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={cn("h-10 rounded-xl", isDark && "border-slate-700 bg-slate-950 text-white")}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="learner-password">Password</Label>
              {!isSignUp && (
                <Link href="/forgot-password" className="text-xs font-medium hover:underline" style={{ color: accent }}>
                  Forgot password?
                </Link>
              )}
            </div>
            <div className="relative">
              <Input
                id="learner-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={isSignUp ? 8 : undefined}
                placeholder={isSignUp ? "Min 8 characters with letters & numbers" : "Enter your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={cn("h-10 rounded-xl pr-10", isDark && "border-slate-700 bg-slate-950 text-white")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="h-10 w-full rounded-xl text-white hover:opacity-90"
            style={{ backgroundColor: accent }}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSignUp ? "Create Student Account" : "Sign In & Continue Learning"}
          </Button>
        </form>

        <div
          className={cn(
            "mt-6 border-t pt-4 text-center text-sm",
            isDark ? "border-slate-800 text-slate-400" : "border-slate-100 text-slate-600"
          )}
        >
          {isSignUp ? "Already have an account? " : "New student? "}
          <Link href={alternateHref} className="font-semibold hover:underline" style={{ color: accent }}>
            {isSignUp ? "Sign In" : "Create Student Account"}
          </Link>
        </div>

        <div
          className={cn(
            "mt-5 flex items-center justify-center gap-2 border-t pt-4 text-xs",
            isDark ? "border-slate-800 text-slate-400" : "border-slate-100 text-slate-500"
          )}
        >
          <span>Powered by Startify</span>
          <Image src="/logo.png" alt="Startify" width={16} height={16} className="rounded" />
        </div>
      </Card>
    </div>
  );
}
