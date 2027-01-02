/**
 * Response types for the `public` and `client` sections (AD-9, story 1.2),
 * written by hand from what koott-b answers and what the screens read. The
 * Playwright mock fixtures (e2e/support/mock/fixtures/*.mjs) describe the same
 * shapes and reference these names. Fields a screen does not read are left out;
 * each record type stays open (`[key: string]: unknown`) because koott-b sends
 * more than the screens use. The `staff` section is typed loosely (`any`).
 *
 * Adding an endpoint: add (or reuse) its record type here, type the section
 * function's promise with it, and give the mock a fixture of the same shape.
 */

/** koott-b's success envelope (AD-10). Older endpoints may also carry `message`. */
export interface Envelope<T> {
  success: true;
  data: T;
  message?: string;
  [key: string]: unknown;
}

/** koott-b's failure envelope (AD-10), with the kept older fields. */
export interface FailureEnvelope {
  success: false;
  message: string;
  code?: string;
  statusCode?: number;
  details?: unknown[];
  errors?: Record<string, string>;
  [key: string]: unknown;
}

type Open = { [key: string]: unknown };

// ---- therapists (public) ------------------------------------------------------

export interface Therapist extends Open {
  id: string;
  first_name: string;
  last_name: string;
  name?: string;
  designation?: string | null;
  experience_years?: number | null;
  cover_image_url?: string | null;
  price?: number | null;
  display_order?: number | null;
  area_of_expertise?: string[];
  description?: string | null;
  short_description?: string | null;
  card_intro?: string | null;
  personality_traits?: string[];
  specialist_category?: string | null;
  session_modes?: string[];
  languages?: string[];
  /** After koott-b migration 0041. */
  slug?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  bookable?: boolean;
  /** After koott-b migration 0048 (story 3.13): an https URL, or null. */
  voice_intro_url?: string | null;
  /** Method values (labels from /tags `method`), 3.13. */
  therapy_methods?: string[];
  /** Expertise values in sort order (labels from /tags `expertise`), 3.13. */
  expertise?: string[];
}

export interface TherapistList extends Open {
  psychologists: Therapist[];
  cache_version?: number;
}

export interface TherapistDetails extends Open {
  psychologist: Therapist & {
    registration_number?: string | null;
    approaches?: { title: string; note: string | null }[];
    intro_video_url?: string | null;
    profile_videos?: unknown[];
    profile_media?: unknown[];
  };
}

export interface TherapistPackage extends Open {
  id: string;
  psychologist_id: string;
  package_type: string;
  session_count: number;
  price: number;
  name?: string;
  is_active?: boolean;
}

export interface TherapistPackages extends Open {
  packages: TherapistPackage[];
}

export interface TherapistOrderEntry {
  id: string;
  nextAvailableAt: string | null;
  slotsOnDay?: number | null;
  /** Free starts today / tomorrow / within the week (3.13). */
  availability?: { today: boolean; tomorrow: boolean; thisWeek: boolean };
}

/** One row of a tag kind (GET /tags). Expertise rows carry the conditions they cover and their sub-concerns. */
export interface TagOption {
  value: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
  conditions?: string[];
  keywords?: string[];
}

export interface TagOptions extends Open {
  tags: Partial<Record<'condition' | 'language' | 'method' | 'type' | 'mode' | 'expertise', TagOption[]>>;
  ready?: boolean;
}

/** A curated review (GET /public/reviews): initials only, the quote without quotation marks. */
export interface CuratedReview {
  id: string;
  quote: string;
  initials: string;
  rating: number;
  concern: string | null;
  sessions: number | null;
  /** 'YYYY-MM-DD' or null. */
  reviewedOn: string | null;
}

export interface CuratedReviews extends Open {
  reviews: CuratedReview[];
}

/**
 * A plan on sale (GET /api/plans, koott-b 8.1, migration 0047). `price` is in
 * rupees, or null when it is not priced (the page shows "Contact us").
 * `buyable` is koott-b's word (services/planService.isBuyable): a package with a
 * price above 0, a number of sessions and a validity. Order = the page's order.
 */
export interface Plan {
  slug: string;
  name: string;
  kind: 'per_session' | 'package';
  price: number | null;
  unit: string;
  note: string;
  features: string[];
  highlight: boolean;
  session_count: number | null;
  validity_days: number | null;
  buyable: boolean;
}

/** GET /api/plans: `ready: false` (and no plans) only before 0047 is on that database. */
export interface PlanList extends Open {
  ready: boolean;
  plans: Plan[];
}

