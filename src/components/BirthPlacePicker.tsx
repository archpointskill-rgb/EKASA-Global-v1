import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  LocateFixed,
  CheckCircle2,
  Loader2,
  Mountain,
  Globe,
  Map as MapIcon,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ApiClient, type ResolvedGeoMatch } from '../services/ApiClient';
import { useGooglePlaceAutocomplete } from '../hooks/useGooglePlaceAutocomplete';

export interface ResolvedBirthLocation {
  birthPlace: string;
  latitude: number;
  longitude: number;
  altitude?: number;
  timezoneOffset: number;
  resolvedLabel?: string;
}

interface BirthPlacePickerProps {
  value: ResolvedBirthLocation;
  birthDate?: string;
  disabled?: boolean;
  compact?: boolean;
  onChange: (next: ResolvedBirthLocation) => void;
}

const QUICK_CITIES = [
  'Jaipur, Rajasthan, India',
  'New Delhi, India',
  'Mumbai, Maharashtra, India',
  'Bengaluru, Karnataka, India',
];

const HAS_GOOGLE_MAPS_KEY = Boolean(
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()
);

function formatLat(lat: number): string {
  const dir = lat >= 0 ? 'N' : 'S';
  return `${Math.abs(lat).toFixed(4)}° ${dir}`;
}

