export const PLAN_IDS = ["FREE", "STARTER", "GROWTH", "SCALE", "ENTERPRISE"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type BillingInterval = "MONTHLY" | "YEARLY";

export interface PlanEntitlements {
  maxWorkspaces: number | null;
  maxWebsites: number | null;
  maxCustomers: number | null;
  maxBookings: number | null;
  maxInvoices: number | null;
  maxCourses: number | null;
  maxTeamMembers: number | null;
  maxMediaAssets: number | null;
  aiRequestsPerMonth: number | null;
  platformBranding: boolean;
  customDomain: boolean;
  maxCustomDomains: number | null;
  customHtmlEnabled: boolean;
  aiEnabled: boolean;
  industryModuleLimit: number | null;
  advancedCrm: boolean;
  whatsappAutomation: boolean;
  marketingHub: boolean;
  reportsEnabled: boolean;
  apiAccess: boolean;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyPriceMinor: number | null; // INR paise; null = custom
  yearlyPriceMinor: number | null;
  currency: "INR";
  popular?: boolean;
  features: string[];
  entitlements: PlanEntitlements;
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  FREE: {
    id: "FREE",
    name: "Free",
    tagline: "Start digital operations with zero upfront cost.",
    monthlyPriceMinor: 0,
    yearlyPriceMinor: 0,
    currency: "INR",
    features: [
      "1 workspace & 1 website",
      "Up to 10 customers, 10 bookings & 10 invoices",
      "Core CRM & booking calendar",
      "Startify platform branding",
    ],
    entitlements: {
      maxWorkspaces: 1,
      maxWebsites: 1,
      maxCustomers: 10,
      maxBookings: 10,
      maxInvoices: 10,
      maxCourses: 3,
      maxTeamMembers: 1,
      maxMediaAssets: 15,
      aiRequestsPerMonth: 0,
      platformBranding: true,
      customDomain: true,
      maxCustomDomains: 1,
      customHtmlEnabled: false,
      aiEnabled: false,
      industryModuleLimit: 0,
      advancedCrm: false,
      whatsappAutomation: false,
      marketingHub: false,
      reportsEnabled: false,
      apiAccess: false,
    },
  },
  STARTER: {
    id: "STARTER",
    name: "Starter",
    tagline: "Unlimited operations for solo owners & small shops.",
    monthlyPriceMinor: 99900,
    yearlyPriceMinor: 999000,
    currency: "INR",
    features: [
      "Unlimited customers, bookings & invoices",
      "Custom domain capability",
      "Custom HTML pages & HTML import/export",
      "Basic CRM & analytics",
      "1 industry module included",
    ],
    entitlements: {
      maxWorkspaces: 1,
      maxWebsites: 1,
      maxCustomers: null,
      maxBookings: null,
      maxInvoices: null,
      maxCourses: 50,
      maxTeamMembers: 3,
      maxMediaAssets: 100,
      aiRequestsPerMonth: 0,
      platformBranding: false,
      customDomain: true,
      maxCustomDomains: 3,
      customHtmlEnabled: true,
      aiEnabled: false,
      industryModuleLimit: 1,
      advancedCrm: false,
      whatsappAutomation: false,
      marketingHub: false,
      reportsEnabled: true,
      apiAccess: false,
    },
  },
  GROWTH: {
    id: "GROWTH",
    name: "Growth",
    tagline: "AI assistant, team collaboration & marketing hub.",
    monthlyPriceMinor: 249900,
    yearlyPriceMinor: 2499000,
    currency: "INR",
    popular: true,
    features: [
      "Everything in Starter",
      "Advanced CRM Kanban pipeline",
      "Gemini AI Assistant & Growth Hub",
      "Team members & role permissions",
      "WhatsApp workflow & detailed reports",
    ],
    entitlements: {
      maxWorkspaces: 3,
      maxWebsites: 3,
      maxCustomers: null,
      maxBookings: null,
      maxInvoices: null,
      maxCourses: null,
      maxTeamMembers: 15,
      maxMediaAssets: 500,
      aiRequestsPerMonth: 150,
      platformBranding: false,
      customDomain: true,
      maxCustomDomains: 10,
      customHtmlEnabled: true,
      aiEnabled: true,
      industryModuleLimit: 3,
      advancedCrm: true,
      whatsappAutomation: true,
      marketingHub: true,
      reportsEnabled: true,
      apiAccess: false,
    },
  },
  SCALE: {
    id: "SCALE",
    name: "Scale",
    tagline: "Multi-branch operations, API access & custom branding.",
    monthlyPriceMinor: 599900,
    yearlyPriceMinor: 5999000,
    currency: "INR",
    features: [
      "Multiple branches & websites",
      "Unlimited team members",
      "500 AI generations / month",
      "API access & advanced automation",
      "Custom branding",
    ],
    entitlements: {
      maxWorkspaces: 10,
      maxWebsites: 10,
      maxCustomers: null,
      maxBookings: null,
      maxInvoices: null,
      maxCourses: null,
      maxTeamMembers: null,
      maxMediaAssets: 2500,
      aiRequestsPerMonth: 500,
      platformBranding: false,
      customDomain: true,
      maxCustomDomains: 10,
      customHtmlEnabled: true,
      aiEnabled: true,
      industryModuleLimit: null,
      advancedCrm: true,
      whatsappAutomation: true,
      marketingHub: true,
      reportsEnabled: true,
      apiAccess: true,
    },
  },
  ENTERPRISE: {
    id: "ENTERPRISE",
    name: "Enterprise",
    tagline: "Custom limits, SLA & dedicated onboarding.",
    monthlyPriceMinor: null,
    yearlyPriceMinor: null,
    currency: "INR",
    features: [
      "Configurable limits & custom entitlements",
      "Dedicated onboarding & SLA",
      "Unlimited workspaces, websites & AI",
      "Custom integrations",
    ],
    entitlements: {
      maxWorkspaces: null,
      maxWebsites: null,
      maxCustomers: null,
      maxBookings: null,
      maxInvoices: null,
      maxCourses: null,
      maxTeamMembers: null,
      maxMediaAssets: null,
      aiRequestsPerMonth: null,
      platformBranding: false,
      customDomain: true,
      maxCustomDomains: 10,
      customHtmlEnabled: true,
      aiEnabled: true,
      industryModuleLimit: null,
      advancedCrm: true,
      whatsappAutomation: true,
      marketingHub: true,
      reportsEnabled: true,
      apiAccess: true,
    },
  },
};

export function getPlanDefinition(planId: string | undefined | null): PlanDefinition {
  if (planId && planId in PLANS) {
    return PLANS[planId as PlanId];
  }
  return PLANS.FREE;
}
