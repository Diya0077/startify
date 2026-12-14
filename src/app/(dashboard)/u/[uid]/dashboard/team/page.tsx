"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2, MailPlus, Plus, Trash2, UsersRound } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { Role } from "@/lib/constants/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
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

interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  invitationStatus: string;
}

interface InvitationRow {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
}

interface StaffProfile {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  roleTitle: string;
  specialties: string[];
  isActive: boolean;
}

export default function TeamPage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MANAGER" | "STAFF">("STAFF");

  const [staffOpen, setStaffOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    name: "",
    roleTitle: "Senior Stylist",
    email: "",
    phone: "",
    specialties: "",
  });
  const [saving, setSaving] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [teamRes, staffRes] = await Promise.all([
        apiFetch<{ members: MemberRow[]; invitations: InvitationRow[] }>("/api/team"),
        apiFetch<{ items: StaffProfile[] }>("/api/staff"),
      ]);
      setMembers(teamRes.members);
      setInvitations(teamRes.invitations);
      setStaff(staffRes.items);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load team");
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

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ invitation: { inviteUrlDev?: string } }>("/api/team/invite", {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      toast.success("Team invitation created");
      if (res.invitation.inviteUrlDev) {
        toast.success(`Dev invite link copied in console`);
      }
      setInviteOpen(false);
      setInviteEmail("");
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to send invite");
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(memberId: string, role: Role) {
    try {
      await apiFetch(`/api/team/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      toast.success("Member role updated");
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update role");
    }
  }

  function handleRemoveMember(memberId: string, name: string) {
    setConfirmState({
      title: "Remove Team Member?",
      description: `Remove ${name} from this workspace?`,
      confirmLabel: "Remove Member",
      action: async () => {
        try {
          await apiFetch(`/api/team/${memberId}`, { method: "DELETE" });
          toast.success("Member removed");
          await loadData();
        } catch (err) {
          toast.error(err instanceof ApiClientError ? err.message : "Failed to remove member");
        }
      },
    });
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/staff", {
        method: "POST",
        body: JSON.stringify({
          name: staffForm.name,
          roleTitle: staffForm.roleTitle,
          email: staffForm.email || undefined,
          phone: staffForm.phone || undefined,
          specialties: staffForm.specialties
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      toast.success("Staff profile added");
      setStaffOpen(false);
      setStaffForm({ name: "", roleTitle: "Senior Stylist", email: "", phone: "", specialties: "" });
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to add staff");
    } finally {
      setSaving(false);
    }
  }

  function handleDeleteStaff(id: string) {
    setConfirmState({
      title: "Remove Staff Profile?",
      description: "Are you sure you want to remove this staff profile?",
      confirmLabel: "Remove Staff",
      action: async () => {
        try {
          await apiFetch(`/api/staff/${id}`, { method: "DELETE" });
          toast.success("Staff removed");
          await loadData();
        } catch (err) {
          toast.error(err instanceof ApiClientError ? err.message : "Failed to delete staff");
        }
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Team & Staff</h1>
          <p className="text-sm text-muted-foreground">
            Manage dashboard access roles (RBAC) and bookable service staff schedules.
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setStaffOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Add Staff Resource
          </Button>
          <Button onClick={() => setInviteOpen(true)}>
            <MailPlus className="mr-2 h-4 w-4" /> Invite Member
          </Button>
        </div>
      </div>

      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="members">Workspace Members ({members.length})</TabsTrigger>
          <TabsTrigger value="staff">Bookable Staff ({staff.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="mt-4 space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Active Team</CardTitle>
              <CardDescription>Server-enforced RBAC roles: OWNER, ADMIN, MANAGER, STAFF</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-32 w-full" />
              ) : (
                <div className="space-y-2.5">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-border/60 p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-medium text-sm">{m.name}</p>
                        <p className="text-xs text-muted-foreground">{m.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {m.role === "OWNER" ? (
                          <Badge>OWNER</Badge>
                        ) : (
                          <>
                            <Select
                              value={m.role}
                              onValueChange={(v) => v && void handleRoleChange(m.id, v as Role)}
                            >
                              <SelectTrigger size="sm" className="w-28 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="ADMIN">ADMIN</SelectItem>
                                <SelectItem value="MANAGER">MANAGER</SelectItem>
                                <SelectItem value="STAFF">STAFF</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              onClick={() => void handleRemoveMember(m.id, m.name)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {invitations.length > 0 && (
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Pending Invitations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {invitations.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between rounded-lg border border-border/60 p-3 text-xs">
                    <span>{inv.email}</span>
                    <Badge variant="outline">{inv.role}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="staff" className="mt-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Bookable Staff / Specialists</CardTitle>
              <CardDescription>Assigned to services and checked for booking availability</CardDescription>
            </CardHeader>
            <CardContent>
              {staff.length === 0 ? (
                <div className="flex flex-col items-center py-10 text-center">
                  <UsersRound className="h-8 w-8 text-muted-foreground" />
                  <p className="mt-2 text-sm">No staff profiles yet.</p>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {staff.map((st) => (
                    <div key={st.id} className="flex items-start justify-between rounded-xl border border-border/70 p-4">
                      <div>
                        <p className="font-semibold text-sm">{st.name}</p>
                        <p className="text-xs text-primary">{st.roleTitle}</p>
                        {st.specialties?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {st.specialties.map((sp) => (
                              <Badge key={sp} variant="secondary" className="text-[10px]">
                                {sp}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                      <Button size="icon-xs" variant="ghost" onClick={() => void handleDeleteStaff(st.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-1">
              <Label>Email *</Label>
              <Input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Role</Label>
              <Select
                value={inviteRole}
                onValueChange={(v) => v && setInviteRole(v as typeof inviteRole)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                  <SelectItem value="MANAGER">Manager</SelectItem>
                  <SelectItem value="STAFF">Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Invite
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={staffOpen} onOpenChange={setStaffOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Staff Resource</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateStaff} className="space-y-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input
                required
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Title / Specialty Role</Label>
              <Input
                value={staffForm.roleTitle}
                onChange={(e) => setStaffForm({ ...staffForm, roleTitle: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Specialties (comma-separated)</Label>
              <Input
                placeholder="Balayage, Bridal Makeup, Facials"
                value={staffForm.specialties}
                onChange={(e) => setStaffForm({ ...staffForm, specialties: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setStaffOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Add Staff
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmAlertDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) setConfirmState(null);
        }}
        title={confirmState?.title || "Confirm Action"}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        loading={confirmBusy}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
