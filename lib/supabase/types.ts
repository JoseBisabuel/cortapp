export type UserRole = "super_admin" | "owner" | "admin_sede" | "barbero" | "cliente";
export type PaymentStatus = "al_dia" | "pendiente" | "vencido";

// NOTA: se usan `type` y no `interface` a propósito: el cliente de Supabase
// exige que Row/Insert/Update sean compatibles con Record<string, unknown>,
// y TypeScript solo lo reconoce para alias de tipo. Una `interface` rompe el
// tipado en silencio (las tablas quedan como `never`).
// Cuando haya un proyecto Supabase real, este archivo se puede regenerar con
// `supabase gen types typescript`.

export type Organization = {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  cover_url: string | null;
  tagline: string | null;
  instagram_url: string | null;
  tiktok_url: string | null;
  facebook_url: string | null;
  whatsapp_template: string | null;
  theme_color: string | null;
  is_active: boolean;
  plan: string;
  max_barberos: number;
  max_sedes: number;
  /** null = sin límite */
  max_servicios: number | null;
  max_productos: number | null;
  subscription_ends_at: string | null;
  payment_status: PaymentStatus;
  created_at: string;
  // Datos del emisor para comprobantes (opcionales).
  legal_name: string | null;
  tax_id: string | null;
  iibb: string | null;
  iva_condition: string | null;
  billing_address: string | null;
  activity_start: string | null;
  point_of_sale: number;
  invoice_footer: string | null;
};

export type Sede = {
  id: string;
  organization_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  is_active: boolean;
  created_at: string;
};

export type Profile = {
  id: string;
  organization_id: string | null;
  sede_id: string | null;
  username: string;
  full_name: string;
  auth_email: string;
  role: UserRole;
  avatar_url: string | null;
  bio: string | null;
  specialties: string | null;
  is_active: boolean;
  /** Solo el dueño: también atiende como barbero. */
  attends: boolean;
  created_at: string;
};

export type BarberoSede = {
  barbero_id: string;
  sede_id: string;
  organization_id: string;
};

export type AgendaSettings = {
  organization_id: string;
  slot_step_min: number;
  buffer_min: number;
  min_notice_min: number;
  max_days_ahead: number;
  max_active_per_phone: number;
  cancel_limit_min: number;
  tolerance_min: number;
  no_show_block_count: number;
  updated_at: string;
};

export type Service = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  price: number;
  duration_min: number;
  photo_url: string | null;
  photo_url_2: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

export type ServiceSedeOff = { service_id: string; sede_id: string; organization_id: string };
export type BarberoService = { barbero_id: string; service_id: string; organization_id: string };

export type WeeklyHour = {
  id: string;
  organization_id: string;
  sede_id: string;
  barbero_id: string | null;
  weekday: number;
  start_time: string;
  end_time: string;
};

export type ScheduleBlock = {
  id: string;
  organization_id: string;
  sede_id: string;
  barbero_id: string | null;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  created_by: string | null;
  created_at: string;
};

export type AppointmentStatus =
  | "agendada"
  | "atendida"
  | "cancelada_cliente"
  | "cancelada_barberia"
  | "no_asistio";

export type Client = {
  id: string;
  organization_id: string;
  phone: string;
  full_name: string;
  no_show_count: number;
  created_at: string;
  profile_id: string | null;
  stamps: number;
  rules_accepted_at: string | null;
  data_accepted_at: string | null;
  custom_password: boolean;
  rules_version: number | null;
  privacy_version: number | null;
};

export type LoyaltyProgram = {
  organization_id: string;
  stamps_required: number;
  reward: string;
  updated_at: string;
};

