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
      serviceLabel: "Course / Batch",
      servicePlural: "Courses & Batches",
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