/** The plan status staff set (GET /api/admin/plans). */
export type PlanStatus = 'draft' | 'on_sale' | 'retired';

/** What a package still lacks before it can be sold (staff only), in this order. */
export type PlanMissing = 'price' | 'sessions' | 'validity';

/** A plan as staff see it (GET / POST / PUT /api/admin/plans). */
export interface StaffPlan extends Plan {
  id: string;
  therapist_types: string[];
  status: PlanStatus;
  sort_order: number;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  missing: PlanMissing[];
}

export interface TherapistOrder extends Open {
  order: TherapistOrderEntry[];
}

export interface Slot {
  time: string;
  startsAt: string;
}

export interface SlotDays extends Open {
  timeZone?: string;
  type?: string;
  sessionMinutes?: number;
  breakMinutes?: number;
  days: { date: string; slots: Slot[] }[];
}

// ---- content (public) ---------------------------------------------------------

export interface BlogPost extends Open {
  id?: string | number;
  slug: string;
  title: string;
  excerpt?: string | null;
  featured_image?: string | null;
  published_at?: string | null;
  content?: string;
}

/** GET /blogs's `pagination` (koott-b blogController). */
export interface BlogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
}

/** One of GET /blogs/topics's `topics` (koott-b story 6.4). */
export interface BlogTopic {
  slug: string;
  label: string;
  sort_order?: number;
  post_count?: number;
  categories?: string[];
}

/** A job (koott-b 6.4 adds `team`; null when HR set none). */
export type CareerTeam = 'clinical' | 'care' | 'builders';

export interface Career extends Open {
  id?: string | number;
  slug: string;
  title: string;
  team?: CareerTeam | null;
}

/** An event page (koott-b 0042 times; 6.4 adds the cancelled state). */
export interface EventPage extends Open {
  id?: string | number;
  slug: string;
  title?: string;
  starts_at?: string | null;
  ends_at?: string | null;
  cancelled?: boolean;
  cancelled_at?: string | null;
}

/**
 * The signed-in user's registration for one event (koott-b 6.4,
 * GET/POST/DELETE /events/:slug/registration). `joinUrl` is the event's session
 * link: koott-b sends it only to its registered user, and koott-f keeps it in
 * the browser's memory only (never in the page HTML, a URL or storage).
 */
export interface EventRegistration {
  registered: boolean;
  registeredAt: string | null;
  joinUrl: string | null;
}

export interface CmsPage extends Open {
  id?: string | number;
  slug: string;
  title?: string;
  status?: string;
}

// ---- the signed-in client -------------------------------------------------------

export interface SessionTherapist extends Open {
  id: string;
  first_name: string;
  last_name: string;
  designation?: string | null;
  cover_image_url?: string | null;
}

export interface ClientProfile extends Open {
  id: string;
  user_id?: string;
  first_name?: string | null;
  last_name?: string | null;
  phone_number?: string | null;
  email?: string | null;
  time_zone?: string | null;
}

export interface ClientSession extends Open {
  id: string;
  status: string;
  scheduled_date: string;
  scheduled_time: string;
  psychologist_id?: string;
  psychologist?: SessionTherapist;
  google_meet_link?: string | null;
  package_id?: string | null;
  package_group_id?: string | null;
  price?: number;
  amount?: number;
  rating?: number | null;
  session_type?: string;
  created_at?: string;
}

export interface Refund extends Open {
  id: string;
  session_id: string;
  status: string;
  currency?: string;
  amount_paid?: number | null;
  amount_suggested?: number | null;
  amount_refunded?: number | null;
  created_at?: string;
  refunded_at?: string | null;
  session?: ClientSession | null;
}

export interface Payment extends Open {
  id: string;
  amount?: number;
  status?: string;
  created_at?: string;
}

export interface ClientUser extends Open {
  id: string;
  role: string;
  email?: string | null;
  phone_number?: string | null;
  profile?: ClientProfile;
}

/** The answer to a sign-in: koott-b's token and the user. */
export interface SignIn extends Open {
  token: string;
  user: ClientUser;
}

export interface PaymentOrder extends Open {
  orderId?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  key?: string;
}

/** Envelope types the client section resolves to (the whole body, as before). */
export type ProfileAnswer = Envelope<{ client: ClientProfile }>;
export type SessionsAnswer = Envelope<{ sessions: ClientSession[] } & Open>;
export type SessionAnswer = Envelope<{ session: ClientSession }>;
export type RefundsAnswer = Envelope<{ refunds: Refund[] } & Open>;
export type PaymentsAnswer = Envelope<{ payments: Payment[] } & Open>;
export type Answer<T = Open> = Envelope<T>;
