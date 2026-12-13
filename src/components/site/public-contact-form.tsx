"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, Loader2, Mail, MessageSquareText, Phone, Send, Sparkles, User } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function PublicContactForm({
  slug,
  defaultMessage = "",
  accentColor = "#2563eb",
}: {
  slug: string;
  defaultMessage?: string;
  accentColor?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState(defaultMessage);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (defaultMessage) {
      const t = setTimeout(() => setMessage(defaultMessage), 0);
      return () => clearTimeout(t);
    }
  }, [defaultMessage]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch(`/api/public/site/${encodeURIComponent(slug)}/contact`, {
        method: "POST",
        body: JSON.stringify({
          name,
          email: email || undefined,
          phone: phone || undefined,
          message,
          websiteHoneypot: "",
        }),
      });
      setSubmitted(true);
      toast.success("Inquiry sent!");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to send inquiry");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-8 text-center">
        <CheckCircle2 className="h-9 w-9 text-emerald-500" />
        <p className="text-base font-bold">Thank you! Inquiry received.</p>
        <p className="text-xs text-muted-foreground">Our team will reach out shortly via email or phone.</p>
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={() => {
            setSubmitted(false);
            setMessage("");
          }}
          className="mt-2"
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between border-b border-border/50 pb-3">
        <div>
          <p className="text-sm font-bold tracking-tight">Send a Direct Message</p>
          <p className="text-[11px] text-muted-foreground">Fast response · Synced directly to our CRM</p>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
          style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
        >
          <Sparkles className="h-2.5 w-2.5" /> Quick Reply
        </span>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pub-name" className="text-xs font-semibold">
          Your Name <span className="text-rose-500">*</span>
        </Label>
        <div className="relative">
          <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            id="pub-name"
            required
            placeholder="e.g. Aarav Sharma"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 rounded-xl pl-9"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pub-email" className="text-xs font-semibold">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              id="pub-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 rounded-xl pl-9"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pub-phone" className="text-xs font-semibold">Phone / WhatsApp</Label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              id="pub-phone"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 rounded-xl pl-9"
            />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pub-msg" className="text-xs font-semibold">
          Your Message <span className="text-rose-500">*</span>
        </Label>
        <div className="relative">
          <MessageSquareText className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Textarea
            id="pub-msg"
            rows={4}
            required
            placeholder="Tell us which service, batch, or consultation timing works best for you..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="min-h-[116px] resize-y rounded-xl pl-9 pt-2.5 leading-relaxed"
          />
        </div>
      </div>

      <Button
        type="submit"
        className="h-10 w-full rounded-xl font-semibold text-white shadow-md transition hover:opacity-95"
        style={{ backgroundColor: accentColor }}
        disabled={loading}
      >
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
        Send Inquiry
      </Button>
    </form>
  );
}
