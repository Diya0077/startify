export interface WebsiteTemplatePreset {
  id: string;
  name: string;
  category: string;
  tagline: string;
  thumbnailUrl: string;
  primaryColor: string;
  mode: "light" | "dark";
  fontStyle: "modern" | "editorial" | "minimal";
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaText: string;
  heroImageUrl: string;
  aboutTitle: string;
  aboutBody: string;
  navbarLinks: Array<{ id: string; label: string; href: string }>;
  ctaLabel: string;
  testimonials: Array<{ author: string; role?: string; quote: string; rating: number }>;
  faqs: Array<{ question: string; answer: string }>;
}

export const WEBSITE_TEMPLATES: WebsiteTemplatePreset[] = [
  {
    id: "coaching-academy",
    name: "Academy & Courses (Udemy Style)",
    category: "Coaching & Education",
    tagline: "High-converting course showcase with syllabus, instructor credibility & subscription cohorts.",
    thumbnailUrl: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#2563eb",
    mode: "light",
    fontStyle: "modern",
    heroHeadline: "Master high-income skills with live cohort mentorship.",
    heroSubheadline:
      "Structured curriculum, real-world capstones, and flexible monthly or one-time enrollment designed for measurable outcomes.",
    heroCtaText: "Explore Courses",
    heroImageUrl: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Built for Practical Mastery",
    aboutBody:
      "Every program combines structured video modules, live doubt-clearing sessions, and direct mentor feedback so learners ship portfolio-grade results faster.",
    navbarLinks: [
      { id: "nav-courses", label: "Courses", href: "#services" },
      { id: "nav-about", label: "About", href: "#about" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-faqs", label: "FAQs", href: "#faqs" },
      { id: "nav-contact", label: "Enroll", href: "#contact" },
    ],
    ctaLabel: "Book Free Demo",
    testimonials: [
      {
        author: "Aarav Mehta",
        role: "Cohort Alumni",
        quote: "The structured weekly modules and direct mentor review helped me land an offer in 8 weeks.",
        rating: 5,
      },
      {
        author: "Priya Nair",
        role: "Product Analyst",
        quote: "Clear lessons, practical templates, and super responsive guidance throughout.",
        rating: 5,
      },
      {
        author: "Rohan Verma",
        role: "Founder",
        quote: "Worth every rupee. Flexible monthly access made it effortless to learn while working.",
        rating: 5,
      },
    ],
    faqs: [
      {
        question: "Can I choose between one-time access and a monthly subscription?",
        answer: "Yes! Select your preferred plan directly on any program detail page before submitting enrollment.",
      },
      {
        question: "Do programs include live mentor support?",
        answer: "Yes, every cohort includes weekly live Q&A sessions and personalized feedback.",
      },
    ],
  },
  {
    id: "fitness-studio",
    name: "Fitness Studio & Transformation",
    category: "Gyms & Personal Training",
    tagline: "Bold athletic showcase for gym memberships, personal training programs & trial bookings.",
    thumbnailUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#0ea5e9",
    mode: "dark",
    fontStyle: "modern",
    heroHeadline: "Train stronger with coaches who track every milestone.",
    heroSubheadline:
      "Book trial workouts, guided strength batches, or recurring monthly transformation coaching in minutes.",
    heroCtaText: "Book Trial Pass",
    heroImageUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Science-Backed Conditioning",
    aboutBody:
      "Our certified coaches build progressive training blocks, nutrition targets, and weekly form check-ins tailored to your schedule and goals.",
    navbarLinks: [
      { id: "nav-programs", label: "Programs", href: "#services" },
      { id: "nav-about", label: "Philosophy", href: "#about" },
      { id: "nav-reviews", label: "Transformations", href: "#reviews" },
      { id: "nav-contact", label: "Join Now", href: "#contact" },
    ],
    ctaLabel: "Claim Trial",
    testimonials: [
      {
        author: "Kabir Singh",
        role: "Monthly Member",
        quote: "Lost 9kg in 4 months without crash diets. The coaches hold you accountable every single week.",
        rating: 5,
      },
      {
        author: "Sneha Roy",
        role: "Strength Athlete",
        quote: "Clean equipment, zero overcrowding, and programming that actually adapts to your recovery.",
        rating: 5,
      },
      {
        author: "Vikram Das",
        role: "Entrepreneur",
        quote: "6 AM batches fit seamlessly into my workday. Best studio atmosphere in town.",
        rating: 5,
      },
    ],
    faqs: [
      {
        question: "Can I pause or switch my monthly membership?",
        answer: "Yes, monthly and quarterly coaching memberships can be adjusted with our front desk anytime.",
      },
      {
        question: "Is an assessment required before joining group classes?",
        answer: "We recommend a quick 45-minute mobility & strength baseline so coaches place you in the right track.",
      },
    ],
  },
  {
    id: "salon-luxe",
    name: "Salon & Wellness Luxe",
    category: "Salons, Spas & Beauty",
    tagline: "Refined editorial aesthetic with treatment menus, stylist showcases & instant appointments.",
    thumbnailUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#db2777",
    mode: "light",
    fontStyle: "editorial",
    heroHeadline: "Signature styling & serene self-care, tailored to you.",
    heroSubheadline:
      "Reserve precision haircuts, bridal artistry, and restorative skin rituals with instant confirmation.",
    heroCtaText: "Book Appointment",
    heroImageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Crafted Around Calm & Precision",
    aboutBody:
      "From botanical hair therapies to bespoke bridal consultations, every session begins with an unhurried diagnosis by senior stylists.",
    navbarLinks: [
      { id: "nav-services", label: "Treatments", href: "#services" },
      { id: "nav-gallery", label: "Lookbook", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Visit Us", href: "#contact" },
    ],
    ctaLabel: "Reserve Chair",
    testimonials: [
      {
        author: "Ananya Kapoor",
        role: "Bridal Client",
        quote: "My bridal glow ritual and hair trial were effortless and lasted cleanly past midnight.",
        rating: 5,
      },
      {
        author: "Meera Joshi",
        role: "VIP Care Member",
        quote: "Switched to their monthly hair spa plan — healthiest my hair has ever felt.",
        rating: 5,
      },
      {
        author: "Devika Sen",
        role: "Creative Director",
        quote: "Always punctual, spotless hygiene, and stylists who truly listen.",
        rating: 5,
      },
    ],
    faqs: [
      {
        question: "How early should I reserve bridal packages?",
        answer: "We recommend booking bridal consultations 4–8 weeks prior to your event date.",
      },
      {
        question: "Do you offer monthly grooming memberships?",
        answer: "Yes, select any treatment card to view both single-visit and monthly club pricing.",
      },
    ],
  },
  {
    id: "modern-clinic",
    name: "Medical Clinic & Care",
    category: "Clinics & Healthcare",
    tagline: "High-trust patient portal with specialist consultations, care plans & clinic directions.",
    thumbnailUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#0284c7",
    mode: "light",
    fontStyle: "minimal",
    heroHeadline: "Compassionate clinical care with zero waiting room friction.",
    heroSubheadline:
      "Schedule specialist consultations, preventive checkups, and ongoing wellness plans online.",
    heroCtaText: "Book Consultation",
    heroImageUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Patient-First Diagnostics & Continuity",
    aboutBody:
      "Our board-certified clinicians combine modern diagnostics with clear follow-up plans and transparent fee schedules.",
    navbarLinks: [
      { id: "nav-services", label: "Care Plans", href: "#services" },
      { id: "nav-about", label: "Our Clinic", href: "#about" },
      { id: "nav-faqs", label: "Patient FAQs", href: "#faqs" },
      { id: "nav-contact", label: "Appointments", href: "#contact" },
    ],
    ctaLabel: "Schedule Visit",
    testimonials: [
      {
        author: "Suresh Iyer",
        role: "Patient",
        quote: "Zero waiting time, thorough explanations, and digital follow-up notes right away.",
        rating: 5,
      },
      {
        author: "Neha Kulkarni",
        role: "Wellness Plan",
        quote: "Having quarterly checkups scheduled proactively keeps our whole family covered.",
        rating: 5,
      },
      {
        author: "Dr. R. Chatterjee",
        role: "Referring Specialist",
        quote: "Exceptionally organized clinic experience with timely diagnostic coordination.",
        rating: 5,
      },
    ],
    faqs: [
      {
        question: "Are video follow-up consultations included?",
        answer: "Yes, most care packages include an online follow-up review within 7 days.",
      },
      {
        question: "How do I find parking and clinic directions?",
        answer: "Use the embedded map in the Contact section below for turn-by-turn directions.",
      },
    ],
  },
  {
    id: "consultant-pro",
    name: "Agency & Consultant Pro",
    category: "Agencies, Law & Real Estate",
    tagline: "Sharp dark-mode SaaS aesthetic for retainers, advisory sprints & discovery calls.",
    thumbnailUrl: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#4f46e5",
    mode: "dark",
    fontStyle: "minimal",
    heroHeadline: "High-leverage advisory sprints & transparent monthly retainers.",
    heroSubheadline:
      "Pick a fixed-scope audit or ongoing monthly partnership with clear deliverables and direct Slack/WhatsApp access.",
    heroCtaText: "Book Discovery Call",
    heroImageUrl: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Built for Measurable ROI",
    aboutBody:
      "Skip bloated agency retainers. Choose clear productized engagements or monthly growth pods backed by weekly sprint reporting.",
    navbarLinks: [
      { id: "nav-services", label: "Packages", href: "#services" },
      { id: "nav-about", label: "Approach", href: "#about" },
      { id: "nav-reviews", label: "Case Studies", href: "#reviews" },
      { id: "nav-contact", label: "Contact", href: "#contact" },
    ],
    ctaLabel: "Book Strategy Call",
    testimonials: [
      {
        author: "Siddharth Rao",
        role: "CEO, FinStack",
        quote: "Their 2-week architecture sprint cut our onboarding drop-off by 38%.",
        rating: 5,
      },
      {
        author: "Tanya Malhotra",
        role: "Head of Growth",
        quote: "Transparent retainer pricing and weekly shipping velocity we could actually trust.",
        rating: 5,
      },
      {
        author: "Arjun Bose",
        role: "Managing Partner",
        quote: "Clean client experience from discovery inquiry right through GST invoicing.",
        rating: 5,
      },
    ],
    faqs: [
      {
        question: "Do you offer both one-off audits and ongoing monthly retainers?",
        answer: "Yes — click any package card to compare one-time sprint pricing and recurring monthly retainers.",
      },
      {
        question: "How quickly can a sprint kick off?",
        answer: "Most engagements begin within 3 business days after your discovery call.",
      },
    ],
  },
];
