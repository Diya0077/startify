"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { GoogleIcon } from "@/components/auth/google-icon";
import { LottieAuthPanel } from "@/components/auth/lottie-auth-panel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ otpDev?: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      toast.success("Account created! Check your email for the 6-digit OTP.");
      const qs = new URLSearchParams({ email });
      if (res.otpDev) qs.set("devOtp", res.otpDev);
      router.push(`/verify-email?${qs.toString()}`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Failed to create account";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full overflow-hidden rounded-3xl border-border/70 bg-background/95 p-0 shadow-[0_30px_90px_-30px_rgba(37,99,235,0.28)] backdrop-blur-xl">
      <div className="grid lg:grid-cols-2">
        <div className="flex flex-col justify-center p-7 sm:p-10">
          <div className="mx-auto w-full max-w-sm space-y-5">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 shadow-xs">
                <Image src="/logo.png" alt="Startify" width={30} height={30} className="rounded-lg" />
              </div>
              <h1 className="text-2xl font-black tracking-tight">Create your account</h1>
              <p className="text-sm text-muted-foreground">Launch your Startify Business OS</p>
            </div>

            <a
              href="/api/auth/google"
              className="flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-background px-4 text-sm font-medium shadow-2xs transition hover:bg-muted"
            >
              <GoogleIcon className="h-4 w-4" />
              Continue with Google
            </a>

            <div className="relative flex items-center">
              <div className="grow border-t border-border" />
              <span className="mx-3 rounded-md bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase dark:bg-slate-800">
                Or register with email
              </span>
              <div className="grow border-t border-border" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  required
                  minLength={2}
                  placeholder="Aarav Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Min 8 chars, letters & numbers"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 rounded-xl pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                className="h-10 w-full rounded-xl bg-linear-to-r from-blue-600 via-sky-500 to-cyan-500 font-semibold text-white shadow-md hover:opacity-95"
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create account
              </Button>
            </form>

            <p className="text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link href="/sign-in" className="font-semibold text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>

        <LottieAuthPanel
          animationPath="/animations/Signup.json"
          title="Har Business Ki Pehli Choice"
          subtitle="Verify your email via OTP, choose your industry, and launch your business website + CRM in minutes."
        />
      </div>
    </Card>
  );
}
