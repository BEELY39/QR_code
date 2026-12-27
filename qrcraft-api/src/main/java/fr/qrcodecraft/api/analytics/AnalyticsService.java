package fr.qrcodecraft.api.analytics;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fr.qrcodecraft.api.analytics.AnalyticsOverviewResponse.CountryShareDto;
import fr.qrcodecraft.api.analytics.AnalyticsOverviewResponse.CurvePointDto;
import fr.qrcodecraft.api.analytics.AnalyticsOverviewResponse.QrScanSummaryDto;
import fr.qrcodecraft.api.analytics.AnalyticsOverviewResponse.TimeSlotBreakdownDto;
import fr.qrcodecraft.api.qrcode.QrCodeNotFoundException;
import fr.qrcodecraft.api.qrcode.QrCodeRepository;

/**
 * Service métier analytique (Ticket 17.2).
 *
 * <p>Valide strictement le fuseau horaire ({@link ZoneId#of(String)}), l'isolation du propriétaire
 * et délègue tous les comptages/agrégations en SQL pur à {@link AnalyticsRepository}.
 */
@Service
public class AnalyticsService {

	public static final String DEFAULT_TIME_ZONE = "Europe/Paris";

	private static final List<String> HOURLY_LABELS = List.of(
			"06 h", "08 h", "10 h", "12 h", "14 h", "16 h", "18 h", "20 h", "22 h", "00 h");

	private static final List<String> VELOCITY_LABELS = List.of(
			"Sortie", "+2 h", "+6 h", "+12 h", "+24 h", "+48 h");

	private final AnalyticsRepository analyticsRepository;

	private final QrCodeRepository qrCodeRepository;

	private final Clock clock;

	@Autowired
	public AnalyticsService(AnalyticsRepository analyticsRepository, QrCodeRepository qrCodeRepository) {
		this(analyticsRepository, qrCodeRepository, Clock.systemUTC());
	}

