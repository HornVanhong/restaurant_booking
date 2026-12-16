/** Mirrors of the public and customer response shapes (SPEC-002 §3.4, SPEC-003 §3.4). */
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Cuisine {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
}

export interface Province {
  code: string;
  name: string;
}

export interface RestaurantSummary {
  id: string;
  slug: string;
  name: string;
  priceLevel: number | null;
  province: Province | null;
  locality: string | null;
  cuisines: Cuisine[];
  coverImage: { url: string; altText: string | null } | null;
}

export interface Interval {
  day: number;
  opens: string;
  closes: string;
}

export interface HoursException {
  date: string;
  closed: boolean;
  intervals: { opens: string; closes: string }[];
  note: string | null;
}

export interface BookingInfo {
  partySizeMin: number;
  partySizeMax: number;
  horizonDays: number;
  slotIntervalMinutes: number;
  durationMinutes: number;
  customerCancelCutoffMinutes: number;
  bookable: boolean;
}

export interface RestaurantDetail extends RestaurantSummary {
  description: string | null;
  phone: string | null;
  website: string | null;
  timeZone: string;
  address: {
    line: string | null;
    locality: string | null;
    province: Province | null;
    latitude: number | null;
    longitude: number | null;
  } | null;
  images: { url: string; altText: string | null; cover: boolean }[];
  openingHours: { weekly: Interval[]; exceptions: HoursException[] };
  booking: BookingInfo;
}

export interface Money {
  amount: string;
  currency: string;
}

export interface PublicMenu {
  sections: {
    id: string;
    name: string;
    description: string | null;
    items: { id: string; name: string; description: string | null; price: Money }[];
  }[];
}

export interface Availability {
  date: string;
  timeZone: string;
  partySize: number;
  durationMinutes: number;
  slots: { time: string; startsAt: string }[];
}

export type ReservationStatus = "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

export interface Reservation {
  id: string;
  reference: string;
  status: ReservationStatus;
  restaurant: { slug: string; name: string; timeZone: string };
  startsAt: string;
  endsAt: string;
  localDate: string;
  localTime: string;
  partySize: number;
  notes: string | null;
  cancellable: boolean;
  cancellationDeadline: string;
  cancelledBy: "CUSTOMER" | "RESTAURANT" | "ADMIN" | null;
  cancellationReason: string | null;
  createdAt: string;
}

/** Owner response shapes (SPEC-002 §3, SPEC-003 §3.4, SPEC-005 §3.1). */
export type RestaurantStatus = "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";

export interface OwnerRestaurantSummary {
  id: string;
  slug: string;
  name: string;
  status: RestaurantStatus;
  statusReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerRestaurant extends OwnerRestaurantSummary {
  description: string | null;
  phone: string | null;
  website: string | null;
  priceLevel: number | null;
  timeZone: string;
  address: {
    line: string | null;
    locality: string | null;
    province: Province | null;
    latitude: number | null;
    longitude: number | null;
  };
  cuisines: Cuisine[];
}

export interface AddressInput {
  line: string;
  locality: string | null;
  province: string;
  latitude: number | null;
  longitude: number | null;
}

/** Create and PATCH body: an absent property is unchanged, `null` clears it. */
export interface RestaurantInput {
  name?: string;
  description?: string | null;
  phone?: string | null;
  website?: string | null;
  priceLevel?: number | null;
  timeZone?: string;
  address?: AddressInput | null;
  cuisineIds?: string[];
}

export interface OwnerImage {
  id: string;
  url: string;
  altText: string;
  position: number;
  cover: boolean;
}

export interface OwnerMenuItem {
  id: string;
  sectionId: string;
  name: string;
  description: string | null;
  price: Money;
  position: number;
  visible: boolean;
}

export interface OwnerMenuSection {
  id: string;
  name: string;
  description: string | null;
  position: number;
  visible: boolean;
  items: OwnerMenuItem[];
}

export interface DiningTable {
  id: string;
  label: string;
  minCapacity: number;
  capacity: number;
  area: string | null;
  active: boolean;
}

export interface BookingSettings {
  slotIntervalMinutes: number;
  durationMinutes: number;
  bufferMinutes: number;
  horizonDays: number;
  minLeadMinutes: number;
  partySizeMin: number;
  partySizeMax: number;
  customerCancelCutoffMinutes: number;
}

export interface OwnerReservation {
  id: string;
  reference: string;
  status: ReservationStatus;
  startsAt: string;
  endsAt: string;
  localDate: string;
  localTime: string;
  partySize: number;
  table: { id: string; label: string };
  guest: { name: string; phone: string | null };
  notes: string | null;
  cancelledBy: "CUSTOMER" | "RESTAURANT" | "ADMIN" | null;
  cancellationReason: string | null;
  /** How it was made: online by a customer, or entered by the owner (FR-034). */
  source: ReservationSource;
}

export type ReservationSource = "ONLINE" | "PHONE" | "WALK_IN";

/** A Telegram chat that receives a restaurant's booking alerts (FR-035, SPEC-011 §3). */
export interface TelegramChat {
  id: string;
  type: "private" | "group" | "supergroup";
  title: string | null;
  linkedAt: string;
  lastResult: "SENT" | "FAILED" | null;
  lastResultAt: string | null;
  lastError: string | null;
}

export interface TelegramSettings {
  /** Telegram is set up on this platform. */
  enabled: boolean;
  /** The bot answered; false while Telegram cannot be reached. */
  available: boolean;
  botUsername: string | null;
  chats: TelegramChat[];
  maxChats: number;
}

export interface TelegramLinkCode {
  privateChatUrl: string;
  groupChatUrl: string;
  expiresAt: string;
}

export interface StatusTotals {
  reservations: number;
  covers: number;
}

export interface AnalyticsDay {
  date: string;
  confirmed: number;
  completed: number;
  cancelled: number;
  noShow: number;
  covers: number;
}

export interface Analytics {
  from: string;
  to: string;
  timeZone: string;
  totals: StatusTotals;
  byStatus: Record<ReservationStatus, StatusTotals>;
  days: AnalyticsDay[];
}