function formatLng(lng: number): string {
  const dir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lng).toFixed(4)}° ${dir}`;
}

/**
 * Birth Location Picker powered by Google Maps Platform:
 * - Places API (New): AutocompleteSuggestion + Place.fetchFields with session tokens
 * - Maps JavaScript API ElevationService + server-side Elevation & Time Zone enrichment
 * - Interactive @vis.gl/react-google-maps Map + AdvancedMarker preview
 * Docs: https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
export function BirthPlacePicker({
  value,
  birthDate,
  disabled = false,
  compact = false,
  onChange,
}: BirthPlacePickerProps) {
  const placesLib = useMapsLibrary('places');
  const elevationLib = useMapsLibrary('elevation');

  const [queryText, setQueryText] = useState(value.birthPlace || '');
  const [searchActive, setSearchActive] = useState(false);
  const [fallbackMatches, setFallbackMatches] = useState<ResolvedGeoMatch[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMapPreview, setShowMapPreview] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [resolvedStatus, setResolvedStatus] = useState<string>(
    value.resolvedLabel || (value.birthPlace ? `Verified: ${value.birthPlace}` : '')
  );
  const [geoError, setGeoError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const {
    suggestions: googleSuggestions,
    isLoading: googleLoading,
    error: googleError,
    retry: retryGoogle,
    resetSession,
  } = useGooglePlaceAutocomplete(queryText, HAS_GOOGLE_MAPS_KEY && searchActive && !disabled);

  useEffect(() => {
    setQueryText(value.birthPlace || '');
  }, [value.birthPlace]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
        setSearchActive(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  /**
   * Resolves elevation (altitude in meters) via Maps JS ElevationService first,
   * then enriches timezone offset (and fallback elevation) via server proxy /api/geo/google-enrich.
   */
  const enrichCoordinates = useCallback(
    async (
      lat: number,
      lng: number,
      placeLabel: string
    ): Promise<ResolvedBirthLocation> => {
      let jsElevation: number | undefined;

      if (elevationLib?.ElevationService) {
        try {
          const elevator = new elevationLib.ElevationService();
          const elevRes = await elevator.getElevationForLocations({
            locations: [{ lat, lng }],
          });
          if (typeof elevRes.results?.[0]?.elevation === 'number') {
            jsElevation = Math.round(elevRes.results[0].elevation);
          }
        } catch (err) {
          const msg = String(err);
          if (msg.includes('OVER_QUERY_LIMIT') || msg.includes('RESOURCE_EXHAUSTED')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          // Fall through cleanly to server-side enrichment
        }
      }

      try {
        const enriched = await ApiClient.enrichBirthCoordinates(lat, lng, birthDate);
        const finalAltitude =
          jsElevation !== undefined ? jsElevation : enriched.altitude;
        return {
          birthPlace: placeLabel,
          latitude: Number(lat.toFixed(5)),
          longitude: Number(lng.toFixed(5)),
          ...(finalAltitude !== undefined ? { altitude: finalAltitude } : {}),
          timezoneOffset: enriched.timezoneOffset,
          resolvedLabel: `${placeLabel} (${enriched.timezoneName})`,
        };
      } catch {
        const tzApprox =
          lng >= 68 && lng <= 97 && lat >= 6 && lat <= 37
            ? 5.5
            : Math.round((lng / 15) * 2) / 2;
        return {
          birthPlace: placeLabel,
          latitude: Number(lat.toFixed(5)),
          longitude: Number(lng.toFixed(5)),
          ...(jsElevation !== undefined ? { altitude: jsElevation } : {}),
          timezoneOffset: tzApprox,
          resolvedLabel: placeLabel,
        };
      }
    },
    [elevationLib, birthDate]
  );

  const handleSelectGoogleSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const pred = suggestion.placePrediction;
      if (!placesLib || !pred) return;

      setResolving(true);
      setGeoError(null);
      setShowDropdown(false);
      setSearchActive(false);

      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        resetSession();

        const loc = place.location;
        if (!loc) {
          setGeoError('Selected place did not include coordinates. Please try a nearby city.');
          return;
        }

        const lat = loc.lat();
        const lng = loc.lng();
        const label = (place.formattedAddress || place.displayName || pred.text.text || '').trim();

        const resolved = await enrichCoordinates(lat, lng, label);
        setQueryText(resolved.birthPlace);
        setResolvedStatus(`Google Maps verified: ${resolved.birthPlace}`);
        onChangeRef.current(resolved);
      } catch (err) {
        const msg = String(err instanceof Error ? err.message : err || '');
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setGeoError('Could not load details for the selected place. Please try again.');
        console.error('Google Place.fetchFields failed:', err);
      } finally {
        setResolving(false);
      }
    },
    [placesLib, resetSession, enrichCoordinates]
  );

  const lookupFallbackPlace = useCallback(
    async (placeText: string, applyPrimaryIfMatch: boolean) => {
      const trimmed = placeText.trim();
      if (trimmed.length < 2) {
        setFallbackMatches([]);
        return;
      }
      setResolving(true);
      setGeoError(null);
      try {
        const result = await ApiClient.resolveBirthPlace(trimmed, birthDate);
        setFallbackMatches(result.matches || []);
        if (applyPrimaryIfMatch && result.primary) {
          const enriched = await enrichCoordinates(
            result.primary.latitude,
            result.primary.longitude,
            result.primary.placeLabel
          );
          const finalAltitude =
            enriched.altitude !== undefined ? enriched.altitude : result.primary.altitude;
          const nextLoc: ResolvedBirthLocation = {
            birthPlace: result.primary.placeLabel,
            latitude: result.primary.latitude,
            longitude: result.primary.longitude,
            ...(finalAltitude !== undefined ? { altitude: finalAltitude } : {}),
            timezoneOffset: enriched.timezoneOffset ?? result.primary.timezoneOffset,
            resolvedLabel: `Verified: ${result.primary.placeLabel} (${result.primary.timezoneName})`,
          };
          setQueryText(nextLoc.birthPlace);
          setResolvedStatus(`Verified: ${nextLoc.birthPlace}`);
          setShowDropdown(false);
          onChangeRef.current(nextLoc);
        } else if (result.matches.length > 0) {
          setShowDropdown(true);
        }
      } catch {
        // Keep typed text if lookup fails
      } finally {
        setResolving(false);
      }
    },
    [birthDate, enrichCoordinates]
  );

  const handleSelectFallbackMatch = async (match: ResolvedGeoMatch) => {
    setShowDropdown(false);
    setResolving(true);
    try {
      const enriched = await enrichCoordinates(match.latitude, match.longitude, match.placeLabel);
      const finalAltitude =
        enriched.altitude !== undefined ? enriched.altitude : match.altitude;
      const nextLoc: ResolvedBirthLocation = {
        birthPlace: match.placeLabel,
        latitude: match.latitude,
        longitude: match.longitude,
        ...(finalAltitude !== undefined ? { altitude: finalAltitude } : {}),
        timezoneOffset: enriched.timezoneOffset ?? match.timezoneOffset,
        resolvedLabel: `Verified: ${match.placeLabel}`,
      };
      setQueryText(nextLoc.birthPlace);
      setResolvedStatus(`Verified: ${nextLoc.birthPlace}`);
      onChangeRef.current(nextLoc);
    } finally {
      setResolving(false);
    }
  };

  const handleAutoDetectLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Browser location detection is unavailable. Search your birth city above.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const rev = await ApiClient.reverseBirthLocation(
            pos.coords.latitude,
            pos.coords.longitude,
            birthDate
          );
          const enriched = await enrichCoordinates(
            pos.coords.latitude,
            pos.coords.longitude,
            rev.placeLabel
          );
          const nextAltitude =
            enriched.altitude !== undefined
              ? enriched.altitude
              : typeof pos.coords.altitude === 'number' && Number.isFinite(pos.coords.altitude)
                ? Math.round(pos.coords.altitude)
                : undefined;
          const nextLoc: ResolvedBirthLocation = {
            birthPlace: rev.placeLabel,
            latitude: Number(pos.coords.latitude.toFixed(5)),
            longitude: Number(pos.coords.longitude.toFixed(5)),
            ...(nextAltitude !== undefined ? { altitude: nextAltitude } : {}),
            timezoneOffset: enriched.timezoneOffset ?? rev.timezoneOffset,
            resolvedLabel: `Verified: ${rev.placeLabel}`,
          };
          setQueryText(nextLoc.birthPlace);
          setResolvedStatus(`Verified: ${nextLoc.birthPlace}`);
          onChangeRef.current(nextLoc);
        } catch (err) {
          setGeoError(
            err instanceof Error
              ? err.message
              : 'Could not determine city from current device location.'
          );
        } finally {
          setDetectingGps(false);
        }
      },
      () => {
        setDetectingGps(false);
        setGeoError('Location permission denied. Search your Place of Birth above.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleMapClick = async (lat: number, lng: number) => {
    if (disabled) return;
    setResolving(true);
    setGeoError(null);
    try {
      const rev = await ApiClient.reverseBirthLocation(lat, lng, birthDate);
      const enriched = await enrichCoordinates(lat, lng, rev.placeLabel);
      setQueryText(enriched.birthPlace);
      setResolvedStatus(`Pin updated: ${enriched.birthPlace}`);
      onChangeRef.current(enriched);
    } finally {
      setResolving(false);
    }
  };

  const mapCenter = {
    lat: Number.isFinite(value.latitude) ? value.latitude : 26.9124,
    lng: Number.isFinite(value.longitude) ? value.longitude : 75.7873,
  };

  const hasDropdownItems =
    (HAS_GOOGLE_MAPS_KEY && googleSuggestions.length > 0) || fallbackMatches.length > 0;

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-medium text-slate-700">
          Place of Birth (Google Maps · Auto Lat, Long &amp; Altitude)
        </label>
        <div className="flex items-center gap-2.5">
          {HAS_GOOGLE_MAPS_KEY && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setShowMapPreview((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline disabled:opacity-50 whitespace-nowrap"
            >
              <MapIcon className="w-3 h-3" />
              <span>{showMapPreview ? 'Hide Map' : 'Pick on Map'}</span>
              {showMapPreview ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          )}
          <button
            type="button"
            disabled={disabled || detectingGps}
            onClick={handleAutoDetectLocation}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:underline disabled:opacity-50 whitespace-nowrap"
          >
            {detectingGps ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <LocateFixed className="w-3 h-3" />
            )}
            <span>{detectingGps ? 'Detecting...' : 'Use Current GPS'}</span>
          </button>
        </div>
      </div>

      <div className="relative">
        <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          required
          disabled={disabled}
          value={queryText}
          onChange={(e) => {
            const next = e.target.value;
            setQueryText(next);
            setSearchActive(true);
            setShowDropdown(true);
            setResolvedStatus('');
            onChange({
              ...value,
              birthPlace: next,
              resolvedLabel: undefined,
              altitude: undefined,
            });
          }}
          onFocus={() => {
            if (queryText.trim().length >= 2) {
              setSearchActive(true);
              setShowDropdown(true);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && queryText.trim().length >= 2) {
              e.preventDefault();
              if (HAS_GOOGLE_MAPS_KEY && googleSuggestions[0]) {
                void handleSelectGoogleSuggestion(googleSuggestions[0]);
              } else {
                void lookupFallbackPlace(queryText, true);
              }
            }
          }}
          placeholder="Search city or hospital on Google Maps (e.g. Jaipur, India)"
          className={`w-full pl-9 pr-20 ${compact ? 'py-1.5 text-xs' : 'py-2 text-sm'} border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A5F] disabled:bg-slate-50`}
        />
        <button
          type="button"
          disabled={disabled || resolving || googleLoading || queryText.trim().length < 2}
          onClick={() => {
            if (HAS_GOOGLE_MAPS_KEY && googleSuggestions[0]) {
              void handleSelectGoogleSuggestion(googleSuggestions[0]);
            } else {
              void lookupFallbackPlace(queryText, false);
            }
          }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2 py-1 text-[11px] font-medium text-[#1E3A5F] bg-slate-100 hover:bg-slate-200 rounded border border-slate-200 disabled:opacity-50"
        >
          {resolving || googleLoading ? 'Searching...' : 'Search'}
        </button>
      </div>

      {/* Google Maps Places (New) Autocomplete & Fallback Dropdown */}
      {showDropdown && (hasDropdownItems || googleError) && (
        <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
          {HAS_GOOGLE_MAPS_KEY &&
            googleSuggestions.map((suggestion) => {
              const pred = suggestion.placePrediction;
              if (!pred) return null;
              return (
                <button
                  key={pred.placeId || pred.text.text}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    void handleSelectGoogleSuggestion(suggestion);
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[#1E3A5F] shrink-0" />
                    <span className="font-medium text-slate-800 truncate">
                      {pred.text.text}
                    </span>
                  </span>
                  <span className="text-[10px] text-slate-400 shrink-0">Google Maps</span>
                </button>
              );
            })}

          {(!HAS_GOOGLE_MAPS_KEY || googleSuggestions.length === 0) &&
            fallbackMatches.map((m, idx) => (
              <button
                key={`${m.placeLabel}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  void handleSelectFallbackMatch(m);
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between gap-2"
              >
                <span className="font-medium text-slate-800">{m.placeLabel}</span>
                <span className="text-slate-500 shrink-0">{m.timezoneName}</span>
              </button>
            ))}

          {googleError && (
            <div className="px-3 py-2 text-xs text-amber-800 bg-amber-50 flex items-center justify-between gap-2">
              <span>Google Maps search unavailable.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    retryGoogle();
                  }}
                  className="underline font-semibold"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    void lookupFallbackPlace(queryText, false);
                  }}
                  className="underline font-semibold text-[#1E3A5F]"
                >
                  Use City Lookup
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Auto-populated Coordinates, Altitude & Timezone Telemetry Strip */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700">
        <span className="inline-flex items-center gap-1">
          <Globe className="w-3 h-3 text-[#1E3A5F]" />
          <span>
            Lat: <strong>{formatLat(mapCenter.lat)}</strong>
          </span>
        </span>
        <span>
          Long: <strong>{formatLng(mapCenter.lng)}</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <Mountain className="w-3 h-3 text-teal-700" />
          <span>
            Alt:{' '}
            <strong>
              {typeof value.altitude === 'number' && Number.isFinite(value.altitude)
                ? `${Math.round(value.altitude)} m`
                : 'Auto'}
            </strong>
          </span>
        </span>
        <span>
          UTC{' '}
          <strong>
            {value.timezoneOffset >= 0 ? `+${value.timezoneOffset}` : value.timezoneOffset}
          </strong>
        </span>
      </div>

      {/* Optional Interactive Google Map Pin Picker (explicit height prevents CF2 collapse) */}
      {HAS_GOOGLE_MAPS_KEY && showMapPreview && (
        <div className="rounded-md overflow-hidden border border-slate-300 bg-slate-100">
          <div style={{ width: '100%', height: '190px' }}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              center={mapCenter}
              defaultZoom={10}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              onClick={(ev) => {
                const ll = ev.detail?.latLng;
                if (ll) {
                  void handleMapClick(ll.lat, ll.lng);
                }
              }}
            >
              <AdvancedMarker position={mapCenter} title={value.birthPlace || 'Birth Location'} />
            </GoogleMap>
          </div>
          <div className="px-2.5 py-1 bg-white border-t border-slate-200 text-[10px] text-slate-500">
            Click anywhere on Google Maps to fine-tune the exact birth location, longitude, altitude, and timezone.
          </div>
        </div>
      )}

      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_CITIES.map((city) => (
              <button
                key={city}
                type="button"
                disabled={disabled}
                onClick={() => void lookupFallbackPlace(city, true)}
                className="text-[11px] px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                {city.split(',')[0]}
              </button>
            ))}
          </div>

          {resolvedStatus && (
            <div className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[260px]">{resolvedStatus}</span>
            </div>
          )}
        </div>
      )}

      {geoError && <p className="text-xs text-red-600">{geoError}</p>}
    </div>
  );
}
