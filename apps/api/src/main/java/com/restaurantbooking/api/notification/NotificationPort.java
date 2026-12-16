package com.restaurantbooking.api.notification;

import java.util.UUID;

/**
 * Where reservation changes are reported for delivery (D-009 as amended 2026-12-16). Called inside the transaction of
 * the change, so a rolled-back change reports nothing (NFR-016). Delivery happens later, never in the request.
 */
public interface NotificationPort {

	void reservationChanged(UUID reservationId, AlertEvent event);
}
