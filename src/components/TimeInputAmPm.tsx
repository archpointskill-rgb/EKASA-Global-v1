import { parseTime24To12, to24HourTime } from '../utils/dateTimeFormat';

interface TimeInputAmPmProps {
  label?: string;
  value: string; // canonical 24-hour HH:mm
  onChange: (hhmm24: string) => void;
  required?: boolean;
  disabled?: boolean;
  compact?: boolean;
  showPreview?: boolean;
  ariaLabel?: string;
}

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);

/**
 * Unambiguous 12-hour AM/PM time selector (HH : MM AM/PM).
 * Emits canonical 24-hour HH:mm for Vedic Astrology ephemeris & Firestore storage.
 */
export function TimeInputAmPm({
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  compact = false,
  showPreview = true,
  ariaLabel = 'Time in 12-hour AM/PM format',
}: TimeInputAmPmProps) {
  const { hour12, minute, meridiem } = parseTime24To12(value || '09:00');

  const update = (nextHour: number, nextMin: number, nextMeridiem: 'AM' | 'PM') => {
    onChange(to24HourTime(nextHour, nextMin, nextMeridiem));
  };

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
        <select
          aria-label="Hour (1 to 12)"
          disabled={disabled}
          value={hour12}
          onChange={(e) => update(Number(e.target.value), minute, meridiem)}
          className={`w-12 text-center font-mono ${textSize} text-slate-900 bg-transparent focus:outline-none cursor-pointer`}
        >
          {HOURS_12.map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}
            </option>
          ))}
        </select>
        <span className="text-slate-400 font-mono font-semibold select-none">:</span>
        <select
          aria-label="Minute (00 to 59)"
          disabled={disabled}
          value={minute}
          onChange={(e) => update(hour12, Number(e.target.value), meridiem)}
          className={`w-12 text-center font-mono ${textSize} text-slate-900 bg-transparent focus:outline-none cursor-pointer`}
        >
          {MINUTES_60.map((m) => (
            <option key={m} value={m}>
              {String(m).padStart(2, '0')}
            </option>
          ))}
        </select>

        <div className="ml-auto inline-flex rounded border border-slate-200 overflow-hidden shrink-0">
          {(['AM', 'PM'] as const).map((period) => {
            const active = meridiem === period;
            return (
              <button
                key={period}
                type="button"
                disabled={disabled}
                onClick={() => update(hour12, minute, period)}
                className={`px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {period}
              </button>
            );
          })}
        </div>
      </div>

      {showPreview && !compact && (
        <div className="text-[11px] text-slate-500 px-0.5">
          {String(hour12).padStart(2, '0')}:{String(minute).padStart(2, '0')} {meridiem} (24h:{' '}
          {to24HourTime(hour12, minute, meridiem)})
        </div>
      )}
    </div>
  );
}
