"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { BriefcaseBusiness, Clock, Layers, Loader2, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { getServiceDisplayImage } from "@/lib/constants/industries";
import { formatMoney, majorToMinor, minorToMajor } from "@/lib/money";
import { MediaUploader } from "@/components/media/media-uploader";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface StaffOption {
  id: string;
  name: string;
  roleTitle: string;
}

interface CurriculumRow {
  title: string;
  duration?: string;
  description?: string;
}

interface PricingTierFormRow {
  name: string;
  priceMajor: string;
  billingType: "ONE_TIME" | "SUBSCRIPTION";
  interval: "MONTHLY" | "QUARTERLY" | "YEARLY";
  badge?: string;
  featuresText: string;
}

interface ServiceItem {
  id: string;
  name: string;
  description?: string;
  priceMinor: number;
  pricingType?: "ONE_TIME" | "SUBSCRIPTION" | "FREE";
  billingInterval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
  durationMinutes: number;
  category: string;
  image?: string;
  level?: string;
  instructorName?: string;
  highlights?: string[];
  curriculum?: CurriculumRow[];
  pricingTiers?: Array<{
    name: string;
    priceMinor: number;
    billingType: "ONE_TIME" | "SUBSCRIPTION";
    interval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
    badge?: string;
    features: string[];
  }>;
  isAvailable: boolean;
  taxRateBps: number;
  assignedStaffIds?: Array<{ _id?: string; id?: string; name?: string } | string>;
}

const INTERVAL_SUFFIX: Record<string, string> = {
  MONTHLY: "/mo",
  QUARTERLY: "/qtr",
  YEARLY: "/yr",
};