	AnalyticsService(AnalyticsRepository analyticsRepository, QrCodeRepository qrCodeRepository, Clock clock) {
		this.analyticsRepository = analyticsRepository;
		this.qrCodeRepository = qrCodeRepository;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public AnalyticsOverviewResponse getOverview(UUID userId, String rawQrCodeId, String rawPeriod, String rawTz) {
		AnalyticsPeriod period = AnalyticsPeriod.parse(rawPeriod);
		String timeZone = validateTimeZone(rawTz);
		UUID qrCodeId = resolveOwnedQrCodeId(userId, rawQrCodeId);

		Instant now = clock.instant();
		Instant fromInclusive = period.window() != null ? now.minus(period.window()) : null;

		long totalScans = analyticsRepository.countScans(userId, qrCodeId, fromInclusive, null);
		long previousPeriodScans = 0L;
		if (period.window() != null) {
			Instant prevFrom = fromInclusive.minus(period.window());
			previousPeriodScans = analyticsRepository.countScans(userId, qrCodeId, prevFrom, fromInclusive);
		}

		Integer trendPercent = computeTrendPercent(period, totalScans, previousPeriodScans);
		String trendLabel = formatTrendLabel(period, totalScans, previousPeriodScans, trendPercent);

		Map<Integer, Long> hourMap = analyticsRepository.aggregateByLocalHour(userId, qrCodeId, fromInclusive, timeZone);
		TimeSlotBreakdownDto timeSlots = computeTimeSlots(hourMap, totalScans);
		List<CurvePointDto> hourlySeries = buildHourlySeries(hourMap);

		PeakWindow peak = computePeakWindow(hourMap, totalScans, timeSlots);

		Map<Integer, Long> velocityMap = analyticsRepository.aggregateVelocityBuckets(userId, qrCodeId, fromInclusive);
		List<CurvePointDto> velocitySeries = buildVelocitySeries(velocityMap);

		List<AnalyticsRepository.DeviceOsCount> deviceRows = analyticsRepository.aggregateDeviceOs(userId, qrCodeId, fromInclusive);
		DeviceSummary deviceSummary = computeDeviceSummary(deviceRows, totalScans);

		List<AnalyticsRepository.CountryCount> countryRows = analyticsRepository.aggregateCountries(userId, qrCodeId, fromInclusive);
		CountrySummary countrySummary = computeCountrySummary(countryRows);

		Recommendation recommendation = computeRecommendation(totalScans, peak, velocityMap);

		Instant sevenDaysAgo = now.minus(Duration.ofDays(7));
		List<QrScanSummaryDto> qrSummaries = buildQrSummaries(
				analyticsRepository.aggregateQrTwoHourBuckets(userId, sevenDaysAgo, timeZone));

		return new AnalyticsOverviewResponse(
				period.code(),
				timeZone,
				totalScans,
				previousPeriodScans,
				trendPercent,
				trendLabel,
				peak.rangeLabel(),
				peak.compactLabel(),
				peak.note(),
				deviceSummary.mobileSharePct(),
				deviceSummary.iosPct(),
				deviceSummary.androidPct(),
				deviceSummary.desktopPct(),
				countrySummary.topCode(),
				countrySummary.topPct(),
				countrySummary.breakdown(),
				timeSlots,
				recommendation.title(),
				recommendation.description(),
				hourlySeries,
				velocitySeries,
				qrSummaries);
	}

	@Transactional(readOnly = true)
	public String exportCsv(UUID userId, String rawQrCodeId, String rawPeriod, String rawTz) {
		AnalyticsOverviewResponse overview = getOverview(userId, rawQrCodeId, rawPeriod, rawTz);
		StringBuilder csv = new StringBuilder();
		// BOM UTF-8 pour ouverture directe dans Excel sans corruption d'accents
		csv.append('\uFEFF');
		csv.append("Indicateur;Valeur\n");
		csv.append("Période;").append(overview.period()).append('\n');
		csv.append("Fuseau horaire;").append(overview.timeZone()).append('\n');
		csv.append("Scans totaux;").append(overview.totalScans()).append('\n');
		csv.append("Tendance;").append(sanitizeCsv(overview.trendLabel())).append('\n');
		csv.append("Meilleur créneau;").append(sanitizeCsv(overview.peakRange())).append('\n');
		csv.append("Part mobile (%);").append(overview.mobileSharePct()).append('\n');
		csv.append("iOS (%);").append(overview.iosPct()).append('\n');
		csv.append("Android (%);").append(overview.androidPct()).append('\n');
		csv.append("Ordinateur & Tablette (%);").append(overview.desktopPct()).append('\n');
		csv.append("Pays principal;").append(overview.topCountryCode() != null ? overview.topCountryCode() : "Non renseigné").append('\n');
		csv.append('\n');
		csv.append("Créneau horaire;Scans\n");
		for (CurvePointDto point : overview.hourlySeries()) {
			csv.append(sanitizeCsv(point.label())).append(';').append(point.scans()).append('\n');
		}
		return csv.toString();
	}

	private static String validateTimeZone(String rawTz) {
		if (rawTz == null || rawTz.isBlank()) {
			return DEFAULT_TIME_ZONE;
		}
		String trimmed = rawTz.trim();
		if (trimmed.length() > 64) {
			throw new InvalidAnalyticsRequestException("Fuseau horaire trop long");
		}
		try {
			return ZoneId.of(trimmed).getId();
		}
		catch (DateTimeException ex) {
			throw new InvalidAnalyticsRequestException("Fuseau horaire invalide");
		}
	}

	private UUID resolveOwnedQrCodeId(UUID userId, String rawQrCodeId) {
		if (rawQrCodeId == null || rawQrCodeId.isBlank() || "all".equalsIgnoreCase(rawQrCodeId.trim())) {
			return null;
		}
		UUID qrCodeId;
		try {
			qrCodeId = UUID.fromString(rawQrCodeId.trim());
		}
		catch (IllegalArgumentException ex) {
			throw new InvalidAnalyticsRequestException("Identifiant de QR code invalide");
		}
		qrCodeRepository.findByIdAndUserId(qrCodeId, userId).orElseThrow(QrCodeNotFoundException::new);
		return qrCodeId;
	}

	private static Integer computeTrendPercent(AnalyticsPeriod period, long current, long previous) {
		if (period.window() == null || previous <= 0) {
			return null;
		}
		return (int) Math.round(((current - previous) * 100.0) / previous);
	}

	private static String formatTrendLabel(AnalyticsPeriod period, long current, long previous, Integer trendPct) {
		if (current == 0) {
			return "Aucun scan enregistré sur la période";
		}
		if (period == AnalyticsPeriod.ALL) {
			return "Cumul depuis la création";
		}
		String unit = period == AnalyticsPeriod.DAYS_7 ? "semaine préc." : "30 j préc.";
		if (trendPct == null) {
			return previous == 0 ? "Nouveaux scans sur la période" : "Stable vs " + unit;
		}
		String sign = trendPct > 0 ? "+" : "";
		return sign + trendPct + " % vs " + unit;
	}

	private static TimeSlotBreakdownDto computeTimeSlots(Map<Integer, Long> hourMap, long totalScans) {
		if (totalScans <= 0) {
			return new TimeSlotBreakdownDto(0, 0, 0, 0);
		}
		long night = sumHours(hourMap, 0, 5);
		long morning = sumHours(hourMap, 6, 11);
		long afternoon = sumHours(hourMap, 12, 17);
		long evening = sumHours(hourMap, 18, 23);

		int nightPct = pct(night, totalScans);
		int morningPct = pct(morning, totalScans);
		int afternoonPct = pct(afternoon, totalScans);
		int eveningPct = Math.max(0, 100 - nightPct - morningPct - afternoonPct);
		return new TimeSlotBreakdownDto(nightPct, morningPct, afternoonPct, eveningPct);
	}

	private static List<CurvePointDto> buildHourlySeries(Map<Integer, Long> hourMap) {
		long[] buckets = new long[] {
			sumHours(hourMap, 6, 7),
			sumHours(hourMap, 8, 9),
			sumHours(hourMap, 10, 11),
			sumHours(hourMap, 12, 13),
			sumHours(hourMap, 14, 15),
			sumHours(hourMap, 16, 17),
			sumHours(hourMap, 18, 19),
			sumHours(hourMap, 20, 21),
			sumHours(hourMap, 22, 23),
			sumHours(hourMap, 0, 5)
		};
		List<CurvePointDto> series = new ArrayList<>(HOURLY_LABELS.size());
		for (int i = 0; i < HOURLY_LABELS.size(); i++) {
			series.add(new CurvePointDto(HOURLY_LABELS.get(i), buckets[i]));
		}
		return series;
	}

	private static List<CurvePointDto> buildVelocitySeries(Map<Integer, Long> velocityMap) {
		List<CurvePointDto> series = new ArrayList<>(VELOCITY_LABELS.size());
		for (int i = 0; i < VELOCITY_LABELS.size(); i++) {
			series.add(new CurvePointDto(VELOCITY_LABELS.get(i), velocityMap.getOrDefault(i, 0L)));
		}
		return series;
	}

	private record PeakWindow(int startHour, long scans, String rangeLabel, String compactLabel, String note) {
	}

	private static PeakWindow computePeakWindow(Map<Integer, Long> hourMap, long totalScans,
			TimeSlotBreakdownDto slots) {
		if (totalScans <= 0) {
			return new PeakWindow(-1, 0L, "—", "—", "En attente des premiers scans");
		}
		int bestStart = 0;
		long bestCount = -1;
		for (int start = 0; start < 24; start += 2) {
			long count = hourMap.getOrDefault(start, 0L) + hourMap.getOrDefault(start + 1, 0L);
			if (count > bestCount) {
				bestCount = count;
				bestStart = start;
			}
		}
		int end = (bestStart + 2) % 24;
		String rangeLabel = String.format(Locale.ROOT, "%02d h – %02d h", bestStart, end);
		String compactLabel = String.format(Locale.ROOT, "%02dh – %02dh", bestStart, end);
		String note;
		if (bestStart >= 18) {
			note = slots.eveningPct() + " % des scans en soirée";
		}
		else if (bestStart >= 12) {
			note = slots.afternoonPct() + " % des scans l'après-midi";
		}
		else if (bestStart >= 6) {
			note = slots.morningPct() + " % des scans le matin";
		}
		else {
			note = slots.nightPct() + " % des scans la nuit";
		}
		return new PeakWindow(bestStart, bestCount, rangeLabel, compactLabel, note);
	}

	private record DeviceSummary(int mobileSharePct, int iosPct, int androidPct, int desktopPct) {
	}

	private static DeviceSummary computeDeviceSummary(List<AnalyticsRepository.DeviceOsCount> rows, long totalScans) {
		if (totalScans <= 0) {
			return new DeviceSummary(0, 0, 0, 0);
		}
		long mobileCount = 0;
		long iosCount = 0;
		long androidCount = 0;

		for (AnalyticsRepository.DeviceOsCount row : rows) {
			String deviceClass = row.deviceClass() != null ? row.deviceClass().toUpperCase(Locale.ROOT) : "";
			String os = row.osName() != null ? row.osName().toLowerCase(Locale.ROOT) : "";

			if ("MOBILE".equals(deviceClass)) {
				mobileCount += row.scanCount();
			}
			if (os.contains("ios") || os.contains("iphone") || os.contains("ipad")) {
				iosCount += row.scanCount();
			}
			else if (os.contains("android")) {
				androidCount += row.scanCount();
			}
		}

		int mobileSharePct = pct(mobileCount, totalScans);
		int iosPct = pct(iosCount, totalScans);
		int androidPct = pct(androidCount, totalScans);
		int desktopPct = Math.max(0, 100 - iosPct - androidPct);
		return new DeviceSummary(mobileSharePct, iosPct, androidPct, desktopPct);
	}

	private record CountrySummary(String topCode, int topPct, List<CountryShareDto> breakdown) {
	}

	private static CountrySummary computeCountrySummary(List<AnalyticsRepository.CountryCount> rows) {
		long totalWithCountry = rows.stream().mapToLong(AnalyticsRepository.CountryCount::scanCount).sum();
		if (totalWithCountry <= 0) {
			return new CountrySummary(null, 0, List.of());
		}
		List<CountryShareDto> breakdown = rows.stream()
			.map(row -> new CountryShareDto(row.countryCode(), row.scanCount(), pct(row.scanCount(), totalWithCountry)))
			.toList();
		CountryShareDto top = breakdown.get(0);
		return new CountrySummary(top.countryCode(), top.sharePct(), breakdown);
	}

	private record Recommendation(String title, String description) {
	}

	private static Recommendation computeRecommendation(long totalScans, PeakWindow peak,
			Map<Integer, Long> velocityMap) {
		if (totalScans <= 0) {
			return new Recommendation(
					"Partagez ou scannez un lien court /r/…",
					"Dès les premiers scans, QRCraft calculera votre créneau optimal en direct.");
		}
		int publishHour = Math.floorMod(peak.startHour() - 2, 24);
		long earlyClicks = velocityMap.getOrDefault(0, 0L) + velocityMap.getOrDefault(1, 0L);
		int earlyPct = pct(earlyClicks, totalScans);
		String title = String.format(Locale.ROOT, "Publiez vers %02d h 00 pour maximiser le pic", publishHour);
		String desc = earlyPct > 0
				? earlyPct + " % des scans arrivent dans les 3 h suivant la mise en ligne (pic observé : " + peak.rangeLabel() + ")."
				: "Pic d'activité mesuré sur la tranche " + peak.rangeLabel() + ".";
		return new Recommendation(title, desc);
	}

	private static List<QrScanSummaryDto> buildQrSummaries(List<AnalyticsRepository.QrTwoHourBucket> rows) {
		Map<UUID, Long> totals = new HashMap<>();
		Map<UUID, Integer> peakHour = new HashMap<>();
		Map<UUID, Long> peakCount = new HashMap<>();

		for (AnalyticsRepository.QrTwoHourBucket row : rows) {
			UUID id = row.qrCodeId();
			totals.merge(id, row.scanCount(), Long::sum);
			if (row.scanCount() > peakCount.getOrDefault(id, -1L)) {
				peakCount.put(id, row.scanCount());
				peakHour.put(id, row.twoHourBucket());
			}
		}

		return totals.entrySet().stream()
			.map(entry -> {
				UUID id = entry.getKey();
				int start = peakHour.getOrDefault(id, 0);
				int end = (start + 2) % 24;
				String range = String.format(Locale.ROOT, "%02d h – %02d h", start, end);
				return new QrScanSummaryDto(id, entry.getValue(), range);
			})
			.toList();
	}

	private static long sumHours(Map<Integer, Long> hourMap, int fromInclusive, int toInclusive) {
		long sum = 0;
		for (int h = fromInclusive; h <= toInclusive; h++) {
			sum += hourMap.getOrDefault(h, 0L);
		}
		return sum;
	}

	private static int pct(long part, long total) {
		if (total <= 0) {
			return 0;
		}
		return (int) Math.round((part * 100.0) / total);
	}

	private static String sanitizeCsv(String value) {
		if (value == null) {
			return "";
		}
		return value.replace(';', ',').replace('\n', ' ').replace('\r', ' ');
	}

}
