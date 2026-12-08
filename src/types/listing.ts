// Shared types for CampusKhoj.
// Later these will mirror Supabase tables (listings, categories, profiles).

export type CategoryId = "accommodation" | "tutors" | "student-services";

export type Area =
  | "Mirpur"
  | "Dhanmondi"
  | "Mohammadpur"
  | "Uttara"
  | "Badda"
  | "Farmgate"
  | "Bashundhara";

export interface Category {
  id: CategoryId;
  name: string;
  nameBn: string;
  description: string;
  icon: string;
  subcategories: string[];
}

export interface Listing {
  id: string;
  title: string;
  category: CategoryId;
  subcategory: string;
  area: Area;
  description: string;
  /** Price in BDT. Omit when not relevant. */
  price?: number;
  /** e.g. "/month", "/page", "/hour" */
  priceUnit?: string;
  featured: boolean;
  /** ISO date string, used to sort "latest" listings */
  createdAt: string;
  // Future fields: ownerId, images[], rating, reviewCount, whatsapp, status ("pending" | "approved")
}
