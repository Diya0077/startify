"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  Github,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  PhoneCall,
  Send,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          honeypot: "",
        }),
      });
      setSent(true);
      toast.success("Message delivered directly to the Startify team!");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to send message");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.12),transparent_36%),linear-gradient(to_bottom,rgba(248,250,252,0.98),rgba(241,245,249,0.9))] pt-28 dark:bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.18),transparent_36%),linear-gradient(to_bottom,rgba(2,6,23,0.98),rgba(15,23,42,0.96))] sm:pt-32">
      <LandingNavbar />

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 space-y-3 text-center">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
            Let&apos;s{" "}
            <span className="bg-linear-to-r from-blue-600 via-sky-500 to-cyan-400 bg-clip-text text-transparent">
              Work Together
            </span>
          </h1>
          <p className="mx-auto max-w-xl text-sm text-muted-foreground sm:text-base">
            Have an enterprise question, onboarding request, or just want to say hello? Fill in the form and our team will reply shortly.
          </p>
        </div>

        <Card className="overflow-hidden rounded-3xl border-border/70 bg-background/95 p-0 shadow-[0_30px_90px_-30px_rgba(37,99,235,0.28)]">
          <div className="grid lg:grid-cols-[0.95fr_1.05fr]">
            {/* Left Blue Panel with contact.svg */}
            <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-cyan-500 p-8 text-white sm:p-10">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.16),transparent_55%)]" />
              <div className="relative space-y-5">
                <div>
                  <h2 className="text-2xl font-extrabold">Contact Information</h2>
                  <p className="mt-1 text-sm text-blue-100">
                    We are here for you! How can we help your business scale?
                  </p>
                </div>

                <div className="flex justify-center py-2">
                  <Image
                    src="/assets/contact.svg"
                    alt="Contact Startify"
                    width={220}
                    height={165}
                    className="h-40 w-auto drop-shadow-lg"
                    priority
                  />
                </div>

                <div className="space-y-3.5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                        Location
                      </p>
                      <p className="text-sm font-medium">West Bengal, India — Remote</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                      <PhoneCall className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                        Schedule a Call
                      </p>
                      <p className="text-sm font-medium">Book via Contact Form</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                        Email
                      </p>
                      <p className="text-sm font-medium">Delivered directly to founder inbox</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative flex items-center gap-2.5 pt-6">
                <Link
                  href="https://github.com"
                  target="_blank"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
                >
                  <Github className="h-4 w-4" />
                </Link>
                <Link
                  href="https://linkedin.com"
                  target="_blank"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
                >
                  <Linkedin className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Right Form */}
            <div className="flex flex-col justify-center p-8 sm:p-10">
              {sent ? (
                <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h3 className="text-xl font-bold">Message Sent!</h3>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Thank you, {name}. Your message has been emailed directly to our team and we will get back to you soon.
                  </p>
                  <Button variant="outline" onClick={() => setSent(false)} className="mt-2">
                    Send another message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold">Send a Message</h2>
                    <p className="text-xs text-muted-foreground">Go ahead, we are listening...</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="c-name">Your Name <span className="text-red-500">*</span></Label>
                      <Input
                        id="c-name"
                        required
                        placeholder="Akash Halder"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="h-10 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="c-email">Email Address <span className="text-red-500">*</span></Label>
                      <Input
                        id="c-email"
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-10 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="c-subject">Subject <span className="text-red-500">*</span></Label>
                    <Input
                      id="c-subject"
                      required
                      placeholder="Enterprise onboarding or inquiry..."
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="h-10 rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="c-msg">Message <span className="text-red-500">*</span></Label>
                    <Textarea
                      id="c-msg"
                      rows={5}
                      required
                      placeholder="Tell us about your business..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-11 w-full rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 font-semibold text-white shadow-md hover:opacity-95"
                  >
                    {loading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
                    )}
                    Send Message
                  </Button>

                  <p className="text-center text-[11px] text-muted-foreground">
                    Your email is never shared. Messages are delivered directly to our inbox.
                  </p>
                </form>
              )}
            </div>
          </div>
        </Card>
      </main>

      <LandingFooter />
    </div>
  );
}