export type StampEvent = {
  id: string;
  organization_id: string;
  client_id: string;
  kind: "sello" | "canje" | "ajuste";
  amount: number;
  appointment_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

export type PasswordRequest = {
  id: string;
  organization_id: string;
  profile_id: string;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
};

export type Appointment = {
  id: string;
  organization_id: string;
  sede_id: string;
  barbero_id: string;
  service_id: string;
  client_id: string;
  client_name: string;
  client_phone: string;
  service_name: string;
  price: number;
  starts_at: string;
  ends_at: string;
  busy_until: string;
  status: AppointmentStatus;
  token: string;
  source: "web" | "staff";
  created_by: string | null;
  consented_at: string | null;
  cancelled_by: "cliente" | "barberia" | null;
  status_changed_by: string | null;
  status_changed_at: string | null;
  created_at: string;
  rules_version: number | null;
  privacy_version: number | null;
};

export type ModuleDef = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  price: number;
  created_at: string;
};

export type OrganizationModule = {
  organization_id: string;
  module_id: string;
  enabled: boolean;
  enabled_at: string | null;
};

export type ActivityLog = {
  id: string;
  organization_id: string | null;
  sede_id: string | null;
  user_id: string | null;
  username: string;
  role: string;
  action: string;
  entity: string | null;
  entity_id: string | null;
  details: string | null;
  created_at: string;
};

export type ProductCategory = {
  id: string;
  organization_id: string;
  name: string;
  sort_order: number;
  created_at: string;
};

