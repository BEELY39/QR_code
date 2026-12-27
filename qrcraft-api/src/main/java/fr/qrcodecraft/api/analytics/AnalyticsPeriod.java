package fr.qrcodecraft.api.analytics;

import java.time.Duration;

/** Périodes d'analyse supportées par {@code /api/analytics/*}. */
public enum AnalyticsPeriod {

	DAYS_7("7j", Duration.ofDays(7)),
	DAYS_30("30j", Duration.ofDays(30)),
	ALL("all", null);

	private final String code;

	private final Duration window;

	AnalyticsPeriod(String code, Duration window) {
		this.code = code;
		this.window = window;
	}

	public String code() {
		return code;
	}

	public Duration window() {
		return window;
	}

	public static AnalyticsPeriod parse(String raw) {
		if (raw == null || raw.isBlank()) {
			return DAYS_7;
		}
		String normalized = raw.trim().toLowerCase();
		for (AnalyticsPeriod period : values()) {
			if (period.code.equals(normalized)) {
				return period;
			}
		}
		throw new InvalidAnalyticsRequestException("Période analytique non supportée");
	}

}
