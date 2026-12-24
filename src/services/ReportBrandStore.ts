import {
  DEFAULT_REPORT_BRAND_CONFIG,
  DEFAULT_REPORT_TEMPLATE_CONFIG,
  type ReportBrandConfig,
} from '../types/ekasa';

const STORAGE_KEY = 'ekasa_report_brand_config_v1';

export function loadCachedReportBrand(): ReportBrandConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_REPORT_BRAND_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ReportBrandConfig>;
    return {
      ...DEFAULT_REPORT_BRAND_CONFIG,
      ...parsed,
      settingId: 'reportBrand',
      testimonials:
        Array.isArray(parsed.testimonials) && parsed.testimonials.length > 0
          ? parsed.testimonials.slice(0, 6)
          : DEFAULT_REPORT_BRAND_CONFIG.testimonials,
      templateConfig: {
        ...DEFAULT_REPORT_TEMPLATE_CONFIG,
        ...(parsed.templateConfig || {}),
      },
    };
  } catch {
    return DEFAULT_REPORT_BRAND_CONFIG;
  }
}

export function cacheReportBrand(config: ReportBrandConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}