export type Product = {
  id: string;
  organization_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  photos: string[];
  is_available: boolean;
  is_featured: boolean;
  track_stock: boolean;
  stock: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type OrderStatus = "nuevo" | "confirmado" | "entregado" | "cancelado";
export type PaymentState = "pendiente" | "pagado" | "reembolsado";

export type Order = {
  id: string;
  organization_id: string;
  number: number;
  customer_name: string;
  customer_phone: string;
  notes: string | null;
  total: number;
  status: OrderStatus;
  payment_method: string;
  payment_status: PaymentState;
  payment_reference: string | null;
  status_changed_by: string | null;
  status_changed_at: string | null;
  created_at: string;
  customer_doc_type: "DNI" | "CUIT" | "CUIL" | null;
  customer_doc: string | null;
  customer_iva_condition: string | null;
  customer_address: string | null;
};

export type OrderItem = {
  id: string;
  order_id: string;
  organization_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
};

export type Announcement = {
  id: string;
  organization_id: string;
  title: string;
  body: string | null;
  kind: "aviso" | "promo" | "importante";
  image_url: string | null;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
};

export type GalleryPhoto = {
  id: string;
  organization_id: string;
  url: string;
  caption: string | null;
  category: "local" | "trabajos" | "productos";
  sort_order: number;
  created_at: string;
};

export type LegalDocumentRow = {
  id: string;
  organization_id: string;
  kind: "reglas" | "privacidad";
  version: number;
  content: string;
  created_by: string | null;
  created_at: string;
};

export type PaymentMethod = "efectivo" | "transferencia" | "tarjeta" | "mercadopago";
export type CommissionMode = "porcentaje" | "fijo";

export type BarberoCommission = {
  profile_id: string;
  organization_id: string;
  service_mode: CommissionMode;
  service_value: number;
  product_mode: CommissionMode;
  product_value: number;
  updated_at: string;
};

export type Sale = {
  id: string;
  organization_id: string;
  number: number;
  client_id: string | null;
  customer_name: string | null;
  appointment_id: string | null;
  order_id: string | null;
  subtotal: number;
  discount: number;
  discount_reason: string | null;
  total: number;
  loyalty_redeemed: boolean;
  notes: string | null;
  status: "pagada" | "anulada";
  void_reason: string | null;
  voided_at: string | null;
  voided_by: string | null;
  created_by: string | null;
  created_at: string;
};

export type SaleItem = {
  id: string;
  sale_id: string;
  organization_id: string;
  kind: "servicio" | "producto";
  service_id: string | null;
  product_id: string | null;
  name: string;
  unit_price: number;
  quantity: number;
  barbero_id: string | null;
  commission: number;
};

export type SalePayment = {
  id: string;
  sale_id: string;
  organization_id: string;
  method: PaymentMethod;
  amount: number;
};

export type Expense = {
  id: string;
  organization_id: string;
  spent_on: string;
  category: string;
  description: string | null;
  amount: number;
  method: PaymentMethod;
  receipt_url: string | null;
  created_by: string | null;
  created_at: string;
};

export type CashClosing = {
  id: string;
  organization_id: string;
  closed_on: string;
  opening_cash: number;
  cash_sales: number;
  cash_expenses: number;
  expected_cash: number;
  counted_cash: number;
  difference: number;
  by_method: Record<string, number>;
  notes: string | null;
  closed_by: string | null;
  created_at: string;
};

export type SlugAlias = {
  alias: string;
  organization_id: string;
  created_at: string;
};

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  organization_id: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
};

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      organizations: Table<
        Organization,
        Pick<Organization, "name" | "slug"> & Partial<Organization>
      >;
      sedes: Table<Sede, Pick<Sede, "organization_id" | "name"> & Partial<Sede>>;
      profiles: Table<
        Profile,
        Pick<Profile, "id" | "username" | "full_name" | "auth_email" | "role"> & Partial<Profile>
      >;
      barbero_sedes: Table<BarberoSede, BarberoSede>;
      agenda_settings: Table<
        AgendaSettings,
        Pick<AgendaSettings, "organization_id"> & Partial<AgendaSettings>
      >;
      services: Table<
        Service,
        Pick<Service, "organization_id" | "name" | "duration_min"> & Partial<Service>
      >;
      service_sede_off: Table<ServiceSedeOff, ServiceSedeOff>;
      barbero_services: Table<BarberoService, BarberoService>;
      weekly_hours: Table<
        WeeklyHour,
        Pick<WeeklyHour, "organization_id" | "sede_id" | "weekday" | "start_time" | "end_time"> &
          Partial<WeeklyHour>
      >;
      schedule_blocks: Table<
        ScheduleBlock,
        Pick<ScheduleBlock, "organization_id" | "sede_id" | "starts_at" | "ends_at"> &
          Partial<ScheduleBlock>
      >;
      clients: Table<
        Client,
        Pick<Client, "organization_id" | "phone" | "full_name"> & Partial<Client>
      >;
      appointments: Table<
        Appointment,
        Pick<
          Appointment,
          | "organization_id"
          | "sede_id"
          | "barbero_id"
          | "service_id"
          | "client_id"
          | "client_name"
          | "client_phone"
          | "service_name"
          | "starts_at"
          | "ends_at"
          | "busy_until"
          | "token"
        > &
          Partial<Appointment>
      >;
      modules: Table<ModuleDef, Pick<ModuleDef, "key" | "name"> & Partial<ModuleDef>>;
      organization_modules: Table<
        OrganizationModule,
        Pick<OrganizationModule, "organization_id" | "module_id"> & Partial<OrganizationModule>
      >;
      product_categories: Table<
        ProductCategory,
        Pick<ProductCategory, "organization_id" | "name"> & Partial<ProductCategory>
      >;
      products: Table<Product, Pick<Product, "organization_id" | "name" | "price"> & Partial<Product>>;
      orders: Table<Order, Pick<Order, "organization_id" | "number" | "customer_name" | "customer_phone" | "total"> & Partial<Order>>;
      order_items: Table<OrderItem, Omit<OrderItem, "id"> & Partial<OrderItem>>;
      loyalty_programs: Table<LoyaltyProgram, Pick<LoyaltyProgram, "organization_id"> & Partial<LoyaltyProgram>>;
      stamp_events: Table<StampEvent, Pick<StampEvent, "organization_id" | "client_id" | "kind" | "amount"> & Partial<StampEvent>>;
      password_requests: Table<PasswordRequest, Pick<PasswordRequest, "organization_id" | "profile_id"> & Partial<PasswordRequest>>;
      announcements: Table<Announcement, Pick<Announcement, "organization_id" | "title"> & Partial<Announcement>>;
      gallery_photos: Table<GalleryPhoto, Pick<GalleryPhoto, "organization_id" | "url"> & Partial<GalleryPhoto>>;
      legal_documents: Table<LegalDocumentRow, Pick<LegalDocumentRow, "organization_id" | "kind" | "version" | "content"> & Partial<LegalDocumentRow>>;
      barbero_commissions: Table<BarberoCommission, Pick<BarberoCommission, "profile_id" | "organization_id"> & Partial<BarberoCommission>>;
      sales: Table<Sale, Pick<Sale, "organization_id" | "number" | "subtotal" | "total"> & Partial<Sale>>;
      sale_items: Table<SaleItem, Omit<SaleItem, "id"> & Partial<SaleItem>>;
      sale_payments: Table<SalePayment, Omit<SalePayment, "id"> & Partial<SalePayment>>;
      expenses: Table<Expense, Pick<Expense, "organization_id" | "spent_on" | "category" | "amount"> & Partial<Expense>>;
      cash_closings: Table<CashClosing, Pick<CashClosing, "organization_id" | "closed_on" | "expected_cash" | "counted_cash" | "difference"> & Partial<CashClosing>>;
      slug_aliases: Table<SlugAlias, Pick<SlugAlias, "alias" | "organization_id"> & Partial<SlugAlias>>;
      push_subscriptions: Table<
        PushSubscriptionRow,
        Pick<PushSubscriptionRow, "user_id" | "endpoint" | "p256dh" | "auth"> & Partial<PushSubscriptionRow>
      >;
      activity_log: Table<
        ActivityLog,
        Pick<ActivityLog, "username" | "role" | "action"> & Partial<ActivityLog>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      book_appointment: {
        Args: {
          p_org: string;
          p_sede: string;
          p_service: string;
          p_barbero: string;
          p_starts_at: string;
          p_name: string;
          p_phone: string;
          p_consent: boolean;
          p_source?: string;
          p_created_by?: string | null;
        };
        Returns: { out_id: string; out_token: string }[];
      };
      reschedule_appointment_by_token: {
        Args: { p_org: string; p_token: string; p_new_starts_at: string; p_barbero: string };
        Returns: { out_id: string; out_token: string }[];
      };
      cancel_appointment_by_token: {
        Args: { p_org: string; p_token: string };
        Returns: undefined;
      };
      place_order: {
        Args: { p_org: string; p_name: string; p_phone: string; p_items: unknown; p_notes?: string | null };
        Returns: { out_id: string; out_number: number; out_total: number }[];
      };
      add_stamp: {
        Args: { p_org: string; p_client: string; p_appt: string | null; p_actor: string; p_note?: string | null };
        Returns: number;
      };
      remove_appointment_stamp: { Args: { p_org: string; p_appt: string }; Returns: undefined };
      remove_stamp: { Args: { p_org: string; p_client: string; p_actor: string; p_note?: string | null }; Returns: number };
      redeem_reward: { Args: { p_org: string; p_client: string; p_actor: string }; Returns: number };
      create_sale: {
        Args: { p_org: string; p_actor: string; p_data: unknown };
        Returns: { out_id: string; out_number: number; out_total: number }[];
      };
      void_sale: { Args: { p_org: string; p_sale: string; p_actor: string; p_reason: string | null }; Returns: undefined };
      save_weekly_hours: {
        Args: { p_sede: string; p_barbero: string | null; p_blocks: unknown };
        Returns: undefined;
      };
      // Solo la service role las ejecuta (ver sql/004_rate_limit.sql).
      rate_limit_hit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: number;
      };
      rate_limit_check: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: number;
      };
      rate_limit_reset: { Args: { p_key: string }; Returns: undefined };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
