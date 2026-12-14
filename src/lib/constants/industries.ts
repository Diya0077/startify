export const INDUSTRY_IDS = [
  "SALON",
  "COACHING",
  "GYM",
  "CLINIC",
  "RESTAURANT",
  "FREELANCER",
  "LAWYER",
  "REAL_ESTATE",
  "PHOTOGRAPHY",
  "BOUTIQUE",
] as const;

export type IndustryId = (typeof INDUSTRY_IDS)[number];

export interface IndustryModuleConfig {
  id: IndustryId;
  name: string;
  shortDescription: string;
  imageUrl: string;
  isPrimaryDemo: boolean;
  terminology: {
    staffLabel: string;
    staffPlural: string;
    serviceLabel: string;
    servicePlural: string;
    bookingLabel: string;
    bookingPlural: string;
    customerLabel: string;
    customerPlural: string;
  };
  defaultCategories: string[];
  defaultThemeAccent: string;
  websiteTemplateId: string;
  defaultHeroHeadline: string;
  defaultHeroSubheadline: string;
  defaultServices: Array<{
    name: string;
    category: string;
    durationMinutes: number;
    priceMinor: number;
    description: string;
    image?: string;
  }>;
  dashboardWidgets: string[];
  workflowHints: string[];
}

export const INDUSTRIES: Record<IndustryId, IndustryModuleConfig> = {
  SALON: {
    id: "SALON",
    name: "Salons & Spas",
    shortDescription: "Stylist scheduling, beauty service menus, chair utilization & repeat client retention.",
    imageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: true,
    terminology: {
      staffLabel: "Stylist",
      staffPlural: "Stylists",
      serviceLabel: "Treatment",
      servicePlural: "Treatments & Services",
      bookingLabel: "Appointment",
      bookingPlural: "Appointments",
      customerLabel: "Client",
      customerPlural: "Clients",
    },
    defaultCategories: ["Hair Care", "Skin & Facial", "Bridal & Makeup", "Grooming", "Spa & Massage"],
    defaultThemeAccent: "#db2777",
    websiteTemplateId: "salon-luxe",
    defaultHeroHeadline: "Signature styling & serene self-care, tailored to you.",
    defaultHeroSubheadline: "Book haircuts, skin rituals, and bridal makeovers online with instant stylist confirmation.",
    defaultServices: [
      {
        name: "Signature Haircut & Blowout",
        category: "Hair Care",
        durationMinutes: 45,
        priceMinor: 99900,
        description: "Consultation, precision cut, nourishing wash, and volume blowout.",
      },
      {
        name: "Hydra Glow Facial",
        category: "Skin & Facial",
        durationMinutes: 60,
        priceMinor: 249900,
        description: "Deep pore cleansing, enzymatic exfoliation, and hydrating serum infusion.",
      },
      {
        name: "Keratin Smooth Ritual",
        category: "Hair Care",
        durationMinutes: 120,
        priceMinor: 499900,
        description: "Frizz-control protein infusion for glossy, manageable hair.",
      },
    ],
    dashboardWidgets: ["Stylist Utilization", "Rebooking Rate", "Popular Treatments", "Walk-in vs Online"],
    workflowHints: [
      "Assign stylists per treatment to prevent double-booked chairs.",
      "Send WhatsApp reminders 2 hours before appointment slots.",
      "Track client hair & formula notes in CRM customer profiles.",
    ],
  },
  COACHING: {
    id: "COACHING",
    name: "Coaching Institutes",
    shortDescription: "Courses, batches, student leads, demo bookings & fee invoicing.",
    imageUrl: "https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Mentor",
      staffPlural: "Mentors",
      serviceLabel: "Offline Program / Service",
      servicePlural: "Services & Programs",
      bookingLabel: "Session",
      bookingPlural: "Sessions",
      customerLabel: "Student",
      customerPlural: "Students",
    },
    defaultCategories: ["Foundation", "Test Prep", "1-on-1 Mentoring", "Workshops"],
    defaultThemeAccent: "#2563eb",
    websiteTemplateId: "coaching-academy",
    defaultHeroHeadline: "Structured mentorship designed for measurable outcomes.",
    defaultHeroSubheadline: "Explore batches, book counseling calls, and enroll seamlessly.",
    defaultServices: [
      {
        name: "1-on-1 Academic Counseling",
        category: "1-on-1 Mentoring",
        durationMinutes: 30,
        priceMinor: 49900,
        description: "Diagnostic assessment and personalized study roadmap.",
        image: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Full Stack Cohort Prep",
        category: "Foundation",
        durationMinutes: 90,
        priceMinor: 299900,
        description: "Live mentor-led bootcamp module covering projects, code reviews, and interviews.",
        image: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Mock Interview & Career Review",
        category: "Test Prep",
        durationMinutes: 60,
        priceMinor: 99900,
        description: "Timed technical & HR mock interview with detailed scorecard feedback.",
        image: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Batch Fill Rate", "Demo Conversions", "Fee Collection"],
    workflowHints: ["Convert website inquiry forms into counseling leads automatically."],
  },
  GYM: {
    id: "GYM",
    name: "Gyms & Fitness",
    shortDescription: "Trainers, memberships, personal training sessions & renewals.",
    imageUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Trainer",
      staffPlural: "Trainers",
      serviceLabel: "Program / Class",
      servicePlural: "Programs & Classes",
      bookingLabel: "Training Slot",
      bookingPlural: "Training Slots",
      customerLabel: "Member",
      customerPlural: "Members",
    },
    defaultCategories: ["Personal Training", "Group Classes", "Strength", "Yoga"],
    defaultThemeAccent: "#16a34a",
    websiteTemplateId: "fitness-studio",
    defaultHeroHeadline: "Train stronger with coaches who track every milestone.",
    defaultHeroSubheadline: "Book trial workouts, personal training, and transformation plans.",
    defaultServices: [
      {
        name: "Personal Training Assessment",
        category: "Personal Training",
        durationMinutes: 60,
        priceMinor: 120000,
        description: "Body composition review and customized strength session.",
        image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "12-Week Strength & Conditioning",
        category: "Strength",
        durationMinutes: 60,
        priceMinor: 499900,
        description: "Progressive hypertrophy and barbell coaching with weekly macro check-ins.",
        image: "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "HIIT & Athletic Conditioning Class",
        category: "Group Classes",
        durationMinutes: 45,
        priceMinor: 79900,
        description: "High-energy coach-led metabolic conditioning and mobility circuit.",
        image: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Recovery, Mobility & Yoga Flow",
        category: "Yoga",
        durationMinutes: 50,
        priceMinor: 69900,
        description: "Guided flexibility, joint decompression, and breathwork recovery session.",
        image: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Trainer Sessions", "Membership Renewals", "Trial Conversions"],
    workflowHints: ["Use recurring invoices for monthly gym memberships."],
  },
  CLINIC: {
    id: "CLINIC",
    name: "Clinics & Healthcare",
    shortDescription: "Doctor consultations, patient records, slot buffers & billing.",
    imageUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Practitioner",
      staffPlural: "Practitioners",
      serviceLabel: "Consultation",
      servicePlural: "Consultations",
      bookingLabel: "Appointment",
      bookingPlural: "Appointments",
      customerLabel: "Patient",
      customerPlural: "Patients",
    },
    defaultCategories: ["General Consultation", "Follow-up", "Diagnostics", "Therapy"],
    defaultThemeAccent: "#0d9488",
    websiteTemplateId: "modern-clinic",
    defaultHeroHeadline: "Compassionate care with effortless appointment scheduling.",
    defaultHeroSubheadline: "Reserve in-clinic or follow-up slots without phone queues.",
    defaultServices: [
      {
        name: "Initial Consultation",
        category: "General Consultation",
        durationMinutes: 30,
        priceMinor: 80000,
        description: "Comprehensive clinical consultation and care plan.",
        image: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Preventive Health Checkup",
        category: "Diagnostics",
        durationMinutes: 45,
        priceMinor: 199900,
        description: "Vitals screening, metabolic panel review, and physician wellness report.",
        image: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Follow-up & Recovery Review",
        category: "Follow-up",
        durationMinutes: 20,
        priceMinor: 50000,
        description: "Progress check-in, prescription adjustment, and recovery guidance.",
        image: "https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Today's Consultations", "Follow-up Reminders", "Pending Bills"],
    workflowHints: ["Configure buffer minutes between consultations for sanitization and notes."],
  },
  RESTAURANT: {
    id: "RESTAURANT",
    name: "Restaurants & Cafes",
    shortDescription: "Table reservations, catering inquiries, event bookings & GST billing.",
    imageUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Host / Chef",
      staffPlural: "Hosts & Chefs",
      serviceLabel: "Experience / Package",
      servicePlural: "Dining & Catering",
      bookingLabel: "Reservation",
      bookingPlural: "Reservations",
      customerLabel: "Guest",
      customerPlural: "Guests",
    },
    defaultCategories: ["Table Reservation", "Private Dining", "Catering"],
    defaultThemeAccent: "#ea580c",
    websiteTemplateId: "bistro-modern",
    defaultHeroHeadline: "Crafted flavors, warm hospitality, instant table booking.",
    defaultHeroSubheadline: "Reserve your table or inquire for curated private catering.",
    defaultServices: [
      {
        name: "Chef's Tasting Table",
        category: "Private Dining",
        durationMinutes: 90,
        priceMinor: 250000,
        description: "Multi-course curated dining reservation.",
        image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Weekend Brunch Table Reservation",
        category: "Table Reservation",
        durationMinutes: 75,
        priceMinor: 120000,
        description: "Priority patio or indoor seating with artisan beverages and mains.",
        image: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Private Event Catering Package",
        category: "Catering",
        durationMinutes: 180,
        priceMinor: 1500000,
        description: "Bespoke menu, live counters, and full hospitality crew for events.",
        image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Covers Booked", "Catering Leads", "Weekend Occupancy"],
    workflowHints: ["Capture catering leads directly from your microsite contact form."],
  },
  FREELANCER: {
    id: "FREELANCER",
    name: "Freelancers & Consultants",
    shortDescription: "Discovery calls, retainers, project CRM & GST invoices.",
    imageUrl: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Specialist",
      staffPlural: "Specialists",
      serviceLabel: "Service Package",
      servicePlural: "Service Packages",
      bookingLabel: "Call",
      bookingPlural: "Calls",
      customerLabel: "Client",
      customerPlural: "Clients",
    },
    defaultCategories: ["Discovery", "Strategy", "Retainer", "Audit"],
    defaultThemeAccent: "#4f46e5",
    websiteTemplateId: "consultant-pro",
    defaultHeroHeadline: "Independent expertise backed by streamlined delivery.",
    defaultHeroSubheadline: "Book discovery calls, review packages, and get started.",
    defaultServices: [
      {
        name: "Strategy Discovery Call",
        category: "Discovery",
        durationMinutes: 30,
        priceMinor: 0,
        description: "30-minute scope and fit evaluation call.",
        image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Product & UX Audit Sprint",
        category: "Audit",
        durationMinutes: 90,
        priceMinor: 750000,
        description: "Deep-dive UX, conversion funnel, and technical architecture audit.",
        image: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Monthly Fractional Retainer",
        category: "Retainer",
        durationMinutes: 120,
        priceMinor: 2500000,
        description: "Dedicated weekly execution, roadmap sprints, and priority Slack support.",
        image: "https://images.unsplash.com/photo-1553877522-43269d4ea984?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Pipeline Value", "Unpaid Invoices", "Booked Calls"],
    workflowHints: ["Move leads through Kanban stages and convert to billed clients in one click."],
  },
  LAWYER: {
    id: "LAWYER",
    name: "Lawyers & Legal Firms",
    shortDescription: "Client intake, legal consultations, case notes & retainer billing.",
    imageUrl: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Advocate",
      staffPlural: "Advocates",
      serviceLabel: "Legal Service",
      servicePlural: "Legal Services",
      bookingLabel: "Consultation",
      bookingPlural: "Consultations",
      customerLabel: "Client",
      customerPlural: "Clients",
    },
    defaultCategories: ["Consultation", "Contract Review", "Compliance", "Representation"],
    defaultThemeAccent: "#334155",
    websiteTemplateId: "legal-chambers",
    defaultHeroHeadline: "Clear counsel and confidential client intake.",
    defaultHeroSubheadline: "Schedule confidential legal consultations online.",
    defaultServices: [
      {
        name: "Legal Advisory Session",
        category: "Consultation",
        durationMinutes: 45,
        priceMinor: 300000,
        description: "Confidential legal review and strategy guidance.",
        image: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Commercial Contract Drafting & Review",
        category: "Contract Review",
        durationMinutes: 60,
        priceMinor: 550000,
        description: "MSA, SaaS agreement, NDA, and vendor contract redlining.",
        image: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Startup Compliance & Incorporation",
        category: "Compliance",
        durationMinutes: 60,
        priceMinor: 850000,
        description: "Founders agreement, cap table structuring, and regulatory filings.",
        image: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Upcoming Consultations", "Intake Leads", "Retainer Invoices"],
    workflowHints: ["Use customer notes to maintain structured consultation summaries."],
  },
  REAL_ESTATE: {
    id: "REAL_ESTATE",
    name: "Real Estate Agents",
    shortDescription: "Property viewing slots, buyer/seller CRM pipeline & commission invoices.",
    imageUrl: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Advisor",
      staffPlural: "Advisors",
      serviceLabel: "Viewing / Advisory",
      servicePlural: "Viewings & Advisory",
      bookingLabel: "Site Visit",
      bookingPlural: "Site Visits",
      customerLabel: "Prospect",
      customerPlural: "Prospects",
    },
    defaultCategories: ["Site Visit", "Buyer Advisory", "Seller Valuation"],
    defaultThemeAccent: "#0284c7",
    websiteTemplateId: "estate-showcase",
    defaultHeroHeadline: "Curated properties with guided site visits.",
    defaultHeroSubheadline: "Schedule private viewings and connect with an advisor.",
    defaultServices: [
      {
        name: "Guided Property Site Visit",
        category: "Site Visit",
        durationMinutes: 60,
        priceMinor: 0,
        description: "Scheduled walkthrough and neighborhood briefing.",
        image: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Buyer Investment Advisory",
        category: "Buyer Advisory",
        durationMinutes: 45,
        priceMinor: 150000,
        description: "ROI comparison, RERA legal due diligence, and home loan structuring.",
        image: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Seller Valuation & Listing Consultation",
        category: "Seller Valuation",
        durationMinutes: 45,
        priceMinor: 0,
        description: "Comparative market valuation and staging plan for top sale price.",
        image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Active Prospects", "Site Visits Today", "Pipeline Value"],
    workflowHints: ["Track follow-up dates on every property inquiry in the Leads Kanban."],
  },
  PHOTOGRAPHY: {
    id: "PHOTOGRAPHY",
    name: "Photography Studios",
    shortDescription: "Shoot bookings, studio packages, ImageKit galleries & milestone invoices.",
    imageUrl: "https://images.unsplash.com/photo-1554048612-b6a482bc67e5?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Photographer",
      staffPlural: "Photographers",
      serviceLabel: "Shoot Package",
      servicePlural: "Shoot Packages",
      bookingLabel: "Shoot",
      bookingPlural: "Shoots",
      customerLabel: "Client",
      customerPlural: "Clients",
    },
    defaultCategories: ["Portraits", "Weddings", "Commercial", "Studio Rental"],
    defaultThemeAccent: "#9333ea",
    websiteTemplateId: "studio-portfolio",
    defaultHeroHeadline: "Timeless imagery captured with studio precision.",
    defaultHeroSubheadline: "Browse curated packages, galleries, and reserve shoot dates.",
    defaultServices: [
      {
        name: "Editorial Portrait Session",
        category: "Portraits",
        durationMinutes: 90,
        priceMinor: 650000,
        description: "Studio lighting setup, 90-minute shoot, and 15 retouched finals.",
        image: "https://images.unsplash.com/photo-1554048612-b6a482bc67e5?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Brand & Product Campaign Shoot",
        category: "Commercial",
        durationMinutes: 180,
        priceMinor: 1450000,
        description: "Half-day commercial catalog & lifestyle photography with color grading.",
        image: "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Pre-Wedding & Event Coverage",
        category: "Weddings",
        durationMinutes: 240,
        priceMinor: 2500000,
        description: "Full storytelling coverage with online gallery delivery.",
        image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Upcoming Shoots", "Gallery Assets", "Package Revenue"],
    workflowHints: ["Upload portfolio previews to ImageKit and showcase them on your microsite."],
  },
  BOUTIQUE: {
    id: "BOUTIQUE",
    name: "Boutiques & Designers",
    shortDescription: "Bridal & custom fitting appointments, client measurements & GST billing.",
    imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80",
    isPrimaryDemo: false,
    terminology: {
      staffLabel: "Designer",
      staffPlural: "Designers",
      serviceLabel: "Styling / Fitting",
      servicePlural: "Collections & Fittings",
      bookingLabel: "Fitting",
      bookingPlural: "Fittings",
      customerLabel: "Patron",
      customerPlural: "Patrons",
    },
    defaultCategories: ["Custom Tailoring", "Bridal Trousseau", "Styling Consultation"],
    defaultThemeAccent: "#e11d48",
    websiteTemplateId: "atelier-boutique",
    defaultHeroHeadline: "Bespoke silhouettes crafted around your occasion.",
    defaultHeroSubheadline: "Book private studio fittings and explore seasonal collections.",
    defaultServices: [
      {
        name: "Bespoke Bridal Consultation",
        category: "Bridal Trousseau",
        durationMinutes: 60,
        priceMinor: 150000,
        description: "Fabric curation, sketching, and measurement session.",
        image: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Custom Tailoring & Fitting Session",
        category: "Custom Tailoring",
        durationMinutes: 45,
        priceMinor: 99900,
        description: "Precision garment fitting, silhouette tailoring, and finishing review.",
        image: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80",
      },
      {
        name: "Personal Wardrobe Styling",
        category: "Styling Consultation",
        durationMinutes: 75,
        priceMinor: 250000,
        description: "Occasion lookbook curation, color palette matching, and accessories.",
        image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80",
      },
    ],
    dashboardWidgets: ["Scheduled Fittings", "Custom Orders", "Collection Inquiries"],
    workflowHints: ["Store measurement and fabric notes inside each patron's CRM profile."],
  },
};

export function getIndustryConfig(industryId: string | undefined | null): IndustryModuleConfig {
  if (industryId && industryId in INDUSTRIES) {
    return INDUSTRIES[industryId as IndustryId];
  }
  return INDUSTRIES.SALON;
}

export function getServiceDisplayImage(
  industryId: string | undefined | null,
  customImage?: string
): string {
  if (customImage && customImage.trim().length > 0) {
    return customImage;
  }
  return getIndustryConfig(industryId).imageUrl;
}
