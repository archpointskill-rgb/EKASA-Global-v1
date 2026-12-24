export interface ResolvedGeoPlace {
  placeLabel: string;
  latitude: number;
  longitude: number;
  altitude?: number;
  timezoneOffset: number;
  timezoneName: string;
  source: 'google_maps' | 'geocoding' | 'catalog';
}

export interface GoogleMapsEnrichmentResult {
  latitude: number;
  longitude: number;
  altitude?: number;
  timezoneOffset: number;
  timezoneName: string;
  quotaExceeded?: boolean;
  source: 'google_maps' | 'fallback';
}

const CITY_CATALOG: Array<{
  keys: string[];
  label: string;
  lat: number;
  lon: number;
  tzName: string;
  tzOffset: number;
}> = [
  { keys: ['jaipur'], label: 'Jaipur, Rajasthan, India', lat: 26.9124, lon: 75.7873, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['delhi', 'new delhi'], label: 'New Delhi, India', lat: 28.6139, lon: 77.209, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['mumbai', 'bombay'], label: 'Mumbai, Maharashtra, India', lat: 19.076, lon: 72.8777, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['pune'], label: 'Pune, Maharashtra, India', lat: 18.5204, lon: 73.8567, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['bengaluru', 'bangalore'], label: 'Bengaluru, Karnataka, India', lat: 12.9716, lon: 77.5946, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['hyderabad'], label: 'Hyderabad, Telangana, India', lat: 17.385, lon: 78.4867, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['chennai', 'madras'], label: 'Chennai, Tamil Nadu, India', lat: 13.0827, lon: 80.2707, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['kolkata', 'calcutta'], label: 'Kolkata, West Bengal, India', lat: 22.5726, lon: 88.3639, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['ahmedabad'], label: 'Ahmedabad, Gujarat, India', lat: 23.0225, lon: 72.5714, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['surat'], label: 'Surat, Gujarat, India', lat: 21.1702, lon: 72.8311, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['udaipur'], label: 'Udaipur, Rajasthan, India', lat: 24.5854, lon: 73.7125, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['jodhpur'], label: 'Jodhpur, Rajasthan, India', lat: 26.2389, lon: 73.0243, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['indore'], label: 'Indore, Madhya Pradesh, India', lat: 22.7196, lon: 75.8577, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['bhopal'], label: 'Bhopal, Madhya Pradesh, India', lat: 23.2599, lon: 77.4126, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['lucknow'], label: 'Lucknow, Uttar Pradesh, India', lat: 26.8467, lon: 80.9462, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['chandigarh'], label: 'Chandigarh, India', lat: 30.7333, lon: 76.7794, tzName: 'Asia/Kolkata', tzOffset: 5.5 },
  { keys: ['dubai'], label: 'Dubai, UAE', lat: 25.2048, lon: 55.2708, tzName: 'Asia/Dubai', tzOffset: 4 },
  { keys: ['singapore'], label: 'Singapore', lat: 1.3521, lon: 103.8198, tzName: 'Asia/Singapore', tzOffset: 8 },
  { keys: ['london'], label: 'London, United Kingdom', lat: 51.5072, lon: -0.1276, tzName: 'Europe/London', tzOffset: 0 },
  { keys: ['new york'], label: 'New York, USA', lat: 40.7128, lon: -74.006, tzName: 'America/New_York', tzOffset: -5 },
  { keys: ['toronto'], label: 'Toronto, Canada', lat: 43.6532, lon: -79.3832, tzName: 'America/Toronto', tzOffset: -5 },
  { keys: ['sydney'], label: 'Sydney, Australia', lat: -33.8688, lon: 151.2093, tzName: 'Australia/Sydney', tzOffset: 10 },
];

export function computeTimezoneOffsetHours(timezoneName: string, birthDate?: string): number {
  try {
    const refDate =
      birthDate && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)
        ? new Date(`${birthDate}T12:00:00Z`)
        : new Date();

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezoneName,
      timeZoneName: 'shortOffset',
    }).formatToParts(refDate);

    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const match = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!match) return 0;
    const sign = match[1] === '-' ? -1 : 1;
    const hours = Number(match[2]);
    const mins = match[3] ? Number(match[3]) : 0;
    return sign * (hours + mins / 60);
  } catch {
    return 5.5;
  }
}

