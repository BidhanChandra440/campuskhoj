import type { Area, Category } from "@/types/listing";

export const AREAS: Area[] = [
  "Mirpur",
  "Dhanmondi",
  "Mohammadpur",
  "Uttara",
  "Badda",
  "Farmgate",
  "Bashundhara",
];

export const CATEGORIES: Category[] = [
  {
    id: "accommodation",
    name: "Accommodation",
    nameBn: "থাকার ব্যবস্থা",
    description: "Mess, hostels, rooms and sublets near your campus.",
    icon: "🏠",
    subcategories: ["Student Mess", "Hostel", "Room Rent", "Sublet"],
  },
  {
    id: "tutors",
    name: "Tutors",
    nameBn: "টিউটর",
    description: "Find a tutor or find tuition work as a student.",
    icon: "📚",
    subcategories: ["Home Tutor", "Online Tutor", "Tuition Jobs"],
  },
  {
    id: "student-services",
    name: "Student Services",
    nameBn: "স্টুডেন্ট সার্ভিস",
    description: "Printing, internet, transport and laptop repair.",
    icon: "🛠️",
    subcategories: [
      "Printing & Photocopy",
      "Internet Services",
      "Student Transport",
      "Laptop & Computer Services",
    ],
  },
];

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

/** Emoji used for the image placeholder of each subcategory. */
export const SUBCATEGORY_ICONS: Record<string, string> = {
  "Student Mess": "🍛",
  Hostel: "🏢",
  "Room Rent": "🛏️",
  Sublet: "🔑",
  "Home Tutor": "👩‍🏫",
  "Online Tutor": "💻",
  "Tuition Jobs": "📝",
  "Printing & Photocopy": "🖨️",
  "Internet Services": "📶",
  "Student Transport": "🚌",
  "Laptop & Computer Services": "🔧",
};
