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
