import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  Booking,
  Course,
  CourseEnrollment,
  Customer,
  Invoice,
  Lead,
  LeadActivity,
  MarketplacePayment,
  Payment,
  Service,
} from "@/server/models";

export type AnalyticsRange = "today" | "7d" | "30d" | "90d" | "custom";

function resolveDateRange(range: AnalyticsRange, customFrom?: string, customTo?: string) {
  const now = new Date();
  let end = now;
  let start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  if (range === "today") {
    start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
  } else if (range === "7d") {
    start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (range === "30d") {
    start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  } else if (range === "90d") {
    start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  } else if (range === "custom" && customFrom) {
    const parsedFrom = new Date(customFrom);
    if (!Number.isNaN(parsedFrom.getTime())) start = parsedFrom;
    if (customTo) {
      const parsedTo = new Date(customTo);
      if (!Number.isNaN(parsedTo.getTime())) end = parsedTo;
    }
  }

  return { start, end };
}

export async function getDashboardOverview(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setUTCHours(23, 59, 59, 999);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);
  fourteenDaysAgo.setUTCHours(0, 0, 0, 0);

  const [
    totalCustomers,
    newCustomers30d,
    totalLeads,
    totalBookings,
    todaysBookings,
    totalEnrollments,
    publishedCoursesCount,
    activeServicesCount,
    revenueAgg,
    courseRevenueAgg,
    pendingInvoicesAgg,
    recentActivities,
    topServicesAgg,
    topCoursesAgg,
    dailyPaymentsAgg,
    dailyCoursePaymentsAgg,
    dailyBookingsAgg,
    dailyEnrollmentsAgg,
    dailyLeadsAgg,
    leadFunnelAgg,
  ] = await Promise.all([
    Customer.countDocuments({ businessId: bId }),
    Customer.countDocuments({ businessId: bId, createdAt: { $gte: thirtyDaysAgo } }),
    Lead.countDocuments({ businessId: bId }),
    Booking.countDocuments({ businessId: bId }),
    Booking.countDocuments({
      businessId: bId,
      startTime: { $gte: todayStart, $lte: todayEnd },
      status: { $in: ["PENDING", "CONFIRMED", "COMPLETED"] },
    }),
    CourseEnrollment.countDocuments({
      businessId: bId,
      status: { $in: ["ACTIVE", "COMPLETED"] },
    }),
    Course.countDocuments({ businessId: bId, status: "PUBLISHED" }),
    Service.countDocuments({ businessId: bId, isAvailable: true }),
    Payment.aggregate<{ totalMinor: number }>([
      { $match: { businessId: bId, flow: "BUSINESS_CUSTOMER", status: "CAPTURED" } },
      { $group: { _id: null, totalMinor: { $sum: "$amountMinor" } } },
    ]),
    MarketplacePayment.aggregate<{ totalGrossMinor: number; totalCreatorMinor: number }>([
      { $match: { businessId: bId, status: "CAPTURED" } },
      {
        $group: {
          _id: null,
          totalGrossMinor: { $sum: "$grossAmountMinor" },
          totalCreatorMinor: { $sum: "$creatorShareMinor" },
        },
      },
    ]),
    Invoice.aggregate<{ pendingMinor: number; count: number }>([
      {
        $match: {
          businessId: bId,
          status: { $in: ["SENT", "PARTIALLY_PAID", "OVERDUE"] },
          balanceDueMinor: { $gt: 0 },
        },
      },
      { $group: { _id: null, pendingMinor: { $sum: "$balanceDueMinor" }, count: { $sum: 1 } } },
    ]),
    LeadActivity.find({ businessId: bId })
      .sort({ createdAt: -1 })
      .limit(8)
      .select("type title description createdAt")
      .lean(),
    Booking.aggregate<{ _id: Types.ObjectId; bookingsCount: number; revenueMinor: number }>([
      { $match: { businessId: bId, status: { $ne: "CANCELLED" } } },
      {
        $group: {
          _id: "$serviceId",
          bookingsCount: { $sum: 1 },
          revenueMinor: { $sum: "$priceMinor" },
        },
      },
      { $sort: { bookingsCount: -1 } },
      { $limit: 5 },
    ]),
    CourseEnrollment.aggregate<{ _id: Types.ObjectId; enrollmentsCount: number }>([
      { $match: { businessId: bId, status: { $in: ["ACTIVE", "COMPLETED"] } } },
      { $group: { _id: "$courseId", enrollmentsCount: { $sum: 1 } } },
      { $sort: { enrollmentsCount: -1 } },
      { $limit: 5 },
    ]),
    Payment.aggregate<{ _id: string; amountMinor: number }>([
      {
        $match: {
          businessId: bId,
          flow: "BUSINESS_CUSTOMER",
          status: "CAPTURED",
          paidAt: { $gte: fourteenDaysAgo, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt" } },
          amountMinor: { $sum: "$amountMinor" },
        },
      },
    ]),
    MarketplacePayment.aggregate<{ _id: string; creatorMinor: number }>([
      {
        $match: {
          businessId: bId,
          status: "CAPTURED",
          capturedAt: { $gte: fourteenDaysAgo, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$capturedAt" } },
          creatorMinor: { $sum: "$creatorShareMinor" },
        },
      },
    ]),
    Booking.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          businessId: bId,
          startTime: { $gte: fourteenDaysAgo, $lte: todayEnd },
          status: { $ne: "CANCELLED" },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$startTime" } },
          count: { $sum: 1 },
        },
      },
    ]),
    CourseEnrollment.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          businessId: bId,
          status: { $in: ["ACTIVE", "COMPLETED"] },
          createdAt: { $gte: fourteenDaysAgo, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ]),
    Lead.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          businessId: bId,
          createdAt: { $gte: fourteenDaysAgo, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ]),
    Lead.aggregate<{ _id: string; count: number }>([
      { $match: { businessId: bId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const payMap = new Map<string, number>();
  for (const d of dailyPaymentsAgg) {
    payMap.set(d._id, (payMap.get(d._id) ?? 0) + Math.round(d.amountMinor / 100));
  }
  for (const d of dailyCoursePaymentsAgg) {
    payMap.set(d._id, (payMap.get(d._id) ?? 0) + Math.round(d.creatorMinor / 100));
  }
  const bookMap = new Map(dailyBookingsAgg.map((d) => [d._id, d.count]));
  const enrollMap = new Map(dailyEnrollmentsAgg.map((d) => [d._id, d.count]));
  const leadMap = new Map(dailyLeadsAgg.map((d) => [d._id, d.count]));
  const revenueTrend: Array<{
    date: string;
    label: string;
    revenue: number;
    bookings: number;
    enrollments: number;
    leads: number;
  }> = [];
  for (let i = 0; i < 14; i++) {
    const dt = new Date(fourteenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
    const key = dt.toISOString().slice(0, 10);
    const label = dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
    revenueTrend.push({
      date: key,
      label,
      revenue: payMap.get(key) ?? 0,
      bookings: bookMap.get(key) ?? 0,
      enrollments: enrollMap.get(key) ?? 0,
      leads: leadMap.get(key) ?? 0,
    });
  }

  const serviceIds = topServicesAgg.map((s) => s._id);
  const courseIds = topCoursesAgg.map((c) => c._id);
  const [serviceDocs, courseDocs] = await Promise.all([
    serviceIds.length > 0
      ? Service.find({ _id: { $in: serviceIds }, businessId: bId })
          .select("name category priceMinor")
          .lean()
      : Promise.resolve([]),
    courseIds.length > 0
      ? Course.find({ _id: { $in: courseIds }, businessId: bId })
          .select("title category priceMinor discountedPriceMinor")
          .lean()
      : Promise.resolve([]),
  ]);
  const serviceMap = new Map(serviceDocs.map((s) => [s._id.toString(), s]));
  const courseMap = new Map(courseDocs.map((c) => [c._id.toString(), c]));

  const directRevenueMinor = revenueAgg[0]?.totalMinor ?? 0;
  const courseCreatorRevenueMinor = courseRevenueAgg[0]?.totalCreatorMinor ?? 0;
  const courseGrossMinor = courseRevenueAgg[0]?.totalGrossMinor ?? 0;
  const pendingInvoicesMinor = pendingInvoicesAgg[0]?.pendingMinor ?? 0;

  const LEAD_STAGE_META: Array<{ status: string; label: string }> = [
    { status: "NEW", label: "New" },
    { status: "CONTACTED", label: "Contacted" },
    { status: "QUALIFIED", label: "Qualified" },
    { status: "CONVERTED", label: "Converted" },
    { status: "LOST", label: "Lost" },
  ];
  const leadStageCountMap = new Map(leadFunnelAgg.map((l) => [l._id, l.count]));
  const leadFunnel = LEAD_STAGE_META.map((st) => ({
    status: st.status,
    label: st.label,
    count: leadStageCountMap.get(st.status) ?? 0,
  }));

  return {
    kpis: {
      totalCustomers,
      newCustomers30d,
      totalLeads,
      totalBookings,
      todaysBookings,
      totalEnrollments,
      publishedCoursesCount,
      activeServicesCount,
      directRevenueMinor,
      courseCreatorRevenueMinor,
      courseGrossMinor,
      revenueMinor: directRevenueMinor + courseCreatorRevenueMinor,
      pendingPaymentsMinor: pendingInvoicesMinor,
      pendingInvoicesCount: pendingInvoicesAgg[0]?.count ?? 0,
    },
    recentActivities: recentActivities.map((a) => ({
      id: a._id.toString(),
      type: a.type,
      title: a.title,
      description: a.description,
      createdAt: a.createdAt,
    })),
    topServices: topServicesAgg.map((item) => {
      const svc = serviceMap.get(item._id.toString());
      return {
        serviceId: item._id.toString(),
        name: svc?.name ?? "Service",
        category: svc?.category ?? "General",
        bookingsCount: item.bookingsCount,
        revenueMinor: item.revenueMinor,
      };
    }),
    topCourses: topCoursesAgg.map((item) => {
      const crs = courseMap.get(item._id.toString());
      const unitMinor =
        typeof crs?.discountedPriceMinor === "number" ? crs.discountedPriceMinor : (crs?.priceMinor ?? 0);
      return {
        courseId: item._id.toString(),
        title: crs?.title ?? "Course",
        category: crs?.category ?? "Course",
        enrollmentsCount: item.enrollmentsCount,
        estimatedValueMinor: unitMinor * item.enrollmentsCount,
      };
    }),
    leadFunnel,
    revenueTrend,
  };
}

export async function getBusinessAnalytics(params: {
  businessId: string;
  range: AnalyticsRange;
  from?: string;
  to?: string;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const { start, end } = resolveDateRange(params.range, params.from, params.to);

  const [
    revenueByDay,
    bookingsByDay,
    customerGrowthByDay,
    leadFunnel,
    invoiceSummary,
    topServicesAgg,
  ] = await Promise.all([
    Payment.aggregate<{ _id: string; amountMinor: number; count: number }>([
      {
        $match: {
          businessId: bId,
          flow: "BUSINESS_CUSTOMER",
          status: "CAPTURED",
          paidAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt" } },
          amountMinor: { $sum: "$amountMinor" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.aggregate<{ _id: string; total: number; completed: number; cancelled: number }>([
      { $match: { businessId: bId, startTime: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$startTime" } },
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Customer.aggregate<{ _id: string; count: number }>([
      { $match: { businessId: bId, createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Lead.aggregate<{ _id: string; count: number }>([
      { $match: { businessId: bId, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Invoice.aggregate<{ _id: string; count: number; totalMinor: number; balanceMinor: number }>([
      { $match: { businessId: bId, issueDate: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          totalMinor: { $sum: "$totalMinor" },
          balanceMinor: { $sum: "$balanceDueMinor" },
        },
      },
    ]),
    Booking.aggregate<{ _id: Types.ObjectId; bookingsCount: number; revenueMinor: number }>([
      {
        $match: {
          businessId: bId,
          startTime: { $gte: start, $lte: end },
          status: { $ne: "CANCELLED" },
        },
      },
      {
        $group: {
          _id: "$serviceId",
          bookingsCount: { $sum: 1 },
          revenueMinor: { $sum: "$priceMinor" },
        },
      },
      { $sort: { bookingsCount: -1 } },
      { $limit: 6 },
    ]),
  ]);

  const serviceDocs =
    topServicesAgg.length > 0
      ? await Service.find({
          _id: { $in: topServicesAgg.map((s) => s._id) },
          businessId: bId,
        })
          .select("name category")
          .lean()
      : [];
  const serviceMap = new Map(serviceDocs.map((s) => [s._id.toString(), s]));

  const totalLeads = leadFunnel.reduce((s, x) => s + x.count, 0);
  const convertedLeads = leadFunnel.find((x) => x._id === "CONVERTED")?.count ?? 0;

  return {
    range: params.range,
    from: start.toISOString(),
    to: end.toISOString(),
    summary: {
      totalRevenueMinor: revenueByDay.reduce((s, x) => s + x.amountMinor, 0),
      totalPaymentsCount: revenueByDay.reduce((s, x) => s + x.count, 0),
      totalBookingsCount: bookingsByDay.reduce((s, x) => s + x.total, 0),
      newCustomersCount: customerGrowthByDay.reduce((s, x) => s + x.count, 0),
      totalLeads,
      convertedLeads,
      leadConversionRate: totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0,
    },
    revenueSeries: revenueByDay.map((r) => ({
      date: r._id,
      revenue: Math.round(r.amountMinor / 100),
      payments: r.count,
    })),
    bookingSeries: bookingsByDay.map((b) => ({
      date: b._id,
      total: b.total,
      completed: b.completed,
      cancelled: b.cancelled,
    })),
    customerSeries: customerGrowthByDay.map((c) => ({
      date: c._id,
      customers: c.count,
    })),
    leadFunnel: leadFunnel.map((l) => ({ status: l._id, count: l.count })),
    invoiceSummary: invoiceSummary.map((i) => ({
      status: i._id,
      count: i.count,
      totalMinor: i.totalMinor,
      balanceMinor: i.balanceMinor,
    })),
    topServices: topServicesAgg.map((s) => {
      const svc = serviceMap.get(s._id.toString());
      return {
        name: svc?.name ?? "Service",
        category: svc?.category ?? "General",
        bookings: s.bookingsCount,
        revenue: Math.round(s.revenueMinor / 100),
      };
    }),
  };
}
