export interface TemplatePricingPlan {
  name: string;
  price: string;
  description: string;
  features: string[];
  ctaText: string;
  highlighted?: boolean;
}

export interface TemplateSampleCourse {
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  thumbnailUrl: string;
  instructorName: string;
  priceMinor: number;
  discountedPriceMinor?: number;
  durationText: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  sections: Array<{
    title: string;
    lessons: Array<{
      title: string;
      description: string;
      durationMinutes: number;
      isFreePreview?: boolean;
      videoUrl?: string;
    }>;
  }>;
}

export interface WebsiteTemplatePreset {
  id: string;
  name: string;
  category: string;
  industryId: string;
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
  footerLinks: Array<{ id: string; label: string; href: string }>;
  footerSocials: Array<{ id: string; platform: "youtube" | "instagram" | "facebook" | "x" | "snapchat"; url: string }>;
  ctaLabel: string;
  gallery: Array<{ url: string; caption: string }>;
  pricingPlans: TemplatePricingPlan[];
  testimonials: Array<{ author: string; role?: string; quote: string; rating: number }>;
  faqs: Array<{ question: string; answer: string }>;
  sampleCourses?: TemplateSampleCourse[];
}

export const WEBSITE_TEMPLATES: WebsiteTemplatePreset[] = [
  {
    id: "coaching-academy",
    name: "Academy & Courses (Udemy Style)",
    category: "Coaching & Education",
    industryId: "COACHING",
    tagline: "Udemy-style course marketplace with syllabus, instructors, student results & online enrollment.",
    thumbnailUrl: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#2563eb",
    mode: "light",
    fontStyle: "modern",
    heroHeadline: "Master high-income tech & career skills with live mentorship.",
    heroSubheadline:
      "Structured video lessons, weekly doubt-clearing cohorts, hands-on capstones, and lifetime course access.",
    heroCtaText: "Browse Courses",
    heroImageUrl: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Built for Practical Career Outcomes",
    aboutBody:
      "Our academy blends self-paced HD video modules with live mentor reviews, real portfolio projects, and structured career guidance.",
    navbarLinks: [
      { id: "nav-courses", label: "Courses", href: "/courses" },
      { id: "nav-about", label: "About", href: "/about" },
      { id: "nav-gallery", label: "Gallery", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Contact", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "About", href: "/about" },
      { id: "f-courses", label: "Courses", href: "/courses" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-yt", platform: "youtube", url: "https://youtube.com/@academy" },
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com/academy" },
      { id: "fs-x", platform: "x", url: "https://x.com/academy" },
    ],
    ctaLabel: "Enroll Now",
    gallery: [
      { url: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80", caption: "Live Interactive Cohort Workshop" },
      { url: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=900&q=80", caption: "1-on-1 Code Review & Mentorship" },
      { url: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=900&q=80", caption: "Capstone Demo Day" },
    ],
    pricingPlans: [
      {
        name: "Self-Paced Track",
        price: "₹2,499",
        description: "Full HD recorded curriculum with downloadable notes",
        features: ["All video lessons", "Downloadable PDFs & templates", "Completion certificate"],
        ctaText: "Start Learning",
      },
      {
        name: "Live Cohort Pro",
        price: "₹6,999",
        description: "Weekly live mentor classes + portfolio reviews",
        features: ["Everything in Self-Paced", "Weekly live Q&A", "1-on-1 project feedback", "Placement prep"],
        ctaText: "Join Cohort",
        highlighted: true,
      },
      {
        name: "All-Access Pass",
        price: "₹12,999",
        description: "Access every current & upcoming course for 1 year",
        features: ["Unlimited courses", "Priority Discord community", "Mock interviews"],
        ctaText: "Get All-Access",
      },
    ],
    testimonials: [
      { author: "Aarav Mehta", role: "Cohort Alumni", quote: "Landed a full-stack developer role in 8 weeks thanks to the hands-on capstones.", rating: 5 },
      { author: "Priya Nair", role: "Data Analyst", quote: "Clear explanations, downloadable cheat sheets, and awesome mentor feedback.", rating: 5 },
      { author: "Rohan Verma", role: "Engineering Student", quote: "The curriculum structure feels just like the best global learning platforms.", rating: 5 },
    ],
    faqs: [
      { question: "How long do I keep access to purchased courses?", answer: "Every enrolled course stays in your centralized Startify Learner Dashboard for continuous access." },
      { question: "Can I preview lessons before enrolling?", answer: "Yes, every course includes free preview lessons you can watch right away." },
    ],
    sampleCourses: [
      {
        title: "Full-Stack TypeScript & Next.js Mastery",
        slug: "full-stack-nextjs-mastery",
        subtitle: "Build production SaaS apps with React 19, Next.js, MongoDB & Razorpay.",
        description: "Go from fundamentals to deploying scalable multi-tenant SaaS products with authentication, database modeling, and payment integrations.",
        thumbnailUrl: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1000&q=80",
        instructorName: "Akash Halder",
        priceMinor: 499900,
        discountedPriceMinor: 299900,
        durationText: "24 hours",
        level: "Intermediate",
        sections: [
          {
            title: "Module 1: Architecture & Foundations",
            lessons: [
              { title: "Course Roadmap & Project Setup", description: "Overview of the full-stack architecture and local environment.", durationMinutes: 14, isFreePreview: true, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
              { title: "Routing, Server Components & Data Flow", description: "How Next.js App Router handles server and client boundaries.", durationMinutes: 28, isFreePreview: false, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
            ],
          },
          {
            title: "Module 2: Database, Auth & Payments",
            lessons: [
              { title: "Multi-Tenant Schema Design", description: "Designing strict tenant isolation and indexes in MongoDB.", durationMinutes: 35, isFreePreview: false, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
              { title: "Razorpay Checkout & Webhook Verification", description: "End-to-end payment verification and idempotent enrollment.", durationMinutes: 32, isFreePreview: false, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
            ],
          },
        ],
      },
      {
        title: "Python & Applied Machine Learning Bootcamp",
        slug: "python-machine-learning-bootcamp",
        subtitle: "Master NumPy, Pandas, Scikit-Learn & real-world ML deployment.",
        description: "Learn data cleaning, feature engineering, predictive modeling, and building interactive AI APIs with Python.",
        thumbnailUrl: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1000&q=80",
        instructorName: "Dr. Meera Iyer",
        priceMinor: 399900,
        discountedPriceMinor: 199900,
        durationText: "18 hours",
        level: "Beginner",
        sections: [
          {
            title: "Module 1: Python Data Essentials",
            lessons: [
              { title: "Python Notebooks & NumPy Arrays", description: "Fast vectorized computation for data science.", durationMinutes: 20, isFreePreview: true, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
              { title: "Data Wrangling with Pandas", description: "Cleaning, grouping, and visualizing real datasets.", durationMinutes: 30, isFreePreview: false, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
            ],
          },
        ],
      },
      {
        title: "Career Launchpad: DSA & System Design Starter",
        slug: "dsa-system-design-starter",
        subtitle: "Free foundational prep for coding interviews and scalable backend design.",
        description: "Practice core data structures, complexity analysis, and foundational distributed system patterns.",
        thumbnailUrl: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80",
        instructorName: "Vikram Sen",
        priceMinor: 0,
        durationText: "8 hours",
        level: "Beginner",
        sections: [
          {
            title: "Module 1: Interview Problem Solving",
            lessons: [
              { title: "Time & Space Complexity Masterclass", description: "Analyze algorithms quickly in live coding rounds.", durationMinutes: 22, isFreePreview: true, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
              { title: "Sliding Window & Two Pointers", description: "Solve array and string interview classics cleanly.", durationMinutes: 26, isFreePreview: true, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "fitness-studio",
    name: "Fitness Studio & Transformation",
    category: "Gyms & Personal Training",
    industryId: "GYM",
    tagline: "Athletic dark-mode gym storefront for memberships, strength batches & coaching.",
    thumbnailUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#0ea5e9",
    mode: "dark",
    fontStyle: "modern",
    heroHeadline: "Train stronger with coaches who track every milestone.",
    heroSubheadline: "Book trial workouts, guided strength batches, or recurring monthly transformation coaching in minutes.",
    heroCtaText: "Book Trial Pass",
    heroImageUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Science-Backed Conditioning",
    aboutBody: "Our certified coaches build progressive training blocks, nutrition targets, and weekly form check-ins tailored to your schedule.",
    navbarLinks: [
      { id: "nav-about", label: "About", href: "/about" },
      { id: "nav-programs", label: "Programs", href: "#services" },
      { id: "nav-gallery", label: "Gallery", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Join Now", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "About", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com" },
      { id: "fs-yt", platform: "youtube", url: "https://youtube.com" },
    ],
    ctaLabel: "Claim Trial",
    gallery: [
      { url: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80", caption: "Olympic Lifting Zone" },
      { url: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=900&q=80", caption: "1-on-1 Personal Coaching" },
      { url: "https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=900&q=80", caption: "Functional Turf Area" },
    ],
    pricingPlans: [
      { name: "Open Gym", price: "₹1,999/mo", description: "Full floor & cardio access", features: ["6 AM – 10 PM access", "Locker & shower", "Monthly InBody scan"], ctaText: "Join Open Gym" },
      { name: "Strength Cohort", price: "₹3,999/mo", description: "Coach-led small group training", features: ["4 coached sessions/wk", "Custom macro plan", "Form video review"], ctaText: "Start Coaching", highlighted: true },
      { name: "1-on-1 Elite", price: "₹8,999/mo", description: "Dedicated personal trainer", features: ["12 private sessions/mo", "Weekly check-ins", "Recovery programming"], ctaText: "Book Assessment" },
    ],
    testimonials: [
      { author: "Kabir Singh", role: "Monthly Member", quote: "Lost 9kg in 4 months without crash diets. Unmatched accountability.", rating: 5 },
      { author: "Sneha Roy", role: "Strength Athlete", quote: "Spotless equipment and programming that adapts to my recovery.", rating: 5 },
      { author: "Vikram Das", role: "Founder", quote: "6 AM batches fit right into my workday. Best studio atmosphere.", rating: 5 },
    ],
    faqs: [
      { question: "Can I pause my monthly membership?", answer: "Yes, monthly memberships can be paused anytime with 48 hours notice." },
      { question: "Is a fitness baseline assessment included?", answer: "Yes, every new member starts with a 45-minute mobility & strength assessment." },
    ],
  },
  {
    id: "salon-luxe",
    name: "Salon & Wellness Luxe",
    category: "Salons, Spas & Beauty",
    industryId: "SALON",
    tagline: "Editorial beauty showcase with treatment menus, lookbook & instant appointments.",
    thumbnailUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#db2777",
    mode: "light",
    fontStyle: "editorial",
    heroHeadline: "Signature styling & serene self-care, tailored to you.",
    heroSubheadline: "Reserve precision haircuts, bridal artistry, and restorative skin rituals with instant confirmation.",
    heroCtaText: "Book Appointment",
    heroImageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Crafted Around Calm & Precision",
    aboutBody: "From botanical hair therapies to bespoke bridal consultations, every session begins with a tailored diagnosis by senior stylists.",
    navbarLinks: [
      { id: "nav-about", label: "About", href: "/about" },
      { id: "nav-services", label: "Treatments", href: "#services" },
      { id: "nav-gallery", label: "Lookbook", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Visit Us", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "About", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com" },
      { id: "fs-fb", platform: "facebook", url: "https://facebook.com" },
    ],
    ctaLabel: "Reserve Chair",
    gallery: [
      { url: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80", caption: "Editorial Hair Styling" },
      { url: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80", caption: "Botanical Skin Rituals" },
      { url: "https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=900&q=80", caption: "Serene Studio Lounge" },
    ],
    pricingPlans: [
      { name: "Signature Cut & Blowout", price: "₹1,299", description: "Consultation, wash & styling", features: ["Senior stylist", "Scalp massage", "Heat-protectant finish"], ctaText: "Book Visit" },
      { name: "Monthly Glow Club", price: "₹3,499/mo", description: "Two facial & hair spa rituals/mo", features: ["2x Keratin spa", "1x Hydra facial", "15% off retail"], ctaText: "Join Club", highlighted: true },
      { name: "Bridal Couture", price: "₹18,999", description: "Complete bridal trial & event glam", features: ["Pre-bridal trial", "HD airbrush makeup", "Draping included"], ctaText: "Consult Bridal" },
    ],
    testimonials: [
      { author: "Ananya Kapoor", role: "Bridal Client", quote: "My bridal glow ritual and hair trial were effortless and lasted past midnight.", rating: 5 },
      { author: "Meera Joshi", role: "VIP Member", quote: "Switched to their monthly hair spa plan — healthiest my hair has ever felt.", rating: 5 },
      { author: "Devika Sen", role: "Creative Director", quote: "Spotless hygiene and stylists who truly listen.", rating: 5 },
    ],
    faqs: [
      { question: "How early should I reserve bridal packages?", answer: "We recommend booking bridal consultations 4–8 weeks before your event." },
      { question: "Do you offer monthly memberships?", answer: "Yes, join our Monthly Glow Club for recurring grooming savings." },
    ],
  },
  {
    id: "modern-clinic",
    name: "Medical Clinic & Care",
    category: "Clinics & Healthcare",
    industryId: "CLINIC",
    tagline: "High-trust patient portal with specialist consultations, care plans & clinic directions.",
    thumbnailUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#0284c7",
    mode: "light",
    fontStyle: "minimal",
    heroHeadline: "Compassionate clinical care with zero waiting room friction.",
    heroSubheadline: "Schedule specialist consultations, preventive checkups, and ongoing wellness plans online.",
    heroCtaText: "Book Consultation",
    heroImageUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Patient-First Diagnostics & Continuity",
    aboutBody: "Our board-certified clinicians combine modern diagnostics with clear follow-up plans and transparent fee schedules.",
    navbarLinks: [
      { id: "nav-about", label: "About", href: "/about" },
      { id: "nav-services", label: "Care Plans", href: "#services" },
      { id: "nav-gallery", label: "Facility", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Appointments", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "About", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-yt", platform: "youtube", url: "https://youtube.com" },
      { id: "fs-fb", platform: "facebook", url: "https://facebook.com" },
    ],
    ctaLabel: "Schedule Visit",
    gallery: [
      { url: "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=900&q=80", caption: "Modern Consultation Suite" },
      { url: "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=900&q=80", caption: "In-House Diagnostic Lab" },
      { url: "https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?auto=format&fit=crop&w=900&q=80", caption: "Patient Care Lounge" },
    ],
    pricingPlans: [
      { name: "Specialist Visit", price: "₹800", description: "30-min in-clinic or video consult", features: ["Digital prescription", "7-day follow-up chat", "Lab review"], ctaText: "Book Visit" },
      { name: "Annual Family Wellness", price: "₹4,999/yr", description: "Preventive screening & priority care", features: ["Full blood panel", "4 specialist visits", "Dedicated care desk"], ctaText: "Enroll Family", highlighted: true },
    ],
    testimonials: [
      { author: "Suresh Iyer", role: "Patient", quote: "Zero waiting time, thorough explanations, and digital follow-up notes.", rating: 5 },
      { author: "Neha Kulkarni", role: "Wellness Plan", quote: "Quarterly checkups scheduled proactively keep our family covered.", rating: 5 },
      { author: "Dr. R. Chatterjee", role: "Referring MD", quote: "Exceptionally organized clinic experience with timely coordination.", rating: 5 },
    ],
    faqs: [
      { question: "Are video follow-up consultations included?", answer: "Yes, care packages include an online follow-up review within 7 days." },
      { question: "Where can I find parking and directions?", answer: "Use the embedded map in the Contact section below for turn-by-turn directions." },
    ],
  },
  {
    id: "bistro-dining",
    name: "Artisan Bistro & Restaurant",
    category: "Restaurants & Cafes",
    industryId: "RESTAURANT",
    tagline: "Warm culinary storefront with chef menus, gallery, table reservations & catering.",
    thumbnailUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#d97706",
    mode: "dark",
    fontStyle: "editorial",
    heroHeadline: "Wood-fired seasonal plates crafted fresh every evening.",
    heroSubheadline: "Reserve your table, explore chef tasting menus, or book private dining & event catering.",
    heroCtaText: "Reserve Table",
    heroImageUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "From Local Farms to Your Table",
    aboutBody: "Our kitchen pairs heritage spices and slow-fermented sourdough with locally sourced produce every single day.",
    navbarLinks: [
      { id: "nav-about", label: "Our Story", href: "/about" },
      { id: "nav-menu", label: "Menu", href: "#services" },
      { id: "nav-gallery", label: "Gallery", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Reserve", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "Our Story", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com" },
      { id: "fs-fb", platform: "facebook", url: "https://facebook.com" },
      { id: "fs-sc", platform: "snapchat", url: "https://snapchat.com" },
    ],
    ctaLabel: "Book Table",
    gallery: [
      { url: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80", caption: "Signature Tasting Platter" },
      { url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80", caption: "Candlelit Dining Room" },
      { url: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=900&q=80", caption: "Craft Mocktails & Beverages" },
    ],
    pricingPlans: [
      { name: "Chef's 4-Course Tasting", price: "₹1,499", description: "Per guest seasonal pairing", features: ["Appetizer & soup", "Wood-fired main", "Artisan dessert"], ctaText: "Reserve Tasting" },
      { name: "Private Group Dining", price: "₹12,999", description: "Up to 12 guests curated banquet", features: ["Dedicated server", "Custom printed menus", "Cake & decor coordination"], ctaText: "Inquire Event", highlighted: true },
    ],
    testimonials: [
      { author: "Riya Deshmukh", role: "Food Critic", quote: "Every course was balanced, vibrant, and served with genuine warmth.", rating: 5 },
      { author: "Karan Johar", role: "Weekend Guest", quote: "Booked a birthday table online in 30 seconds — unforgettable evening.", rating: 5 },
      { author: "Nikhil Sen", role: "Regular Diner", quote: "Best sourdough flatbreads and ambiance in the city.", rating: 5 },
    ],
    faqs: [
      { question: "Do you accommodate vegan and gluten-free guests?", answer: "Yes, inform us in your booking note and our chefs will tailor your plates." },
      { question: "Can I book private dining for corporate lunches?", answer: "Yes, select Private Group Dining or submit an inquiry below." },
    ],
  },
  {
    id: "freelancer-studio",
    name: "Creative Freelancer & Portfolio",
    category: "Freelancers & Creators",
    industryId: "FREELANCER",
    tagline: "Crisp personal brand site for productized retainers, sprints & client bookings.",
    thumbnailUrl: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#7c3aed",
    mode: "dark",
    fontStyle: "modern",
    heroHeadline: "Design & engineering sprints that ship in days, not months.",
    heroSubheadline: "Productized UI/UX, brand identity, and full-stack web builds with transparent fixed pricing.",
    heroCtaText: "Book Sprint",
    heroImageUrl: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Independent Craft, Agency Polish",
    aboutBody: "Work directly with a senior maker — zero account manager layers, async updates every 48 hours, and clean handoffs.",
    navbarLinks: [
      { id: "nav-about", label: "About", href: "/about" },
      { id: "nav-work", label: "Packages", href: "#services" },
      { id: "nav-gallery", label: "Showcase", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Hire Me", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "About", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-x", platform: "x", url: "https://x.com" },
      { id: "fs-yt", platform: "youtube", url: "https://youtube.com" },
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com" },
    ],
    ctaLabel: "Start Project",
    gallery: [
      { url: "https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=900&q=80", caption: "SaaS Dashboard Redesign" },
      { url: "https://images.unsplash.com/photo-1551650975-87deedd944c3?auto=format&fit=crop&w=900&q=80", caption: "Mobile App Design System" },
      { url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80", caption: "High-Converting Landing Page" },
    ],
    pricingPlans: [
      { name: "1-Week UX Audit", price: "₹14,999", description: "Actionable teardown + Figma fixes", features: ["Video walkthrough", "10 redesigned screens", "Conversion checklist"], ctaText: "Book Audit" },
      { name: "Monthly Design Partner", price: "₹45,000/mo", description: "Ongoing product & marketing design", features: ["Unlimited async requests", "48h turnaround", "Direct Slack channel"], ctaText: "Subscribe", highlighted: true },
    ],
    testimonials: [
      { author: "Arjun Patel", role: "SaaS Founder", quote: "Our trial-to-paid conversion jumped 29% after the 1-week redesign.", rating: 5 },
      { author: "Maya Lin", role: "PM Lead", quote: "Fastest turnaround and cleanest Figma component library we've ever received.", rating: 5 },
      { author: "Dev Sharma", role: "Indie Maker", quote: "Worth 10x the sprint fee — clear communication from day one.", rating: 5 },
    ],
    faqs: [
      { question: "How fast do sprints start?", answer: "Most projects kick off within 48 hours of booking." },
      { question: "Do you provide source Figma and code files?", answer: "Yes, you own 100% of all source assets and code." },
    ],
  },
  {
    id: "legal-advisory",
    name: "Legal & Advisory Chambers",
    category: "Lawyers & Legal Practice",
    industryId: "LAWYER",
    tagline: "Authoritative editorial website for legal consultations, retainers & compliance.",
    thumbnailUrl: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#1e3a8a",
    mode: "light",
    fontStyle: "editorial",
    heroHeadline: "Decisive legal counsel for founders, families & enterprises.",
    heroSubheadline: "Schedule confidential case evaluations, contract reviews, and ongoing corporate legal retainers.",
    heroCtaText: "Book Legal Consult",
    heroImageUrl: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Clarity Before Commitment",
    aboutBody: "Our chambers deliver plain-English risk analysis, fast contract turnarounds, and dedicated representation across corporate and civil matters.",
    navbarLinks: [
      { id: "nav-about", label: "Chambers", href: "/about" },
      { id: "nav-services", label: "Practice Areas", href: "#services" },
      { id: "nav-gallery", label: "Office", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Consult", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "Chambers", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-x", platform: "x", url: "https://x.com" },
      { id: "fs-fb", platform: "facebook", url: "https://facebook.com" },
    ],
    ctaLabel: "Schedule Consult",
    gallery: [
      { url: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80", caption: "Private Boardroom" },
      { url: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=900&q=80", caption: "Law Library & Research" },
      { url: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80", caption: "Contract Execution Desk" },
    ],
    pricingPlans: [
      { name: "Case & Contract Review", price: "₹2,500", description: "45-min counsel + redlines", features: ["NDA / SaaS agreement", "Written risk memo", "Video call"], ctaText: "Book Review" },
      { name: "Startup Legal Retainer", price: "₹19,999/mo", description: "Monthly corporate & compliance counsel", features: ["Unlimited contract drafts", "IP & trademark filings", "Board advisory"], ctaText: "Start Retainer", highlighted: true },
    ],
    testimonials: [
      { author: "Siddharth Rao", role: "CEO, FinStack", quote: "Closed our Series A paperwork 2 weeks early thanks to crisp redlines.", rating: 5 },
      { author: "Anjali Menon", role: "HR Director", quote: "Practical employment policy templates with zero legalese confusion.", rating: 5 },
      { author: "Rajesh Khanna", role: "Property Owner", quote: "Transparent fixed fees and responsive counsel throughout.", rating: 5 },
    ],
    faqs: [
      { question: "Are initial consultations confidential?", answer: "Yes, all consultation requests and documents are handled under strict confidentiality." },
      { question: "Do you offer fixed-fee contract drafting?", answer: "Yes, startup agreements and NDAs are billed at transparent fixed rates." },
    ],
  },
  {
    id: "realty-showcase",
    name: "Luxury Real Estate & Property",
    category: "Real Estate & Brokers",
    industryId: "REAL_ESTATE",
    tagline: "High-impact property showcase with curated listings, site visits & advisory.",
    thumbnailUrl: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#0f766e",
    mode: "light",
    fontStyle: "editorial",
    heroHeadline: "Curated residences & commercial spaces in prime neighborhoods.",
    heroSubheadline: "Schedule private property tours, transparent RERA checks, and end-to-end mortgage assistance.",
    heroCtaText: "Book Site Visit",
    heroImageUrl: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Verified Properties, Zero Hidden Fees",
    aboutBody: "We vet every title deed, builder track record, and neighborhood yield metric before bringing a property to you.",
    navbarLinks: [
      { id: "nav-about", label: "About", href: "/about" },
      { id: "nav-listings", label: "Properties", href: "#services" },
      { id: "nav-gallery", label: "Gallery", href: "#gallery" },
      { id: "nav-reviews", label: "Client Stories", href: "#reviews" },
      { id: "nav-contact", label: "Schedule Tour", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "About", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-yt", platform: "youtube", url: "https://youtube.com" },
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com" },
    ],
    ctaLabel: "Book Tour",
    gallery: [
      { url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80", caption: "Skyline Villa Facade" },
      { url: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80", caption: "Sunlit Living Room" },
      { url: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=900&q=80", caption: "Modern Chef Kitchen" },
    ],
    pricingPlans: [
      { name: "Buyer Advisory Tour", price: "Free", description: "Curated shortlist of 4 verified homes", features: ["Chauffeured site visit", "RERA & title check", "Price negotiation"], ctaText: "Book Free Tour" },
      { name: "NRI Portfolio Management", price: "₹9,999/mo", description: "Full rental & maintenance management", features: ["Tenant vetting", "Monthly inspection", "Rent remittance"], ctaText: "Get Started", highlighted: true },
    ],
    testimonials: [
      { author: "Rakesh Gupta", role: "Homebuyer", quote: "Found our dream 3BHK in 2 weekends with complete legal clarity.", rating: 5 },
      { author: "Sunita Rao", role: "NRI Investor", quote: "They manage our apartment seamlessly while we live abroad.", rating: 5 },
      { author: "Amit Verma", role: "Commercial Lessee", quote: "Smooth lease negotiation and spotless transparency.", rating: 5 },
    ],
    faqs: [
      { question: "Are all listings RERA verified?", answer: "Yes, every residential and commercial project undergoes full legal title verification." },
      { question: "Do you assist with home loans?", answer: "Yes, our partner banking desk secures pre-approved rates within 48 hours." },
    ],
  },
  {
    id: "photography-portfolio",
    name: "Editorial Photography Studio",
    category: "Photography & Videography",
    industryId: "PHOTOGRAPHY",
    tagline: "Visual-first gallery portfolio for weddings, brand shoots & portrait sessions.",
    thumbnailUrl: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#ea580c",
    mode: "dark",
    fontStyle: "editorial",
    heroHeadline: "Timeless stories framed in natural light and cinema.",
    heroSubheadline: "Reserve wedding storytelling, editorial portraits, and commercial brand campaigns with fast gallery delivery.",
    heroCtaText: "Book Shoot",
    heroImageUrl: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Candid Moments, Magazine Grade",
    aboutBody: "Our photographers and colorists deliver unhurried shoots and private cloud galleries within 7 business days.",
    navbarLinks: [
      { id: "nav-about", label: "About", href: "/about" },
      { id: "nav-packages", label: "Packages", href: "#services" },
      { id: "nav-gallery", label: "Portfolio", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Book Date", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "About", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com" },
      { id: "fs-yt", platform: "youtube", url: "https://youtube.com" },
      { id: "fs-sc", platform: "snapchat", url: "https://snapchat.com" },
    ],
    ctaLabel: "Check Dates",
    gallery: [
      { url: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80", caption: "Candid Wedding Storytelling" },
      { url: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=80", caption: "Studio Portrait Series" },
      { url: "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=900&q=80", caption: "Brand & Product Campaign" },
    ],
    pricingPlans: [
      { name: "Portrait Mini-Session", price: "₹4,999", description: "60-min outdoor or studio shoot", features: ["25 retouched photos", "Online gallery", "48h sneak peeks"], ctaText: "Book Session" },
      { name: "Full Wedding Cinema", price: "₹49,999", description: "2-day photo + 4K highlight film", features: ["2 photographers + drone", "400+ edited stills", "Fine-art photobook"], ctaText: "Reserve Date", highlighted: true },
    ],
    testimonials: [
      { author: "Ishita & Kabir", role: "Wedding Couple", quote: "Every emotion felt genuine and our gallery arrived within a week!", rating: 5 },
      { author: "Zara Apparel", role: "Brand Partner", quote: "Elevated our entire seasonal lookbook with crisp lighting.", rating: 5 },
      { author: "Rohan Das", role: "Founder Portraits", quote: "Relaxed session and the sharpest headshots I've ever had.", rating: 5 },
    ],
    faqs: [
      { question: "How long does final photo delivery take?", answer: "Portrait sessions deliver within 5 days; full weddings within 14 days." },
      { question: "Do you travel for destination shoots?", answer: "Yes, we cover destination weddings and brand shoots nationwide." },
    ],
  },
  {
    id: "boutique-atelier",
    name: "Designer Boutique & Atelier",
    category: "Boutiques & Fashion",
    industryId: "BOUTIQUE",
    tagline: "Refined fashion showcase with lookbooks, custom tailoring & private styling.",
    thumbnailUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80",
    primaryColor: "#be185d",
    mode: "light",
    fontStyle: "editorial",
    heroHeadline: "Handwoven silhouettes tailored to fit your every occasion.",
    heroSubheadline: "Book private styling appointments, bespoke bridal fittings, and curated festive edits.",
    heroCtaText: "Book Fitting",
    heroImageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=85",
    aboutTitle: "Slow Craft, Bespoke Fit",
    aboutBody: "Each piece is cut from natural silks, linens, and handloom weaves with complimentary custom measurements.",
    navbarLinks: [
      { id: "nav-about", label: "Atelier", href: "/about" },
      { id: "nav-collections", label: "Collections", href: "#services" },
      { id: "nav-gallery", label: "Lookbook", href: "#gallery" },
      { id: "nav-reviews", label: "Reviews", href: "#reviews" },
      { id: "nav-contact", label: "Visit Boutique", href: "#contact" },
    ],
    footerLinks: [
      { id: "f-about", label: "Atelier", href: "/about" },
      { id: "f-terms", label: "Terms & Conditions", href: "/terms" },
      { id: "f-privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "f-contact", label: "Contact", href: "#contact" },
    ],
    footerSocials: [
      { id: "fs-ig", platform: "instagram", url: "https://instagram.com" },
      { id: "fs-fb", platform: "facebook", url: "https://facebook.com" },
    ],
    ctaLabel: "Book Styling",
    gallery: [
      { url: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80", caption: "Festive Handloom Edit" },
      { url: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80", caption: "Bespoke Tailoring Studio" },
      { url: "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=900&q=80", caption: "Curated Showroom" },
    ],
    pricingPlans: [
      { name: "Private Styling Session", price: "Free", description: "45-min boutique stylist consult", features: ["Fabric & color matching", "Custom measurement", "Alteration included"], ctaText: "Book Fitting" },
      { name: "Bespoke Bridal Trousseau", price: "₹24,999", description: "3 custom-tailored festive outfits", features: ["Master tailor fittings", "Custom embroidery", "Express delivery"], ctaText: "Consult Atelier", highlighted: true },
    ],
    testimonials: [
      { author: "Nandini Bose", role: "Bridal Client", quote: "The fit on my custom lehenga was flawless on the very first trial.", rating: 5 },
      { author: "Kavya Reddy", role: "Boutique Regular", quote: "Pure handloom fabrics and warm personal styling every time.", rating: 5 },
      { author: "Shruti Nair", role: "Festive Shopper", quote: "Booked a private slot online and walked out with two gorgeous sarees.", rating: 5 },
    ],
    faqs: [
      { question: "How long does bespoke tailoring take?", answer: "Standard custom orders finish in 7–10 days; bridal trousseau in 3 weeks." },
      { question: "Do you ship custom orders outside the city?", answer: "Yes, we ship worldwide after virtual video fitting confirmations." },
    ],
  },
];
