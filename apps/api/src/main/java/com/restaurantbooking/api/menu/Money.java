package com.restaurantbooking.api.menu;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * An exact amount with an ISO 4217 currency (NFR-010). Amounts travel as JSON strings such as {@code "12.50"} so
 * they never pass through binary floating point.
 */
public record Money(BigDecimal amount, String currency) {

	public static final Set<String> CURRENCIES = Set.of("USD");
	private static final Pattern AMOUNT = Pattern.compile("^\\d{1,8}(\\.\\d{1,2})?$");

	/** Parses a JSON value: only a string matching {@code ^\d{1,8}(\.\d{1,2})?$} is accepted. */
	public static Optional<BigDecimal> parseAmount(Object value) {
		if (!(value instanceof String text) || !AMOUNT.matcher(text).matches()) {
			return Optional.empty();
		}
		return Optional.of(new BigDecimal(text).setScale(2, RoundingMode.UNNECESSARY));
	}

	public static boolean isSupportedCurrency(String currency) {
		return currency != null && CURRENCIES.contains(currency);
	}

	public String formattedAmount() {
		return amount.setScale(2, RoundingMode.UNNECESSARY).toPlainString();
	}

	/** JSON shape {@code {"amount": "12.50", "currency": "USD"}}. */
	public record View(String amount, String currency) {

		public static View of(Money money) {
			return new View(money.formattedAmount(), money.currency());
		}
	}
}