export default function ServicesPage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [industryId, setIndustryId] = useState("SALON");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServiceItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    category: "Core Offering",
    priceMajor: "999",
    pricingType: "ONE_TIME" as "ONE_TIME" | "SUBSCRIPTION" | "FREE",
    billingInterval: "MONTHLY" as "MONTHLY" | "QUARTERLY" | "YEARLY",
    durationMinutes: "45",
    taxRatePct: "18",
    level: "All Levels",
    instructorName: "",
    description: "",
    image: "",
    highlightsText: "",
    curriculum: [] as CurriculumRow[],
    pricingTiers: [] as PricingTierFormRow[],
    isAvailable: true,
    assignedStaffIds: [] as string[],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [svcRes, stRes, bizRes] = await Promise.all([
        apiFetch<{ items: ServiceItem[] }>("/api/services"),
        apiFetch<{ items: StaffOption[] }>("/api/staff"),
        apiFetch<{ business: { industry: string } }>("/api/business"),
      ]);
      setServices(svcRes.items);
      setStaffList(stRes.items);
      setIndustryId(bizRes.business?.industry ?? "SALON");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load catalog");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  function openCreate() {
    setEditingId(null);
    setForm({
      name: "",
      category: "Core Program",
      priceMajor: "999",
      pricingType: "ONE_TIME",
      billingInterval: "MONTHLY",
      durationMinutes: "45",
      taxRatePct: "18",
      level: "All Levels",
      instructorName: "",
      description: "",
      image: "",
      highlightsText: "",
      curriculum: [],
      pricingTiers: [],
      isAvailable: true,
      assignedStaffIds: [],
    });
    setModalOpen(true);
  }

  function openEdit(s: ServiceItem) {
    setEditingId(s.id);
    const ids = (s.assignedStaffIds ?? []).map((st) =>
      typeof st === "string" ? st : st._id || st.id || ""
    );
    setForm({
      name: s.name,
      category: s.category,
      priceMajor: String(minorToMajor(s.priceMinor)),
      pricingType: s.pricingType ?? "ONE_TIME",
      billingInterval: s.billingInterval ?? "MONTHLY",
      durationMinutes: String(s.durationMinutes),
      taxRatePct: String((s.taxRateBps ?? 1800) / 100),
      level: s.level ?? "All Levels",
      instructorName: s.instructorName ?? "",
      description: s.description ?? "",
      image: s.image ?? "",
      highlightsText: (s.highlights ?? []).join("\n"),
      curriculum: s.curriculum ?? [],
      pricingTiers: (s.pricingTiers ?? []).map((t) => ({
        name: t.name,
        priceMajor: String(minorToMajor(t.priceMinor)),
        billingType: t.billingType,
        interval: t.interval ?? "MONTHLY",
        badge: t.badge ?? "",
        featuresText: (t.features ?? []).join(", "),
      })),
      isAvailable: s.isAvailable,
      assignedStaffIds: ids.filter(Boolean),
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const highlights = form.highlightsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const cleanCurriculum = form.curriculum
        .filter((c) => c.title.trim().length > 0)
        .map((c) => ({
          title: c.title.trim(),
          duration: c.duration?.trim() || undefined,
          description: c.description?.trim() || undefined,
        }));

      const cleanTiers = form.pricingTiers
        .filter((t) => t.name.trim().length > 0)
        .map((t) => ({
          name: t.name.trim(),
          priceMinor: majorToMinor(Number(t.priceMajor) || 0),
          billingType: t.billingType,
          interval: t.billingType === "SUBSCRIPTION" ? t.interval : undefined,
          badge: t.badge?.trim() || undefined,
          features: t.featuresText
            .split(",")
            .map((f) => f.trim())
            .filter(Boolean),
        }));

      const payload = {
        name: form.name,
        category: form.category,
        priceMinor: form.pricingType === "FREE" ? 0 : majorToMinor(Number(form.priceMajor) || 0),
        pricingType: form.pricingType,
        billingInterval: form.pricingType === "SUBSCRIPTION" ? form.billingInterval : undefined,
        durationMinutes: Number(form.durationMinutes) || 45,
        taxRateBps: Math.round((Number(form.taxRatePct) || 0) * 100),
        level: form.level || undefined,
        instructorName: form.instructorName || undefined,
        description: form.description || undefined,
        image: form.image || undefined,
        highlights,
        curriculum: cleanCurriculum,
        pricingTiers: cleanTiers,
        isAvailable: form.isAvailable,
        assignedStaffIds: form.assignedStaffIds,
      };

      if (editingId) {
        await apiFetch(`/api/services/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Program / Service updated");
      } else {
        await apiFetch("/api/services", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Program / Service created");
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(s: ServiceItem) {
    setDeleteTarget(s);
  }

  async function confirmDeleteService() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/services/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Deleted");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Services & Programs Catalog</h1>
          <p className="text-sm text-muted-foreground">
            Create one-time bookings or recurring subscription courses with rich syllabus modules and pricing tiers.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" /> Add Service / Program
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : services.length === 0 ? (
        <Card className="border-border/70">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <BriefcaseBusiness className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">No services or programs added yet</p>
            <Button size="sm" onClick={openCreate} className="mt-2">
              Create your first offering
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => {
            const isSub = svc.pricingType === "SUBSCRIPTION";
            const isFree = svc.pricingType === "FREE" || svc.priceMinor === 0;
            const intervalSuffix = isSub
              ? INTERVAL_SUFFIX[svc.billingInterval ?? "MONTHLY"] ?? "/mo"
              : "";

            return (
              <Card key={svc.id} className="group flex flex-col overflow-hidden border-border/70 p-0">
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getServiceDisplayImage(industryId, svc.image)}
                    alt={svc.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <Badge variant="secondary" className="absolute left-3 top-3 bg-background/90 backdrop-blur text-[10px]">
                    {svc.category}
                  </Badge>
                  <Badge variant={svc.isAvailable ? "default" : "secondary"} className="absolute right-3 top-3">
                    {svc.isAvailable ? "Active" : "Hidden"}
                  </Badge>
                  {isSub && (
                    <Badge className="absolute bottom-3 left-3 bg-blue-600/95 text-white text-[10px]">
                      <Repeat className="mr-1 h-2.5 w-2.5" /> Subscription
                    </Badge>
                  )}
                </div>
                <CardHeader className="p-5 pb-2">
                  <CardTitle className="text-base">{svc.name}</CardTitle>
                  {svc.description && (
                    <CardDescription className="line-clamp-2 text-xs">{svc.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="mt-auto flex items-center justify-between px-5 pb-5 pt-2">
                  <div>
                    <p className="text-lg font-bold">
                      {isFree ? "Free" : `${formatMoney(svc.priceMinor)}${intervalSuffix}`}
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {svc.durationMinutes} min
                      </span>
                      <span>· GST {(svc.taxRateBps / 100).toFixed(0)}%</span>
                      {(svc.pricingTiers?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-primary font-medium">
                          · <Layers className="h-3 w-3" /> {svc.pricingTiers!.length} plans
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon-xs" variant="ghost" onClick={() => openEdit(svc)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon-xs" variant="ghost" onClick={() => void handleDelete(svc)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Program / Service" : "Add Program / Service"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <Tabs defaultValue="basics">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="basics" className="text-xs">Basics & Media</TabsTrigger>
                <TabsTrigger value="pricing" className="text-xs">Pricing & Plans</TabsTrigger>
                <TabsTrigger value="curriculum" className="text-xs">Syllabus & Details</TabsTrigger>
              </TabsList>

              <TabsContent value="basics" className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <Label>Title *</Label>
                  <Input
                    required
                    placeholder="e.g. 12-Week Transformation Coaching / Bridal Package"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Input
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Duration (minutes per session)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={720}
                    required
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Level / Track</Label>
                  <Select value={form.level} onValueChange={(v) => v && setForm({ ...form, level: v })}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All Levels">All Levels</SelectItem>
                      <SelectItem value="Beginner">Beginner</SelectItem>
                      <SelectItem value="Intermediate">Intermediate</SelectItem>
                      <SelectItem value="Advanced">Advanced / VIP</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Lead Coach / Instructor</Label>
                  <Input
                    placeholder="Optional specialist name"
                    value={form.instructorName}
                    onChange={(e) => setForm({ ...form, instructorName: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Description</Label>
                  <Textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Cover Image (ImageKit)</Label>
                  <MediaUploader
                    category="services"
                    value={form.image}
                    onUploaded={(asset) => setForm({ ...form, image: asset.url })}
                    onRemove={() => setForm({ ...form, image: "" })}
                  />
                </div>
                {staffList.length > 0 && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Assigned Team Members</Label>
                    <div className="flex flex-wrap gap-2">
                      {staffList.map((st) => {
                        const checked = form.assignedStaffIds.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setForm((prev) => ({
                                  ...prev,
                                  assignedStaffIds: e.target.checked
                                    ? [...prev.assignedStaffIds, st.id]
                                    : prev.assignedStaffIds.filter((id) => id !== st.id),
                                }));
                              }}
                            />
                            {st.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.isAvailable}
                    onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                  />
                  Published on public catalog
                </label>
              </TabsContent>

              <TabsContent value="pricing" className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label>Primary Pricing Type</Label>
                    <Select
                      value={form.pricingType}
                      onValueChange={(v) => v && setForm({ ...form, pricingType: v as typeof form.pricingType })}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ONE_TIME">One-Time</SelectItem>
                        <SelectItem value="SUBSCRIPTION">Subscription</SelectItem>
                        <SelectItem value="FREE">Free / Demo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {form.pricingType === "SUBSCRIPTION" && (
                    <div className="space-y-1">
                      <Label>Billing Cycle</Label>
                      <Select
                        value={form.billingInterval}
                        onValueChange={(v) =>
                          v && setForm({ ...form, billingInterval: v as typeof form.billingInterval })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="MONTHLY">Monthly</SelectItem>
                          <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                          <SelectItem value="YEARLY">Yearly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {form.pricingType !== "FREE" && (
                    <div className="space-y-1">
                      <Label>Base Price (Major units)</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={form.priceMajor}
                        onChange={(e) => setForm({ ...form, priceMajor: e.target.value })}
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label>GST / Tax (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={form.taxRatePct}
                      onChange={(e) => setForm({ ...form, taxRatePct: e.target.value })}
                    />
                  </div>
                </div>

                {/* Multi-Tier Plans (One-time vs Recurring Subscription choices) */}
                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-semibold">Custom Pricing Tiers (Optional)</Label>
                      <p className="text-[11px] text-muted-foreground">
                        Offer visitors a choice between One-Time passes and Monthly/Yearly subscriptions on the detail page.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          pricingTiers: [
                            ...prev.pricingTiers,
                            {
                              name: "Monthly Membership",
                              priceMajor: prev.priceMajor || "1499",
                              billingType: "SUBSCRIPTION",
                              interval: "MONTHLY",
                              badge: "Flexible",
                              featuresText: "Full weekly sessions, WhatsApp check-ins",
                            },
                          ],
                        }))
                      }
                    >
                      <Plus className="mr-1 h-3 w-3" /> Add Plan Tier
                    </Button>
                  </div>

                  {form.pricingTiers.map((tier, idx) => (
                    <div key={idx} className="space-y-2 rounded-xl border border-border/70 p-3">
                      <div className="grid gap-2 sm:grid-cols-4">
                        <Input
                          placeholder="Plan name"
                          value={tier.name}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              pricingTiers: prev.pricingTiers.map((t, i) =>
                                i === idx ? { ...t, name: e.target.value } : t
                              ),
                            }))
                          }
                        />
                        <Input
                          type="number"
                          placeholder="Price"
                          value={tier.priceMajor}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              pricingTiers: prev.pricingTiers.map((t, i) =>
                                i === idx ? { ...t, priceMajor: e.target.value } : t
                              ),
                            }))
                          }
                        />
                        <Select
                          value={tier.billingType}
                          onValueChange={(v) =>
                            v &&
                            setForm((prev) => ({
                              ...prev,
                              pricingTiers: prev.pricingTiers.map((t, i) =>
                                i === idx ? { ...t, billingType: v as "ONE_TIME" | "SUBSCRIPTION" } : t
                              ),
                            }))
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ONE_TIME">One-Time</SelectItem>
                            <SelectItem value="SUBSCRIPTION">Subscription</SelectItem>
                          </SelectContent>
                        </Select>
                        <div className="flex items-center gap-1">
                          {tier.billingType === "SUBSCRIPTION" ? (
                            <Select
                              value={tier.interval}
                              onValueChange={(v) =>
                                v &&
                                setForm((prev) => ({
                                  ...prev,
                                  pricingTiers: prev.pricingTiers.map((t, i) =>
                                    i === idx ? { ...t, interval: v as "MONTHLY" | "QUARTERLY" | "YEARLY" } : t
                                  ),
                                }))
                              }
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="MONTHLY">Monthly</SelectItem>
                                <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                                <SelectItem value="YEARLY">Yearly</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Input
                              placeholder="Badge"
                              value={tier.badge ?? ""}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  pricingTiers: prev.pricingTiers.map((t, i) =>
                                    i === idx ? { ...t, badge: e.target.value } : t
                                  ),
                                }))
                              }
                            />
                          )}
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                pricingTiers: prev.pricingTiers.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                      <Input
                        placeholder="Included perks (comma-separated)"
                        value={tier.featuresText}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            pricingTiers: prev.pricingTiers.map((t, i) =>
                              i === idx ? { ...t, featuresText: e.target.value } : t
                            ),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="curriculum" className="mt-4 space-y-4">
                <div className="space-y-1">
                  <Label>Key Highlights (one per line)</Label>
                  <Textarea
                    rows={3}
                    placeholder={"Weekly 1-on-1 check-in\nCustom nutrition & progress sheet\nCertificate of completion"}
                    value={form.highlightsText}
                    onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
                  />
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-semibold">Syllabus / Session Modules (Udemy Style)</Label>
                      <p className="text-[11px] text-muted-foreground">
                        Shown on the public course/program detail page.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          curriculum: [
                            ...prev.curriculum,
                            { title: `Module ${prev.curriculum.length + 1}`, duration: "45 min", description: "" },
                          ],
                        }))
                      }
                    >
                      <Plus className="mr-1 h-3 w-3" /> Add Module
                    </Button>
                  </div>

                  {form.curriculum.map((mod, idx) => (
                    <div key={idx} className="space-y-2 rounded-xl border border-border/70 p-3">
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Module title"
                          value={mod.title}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              curriculum: prev.curriculum.map((m, i) =>
                                i === idx ? { ...m, title: e.target.value } : m
                              ),
                            }))
                          }
                        />
                        <Input
                          className="w-28"
                          placeholder="Duration"
                          value={mod.duration ?? ""}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              curriculum: prev.curriculum.map((m, i) =>
                                i === idx ? { ...m, duration: e.target.value } : m
                              ),
                            }))
                          }
                        />
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              curriculum: prev.curriculum.filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                      <Textarea
                        rows={2}
                        placeholder="What happens in this session or module..."
                        value={mod.description ?? ""}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            curriculum: prev.curriculum.map((m, i) =>
                              i === idx ? { ...m, description: e.target.value } : m
                            ),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Offering
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmAlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Service / Program?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDeleteService}
      />
    </div>
  );
}
