"use client";

/** Binds each restaurant page to the restaurant loaded by the shell. */
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { Analytics } from "./Analytics";
import { BookingRulesForm } from "./BookingRulesForm";
import { HoursEditor } from "./HoursEditor";
import { MenuEditor } from "./MenuEditor";
import { Overview } from "./Overview";
import { PhotoManager } from "./PhotoManager";
import { ProfileEditor } from "./ProfileEditor";
import { Reservations } from "./Reservations";
import { useRestaurant } from "./RestaurantShell";
import { TablesEditor } from "./TablesEditor";
import { TelegramAlerts } from "./TelegramAlerts";
import { PageTitle } from "./ui";

function Titled({ title, children }: { title: MessageKey; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <>
      <PageTitle>{t(title)}</PageTitle>
      {children}
    </>
  );
}

export function OverviewPage() {
  const { restaurant, setRestaurant, reload } = useRestaurant();
  return <Overview restaurant={restaurant} onChanged={setRestaurant} onReload={reload} />;
}

export function ProfilePage() {
  const { restaurant, setRestaurant, reload } = useRestaurant();
  return (
    <Titled title="owner.nav.profile">
      <ProfileEditor restaurant={restaurant} onSaved={setRestaurant} onReload={reload} />
    </Titled>
  );
}

export function HoursPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.hours">
      <HoursEditor restaurantId={restaurant.id} timeZone={restaurant.timeZone} />
    </Titled>
  );
}

export function PhotosPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.photos">
      <PhotoManager restaurantId={restaurant.id} />
    </Titled>
  );
}

export function MenuPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.menu">
      <MenuEditor restaurantId={restaurant.id} />
    </Titled>
  );
}

export function TablesPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.tables">
      <TablesEditor restaurantId={restaurant.id} />
    </Titled>
  );
}

export function BookingRulesPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.booking">
      <BookingRulesForm restaurantId={restaurant.id} />
    </Titled>
  );
}

export function ReservationsPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.reservations">
      <Reservations
        restaurantId={restaurant.id}
        timeZone={restaurant.timeZone}
        bookable={restaurant.status === "APPROVED"}
      />
    </Titled>
  );
}

export function AnalyticsPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.analytics">
      <Analytics restaurantId={restaurant.id} timeZone={restaurant.timeZone} />
    </Titled>
  );
}

export function AlertsPage() {
  const { restaurant } = useRestaurant();
  return (
    <Titled title="owner.nav.alerts">
      <TelegramAlerts restaurantId={restaurant.id} timeZone={restaurant.timeZone} />
    </Titled>
  );
}
