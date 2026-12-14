import { describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { sanitizeLinkHref, sanitizeRichTextHtml } from "@/lib/rich-text";
import { resolveStorefrontHref } from "@/lib/constants/elementor-tree";
import { PLANS } from "@/lib/constants/plans";
import { migrateAndValidateLayoutTree } from "@/lib/validators/page-schema";
import { getWebsiteForViewerBySlug } from "@/server/services/website.service";
import { INDUSTRIES, INDUSTRY_IDS } from "@/lib/constants/industries";
import { WEBSITE_TEMPLATES } from "@/lib/constants/website-templates";
import { registerUser, verifyEmailByOtp } from "@/server/services/auth.service";
import { createBusinessWorkspace } from "@/server/services/workspace.service";
import { getUserWorkspaces } from "@/server/auth/tenant";
import { Course, CoursePurchase, LearnerProfile, PlatformCategory, Service, Subscription, Website } from "@/server/models";
import { GoogleDriveVideoAdapter } from "@/server/integrations/video-providers/google-drive.adapter";
import { renderEmailTemplate } from "@/server/integrations/mailer";
import { OtpVerificationEmail } from "@/server/emails/OtpVerificationEmail";
import { PurchaseInvoiceEmail } from "@/server/emails/PurchaseInvoiceEmail";
import { SalesContactEmail } from "@/server/emails/SalesContactEmail";
import { createLead, getCustomerDetail, listCustomers } from "@/server/services/crm.service";
import { listInvoices } from "@/server/services/billing.service";
import { POST as submitPublicSiteContact } from "@/app/api/public/site/[slug]/contact/route";
import { hmacSha256Hex } from "@/server/security/crypto";
import { processRazorpayWebhook } from "@/server/services/subscription.service";
import {
  assertLearnerHasTechnologyCourse,
  computeCourseRevenueSplit,
  createBusinessCourse,
  enrollFreeCourse,
  getBusinessCourseWithCurriculum,
  getBusinessLmsAnalyticsAndEnrollments,
  getLearnerDashboardData,
  getProtectedCoursePlayerData,
  getPublicCourseDetailBySlug,
  getPublicCoursesBySiteSlug,
  reorderCourseLessons,
  reorderCourseSections,
  seedSampleCoursesForBusiness,
  toggleLessonCompletion,
  updateBusinessCourse,
  updateEnrollmentStatus,
  upsertCourseLesson,
  upsertCourseSection,
  verifyPaidCourseEnrollment,
} from "@/server/services/lms.service";

describe("Rich Text Editor, Standardized Templates & Multi-Tenant LMS", () => {
  it("sanitizes rich-text formatting while stripping XSS scripts and unsafe URLs", () => {
    const dirty =
      '<p><strong>Bold</strong> <em>Italic</em> <u>Underline</u> <s>Strike</s> <span style="color: #2563EB; background-color: #FEF08A; font-size: 18px">Styled</span> <a href="https://startify.in" target="_blank">Link</a><a href="javascript:alert(1)">BadLink</a></p><script>alert(1)</script><img src="x" onerror="alert(2)" />';
    const clean = sanitizeRichTextHtml(dirty);

    expect(clean).toContain("<strong>Bold</strong>");
    expect(clean).toContain("<em>Italic</em>");
    expect(clean).toContain("<u>Underline</u>");
    expect(clean).toContain("<s>Strike</s>");
    expect(clean).toContain("color: #2563EB");
    expect(clean).toContain("background-color: #FEF08A");
    expect(clean).toContain("font-size: 18px");
    expect(clean).toContain('href="https://startify.in"');
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("javascript:");
    expect(sanitizeLinkHref("javascript:alert(1)")).toBeNull();
    expect(sanitizeLinkHref("https://academy.startify.in/courses")).toBe(
      "https://academy.startify.in/courses"
    );
  });

  it("provides 10 standardized industry templates and seeds 3 coaching sample courses", async () => {
    expect(WEBSITE_TEMPLATES.length).toBeGreaterThanOrEqual(10);
    for (const tpl of WEBSITE_TEMPLATES) {
      expect(tpl.gallery.length).toBeGreaterThanOrEqual(3);
      expect(tpl.pricingPlans.length).toBeGreaterThanOrEqual(2);
      expect(tpl.testimonials.length).toBeGreaterThanOrEqual(2);
      expect(tpl.navbarLinks.length).toBeGreaterThanOrEqual(3);
      expect(tpl.footerLinks.map((l) => l.href)).toEqual(
        expect.arrayContaining(["/about", "/terms", "/privacy"])
      );
      expect(tpl.footerSocials.length).toBeGreaterThanOrEqual(1);
    }

    const coaching = WEBSITE_TEMPLATES.find((t) => t.id === "coaching-academy");
    expect(coaching).toBeDefined();
    expect(coaching!.sampleCourses?.length).toBeGreaterThanOrEqual(3);

    const owner = await registerUser({
      name: "Coach Admin",
      email: "coach@academy.in",
      password: "Password123",
    });
    const biz = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "Akash Coaching Hub",
      industry: "COACHING",
    });

    const seeded = await seedSampleCoursesForBusiness(biz.businessId, coaching!.sampleCourses!);
    expect(seeded.seeded).toBeGreaterThanOrEqual(3);

    // Seeding twice should remain idempotent
    const seededAgain = await seedSampleCoursesForBusiness(biz.businessId, coaching!.sampleCourses!);
    expect(seededAgain.seeded).toBe(0);

    const coursesInDb = await Course.countDocuments({
      businessId: new Types.ObjectId(biz.businessId),
      status: "PUBLISHED",
    });
    expect(coursesInDb).toBe(coaching!.sampleCourses!.length);
  });

  it("isolates centralized learner identity from business dashboards and supports multi-tenant enrollments", async () => {
    const ownerA = await registerUser({
      name: "Institute A Owner",
      email: "a@institute.in",
      password: "Password123",
    });
    const ownerB = await registerUser({
      name: "Institute B Owner",
      email: "b@institute.in",
      password: "Password123",
    });

    const bizA = await createBusinessWorkspace({
      userId: ownerA.user.id,
      name: "Alpha Tech Academy",
      industry: "COACHING",
    });
    const bizB = await createBusinessWorkspace({
      userId: ownerB.user.id,
      name: "Beta Design School",
      industry: "COACHING",
    });

    const siteA = await Website.findOne({ businessId: new Types.ObjectId(bizA.businessId) }).lean();
    expect(siteA).toBeTruthy();

    // Register a global Startify Learner
    const learner = await registerUser({
      name: "Riya Student",
      email: "riya@student.in",
      password: "Password123",
      accountType: "LEARNER",
    });
    expect(learner.user.systemRole).toBe("LEARNER");
    const profile = await LearnerProfile.findOne({
      userId: new Types.ObjectId(learner.user.id),
    }).lean();
    expect(profile).toBeTruthy();

    // Learner must have zero business workspaces
    const learnerWorkspaces = await getUserWorkspaces(learner.user.id);
    expect(learnerWorkspaces).toHaveLength(0);

    // Business A creates a free course with a Udemy-style course preview video + 1 preview lesson + 1 locked lesson
    const courseA = await createBusinessCourse(bizA.businessId, ownerA.user.id, {
      title: "Next.js Fundamentals",
      description: "Learn App Router, Server Components, and TypeScript.",
      previewVideoUrl: "https://www.youtube.com/watch?v=promoVideo99",
      instructorName: "Prof. Arjun",
      priceMinor: 0,
      status: "PUBLISHED",
    });
    expect(courseA.previewVideoProvider).toBe("YOUTUBE");
    expect(courseA.previewVideoUrl).toBe("https://www.youtube.com/watch?v=promoVideo99");
    const secA = await upsertCourseSection(bizA.businessId, courseA.id, {
      title: "Core Architecture",
      order: 0,
    });
    const lessonPreview = await upsertCourseLesson(bizA.businessId, courseA.id, secA.id, {
      title: "Course Overview",
      durationMinutes: 8,
      isFreePreview: true,
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
    const lessonProtected = await upsertCourseLesson(bizA.businessId, courseA.id, secA.id, {
      title: "Deep Server Actions",
      durationMinutes: 25,
      isFreePreview: false,
      videoUrl: "https://www.youtube.com/watch?v=secret12345",
    });

    // Public course detail MUST strip non-preview lesson videoUrl
    const publicDetail = await getPublicCourseDetailBySlug(siteA!.slug, courseA.slug);
    expect(publicDetail).toBeTruthy();
    const publicLessons = publicDetail!.sections[0].lessons;
    expect(publicLessons[0].videoUrl).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(publicLessons[1].videoUrl).toBeUndefined();

    // Before enrollment: protected course player throws 403 ENROLLMENT_REQUIRED
    await expect(
      getProtectedCoursePlayerData(learner.user.id, courseA.id)
    ).rejects.toMatchObject({ code: "ENROLLMENT_REQUIRED" });

    // Free course enrollment succeeds & unlocks protected lesson + progress + certificate
    const freeEnroll = await enrollFreeCourse(learner.user.id, courseA.id);
    expect(freeEnroll.status).toBe("ACTIVE");

    const playerA = await getProtectedCoursePlayerData(learner.user.id, courseA.id);
    expect(playerA.sections[0].lessons[1].videoUrl).toBe(
      "https://www.youtube.com/watch?v=secret12345"
    );

    await toggleLessonCompletion(learner.user.id, courseA.id, lessonPreview.id, true);
    const doneRes = await toggleLessonCompletion(
      learner.user.id,
      courseA.id,
      lessonProtected.id,
      true
    );
    expect(doneRes.percentComplete).toBe(100);
    expect(doneRes.enrollmentStatus).toBe("COMPLETED");

    // Business B creates a paid course
    const courseB = await createBusinessCourse(bizB.businessId, ownerB.user.id, {
      title: "UI Systems Masterclass",
      description: "Design tokens, grids, and Figma-to-Code workflows.",
      instructorName: "Meera Kapoor",
      priceMinor: 299900,
      status: "PUBLISHED",
    });

    const orderId = "order_lms_test_001";
    const paymentId = "pay_lms_test_001";
    await CoursePurchase.create({
      businessId: new Types.ObjectId(bizB.businessId),
      courseId: new Types.ObjectId(courseB.id),
      learnerUserId: new Types.ObjectId(learner.user.id),
      amountMinor: 299900,
      currency: "INR",
      method: "RAZORPAY",
      razorpayOrderId: orderId,
      idempotencyKey: `paid-test-${Date.now()}`,
      status: "CREATED",
    });

    // Reject forged Razorpay signature
    await expect(
      verifyPaidCourseEnrollment(learner.user.id, {
        courseId: courseB.id,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: "invalid_forged_signature_value",
      })
    ).rejects.toMatchObject({ code: "INVALID_SIGNATURE" });

    // Verify authentic HMAC-SHA256 signature
    const validSig = hmacSha256Hex(
      process.env.RAZORPAY_KEY_SECRET!,
      `${orderId}|${paymentId}`
    );
    const verified = await verifyPaidCourseEnrollment(learner.user.id, {
      courseId: courseB.id,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: validSig,
    });
    expect(verified.status).toBe("ACTIVE");

    // Global Learner Dashboard shows BOTH Business A and Business B enrollments + certificate
    const dash = await getLearnerDashboardData(learner.user.id);
    expect(dash.enrollments).toHaveLength(2);
    expect(dash.hasTechnologyCourse).toBe(false);
    expect(dash.enrollments.find((e) => e.courseId === courseA.id)?.certificateCode).toBeTruthy();

    // Paid course enrollment automatically generates a matching Invoice for BOTH Student Portal and Business Owner
    const paidPurchase = dash.purchases.find((p) => p.amountMinor === 299900);
    expect(paidPurchase?.invoice).toBeTruthy();
    expect(paidPurchase?.invoice?.status).toBe("PAID");
    expect(paidPurchase?.invoice?.totalMinor).toBe(299900);
    expect(paidPurchase?.invoice?.items[0]?.name).toBe("UI Systems Masterclass");

    const bizBInvoices = await listInvoices({ businessId: bizB.businessId });
    expect(bizBInvoices.items.some((inv) => inv.invoiceNumber === paidPurchase?.invoice?.invoiceNumber)).toBe(
      true
    );

    const customersB = await listCustomers({ businessId: bizB.businessId });
    const studentCustB = customersB.items.find((c) => c.email === learner.user.email);
    expect(studentCustB?.invoices?.some((inv) => inv.invoiceNumber === paidPurchase?.invoice?.invoiceNumber)).toBe(
      true
    );
    const detailB = await getCustomerDetail(bizB.businessId, studentCustB!.id);
    expect(detailB.invoices.some((inv) => inv.invoiceNumber === paidPurchase?.invoice?.invoiceNumber)).toBe(
      true
    );

    // Non-Technology learners are blocked from the Code Compiler endpoint/service
    await expect(assertLearnerHasTechnologyCourse(learner.user.id)).rejects.toMatchObject({
      code: "COMPILER_REQUIRES_TECH_COURSE",
    });

    // Multi-tenant isolation: Business A analytics never sees Business B's enrollment or revenue
    const analyticsA = await getBusinessLmsAnalyticsAndEnrollments(bizA.businessId);
    const analyticsB = await getBusinessLmsAnalyticsAndEnrollments(bizB.businessId);
    expect(analyticsA.enrollments).toHaveLength(1);
    expect(analyticsA.enrollments[0].courseId).toBe(courseA.id);
    expect(analyticsB.enrollments).toHaveLength(1);
    expect(analyticsB.enrollments[0].courseId).toBe(courseB.id);
    expect(analyticsB.stats.totalRevenueMinor).toBe(299900);
    expect(analyticsB.stats.totalCreatorEarningsMinor).toBe(239920);
    expect(analyticsB.stats.totalPlatformFeeMinor).toBe(59980);
    expect(computeCourseRevenueSplit(10000)).toMatchObject({
      amountMinor: 10000,
      creatorEarningMinor: 8000,
      platformFeeMinor: 2000,
      commissionRatePct: 20,
    });

    // Public catalog lists published courses only
    const listingA = await getPublicCoursesBySiteSlug(siteA!.slug);
    expect(listingA?.courses.some((c) => c.id === courseA.id)).toBe(true);
    expect(listingA?.courses.some((c) => c.id === courseB.id)).toBe(false);

    // Website viewer exposes published courses & preserves /learn/sign-up links
    const viewerSiteA = await getWebsiteForViewerBySlug(siteA!.slug, ownerA.user.id);
    expect(viewerSiteA.kind).toBe("READY");
    if (viewerSiteA.kind === "READY") {
      expect(viewerSiteA.site.courses.some((c) => c.id === courseA.id)).toBe(true);
    }
    expect(resolveStorefrontHref("/learn/sign-up", siteA!.slug)).toBe("/learn/sign-up");
    const validatedCoursesTree = migrateAndValidateLayoutTree({
      rootId: "root",
      nodes: {
        root: {
          id: "root",
          kind: "container",
          label: "Root",
          settings: {},
          children: ["w-courses"],
        },
        "w-courses": {
          id: "w-courses",
          kind: "widget",
          widgetType: "courses",
          label: "Courses Catalog",
          settings: { heading: "Courses" },
        },
      },
    });
    expect(validatedCoursesTree.nodes["w-courses"].kind).toBe("widget");

    // Enrolling in a Technology category course unlocks the Code Compiler
    const courseTech = await createBusinessCourse(bizA.businessId, ownerA.user.id, {
      title: "Python Algorithms Lab",
      description: "Data structures and live Python practice.",
      instructorName: "Prof. Arjun",
      category: "Technology",
      priceMinor: 0,
      status: "PUBLISHED",
    });
    await enrollFreeCourse(learner.user.id, courseTech.id);
    await expect(assertLearnerHasTechnologyCourse(learner.user.id)).resolves.toBeUndefined();
    const dashAfterTech = await getLearnerDashboardData(learner.user.id);
    expect(dashAfterTech.hasTechnologyCourse).toBe(true);

    // Refund webhook revokes Course B access cleanly and is idempotent
    const refundPayload = JSON.stringify({
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_test_001",
            payment_id: paymentId,
          },
        },
      },
    });
    const webhookSig = hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, refundPayload);
    const webhookRes = await processRazorpayWebhook({
      rawBody: refundPayload,
      signature: webhookSig,
      eventIdHeader: "evt_refund_lms_001",
    });
    expect(webhookRes.duplicate).toBe(false);

    const replayWebhook = await processRazorpayWebhook({
      rawBody: refundPayload,
      signature: webhookSig,
      eventIdHeader: "evt_refund_lms_001",
    });
    expect(replayWebhook.duplicate).toBe(true);

    // Refunded learner cannot open Course B player
    await expect(
      getProtectedCoursePlayerData(learner.user.id, courseB.id)
    ).rejects.toMatchObject({ code: "ENROLLMENT_REQUIRED" });

    // Staff can manually restore revoked/refunded enrollment
    const restored = await updateEnrollmentStatus(
      bizB.businessId,
      ownerB.user.id,
      verified.enrollmentId,
      "ACTIVE"
    );
    expect(restored.status).toBe("ACTIVE");
  });

  it("seeds multiple programs per industry, uses logo.png in emails, routes admins cleanly, and limits lead emails to 15+ leads", async () => {
    // 1. Every industry defines >= 3 programs/services instead of a single dummy
    for (const id of INDUSTRY_IDS) {
      expect(INDUSTRIES[id].defaultServices.length).toBeGreaterThanOrEqual(3);
    }

    // 2. Email templates render Startify logo CID cleanly
    const [otpHtml, invHtml, contactHtml] = await Promise.all([
      renderEmailTemplate(OtpVerificationEmail({ name: "Tester", otp: "123456" })),
      renderEmailTemplate(
        PurchaseInvoiceEmail({
          customerName: "Tester",
          businessName: "Gym Demo",
          invoiceNumber: "INV-01",
          statusLabel: "PAID",
          items: [{ name: "Strength Coaching", quantity: 1, totalFormatted: "₹1,200" }],
          subtotalFormatted: "₹1,017",
          taxFormatted: "₹183",
          totalFormatted: "₹1,200",
        })
      ),
      renderEmailTemplate(
        SalesContactEmail({
          senderName: "Lead User",
          senderEmail: "lead@test.in",
          subject: "Inquiry",
          message: "Interested in plans",
        })
      ),
    ]);
    expect(otpHtml).toContain("cid:startify-logo");
    expect(invHtml).toContain("cid:startify-logo");
    expect(contactHtml).toContain("cid:startify-logo");

    // 3. Admin sign-up gets SUPER_ADMIN & isPlatformAdmin so OTP verify routes to /admin (not /onboarding)
    process.env.ADMIN_EMAILS = "platformadmin@startify.in";
    const adminReg = await registerUser({
      name: "Platform Admin",
      email: "platformadmin@startify.in",
      password: "Password123",
    });
    expect(adminReg.user.systemRole).toBe("SUPER_ADMIN");
    expect(adminReg.user.isPlatformAdmin).toBe(true);
    const otpRes = await verifyEmailByOtp("platformadmin@startify.in", adminReg.otpDev!);
    expect(otpRes.isPlatformAdmin).toBe(true);
    expect(otpRes.systemRole).toBe("SUPER_ADMIN");

    // 4. PlatformCategory persists cleanly
    const customCat = await PlatformCategory.create({
      slug: "DENTAL_STUDIO",
      name: "Dental Studios",
      description: "Cosmetic & orthodontic clinics",
      accentColor: "#0EA5E9",
    });
    expect(customCat.slug).toBe("DENTAL_STUDIO");

    // 5. GYM workspace seeds multiple programs (>= 3) & public microsite lead emails only send after 15+ leads
    const gymOwner = await registerUser({
      name: "Gym Owner",
      email: "gym@owner.in",
      password: "Password123",
    });
    const gymBiz = await createBusinessWorkspace({
      userId: gymOwner.user.id,
      name: "Lookmaxing Fitness Center",
      industry: "GYM",
    });
    const seededGymServices = await Service.countDocuments({
      businessId: new Types.ObjectId(gymBiz.businessId),
    });
    expect(seededGymServices).toBeGreaterThanOrEqual(3);

    const gymSite = await Website.findOneAndUpdate(
      { businessId: new Types.ObjectId(gymBiz.businessId) },
      { $set: { status: "PUBLISHED" } },
      { returnDocument: "after" }
    ).lean();

    for (let i = 1; i <= 14; i++) {
      await createLead(gymBiz.businessId, gymOwner.user.id, {
        name: `Pre Lead ${i}`,
        email: `pre${i}@lead.in`,
        source: "WEBSITE",
      });
    }

    // 15th lead should NOT trigger email notification (> 15 required)
    const req15 = new Request(`http://localhost:3000/api/public/site/${gymSite!.slug}/contact`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.15" },
      body: JSON.stringify({
        name: "Lead 15",
        email: "lead15@test.in",
        message: "Membership question",
      }),
    });
    const res15 = await submitPublicSiteContact(req15, {
      params: Promise.resolve({ slug: gymSite!.slug }),
    });
    const json15 = (await res15.json()) as { data: { totalLeads: number; emailNotified: boolean } };
    expect(res15.status).toBe(201);
    expect(json15.data.totalLeads).toBe(15);
    expect(json15.data.emailNotified).toBe(false);

    // 16th lead (> 15 leads) SHOULD trigger email notification
    const req16 = new Request(`http://localhost:3000/api/public/site/${gymSite!.slug}/contact`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.16" },
      body: JSON.stringify({
        name: "Lead 16",
        email: "lead16@test.in",
        message: "Ready to join!",
      }),
    });
    const res16 = await submitPublicSiteContact(req16, {
      params: Promise.resolve({ slug: gymSite!.slug }),
    });
    const json16 = (await res16.json()) as { data: { totalLeads: number; emailNotified: boolean } };
    expect(res16.status).toBe(201);
    expect(json16.data.totalLeads).toBe(16);
    expect(json16.data.emailNotified).toBe(true);
  });

  it("enforces Free (3), Starter (50), and Growth (unlimited) course limits plus DnD reordering & Google Drive notes", async () => {
    expect(PLANS.FREE.entitlements.maxCourses).toBe(3);
    expect(PLANS.STARTER.entitlements.maxCourses).toBe(50);
    expect(PLANS.GROWTH.entitlements.maxCourses).toBeNull();

    const creator = await registerUser({
      name: "Course Plan Creator",
      email: "plan-creator@academy.in",
      password: "Password123",
    });
    const biz = await createBusinessWorkspace({
      userId: creator.user.id,
      name: "Plan Limit Academy",
      industry: "COACHING",
    });

    // FREE plan allows up to 3 courses
    const c1 = await createBusinessCourse(biz.businessId, creator.user.id, {
      title: "Course One",
      description: "First course under the free plan cap.",
      instructorName: "Instructor One",
      priceMinor: 0,
      status: "PUBLISHED",
    });
    await createBusinessCourse(biz.businessId, creator.user.id, {
      title: "Course Two",
      description: "Second course under the free plan cap.",
      instructorName: "Instructor Two",
      priceMinor: 0,
      status: "PUBLISHED",
    });
    await createBusinessCourse(biz.businessId, creator.user.id, {
      title: "Course Three",
      description: "Third course under the free plan cap.",
      instructorName: "Instructor Three",
      priceMinor: 0,
      status: "PUBLISHED",
    });

    await expect(
      createBusinessCourse(biz.businessId, creator.user.id, {
        title: "Course Four Blocked",
        description: "Should fail on FREE plan after 3 courses.",
        instructorName: "Instructor Four",
        priceMinor: 0,
      })
    ).rejects.toMatchObject({ code: "PLAN_LIMIT_REACHED" });

    // Upgrade to STARTER (50 courses): 4th course succeeds
    await Subscription.findOneAndUpdate(
      { businessId: new Types.ObjectId(biz.businessId) },
      { $set: { planId: "STARTER", status: "ACTIVE" } },
      { upsert: true }
    );
    const c4 = await createBusinessCourse(biz.businessId, creator.user.id, {
      title: "Course Four Starter",
      description: "Succeeds once upgraded to Starter plan.",
      instructorName: "Instructor Four",
      priceMinor: 49900,
    });
    expect(c4.title).toBe("Course Four Starter");

    // Full course metadata editing updates description and instructorBio
    const updated = await updateBusinessCourse(biz.businessId, creator.user.id, c1.id, {
      description: "Updated comprehensive course description for About section.",
      instructorBio: "10+ years building production cloud systems.",
    });
    expect(updated.description).toContain("Updated comprehensive course description");
    expect(updated.instructorBio).toContain("10+ years building");

    // Drag-and-drop section and lesson reordering persists cleanly
    const sec1 = await upsertCourseSection(biz.businessId, c1.id, { title: "Module A", order: 0 });
    const sec2 = await upsertCourseSection(biz.businessId, c1.id, { title: "Module B", order: 1 });
    const les1 = await upsertCourseLesson(biz.businessId, c1.id, sec1.id, {
      title: "Lesson Alpha",
      videoProvider: "YOUTUBE",
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      resources: [
        {
          id: "drive-note-1",
          title: "Week 1 Lecture Notes (Drive PDF)",
          url: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=sharing",
          type: "PDF",
        },
        {
          id: "docs-note-2",
          title: "Cheat Sheet (Google Doc)",
          url: "https://docs.google.com/document/d/1XyZ_987654321AbCdEfGhIjKlMnOpQrS/edit?usp=sharing",
          type: "LINK",
        },
      ],
    });
    const les2 = await upsertCourseLesson(biz.businessId, c1.id, sec1.id, {
      title: "Lesson Beta",
      videoProvider: "NONE",
    });

    await reorderCourseSections(biz.businessId, c1.id, [sec2.id, sec1.id]);
    await reorderCourseLessons(biz.businessId, c1.id, [
      { sectionId: sec1.id, lessonIds: [les2.id, les1.id] },
    ]);

    const curriculum = await getBusinessCourseWithCurriculum(biz.businessId, c1.id);
    expect(curriculum.sections.map((s) => s.id)).toEqual([sec2.id, sec1.id]);
    const reorderedSec1 = curriculum.sections.find((s) => s.id === sec1.id)!;
    expect(reorderedSec1.lessons.map((l) => l.id)).toEqual([les2.id, les1.id]);

    // Enrolled learner receives the Google Drive notes/resources in player payload
    const learner = await registerUser({
      name: "Drive Notes Learner",
      email: "drivenotes@student.in",
      password: "Password123",
      accountType: "LEARNER",
    });
    await enrollFreeCourse(learner.user.id, c1.id);
    const player = await getProtectedCoursePlayerData(learner.user.id, c1.id);
    const playerSec1 = player.sections.find((s) => s.id === sec1.id)!;
    const playerLes1 = playerSec1.lessons.find((l) => l.id === les1.id)!;
    expect(playerLes1.resources).toHaveLength(2);
    expect(playerLes1.resources[0].url).toContain("drive.google.com/file/d/");

    // Google Drive adapter supports Docs/Slides/Sheets shareable links cleanly
    const driveAdapter = new GoogleDriveVideoAdapter();
    const docEmbed = driveAdapter.generateEmbedConfig({
      rawUrl: "https://docs.google.com/document/d/1XyZ_987654321AbCdEfGhIjKlMnOpQrS/edit?usp=sharing",
    });
    expect(docEmbed.mode).toBe("IFRAME");
    expect(docEmbed.embedUrl).toBe(
      "https://docs.google.com/document/d/1XyZ_987654321AbCdEfGhIjKlMnOpQrS/preview"
    );
  });
});
