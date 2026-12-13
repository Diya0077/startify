import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, CreditCard, Mail, Shield, Users } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { getAuthenticatedSession } from "@/server/auth/session";
import { connectDB } from "@/server/db/mongoose";
import {
  Business,
  ContactSubmission,
  Payment,
  Subscription,
  User,
} from "@/server/models";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AdminDashboardPage() {
  const auth = await getAuthenticatedSession();
  if (!auth) {
    redirect("/sign-in");
  }

  if (!auth.user.isPlatformAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-md border-border/70 p-6 text-center">
          <Shield className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <h1 className="text-xl font-bold">Admin Access Restricted</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your account ({auth.user.email}) is not listed in <code>ADMIN_EMAILS</code> or marked as <code>SUPER_ADMIN</code>.
          </p>
          <Link
            href={`/u/${auth.userId}/dashboard`}
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
          >
            Return to Workspace
          </Link>
        </Card>
      </main>
    );
  }

  await connectDB();

  const [
    totalUsers,
    verifiedUsers,
    totalBusinesses,
    industryBreakdown,
    planBreakdown,
    saasRevenueAgg,
    users,
    contacts,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ emailVerified: true }),
    Business.countDocuments({}),
    Business.aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$industry", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Subscription.aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$planId", count: { $sum: 1 } } },
    ]),
    Payment.aggregate<{ totalMinor: number }>([
      { $match: { flow: "SAAS_SUBSCRIPTION", status: "CAPTURED" } },
      { $group: { _id: null, totalMinor: { $sum: "$amountMinor" } } },
    ]),
    User.find({})
      .select("name email avatar emailVerified authenticationProviders systemRole status createdAt")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    ContactSubmission.find({}).sort({ createdAt: -1 }).limit(25).lean(),
  ]);

  const saasRevenueMinor = saasRevenueAgg[0]?.totalMinor ?? 0;

  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Shield className="h-3.5 w-3.5" /> Startify Platform Admin
            </div>
            <h1 className="mt-2 text-3xl font-black tracking-tight">Platform Overview</h1>
            <p className="text-sm text-muted-foreground">
              Real-time user signups, workspace adoption, SaaS billing, and contact inbox.
            </p>
          </div>
          <Link
            href={`/u/${auth.userId}/dashboard`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3.5 text-sm font-medium hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" /> My Workspace
          </Link>
        </div>

        {/* KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription>Total Registered Users</CardDescription>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black">{totalUsers}</div>
              <p className="text-xs text-muted-foreground">{verifiedUsers} email verified</p>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription>Total Workspaces</CardDescription>
              <Building2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black">{totalBusinesses}</div>
              <p className="text-xs text-muted-foreground">
                Across {industryBreakdown.length} active industries
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription>SaaS Subscription Revenue</CardDescription>
              <CreditCard className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black">{formatMoney(saasRevenueMinor, "INR")}</div>
              <p className="text-xs text-muted-foreground">Captured platform billing</p>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription>Contact Inquiries</CardDescription>
              <Mail className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black">{contacts.length}</div>
              <p className="text-xs text-muted-foreground">Submitted via /contact</p>
            </CardContent>
          </Card>
        </div>

        {/* Plan & Industry Breakdown */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Subscriptions by Plan</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {planBreakdown.map((p) => (
                <Badge key={p._id} variant="outline" className="px-3 py-1.5 text-xs">
                  {p._id}: <strong className="ml-1">{p.count}</strong>
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Workspaces by Industry</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {industryBreakdown.map((ind) => (
                <Badge key={ind._id} variant="secondary" className="px-3 py-1.5 text-xs">
                  {ind._id}: <strong className="ml-1">{ind.count}</strong>
                </Badge>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Users Table */}
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Registered Users ({totalUsers})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4">User</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Auth</th>
                  <th className="py-2 pr-4">Verified</th>
                  <th className="py-2">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {users.map((u) => (
                  <tr key={u._id.toString()}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        {u.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={u.avatar}
                            alt={u.name}
                            className="h-7 w-7 rounded-full object-cover border border-border"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                            {u.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span className="font-medium">{u.name}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground">{u.email}</td>
                    <td className="py-3 pr-4 text-xs">
                      {(u.authenticationProviders ?? []).join(", ")}
                    </td>
                    <td className="py-3 pr-4">
                      {u.emailVerified ? (
                        <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30">
                          <CheckCircle2 className="mr-1 h-3 w-3" /> Verified
                        </Badge>
                      ) : (
                        <Badge variant="outline">Pending</Badge>
                      )}
                    </td>
                    <td className="py-3 text-xs text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Contact Submissions */}
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Recent Contact Submissions</CardTitle>
          </CardHeader>
          <CardContent>
            {contacts.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">No contact inquiries yet.</p>
            ) : (
              <div className="space-y-3">
                {contacts.map((c) => (
                  <div key={c._id.toString()} className="rounded-xl border border-border/60 p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold">{c.subject}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          from {c.name} ({c.email})
                        </span>
                      </div>
                      <Badge variant="outline" className="text-[10px]">
                        Email: {c.emailStatus}
                      </Badge>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">{c.message}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
