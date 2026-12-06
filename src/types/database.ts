export type ModuleId =
  | 'dashboard'
  | 'usuarios'
  | 'aprovacoes'
  | 'produtos'
  | 'pedidos'
  | 'comissoes'
  | 'rewards'
  | 'conteudos'
  | 'historias'
  | 'meu_cuidado'
  | 'hayye_care'
  | 'assistente_ia'
  | 'configuracoes'
  | 'auditoria'
  | 'leads';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  cpf?: string | null;
  role: string | null;
  is_admin: boolean | null;
  professional_status?: string | null;
  account_status?: string | null;
  referred_by?: string | null;
  ref_code?: string | null;
  avatar_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardData {
  users_total: number;
  new_users: number;
  orders_paid: number;
  revenue: number;
  avg_ticket: number;
  commissions_pending: number;
  commissions_available: number;
  pending_professionals: number;
  pending_testimonials: number;
  low_stock: number;
  sales_by_day: Array<{ day: string; revenue: number }>;
  top_products: Array<{ name: string; qty: number }>;
}

export interface ProfessionalApplication {
  id: string;
  user_id: string;
  status: string;
  council_type?: string | null;
  council_number?: string | null;
  council_uf?: string | null;
  specialty?: string | null;
  document_path?: string | null;
  document_url?: string | null;
  notes?: string | null;
  rejection_reason?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  profiles?: Profile | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  sort_order?: number | null;
  active?: boolean | null;
  created_at?: string;
}

export interface Product {
  id: string;
  sku: string | null;
  name: string;
  slug: string;
  description: string | null;
  ingredients: string | null;
  usage_info: string | null;
  category_id: string | null;
  images: string[] | null;
  badge: string | null;
  is_featured: boolean;
  is_new: boolean;
  active: boolean;
  stock: number;
  public_price: number;
  commission_eligible: boolean;
  created_at?: string;
  updated_at?: string;
  categories?: { id: string; name: string } | null;
  product_prices?: Array<{ professional_price: number }> | { professional_price: number } | null;
}

export interface ProductPriceHistory {
  id: string;
  product_id: string;
  old_public_price?: number | null;
  new_public_price?: number | null;
  old_professional_price?: number | null;
  new_professional_price?: number | null;
  changed_by?: string | null;
  created_at: string;
  products?: { name: string; sku: string | null } | null;
}

export interface Coupon {
  id: string;
  code: string;
  percent_off: number | null;
  amount_off: number | null;
  valid_until: string | null;
  max_uses: number | null;
  uses_count?: number | null;
  active: boolean;
  created_at?: string;
}

export interface OrderItem {
  id?: string;
  order_id?: string;
  product_id?: string | null;
  product_name?: string | null;
  sku?: string | null;
  quantity: number;
  unit_price: number;
  total_price?: number;
  products?: { name: string; sku: string | null } | null;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  status: string;
  note?: string | null;
  changed_by?: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number?: string | null;
  user_id: string;
  status: string;
  total_amount?: number | null;
  subtotal?: number | null;
  shipping_amount?: number | null;
  discount_amount?: number | null;
  payment_method?: string | null;
  payment_status?: string | null;
  tracking_code?: string | null;
  shipping_address?: Record<string, unknown> | string | null;
  items?: OrderItem[] | null;
  created_at: string;
  updated_at?: string;
  profiles?: Profile | null;
}

export interface CommissionRule {
  id: string;
  scope: 'global' | 'category' | 'product';
  category_id: string | null;
  product_id: string | null;
  percent: number;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  created_at?: string;
  categories?: { name: string } | null;
  products?: { name: string } | null;
}

export interface Commission {
  id: string;
  order_id?: string | null;
  beneficiary_id?: string | null;
  buyer_id?: string | null;
  amount: number;
  percent?: number | null;
  status: string;
  release_at?: string | null;
  note?: string | null;
  created_at: string;
  beneficiary?: Profile | null;
}

export interface CommissionPayout {
  id: string;
  user_id: string;
  amount: number;
  status: 'solicitado' | 'pago' | 'recusado' | string;
  pix_key?: string | null;
  note?: string | null;
  processed_at?: string | null;
  created_at: string;
  profiles?: Profile | null;
}

export interface RewardTier {
  id: string;
  name: string;
  sort_order: number;
  min_purchases: number;
  min_new_buyers: number;
  min_repurchase_clients: number;
  icon: string | null;
  created_at?: string;
}

export interface RewardCampaign {
  id: string;
  name: string;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  description?: string | null;
  created_at?: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  points?: number | null;
  criteria?: string | null;
  active?: boolean;
  created_at?: string;
}

