export interface StockImageItem {
  id: string;
  label: string;
  category: string;
  url: string;
}

export const STOCK_IMAGE_CATEGORIES = [
  "All",
  "Fitness & Gym",
  "Courses & Coaching",
  "Salon & Spa",
  "Clinic & Wellness",
  "Workspace & Agency",
  "Real Estate & Studio",
] as const;

export const UNSPLASH_STOCK_IMAGES: StockImageItem[] = [
  // Fitness & Gym
  {
    id: "fit-1",
    label: "Strength Training Rack",
    category: "Fitness & Gym",
    url: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "fit-2",
    label: "Dumbbell Workout Studio",
    category: "Fitness & Gym",
    url: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "fit-3",
    label: "Personal Coaching Session",
    category: "Fitness & Gym",
    url: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "fit-4",
    label: "Athletic Conditioning",
    category: "Fitness & Gym",
    url: "https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=1200&q=80",
  },
  // Courses & Coaching
  {
    id: "edu-1",
    label: "Cohort Workshop",
    category: "Courses & Coaching",
    url: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "edu-2",
    label: "Online Course Recording",
    category: "Courses & Coaching",
    url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "edu-3",
    label: "Mentorship Classroom",
    category: "Courses & Coaching",
    url: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "edu-4",
    label: "Study & Laptop Desk",
    category: "Courses & Coaching",
    url: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1200&q=80",
  },
  // Salon & Spa
  {
    id: "sal-1",
    label: "Luxury Salon Interior",
    category: "Salon & Spa",
    url: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "sal-2",
    label: "Hair Styling Chair",
    category: "Salon & Spa",
    url: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "sal-3",
    label: "Spa Skincare Ritual",
    category: "Salon & Spa",
    url: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=1200&q=80",
  },
  // Clinic & Wellness
  {
    id: "cli-1",
    label: "Modern Clinic Lobby",
    category: "Clinic & Wellness",
    url: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "cli-2",
    label: "Doctor Consultation",
    category: "Clinic & Wellness",
    url: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80",
  },
  // Workspace & Agency
  {
    id: "wrk-1",
    label: "Executive Meeting Studio",
    category: "Workspace & Agency",
    url: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "wrk-2",
    label: "Creative Team Sprint",
    category: "Workspace & Agency",
    url: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
  },
  // Real Estate & Studio
  {
    id: "re-1",
    label: "Modern Architecture Home",
    category: "Real Estate & Studio",
    url: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "re-2",
    label: "Photography Studio Setup",
    category: "Real Estate & Studio",
    url: "https://images.unsplash.com/photo-1554048612-b6a482bc67e5?auto=format&fit=crop&w=1200&q=80",
  },
];
