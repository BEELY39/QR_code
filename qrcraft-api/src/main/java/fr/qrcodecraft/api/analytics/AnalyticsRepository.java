package fr.qrcodecraft.api.analytics;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Requêtes d'agrégation analytique 100 % SQL ({@code GROUP BY}, {@code AT TIME ZONE :tz})
 * projetées directement dans des Java {@code record} (Ticket 17.1).
 *
 * <p>Garanties mémoire & sécurité :
 * <ul>
 *   <li>Aucun {@code findAll()} ni chargement des lignes {@code scans} en RAM.</li>
 *   <li>Isolation stricte par propriétaire via {@code INNER JOIN qr_codes q ... WHERE q.user_id = :userId}.</li>
 * </ul>
 */
@Repository
public class AnalyticsRepository {

	private final NamedParameterJdbcTemplate jdbc;

	public AnalyticsRepository(NamedParameterJdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public record DeviceOsCount(String deviceClass, String osName, long scanCount) {
	}

	public record CountryCount(String countryCode, long scanCount) {
	}

	public record QrTwoHourBucket(UUID qrCodeId, int twoHourBucket, long scanCount) {
	}

	public long countScans(UUID userId, UUID qrCodeId, Instant fromInclusive, Instant toExclusive) {
		StringBuilder sql = new StringBuilder("""
				SELECT COUNT(*)
				FROM scans s
				INNER JOIN qr_codes q ON q.id = s.qr_code_id
				WHERE q.user_id = :userId
				""");
		MapSqlParameterSource params = baseParams(userId, qrCodeId, fromInclusive, toExclusive, sql);
		Long count = jdbc.queryForObject(sql.toString(), params, Long.class);
		return count != null ? count : 0L;
	}

	public Map<Integer, Long> aggregateByLocalHour(UUID userId, UUID qrCodeId, Instant fromInclusive, String timeZone) {
		StringBuilder sql = new StringBuilder("""
				SELECT EXTRACT(HOUR FROM s.scanned_at AT TIME ZONE :tz)::int AS local_hour,
				       COUNT(*) AS scan_count
				FROM scans s
				INNER JOIN qr_codes q ON q.id = s.qr_code_id
				WHERE q.user_id = :userId
				""");
		MapSqlParameterSource params = baseParams(userId, qrCodeId, fromInclusive, null, sql);
		params.addValue("tz", timeZone);
		sql.append(" GROUP BY local_hour");

		Map<Integer, Long> result = new HashMap<>();
		jdbc.query(sql.toString(), params, rs -> {
			result.put(rs.getInt("local_hour"), rs.getLong("scan_count"));
		});
		return result;
	}

	public Map<Integer, Long> aggregateVelocityBuckets(UUID userId, UUID qrCodeId, Instant fromInclusive) {
		StringBuilder sql = new StringBuilder("""
				SELECT CASE
				           WHEN EXTRACT(EPOCH FROM (s.scanned_at - q.created_at)) < 3600 THEN 0
				           WHEN EXTRACT(EPOCH FROM (s.scanned_at - q.created_at)) < 10800 THEN 1
				           WHEN EXTRACT(EPOCH FROM (s.scanned_at - q.created_at)) < 28800 THEN 2
				           WHEN EXTRACT(EPOCH FROM (s.scanned_at - q.created_at)) < 57600 THEN 3
				           WHEN EXTRACT(EPOCH FROM (s.scanned_at - q.created_at)) < 115200 THEN 4
				           ELSE 5
				       END AS velocity_bucket,
				       COUNT(*) AS scan_count
				FROM scans s
				INNER JOIN qr_codes q ON q.id = s.qr_code_id
				WHERE q.user_id = :userId
				""");
		MapSqlParameterSource params = baseParams(userId, qrCodeId, fromInclusive, null, sql);
		sql.append(" GROUP BY velocity_bucket");

		Map<Integer, Long> result = new HashMap<>();
		jdbc.query(sql.toString(), params, rs -> {
			result.put(rs.getInt("velocity_bucket"), rs.getLong("scan_count"));
		});
		return result;
	}

	public List<DeviceOsCount> aggregateDeviceOs(UUID userId, UUID qrCodeId, Instant fromInclusive) {
		StringBuilder sql = new StringBuilder("""
				SELECT COALESCE(s.device_class, 'DESKTOP') AS device_class,
				       COALESCE(s.os_name, 'Autre') AS os_name,
				       COUNT(*) AS scan_count
				FROM scans s
				INNER JOIN qr_codes q ON q.id = s.qr_code_id
				WHERE q.user_id = :userId
				""");
		MapSqlParameterSource params = baseParams(userId, qrCodeId, fromInclusive, null, sql);
		sql.append(" GROUP BY 1, 2");

		return jdbc.query(sql.toString(), params, (rs, rowNum) -> new DeviceOsCount(
				rs.getString("device_class"),
				rs.getString("os_name"),
				rs.getLong("scan_count")));
	}

	public List<CountryCount> aggregateCountries(UUID userId, UUID qrCodeId, Instant fromInclusive) {
		StringBuilder sql = new StringBuilder("""
				SELECT TRIM(s.country_code) AS country_code,
				       COUNT(*) AS scan_count
				FROM scans s
				INNER JOIN qr_codes q ON q.id = s.qr_code_id
				WHERE q.user_id = :userId
				  AND s.country_code IS NOT NULL
				""");
		MapSqlParameterSource params = baseParams(userId, qrCodeId, fromInclusive, null, sql);
		sql.append(" GROUP BY TRIM(s.country_code) ORDER BY scan_count DESC, country_code ASC LIMIT 5");

		return jdbc.query(sql.toString(), params, (rs, rowNum) -> new CountryCount(
				rs.getString("country_code"),
				rs.getLong("scan_count")));
	}

	public List<QrTwoHourBucket> aggregateQrTwoHourBuckets(UUID userId, Instant fromInclusive, String timeZone) {
		StringBuilder sql = new StringBuilder("""
				SELECT s.qr_code_id AS qr_code_id,
				       (EXTRACT(HOUR FROM s.scanned_at AT TIME ZONE :tz)::int / 2) * 2 AS two_hour_bucket,
				       COUNT(*) AS scan_count
				FROM scans s
				INNER JOIN qr_codes q ON q.id = s.qr_code_id
				WHERE q.user_id = :userId
				""");
		MapSqlParameterSource params = baseParams(userId, null, fromInclusive, null, sql);
		params.addValue("tz", timeZone);
		sql.append(" GROUP BY s.qr_code_id, two_hour_bucket");

		return jdbc.query(sql.toString(), params, (rs, rowNum) -> new QrTwoHourBucket(
				rs.getObject("qr_code_id", UUID.class),
				rs.getInt("two_hour_bucket"),
				rs.getLong("scan_count")));
	}

	private static MapSqlParameterSource baseParams(UUID userId, UUID qrCodeId, Instant fromInclusive,
			Instant toExclusive, StringBuilder sql) {
		MapSqlParameterSource params = new MapSqlParameterSource("userId", userId);
		if (qrCodeId != null) {
			sql.append(" AND s.qr_code_id = :qrCodeId");
			params.addValue("qrCodeId", qrCodeId);
		}
		if (fromInclusive != null) {
			sql.append(" AND s.scanned_at >= :fromInclusive");
			params.addValue("fromInclusive", OffsetDateTime.ofInstant(fromInclusive, ZoneOffset.UTC));
		}
		if (toExclusive != null) {
			sql.append(" AND s.scanned_at < :toExclusive");
			params.addValue("toExclusive", OffsetDateTime.ofInstant(toExclusive, ZoneOffset.UTC));
		}
		return params;
	}

}
