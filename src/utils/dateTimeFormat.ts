export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_LOOKUP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export interface DateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function daysInMonth(year: number, month: number): number {
  if (!Number.isFinite(month) || month < 1 || month > 12) return 31;
  if (month === 2) {
    const safeYear = Number.isFinite(year) && year > 0 ? year : 2000;
    const isLeap = (safeYear % 4 === 0 && safeYear % 100 !== 0) || safeYear % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function parseIsoDateParts(iso?: string | null): DateParts | null {
  if (!iso || typeof iso !== 'string') return null;
  const trimmed = iso.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1850 || year > 2150 || month < 1 || month > 12) return null;
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

export function buildIsoDate(year: number, month: number, day: number): string {
  const maxDay = daysInMonth(year, month);
  const clampedDay = Math.max(1, Math.min(maxDay, Math.floor(day)));
  const clampedMonth = Math.max(1, Math.min(12, Math.floor(month)));
  const clampedYear = Math.max(1850, Math.min(2150, Math.floor(year)));
  return `${String(clampedYear).padStart(4, '0')}-${String(clampedMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

/**
 * Displays canonical YYYY-MM-DD strictly as DD/MM/YYYY without timezone drift.
 */
export function formatDateDDMMYYYY(iso?: string | null): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) return iso?.trim() || '';
  return `${String(parts.day).padStart(2, '0')}/${String(parts.month).padStart(2, '0')}/${parts.year}`;
}

/**
 * Displays canonical YYYY-MM-DD as "6 March 1996" (day number, full month name, year).
 * Never uses UTC Date parsing that can shift the day in negative timezone offsets.
 */
export function formatDateReadable(iso?: string | null): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) return iso?.trim() || '';
  return `${parts.day} ${MONTH_NAMES[parts.month - 1]} ${parts.year}`;
}

/**
 * Strictly parses DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, or "6 March 1996"
 * into canonical YYYY-MM-DD. Never falls back to US MM/DD/YYYY swapping.
 */
export function parseStrictDDMMYYYY(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Already canonical YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)) {
      return buildIsoDate(year, month, day);
    }
  }

  // Strict DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (Day ALWAYS first!)
  const dmyMatch = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmyMatch) {
    let day = Number(dmyMatch[1]);
    let month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) {
      year += year >= 30 ? 1900 : 2000;
    }
    // Only flip if month > 12 and day <= 12 (clearly an explicit MM/DD/YYYY entry like 06/28/1996)
    if (month > 12 && day <= 12) {
      const tmp = day;
      day = month;
      month = tmp;
    }
    if (year >= 1850 && year <= 2150 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)) {
      return buildIsoDate(year, month, day);
    }
  }

  // Textual Day Month Year: "6 March 1996", "06 Mar 1996", "6-Mar-1996"
  const textDmy = trimmed.match(/^(\d{1,2})[\s,/-]+([a-zA-Z]+)[\s,/-]+(\d{2,4})$/);
  if (textDmy) {
    const day = Number(textDmy[1]);
    const month = MONTH_LOOKUP[textDmy[2].toLowerCase()];
    let year = Number(textDmy[3]);
    if (year < 100) year += year >= 30 ? 1900 : 2000;
    if (month && year >= 1850 && year <= 2150 && day >= 1 && day <= daysInMonth(year, month)) {
      return buildIsoDate(year, month, day);
    }
  }

  // Textual Month Day Year: "March 6, 1996"
  const textMdy = trimmed.match(/^([a-zA-Z]+)[\s,/-]+(\d{1,2})[\s,/-]+(\d{2,4})$/);
  if (textMdy) {
    const month = MONTH_LOOKUP[textMdy[1].toLowerCase()];
    const day = Number(textMdy[2]);
    let year = Number(textMdy[3]);
    if (year < 100) year += year >= 30 ? 1900 : 2000;
    if (month && year >= 1850 && year <= 2150 && day >= 1 && day <= daysInMonth(year, month)) {
      return buildIsoDate(year, month, day);
    }
  }

  return '';
}

export function computeAgeYearsFromIso(iso?: string | null): number | null {
  const parts = parseIsoDateParts(iso);
  if (!parts) return null;
  const now = new Date();
  let age = now.getFullYear() - parts.year;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  if (currentMonth < parts.month || (currentMonth === parts.month && currentDay < parts.day)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export interface Time12Parts {
  hour12: number; // 1..12
  minute: number; // 0..59
  meridiem: 'AM' | 'PM';
}

export function parseTime24To12(hhmm?: string | null): Time12Parts {
  if (!hhmm || typeof hhmm !== 'string') {
    return { hour12: 9, minute: 0, meridiem: 'AM' };
  }
  const trimmed = hhmm.trim();

  // Handle explicit 12-hour input like "06:30 PM" or "6:30am"
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)$/i);
  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = Math.max(0, Math.min(59, Number(ampmMatch[2])));
    const mer = ampmMatch[3].toUpperCase() === 'PM' ? 'PM' : 'AM';
    if (h < 1 || h > 12) h = ((h % 12) + 12) % 12 || 12;
    return { hour12: h, minute: m, meridiem: mer };
  }

  // Standard 24-hour HH:mm or HH:mm:ss
  const m24 = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m24) {
    const h24 = Math.max(0, Math.min(23, Number(m24[1])));
    const m = Math.max(0, Math.min(59, Number(m24[2])));
    const meridiem: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
    const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return { hour12, minute: m, meridiem };
  }

  return { hour12: 9, minute: 0, meridiem: 'AM' };
}

export function to24HourTime(hour12: number, minute: number, meridiem: 'AM' | 'PM'): string {
  const safeH12 = Math.max(1, Math.min(12, Math.floor(hour12)));
  const safeMin = Math.max(0, Math.min(59, Math.floor(minute)));
  let h24 = safeH12 % 12;
  if (meridiem === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(safeMin).padStart(2, '0')}`;
}

export function formatTime12Hour(hhmm24?: string | null): string {
  if (!hhmm24 || !hhmm24.trim()) return '';
  const { hour12, minute, meridiem } = parseTime24To12(hhmm24);
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${meridiem}`;
}