export class GeoResolverService {
  public static async resolvePlace(query: string, birthDate?: string): Promise<ResolvedGeoPlace[]> {
    const clean = query.trim();
    if (!clean) return [];

    // Try live Open-Meteo Geocoding API (no API key required)
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=5&language=en&format=json`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
      if (res.ok) {
        const json = (await res.json()) as {
          results?: Array<{
            name: string;
            admin1?: string;
            country?: string;
            latitude: number;
            longitude: number;
            elevation?: number;
            timezone?: string;
          }>;
        };
        if (json.results && json.results.length > 0) {
          return json.results.map((r) => {
            const tzName = r.timezone || 'UTC';
            const label = [r.name, r.admin1, r.country].filter(Boolean).join(', ');
            return {
              placeLabel: label,
              latitude: Number(r.latitude.toFixed(4)),
              longitude: Number(r.longitude.toFixed(4)),
              ...(typeof r.elevation === 'number' && Number.isFinite(r.elevation)
                ? { altitude: Math.round(r.elevation) }
                : {}),
              timezoneOffset: computeTimezoneOffsetHours(tzName, birthDate),
              timezoneName: tzName,
              source: 'geocoding',
            };
          });
        }
      }
    } catch {
      // Fallback to built-in catalog below
    }

    const lower = clean.toLowerCase();
    const matches = CITY_CATALOG.filter(
      (c) => c.keys.some((k) => lower.includes(k) || k.includes(lower)) || c.label.toLowerCase().includes(lower)
    );

    if (matches.length > 0) {
      return matches.map((c) => ({
        placeLabel: c.label,
        latitude: c.lat,
        longitude: c.lon,
        timezoneOffset: computeTimezoneOffsetHours(c.tzName, birthDate),
        timezoneName: c.tzName,
        source: 'catalog',
      }));
    }

    // Default safe regional fallback if completely unrecognized offline
    return [
      {
        placeLabel: clean,
        latitude: 26.9124,
        longitude: 75.7873,
        timezoneOffset: 5.5,
        timezoneName: 'Asia/Kolkata',
        source: 'catalog',
      },
    ];
  }

  public static async reverseCoordinates(lat: number, lon: number, birthDate?: string): Promise<ResolvedGeoPlace> {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'EKASA-Global-App/2.0' },
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          address?: { city?: string; town?: string; village?: string; state?: string; country?: string };
          display_name?: string;
        };
        const city = json.address?.city || json.address?.town || json.address?.village || '';
        const label =
          [city, json.address?.state, json.address?.country].filter(Boolean).join(', ') ||
          json.display_name ||
          `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

        // Estimate timezone offset from city or longitude
        const tzApprox = Math.round((lon / 15) * 2) / 2;
        const resolvedByName = city ? await this.resolvePlace(city, birthDate) : [];
        const tzOffset = resolvedByName[0]?.timezoneOffset ?? (lon >= 68 && lon <= 97 && lat >= 6 && lat <= 37 ? 5.5 : tzApprox);
        return {
          placeLabel: label.slice(0, 120),
          latitude: Number(lat.toFixed(4)),
          longitude: Number(lon.toFixed(4)),
          timezoneOffset: tzOffset,
          timezoneName: resolvedByName[0]?.timezoneName || 'UTC',
          source: 'geocoding',
        };
      }
    } catch {
      // Fallback below
    }

    const nearest = CITY_CATALOG.reduce((best, curr) => {
      const distCurr = Math.hypot(curr.lat - lat, curr.lon - lon);
      const distBest = Math.hypot(best.lat - lat, best.lon - lon);
      return distCurr < distBest ? curr : best;
    }, CITY_CATALOG[0]);

    return {
      placeLabel: nearest.label,
      latitude: Number(lat.toFixed(4)),
      longitude: Number(lon.toFixed(4)),
      timezoneOffset: nearest.tzOffset,
      timezoneName: nearest.tzName,
      source: 'catalog',
    };
  }

  /**
   * Enriches Google Maps Place coordinates with Elevation (altitude in meters above sea level)
   * and Time Zone offset using official Google Maps Platform REST APIs server-side (avoids CORS CF1).
   * Docs:
   * - https://developers.google.com/maps/documentation/elevation/overview?utm_campaign=gmp_mcp_codeassist_v1_aistudio
   * - https://developers.google.com/maps/documentation/timezone/overview?utm_campaign=gmp_mcp_codeassist_v1_aistudio
   */
  public static async enrichCoordinatesWithGoogleMaps(
    lat: number,
    lon: number,
    birthDate?: string
  ): Promise<GoogleMapsEnrichmentResult> {
    const apiKey = (
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();

    let altitude: number | undefined;
    let timezoneOffset: number | undefined;
    let timezoneName = 'UTC';
    let quotaExceeded = false;
    let usedGoogleMaps = false;

    const parsedRef =
      birthDate && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)
        ? new Date(`${birthDate}T12:00:00Z`)
        : null;
    const refTimestamp =
      parsedRef && Number.isFinite(parsedRef.getTime())
        ? Math.floor(parsedRef.getTime() / 1000)
        : Math.floor(Date.now() / 1000);

    if (apiKey) {
      const headers = {
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      };

      const [elevRes, tzRes] = await Promise.allSettled([
        (async () => {
          const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
          url.searchParams.set('locations', `${lat},${lon}`);
          url.searchParams.set('key', apiKey);
          url.searchParams.set('solution_id', 'gmp_mcp_codeassist_v1_aistudio');
          const res = await fetch(url.toString(), {
            headers,
            signal: AbortSignal.timeout(5000),
          });
          if (res.status === 429) {
            quotaExceeded = true;
            return null;
          }
          const data = (await res.json()) as {
            status?: string;
            results?: Array<{ elevation?: number }>;
            error?: { status?: string };
          };
          if (
            data.status === 'OVER_QUERY_LIMIT' ||
            data.status === 'OVER_DAILY_LIMIT' ||
            data.error?.status === 'RESOURCE_EXHAUSTED'
          ) {
            quotaExceeded = true;
            return null;
          }
          if (data.status === 'OK' && typeof data.results?.[0]?.elevation === 'number') {
            return Math.round(data.results[0].elevation);
          }
          return null;
        })(),
        (async () => {
          const url = new URL('https://maps.googleapis.com/maps/api/timezone/json');
          url.searchParams.set('location', `${lat},${lon}`);
          url.searchParams.set('timestamp', String(refTimestamp));
          url.searchParams.set('key', apiKey);
          url.searchParams.set('solution_id', 'gmp_mcp_codeassist_v1_aistudio');
          const res = await fetch(url.toString(), {
            headers,
            signal: AbortSignal.timeout(5000),
          });
          if (res.status === 429) {
            quotaExceeded = true;
            return null;
          }
          const data = (await res.json()) as {
            status?: string;
            rawOffset?: number;
            dstOffset?: number;
            timeZoneId?: string;
            error?: { status?: string };
          };
          if (
            data.status === 'OVER_QUERY_LIMIT' ||
            data.status === 'OVER_DAILY_LIMIT' ||
            data.error?.status === 'RESOURCE_EXHAUSTED'
          ) {
            quotaExceeded = true;
            return null;
          }
          if (
            data.status === 'OK' &&
            typeof data.rawOffset === 'number' &&
            typeof data.dstOffset === 'number'
          ) {
            const totalHours = Number(((data.rawOffset + data.dstOffset) / 3600).toFixed(2));
            return {
              offset: totalHours,
              tzName: data.timeZoneId || 'UTC',
            };
          }
          return null;
        })(),
      ]);

      if (elevRes.status === 'fulfilled' && elevRes.value !== null) {
        altitude = elevRes.value;
        usedGoogleMaps = true;
      }
      if (tzRes.status === 'fulfilled' && tzRes.value !== null) {
        timezoneOffset = tzRes.value.offset;
        timezoneName = tzRes.value.tzName;
        usedGoogleMaps = true;
      }
    }

    // Fallback timezone estimate if Time Zone API did not return a result
    if (timezoneOffset === undefined) {
      if (lon >= 68 && lon <= 97 && lat >= 6 && lat <= 37) {
        timezoneOffset = 5.5;
        timezoneName = 'Asia/Kolkata';
      } else {
        timezoneOffset = Math.round((lon / 15) * 2) / 2;
        timezoneName = `UTC${timezoneOffset >= 0 ? '+' : ''}${timezoneOffset}`;
      }
    }

    return {
      latitude: Number(lat.toFixed(5)),
      longitude: Number(lon.toFixed(5)),
      ...(altitude !== undefined ? { altitude } : {}),
      timezoneOffset,
      timezoneName,
      ...(quotaExceeded ? { quotaExceeded: true } : {}),
      source: usedGoogleMaps ? 'google_maps' : 'fallback',
    };
  }
}
