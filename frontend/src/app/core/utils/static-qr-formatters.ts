import {
  EmailConfig,
  EventConfig,
  LocationConfig,
  PhoneConfig,
  SmsConfig,
  VCardConfig,
} from '../models/live-qr.model';

const DEFAULT_LATITUDE = 48.856614;
const DEFAULT_LONGITUDE = 2.352222;

/** Échappe une valeur vCard 3.0 (RFC 2426) et neutralise toute injection CRLF. */
export function escapeVCardValue(value: string): string {
  if (!value) {
    return '';
  }
  const singleLine = value.replace(/[\r\n]+/g, ' ').trim();
  return singleLine.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

/** Échappe une valeur iCalendar (RFC 5545) et neutralise toute injection CRLF. */
export function escapeICalValue(value: string): string {
  if (!value) {
    return '';
  }
  const singleLine = value.replace(/[\r\n]+/g, ' ').trim();
  return singleLine.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

/** Nettoie un numéro de téléphone tout en préservant le préfixe international `+`. */
export function sanitizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (!digits) {
    return '';
  }
  return hasPlus ? `+${digits}` : digits;
}

/** Normalise une URL de site web en ajoutant `https://` si aucun schéma HTTP(S) n'est présent. */
function normalizeWebsiteUrl(raw: string): string {
  const trimmed = raw.replace(/[\r\n]+/g, '').trim();
  if (!trimmed) {
    return '';
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/**
 * Formate une fiche contact au standard vCard 3.0 (RFC 2426), reconnu nativement par iOS et Android.
 */
export function formatVCardPayload(config: VCardConfig): string {
  const firstName = escapeVCardValue(config.firstName);
  const lastName = escapeVCardValue(config.lastName);
  const fullName = [firstName, lastName].filter((part) => part.length > 0).join(' ') || 'Contact QRCraft';

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${lastName};${firstName};;;`,
    `FN:${fullName}`,
  ];

  for (const entry of config.phones) {
    const cleaned = sanitizePhoneNumber(entry.number);
    if (cleaned.length > 0) {
      lines.push(`TEL;TYPE=${entry.type}:${cleaned}`);
    }
  }

  const company = escapeVCardValue(config.company);
  if (company.length > 0) {
    lines.push(`ORG:${company}`);
  }

  const jobTitle = escapeVCardValue(config.jobTitle);
  if (jobTitle.length > 0) {
    lines.push(`TITLE:${jobTitle}`);
  }

  const address = escapeVCardValue(config.address);
  if (address.length > 0) {
    lines.push(`ADR;TYPE=WORK:;;${address};;;;`);
  }

  const email = config.email.replace(/[\r\n]+/g, '').trim();
  if (email.length > 0) {
    lines.push(`EMAIL:${email}`);
  }

  const website = normalizeWebsiteUrl(config.website);
  if (website.length > 0) {
    lines.push(`URL:${website}`);
  }

  lines.push('END:VCARD');
  return lines.join('\n');
}

/**
 * Formate un QR code E-mail selon le schéma standard `mailto:`.
 */
export function formatEmailPayload(config: EmailConfig): string {
  const email = config.email.replace(/[\r\n]+/g, '').trim();
  const params: string[] = [];

  const subject = config.subject.trim();
  if (subject.length > 0) {
    params.push(`subject=${encodeURIComponent(subject)}`);
  }

  const message = config.message.trim();
  if (message.length > 0) {
    params.push(`body=${encodeURIComponent(message)}`);
  }

  return params.length > 0 ? `mailto:${email}?${params.join('&')}` : `mailto:${email}`;
}

/**
 * Formate un QR code SMS au format `SMSTO:<numero>:<message>` (standard universel iOS & Android).
 */
export function formatSmsPayload(config: SmsConfig): string {
  const phone = sanitizePhoneNumber(config.phone);
  const message = config.message.replace(/\r\n/g, '\n').trim();
  return `SMSTO:${phone}:${message}`;
}

/**
 * Formate un QR code appel téléphonique au format `tel:<numero>`.
 */
export function formatPhonePayload(config: PhoneConfig): string {
  const phone = sanitizePhoneNumber(config.phone);
  return `tel:${phone}`;
}

/** Parse une coordonnée numérique (virgule ou point) et la borne dans `[min, max]`. */
function parseClampedCoordinate(raw: string, min: number, max: number, fallback: number): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) {
    return fallback;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

/**
 * Formate un QR code localisation GPS au format standard `geo:<lat>,<lng>`.
 */
export function formatLocationPayload(config: LocationConfig): string {
  const lat = parseClampedCoordinate(config.latitude, -90, 90, DEFAULT_LATITUDE);
  const lng = parseClampedCoordinate(config.longitude, -180, 180, DEFAULT_LONGITUDE);
  return `geo:${lat},${lng}`;
}

/** Convertit une date HTML `YYYY-MM-DD` en jeton iCalendar `YYYYMMDD`. */
function formatICalDate(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return null;
  }
  return `${match[1]}${match[2]}${match[3]}`;
}

/**
 * Formate un QR code Événement au format iCalendar RFC 5545 (`BEGIN:VEVENT` … `END:VEVENT`).
 */
export function formatEventPayload(config: EventConfig): string {
  const title = escapeICalValue(config.title) || 'Événement QRCraft';
  const location = escapeICalValue(config.location);
  const start = formatICalDate(config.startDate);
  const rawEnd = formatICalDate(config.endDate);
  const end = start && rawEnd && rawEnd >= start ? rawEnd : start;

  const lines: string[] = ['BEGIN:VEVENT', `SUMMARY:${title}`];

  if (location.length > 0) {
    lines.push(`LOCATION:${location}`);
  }
  if (start) {
    lines.push(`DTSTART;VALUE=DATE:${start}`);
  }
  if (end) {
    lines.push(`DTEND;VALUE=DATE:${end}`);
  }

  lines.push('END:VEVENT');
  return lines.join('\n');
}
