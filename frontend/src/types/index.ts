export type Role = "farmer" | "admin";
export interface Profile { id: string; full_name: string; email: string; phone: string | null; role: Role; status: "active" | "suspended"; created_at: string }
export interface Page<T> { items: T[]; total: number; page: number; page_size: number }

export const PROVINCES = ["Eastern Cape","Free State","Gauteng","KwaZulu-Natal","Limpopo","Mpumalanga","Northern Cape","North West","Western Cape"] as const;
export const BREEDS = ["Boer Goat","Kalahari Red","Savanna Goat","Indigenous Veld Goat","Saanen","Toggenburg","Other"] as const;

export interface Farm { id: string; owner_id: string; name: string; province: string; municipality: string | null; location: string | null; size_hectares: string | null; description: string | null; livestock_categories: string[]; created_at: string; updated_at: string }

export interface Animal { id: string; farm_id: string; tag_id: string; name: string | null; species: string; breed: string; sex: "female" | "male"; date_of_birth: string | null; acquisition_date: string | null; acquisition_source: string | null; current_weight_kg: string | null; description: string | null; mother_id: string | null; father_id: string | null; ownership_status: string; photo_url: string | null; notes: string | null; status: "active" | "sold" | "deceased" | "archived"; created_at: string }

export interface BreedingRecord { id: string; farm_id: string; female_id: string; male_id: string; mating_date: string; expected_kidding_date: string; expected_date_is_estimate: boolean; pregnancy_confirmed: boolean; pregnancy_confirmed_date: string | null; actual_birth_date: string | null; kids_born: number | null; complications: string | null; outcome: string; notes: string | null }

export const HEALTH_TYPES = ["vaccination","deworming","vet_visit","treatment","disease","observation"] as const;
export interface HealthRecord { id: string; farm_id: string; livestock_id: string; record_type: typeof HEALTH_TYPES[number]; title: string; symptoms: string | null; medication: string | null; dosage: string | null; record_date: string; follow_up_date: string | null; needs_attention: boolean; vet_name: string | null; vet_notes: string | null; resolved: boolean }

export const INCOME_CATEGORIES = ["livestock_sales","breeding_services","milk_sales","other_income"] as const;
export const EXPENSE_CATEGORIES = ["animal_feed","veterinary","medication","livestock_purchases","infrastructure","labour","transport","equipment","other_expense"] as const;
export interface Transaction { id: string; farm_id: string; livestock_id: string | null; type: "income" | "expense"; category: string; description: string | null; amount_zar: string; transaction_date: string; notes: string | null }

export interface Notification { id: string; farm_id: string | null; type: string; title: string; message: string | null; due_date: string | null; is_read: boolean; created_at: string }

export interface ChatMessage { id: string; role: "user" | "assistant"; content: string; created_at: string }
export interface Conversation { id: string; title: string; farm_id: string | null; updated_at: string }

export interface Dashboard {
  livestock: { total_livestock: number; total_goats: number; breeding_females: number; breeding_males: number; by_breed: { breed: string; count: number }[] };
  breeding: { pregnant_animals: number; recent_births: number; upcoming_kidding: BreedingRecord[]; activity_by_month: { month: string; matings: number; births: number }[] };
  health: { animals_needing_attention: number; flagged_records: number; overdue_followups: number };
  finance: { month: string; monthly_income: string; monthly_expenses: string; net_profit: string; series: { month: string; income: string; expenses: string; net: string }[] };
  recent_activity: { id: string; action: string; entity_type: string | null; created_at: string }[];
  has_data: boolean;
}
export interface FinanceAnalytics {
  period: { from: string; to: string };
  summary: { total_income: string; total_expenses: string; net_profit: string; profit_margin_pct: string | null; is_profitable: boolean; transaction_count: number; by_category: { type: string; category: string; total: string }[] };
  monthly: { month: string; income: string; expenses: string; net: string }[];
}
export interface AdminDashboard {
  stats: { total_users: number; total_farmers: number; suspended_users: number; total_farms: number; total_livestock: number; active_users_7d: number; new_users_30d: number };
  recent_activity: { id: string; action: string; entity_type: string | null; user_name: string | null; created_at: string }[];
}
