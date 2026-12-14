package com.restaurantbooking.api.menu;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** TC-062: exact money parsing and formatting (NFR-010). */
class MoneyTest {

	@ParameterizedTest
	@CsvSource({ "12.5,12.50", "0,0.00", "0.1,0.10", "7,7.00", "99999999.99,99999999.99", "00012.30,12.30" })
	void parsesExactAmounts(String input, String formatted) {
		BigDecimal amount = Money.parseAmount(input).orElseThrow();
		assertThat(amount.scale()).isEqualTo(2);
		assertThat(new Money(amount, "USD").formattedAmount()).isEqualTo(formatted);
	}

	@ParameterizedTest
	@ValueSource(strings = { "-1", "1.005", "1e3", "1,50", " 1.00", "1.", ".5", "", "100000000", "NaN", "0x10" })
	void rejectsInvalidAmounts(String input) {
		assertThat(Money.parseAmount(input)).isEmpty();
	}

	@org.junit.jupiter.api.Test
	void rejectsNumbersAndOtherCurrencies() {
		assertThat(Money.parseAmount(12.5)).isEmpty();
		assertThat(Money.parseAmount(null)).isEmpty();
		assertThat(Money.isSupportedCurrency("USD")).isTrue();
		assertThat(Money.isSupportedCurrency("usd")).isFalse();
		assertThat(Money.isSupportedCurrency("KHR")).isFalse();
	}
}
