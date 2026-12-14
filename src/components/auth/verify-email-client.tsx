"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { CheckCircle2, Loader2, MailCheck, RefreshCw } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";

function VerifyEmailInner({
  defaultEmail = "",
  isPlatformAdmin = false,
  systemRole = "USER",
}: {
  defaultEmail?: string;
  isPlatformAdmin?: boolean;
  systemRole?: string;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const initialEmail = searchParams.get("email") ?? defaultEmail;
  const devOtp = searchParams.get("devOtp") ?? "";

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resolvedAdmin, setResolvedAdmin] = useState(isPlatformAdmin || systemRole === "SUPER_ADMIN");
  const [resolvedRole, setResolvedRole] = useState(systemRole);

  const destinationHref = resolvedAdmin
    ? "/admin"
    : resolvedRole === "LEARNER"
      ? "/learn"
      : "/onboarding";

  useEffect(() => {
    if (!token) return;
    apiFetch<{ isPlatformAdmin?: boolean; systemRole?: string }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        if (res.isPlatformAdmin) setResolvedAdmin(true);
        if (res.systemRole) setResolvedRole(res.systemRole);
        setVerified(true);
        toast.success("Email verified!");
      })
      .catch((err) => {
        toast.error(err instanceof ApiClientError ? err.message : "Invalid verification link");
      });
  }, [token]);

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Please enter the 6-digit OTP");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ isPlatformAdmin?: boolean; systemRole?: string }>(
        "/api/auth/verify-otp",
        {
          method: "POST",
          body: JSON.stringify({ email, otp }),
        }
      );
      const isAdmin = Boolean(res.isPlatformAdmin) || resolvedAdmin;
      const role = res.systemRole || resolvedRole;
      setResolvedAdmin(isAdmin);
      setResolvedRole(role);
      setVerified(true);

      const nextPath = isAdmin ? "/admin" : role === "LEARNER" ? "/learn" : "/onboarding";
      toast.success(
        isAdmin
          ? "Email verified! Welcome to Startify Admin Console."
          : "Email verified! Let's set up your workspace."
      );
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Invalid or expired OTP");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email) {
      toast.error("Enter your registered email first");
      return;
    }
    setResending(true);
    try {
      const res = await apiFetch<{ alreadyVerified?: boolean; otpDev?: string }>(
        "/api/auth/resend-otp",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );
      if (res.alreadyVerified) {
        setVerified(true);
        toast.success("Your email is already verified");
      } else {
        toast.success(
          res.otpDev ? `OTP resent (Dev: ${res.otpDev})` : "A new 6-digit OTP has been sent to your email"
        );
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to resend OTP");
    } finally {
      setResending(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-border/70 bg-background/90 shadow-2xl backdrop-blur-xl">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MailCheck className="h-6 w-6" />
        </div>
        <CardTitle className="text-2xl font-bold">Verify your email</CardTitle>
        <CardDescription>
          Enter the 6-digit one-time code sent to your inbox.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {verified ? (
          <div className="space-y-4 text-center">
            <div className="flex items-center justify-center gap-2 font-semibold text-emerald-500">
              <CheckCircle2 className="h-5 w-5" /> Email verified successfully!
            </div>
            <Link
              href={destinationHref}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              {resolvedAdmin
                ? "Continue to Admin Console →"
                : resolvedRole === "LEARNER"
                  ? "Continue to Startify Learn →"
                  : "Continue to Workspace Setup →"}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="verify-email">Email</Label>
              <Input
                id="verify-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
              />
            </div>

            <div className="space-y-2">
              <Label>6-Digit Verification Code</Label>
              <div className="flex justify-center">
                <InputOTP maxLength={6} value={otp} onChange={setOtp}>
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>
              {devOtp && (
                <p className="text-center text-[11px] text-amber-500">
                  Local Dev OTP (no SMTP configured): <strong>{devOtp}</strong>
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={loading || otp.length !== 6}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Verify OTP
            </Button>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <RefreshCw className={`h-3 w-3 ${resending ? "animate-spin" : ""}`} />
                Resend code
              </button>
              <Link href={destinationHref} className="hover:underline">
                Skip for now →
              </Link>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

export function VerifyEmailClient({
  defaultEmail = "",
  isPlatformAdmin = false,
  systemRole = "USER",
}: {
  defaultEmail?: string;
  isPlatformAdmin?: boolean;
  systemRole?: string;
}) {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
      <VerifyEmailInner
        defaultEmail={defaultEmail}
        isPlatformAdmin={isPlatformAdmin}
        systemRole={systemRole}
      />
    </Suspense>
  );
}
