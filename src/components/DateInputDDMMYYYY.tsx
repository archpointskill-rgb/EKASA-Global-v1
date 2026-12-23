import { useEffect, useRef, useState } from 'react';
import {
  MONTH_SHORT_NAMES,
  buildIsoDate,
  daysInMonth,
  formatDateDDMMYYYY,
  formatDateReadable,
  parseIsoDateParts,
} from '../utils/dateTimeFormat';

interface DateInputDDMMYYYYProps {
  label?: string;
  value: string; // canonical YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  required?: boolean;
  disabled?: boolean;
  compact?: boolean;
  showPreview?: boolean;
  minYear?: number;
  maxYear?: number;
  ariaLabel?: string;
}

/**
 * Unambiguous Day (number) / Month / Year (DD/MM/YYYY) input.
 * Eliminates browser-locale MM/DD/YYYY inversion (e.g. 6 March vs 3 June)
 * while emitting canonical YYYY-MM-DD for Firestore and Vedic Astrology math.
 */
export function DateInputDDMMYYYY({
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  compact = false,
  showPreview = true,
  minYear = 1900,
  maxYear = 2050,
  ariaLabel = 'Date in DD/MM/YYYY format',
}: DateInputDDMMYYYYProps) {
  const initialParts = parseIsoDateParts(value);
  const [dayText, setDayText] = useState<string>(
    initialParts ? String(initialParts.day).padStart(2, '0') : ''
  );
  const [monthNum, setMonthNum] = useState<string>(
    initialParts ? String(initialParts.month) : ''
  );
  const [yearText, setYearText] = useState<string>(
    initialParts ? String(initialParts.year) : ''
  );

  const monthRef = useRef<HTMLSelectElement | null>(null);
  const yearRef = useRef<HTMLInputElement | null>(null);

  // Sync external value changes (e.g. switching selected client)
  useEffect(() => {
    const parts = parseIsoDateParts(value);
    if (parts) {
      setDayText(String(parts.day).padStart(2, '0'));
      setMonthNum(String(parts.month));
      setYearText(String(parts.year));
    } else if (!value) {
      setDayText('');
      setMonthNum('');
      setYearText('');
    }
  }, [value]);

  const emitIfComplete = (nextDay: string, nextMonth: string, nextYear: string) => {
    const d = Number(nextDay);
    const m = Number(nextMonth);
    const y = Number(nextYear);
    if (!nextDay && !nextMonth && !nextYear) {
      onChange('');
      return;
    }
    if (
      nextDay.length >= 1 &&
      nextMonth.length >= 1 &&
      nextYear.length === 4 &&
      Number.isInteger(d) &&
      Number.isInteger(m) &&
      Number.isInteger(y) &&
      m >= 1 &&
      m <= 12 &&
      y >= minYear &&
      y <= maxYear
    ) {
      const maxD = daysInMonth(y, m);
      const clampedD = Math.max(1, Math.min(maxD, d));
      if (clampedD !== d) {
        setDayText(String(clampedD).padStart(2, '0'));
      }
      onChange(buildIsoDate(y, m, clampedD));
    }
  };

  const handleDayChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    if (digits.length === 2) {
      const n = Number(digits);
      const maxD = monthNum ? daysInMonth(Number(yearText) || 2000, Number(monthNum)) : 31;
      const clamped = n === 0 ? 1 : Math.min(maxD, n);
      const formatted = String(clamped).padStart(2, '0');
      setDayText(formatted);
      emitIfComplete(formatted, monthNum, yearText);
      monthRef.current?.focus();
    } else {
      setDayText(digits);
      emitIfComplete(digits, monthNum, yearText);
    }
  };

  const handleDayBlur = () => {
    if (!dayText) return;
    const n = Number(dayText);
    const maxD = monthNum ? daysInMonth(Number(yearText) || 2000, Number(monthNum)) : 31;
    const clamped = Math.max(1, Math.min(maxD, n || 1));
    const formatted = String(clamped).padStart(2, '0');
    setDayText(formatted);
    emitIfComplete(formatted, monthNum, yearText);
  };

  const handleMonthChange = (nextMonth: string) => {
    setMonthNum(nextMonth);
    let adjustedDay = dayText;
    if (nextMonth && dayText) {
      const maxD = daysInMonth(Number(yearText) || 2000, Number(nextMonth));
      const dNum = Number(dayText);
      if (dNum > maxD) {
        adjustedDay = String(maxD).padStart(2, '0');
        setDayText(adjustedDay);
      }
    }
    emitIfComplete(adjustedDay, nextMonth, yearText);
    if (nextMonth && yearText.length < 4) {
      yearRef.current?.focus();
    }
  };

  const handleYearChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setYearText(digits);
    emitIfComplete(dayText, monthNum, digits);
  };

  const handleClear = () => {
    setDayText('');
    setMonthNum('');
    setYearText('');
    onChange('');
  };

  const validParts = parseIsoDateParts(value);
  const padY = compact ? 'py-1' : 'py-1.5';
  const textSize = compact ? 'text-xs' : 'text-sm';

  return (
    <div className="space-y-1" aria-label={ariaLabel}>
      {label && (
        <label className="block text-xs font-medium text-slate-700 mb-1">
          {label}
          {required ? ' *' : ''}
        </label>
      )}
      <div
        className={`flex items-center gap-1 border border-slate-300 rounded-md bg-white px-2 ${padY} focus-within:border-[#1E3A5F] focus-within:ring-1 focus-within:ring-[#1E3A5F]/20 ${
          disabled ? 'bg-slate-50 opacity-75' : ''
        }`}
      >
        <input
          type="text"
          inputMode="numeric"
          placeholder="DD"
          aria-label="Day (number)"
          required={required}
          disabled={disabled}
          maxLength={2}
          value={dayText}
          onChange={(e) => handleDayChange(e.target.value)}
          onBlur={handleDayBlur}
          className={`w-9 text-center font-mono ${textSize} text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none`}
        />
        <span className="text-slate-300 font-mono select-none">/</span>
        <select
          ref={monthRef}
          aria-label="Month"
          required={required}
          disabled={disabled}
          value={monthNum}
          onChange={(e) => handleMonthChange(e.target.value)}
          className={`flex-1 min-w-[78px] font-mono ${textSize} text-slate-900 bg-transparent focus:outline-none cursor-pointer`}
        >
          <option value="">MM</option>
          {MONTH_SHORT_NAMES.map((shortName, idx) => {
            const num = idx + 1;
            const padded = String(num).padStart(2, '0');
            return (
              <option key={num} value={String(num)}>
                {padded} - {shortName}
              </option>
            );
          })}
        </select>
        <span className="text-slate-300 font-mono select-none">/</span>
        <input
          ref={yearRef}
          type="text"
          inputMode="numeric"
          placeholder="YYYY"
          aria-label="Year"
          required={required}
          disabled={disabled}
          maxLength={4}
          value={yearText}
          onChange={(e) => handleYearChange(e.target.value)}
          className={`w-12 text-center font-mono ${textSize} text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none`}
        />
        {!required && !disabled && (dayText || monthNum || yearText) && (
          <button
            type="button"
            onClick={handleClear}
            title="Clear date"
            className="text-[11px] text-slate-400 hover:text-slate-700 px-1"
          >
            ×
          </button>
        )}
      </div>

      {showPreview && !compact && (
        <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
          {validParts ? (
            <span className="text-emerald-700 font-medium">
              {formatDateDDMMYYYY(value)} · {formatDateReadable(value)}
            </span>
          ) : (
            <span>Format: DD / MM / YYYY (Day first)</span>
          )}
        </div>
      )}
    </div>
  );
}