export interface RewardItem {
  id: string;
  name: string;
  description?: string | null;
  image_url: string | null;
  min_tier_id: string | null;
  stock: number;
  active?: boolean;
  created_at?: string;
  reward_tiers?: { name: string } | null;
}

export interface RewardRedemption {
  id: string;
  user_id: string;
  reward_id: string;
  status: string;
  tracking_code?: string | null;
  note?: string | null;
  created_at: string;
  profiles?: Profile | null;
  rewards?: RewardItem | null;
}

export interface ContentItem {
  id: string;
  title: string;
  slug?: string | null;
  description: string | null;
  category?: string | null;
  cover_url: string | null;
  youtube_url: string | null;
  published: boolean;
  sort_order?: number | null;
  created_at: string;
}

export interface Testimonial {
  id: string;
  user_id: string;
  title?: string | null;
  content: string;
  status: 'pendente' | 'aprovado' | 'reprovado' | 'ajuste' | string;
  media_path?: string | null;
  media_url?: string | null;
  media_type?: string | null;
  is_featured?: boolean;
  featured?: boolean;
  consent_terms?: boolean | null;
  consent_marketing?: boolean | null;
  consent_image?: boolean | null;
  consent_health_data?: boolean | null;
  moderation_note?: string | null;
  created_at: string;
  profiles?: Profile | null;
}

export interface TestimonialReport {
  id: string;
  testimonial_id: string;
  reporter_id?: string | null;
  reason: string;
  details?: string | null;
  status?: string | null;
  created_at: string;
  testimonials?: Testimonial | null;
  profiles?: Profile | null;
}

export interface QuestionnaireQuestion {
  id: string;
  label: string;
  type: 'text' | 'single_choice' | 'multi_choice' | 'scale' | 'boolean';
  required: boolean;
  options?: string[];
  helper?: string;
}

export interface Questionnaire {
  id: string;
  title: string;
  description?: string | null;
  questions: QuestionnaireQuestion[];
  active: boolean;
  created_at?: string;
}

export interface QuestionnaireResponse {
  id: string;
  questionnaire_id: string;
  user_id: string;
  answers: Record<string, unknown>;
  created_at: string;
  profiles?: Profile | null;
  questionnaires?: { title: string } | null;
}

export interface CarePlan {
  id: string;
  user_id: string;
  title: string;
  notes?: string | null;
  status: string;
  created_at: string;
  profiles?: Profile | null;
}

export interface CarePlanItem {
  id: string;
  care_plan_id: string;
  product_id?: string | null;
  title: string;
  dosage?: string | null;
  frequency?: string | null;
  notes?: string | null;
  sort_order?: number | null;
  products?: { name: string } | null;
}

export interface CareProfessional {
  id: string;
  name: string;
  specialty: string | null;
  bio?: string | null;
  registration_number?: string | null;
  avatar_url?: string | null;
  active: boolean;
  created_at?: string;
}

export interface CareSlot {
  id: string;
  professional_id: string;
  starts_at: string;
  ends_at: string;
  is_booked?: boolean;
  active?: boolean;
  care_professionals?: { name: string } | null;
}

export interface Appointment {
  id: string;
  user_id: string;
  professional_id: string;
  slot_id?: string | null;
  scheduled_at: string;
  status: string;
  notes?: string | null;
  meeting_url?: string | null;
  created_at: string;
  profiles?: Profile | null;
  care_professionals?: { name: string; specialty?: string | null } | null;
}

export interface KbDocument {
  id: string;
  title: string;
  doc_type: string;
  file_path: string | null;
  file_url?: string | null;
  approved: boolean;
  version: number | string;
  created_at: string;
}

export interface AiConversation {
  id: string;
  user_id?: string | null;
  title?: string | null;
  status?: string | null;
  created_at: string;
  profiles?: Profile | null;
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  unanswered?: boolean;
  needs_review?: boolean;
  created_at: string;
}

export interface AppSetting {
  key: string;
  value: unknown;
  updated_at?: string;
}

export interface AuditLog {
  id: string;
  actor_id?: string | null;
  actor_email?: string | null;
  action: string;
  entity_type?: string | null;
  entity_id?: string | null;
  old_data?: unknown;
  new_data?: unknown;
  metadata?: unknown;
  created_at: string;
}

export interface SiteLead {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  interest: string | null;
  message: string | null;
  ref_code: string | null;
  status: 'novo' | 'em_contato' | 'convertido' | 'descartado' | string;
  created_at: string;
}
