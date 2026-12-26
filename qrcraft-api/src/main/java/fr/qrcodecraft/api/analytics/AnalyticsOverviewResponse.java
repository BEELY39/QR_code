package fr.qrcodecraft.api.analytics;

import java.util.List;
import java.util.UUID;

/**
 * Réponse agrégée de {@code GET /api/analytics/overview} (Ticket 17.2).
 * Toutes les valeurs proviennent d'agrégats SQL {@code GROUP BY} — aucune donnée IP.
 */
public record AnalyticsOverviewResponse(
		String period,
		String timeZone,
		long totalScans,
		long previousPeriodScans,
		Integer trendPercent,
		String trendLabel,
		String peakRange,
		String peakCompact,
		String peakNote,
		int mobileSharePct,
		int iosPct,
		int androidPct,
		int desktopPct,
		String topCountryCode,
		int topCountryPct,
		List<CountryShareDto> countryBreakdown,
		TimeSlotBreakdownDto timeSlots,
		String recommendationTitle,
		String recommendationDesc,
		List<CurvePointDto> hourlySeries,
		List<CurvePointDto> velocitySeries,
		List<QrScanSummaryDto> qrSummaries) {

	public record TimeSlotBreakdownDto(
			int nightPct,
			int morningPct,
			int afternoonPct,
			int eveningPct) {
	}

	public record CountryShareDto(
			String countryCode,
			long scans,
			int sharePct) {
	}

	public record CurvePointDto(
			String label,
			long scans) {
	}

	public record QrScanSummaryDto(
			UUID qrCodeId,
			long scans7d,
			String peakRange) {
	}

}
