import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Download,
  SlidersHorizontal,
  Link as LinkIcon,
  Upload,
  Image as ImageIcon,
  FileSpreadsheet,
} from 'lucide-react';
import type { ClientAssessment, TeamMember } from '../types/ekasa';
import { getCachedWorkspaceAccessToken } from '../services/firebase';
import { ApiClient } from '../services/ApiClient';
import {
  EKASA_INTAKE_FORM_TEMPLATE_HEADERS,
  EKASA_INTAKE_FORM_TEMPLATE_NAME,
  GoogleSheetsSyncService,
  SHEET_FIELD_LABELS,
  autoDetectColumnMapping,
  extractSpreadsheetId,
  findBestMatchingEkasaSheet,
  findExistingAssessmentInCRM,
  isRowAlreadyInCRM,
  parseCsvText,
  parseRowsWithMapping,
  type ParsedSheetClientRow,
  type SheetColumnMapping,
  type SpreadsheetListItem,
} from '../services/GoogleSheetsSyncService';

interface GoogleSheetSyncCardProps {
  currentUser: TeamMember;
  assessments: ClientAssessment[];
  onRefreshAssessments: () => Promise<void>;
}

export const STORAGE_SHEET_SYNC_CONFIG_KEY = 'ekasa_google_sheet_sync_config';

export interface SavedSheetConfig {
  spreadsheetId: string;
  publicSheetUrl?: string;
  tabName?: string;
  autoSync?: boolean;
  autoOnboard?: boolean;
  autoCompileReport?: boolean;
  mapping?: SheetColumnMapping;
}

export function loadSavedSheetConfig(): SavedSheetConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_SHEET_SYNC_CONFIG_KEY);
    return raw ? (JSON.parse(raw) as SavedSheetConfig) : { spreadsheetId: '' };
  } catch {
    return { spreadsheetId: '' };
  }
}

function formatSyncTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function GoogleSheetSyncCard({
  currentUser,
  assessments,
  onRefreshAssessments,
}: GoogleSheetSyncCardProps) {
  const initialCfg = useMemo(() => loadSavedSheetConfig(), []);
  const [sheetUrlInput, setSheetUrlInput] = useState(
    initialCfg.publicSheetUrl || initialCfg.spreadsheetId || ''
  );
  const [activeSpreadsheetId, setActiveSpreadsheetId] = useState(initialCfg.spreadsheetId || '');
  const [activePublicUrl, setActivePublicUrl] = useState(initialCfg.publicSheetUrl || '');
  const [sheetTitle, setSheetTitle] = useState('');
  const [tabs, setTabs] = useState<string[]>([]);
  const [selectedTab, setSelectedTab] = useState(initialCfg.tabName || '');
  const [sourceMode, setSourceMode] = useState<'none' | 'sheet' | 'public_csv' | 'csv'>('none');
  const [csvFileName, setCsvFileName] = useState('');

  const [spreadsheetsList, setSpreadsheetsList] = useState<SpreadsheetListItem[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<SheetColumnMapping>(initialCfg.mapping || {});
  const [showMappingEditor, setShowMappingEditor] = useState(false);

  // Zero-bottleneck defaults: Auto-Sync, Auto-Onboard, and Auto-Build Final Report ON by default
  const [autoSync, setAutoSync] = useState(initialCfg.autoSync ?? true);
  const [autoOnboard, setAutoOnboard] = useState(initialCfg.autoOnboard ?? true);
  const [autoCompileReport, setAutoCompileReport] = useState(initialCfg.autoCompileReport ?? true);

  const [isAuthorized, setIsAuthorized] = useState(() => Boolean(getCachedWorkspaceAccessToken()));
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [importingRowNum, setImportingRowNum] = useState<number | null>(null);
  const [batchSyncing, setBatchSyncing] = useState(false);
  const [backfillingPhotos, setBackfillingPhotos] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const syncedRowKeysRef = useRef<Set<string>>(new Set());
  const autoSyncBusyRef = useRef(false);
  const lastBackgroundFetchRef = useRef<number>(0);

  const assessmentsRef = useRef(assessments);
  const columnMappingRef = useRef(columnMapping);
  const autoSyncRef = useRef(autoSync);
  const autoOnboardRef = useRef(autoOnboard);
  const autoCompileReportRef = useRef(autoCompileReport);
  const activeSpreadsheetIdRef = useRef(activeSpreadsheetId);
  const activePublicUrlRef = useRef(activePublicUrl);
  const selectedTabRef = useRef(selectedTab);
  const sourceModeRef = useRef(sourceMode);

  useEffect(() => {
    assessmentsRef.current = assessments;
  }, [assessments]);
  useEffect(() => {
    columnMappingRef.current = columnMapping;
  }, [columnMapping]);
  useEffect(() => {
    autoSyncRef.current = autoSync;
  }, [autoSync]);
  useEffect(() => {
    autoOnboardRef.current = autoOnboard;
  }, [autoOnboard]);
  useEffect(() => {
    autoCompileReportRef.current = autoCompileReport;
  }, [autoCompileReport]);
  useEffect(() => {
    activeSpreadsheetIdRef.current = activeSpreadsheetId;
  }, [activeSpreadsheetId]);
  useEffect(() => {
    activePublicUrlRef.current = activePublicUrl;
  }, [activePublicUrl]);
  useEffect(() => {
    selectedTabRef.current = selectedTab;
  }, [selectedTab]);
  useEffect(() => {
    sourceModeRef.current = sourceMode;
  }, [sourceMode]);

  const persistConfig = useCallback((patch: Partial<SavedSheetConfig>) => {
    const next: SavedSheetConfig = {
      spreadsheetId: patch.spreadsheetId ?? activeSpreadsheetIdRef.current,
      publicSheetUrl: patch.publicSheetUrl ?? activePublicUrlRef.current,
      tabName: patch.tabName ?? selectedTabRef.current,
      autoSync: patch.autoSync ?? autoSyncRef.current,
      autoOnboard: patch.autoOnboard ?? autoOnboardRef.current,
      autoCompileReport: patch.autoCompileReport ?? autoCompileReportRef.current,
      mapping: patch.mapping ?? columnMappingRef.current,
    };
    try {
      window.localStorage.setItem(STORAGE_SHEET_SYNC_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const parsedRows = useMemo(() => {
    if (headers.length === 0) return [];
    return parseRowsWithMapping(rawRows, columnMapping);
  }, [headers.length, rawRows, columnMapping]);

  const newRows = useMemo(
    () => parsedRows.filter((row) => !isRowAlreadyInCRM(row, assessments)),
    [parsedRows, assessments]
  );

  const existingRows = useMemo(
    () => parsedRows.filter((row) => isRowAlreadyInCRM(row, assessments)),
    [parsedRows, assessments]
  );

  const mappedFieldCount = useMemo(
    () => Object.values(columnMapping).filter((v) => v !== undefined).length,
    [columnMapping]
  );

  const autoImportRows = useCallback(
    async (
      rowsToCheck: ParsedSheetClientRow[],
      token: string,
      labelPrefix: string
    ): Promise<number> => {
      const pending = rowsToCheck.filter(
        (r) =>
          !syncedRowKeysRef.current.has(r.rowKey) &&
          !isRowAlreadyInCRM(r, assessmentsRef.current)
      );
      if (pending.length === 0) return 0;

      let count = 0;
      let totalPhotos = 0;
      let reportsReady = 0;
      for (const row of pending) {
        syncedRowKeysRef.current.add(row.rowKey);
        setImportingRowNum(row.rowNumber);
        try {
          const res = await GoogleSheetsSyncService.importClientRowIntoCRM(row, currentUser, token, {
            autoOnboard: autoOnboardRef.current,
            autoCompileReport: autoCompileReportRef.current,
            onProgress: (msg) =>
              setProgressNote(`${labelPrefix} (${count + 1}/${pending.length}): ${msg}`),
          });
          count += 1;
          totalPhotos += res.mediaCount;
          if (res.reportReady) reportsReady += 1;
        } catch (err) {
          syncedRowKeysRef.current.delete(row.rowKey);
          throw err;
        }
      }
      if (count > 0) {
        await onRefreshAssessments();
        setProgressNote(
          `${labelPrefix}: synced ${count} new client(s), attached ${totalPhotos} photo(s)${
            reportsReady > 0 ? `, and auto-built ${reportsReady} EKASA SEED report(s)` : ''
          }.`
        );
      }
      return count;
    },
    [currentUser, onRefreshAssessments]
  );

  const fetchPublicCsvSheet = useCallback(
    async (urlInput: string, allowAutoImport = true) => {
      setError(null);
      setLoadingSheet(true);
      try {
        const res = await ApiClient.fetchPublicSheetCsv(urlInput);
        const parsed = parseCsvText(res.csvText);
        if (parsed.headers.length === 0) {
          setError('The sheet link returned empty rows. Check that the first row contains column headers.');
          return;
        }

        const detected = autoDetectColumnMapping(parsed.headers);
        setSourceMode('public_csv');
        setActivePublicUrl(urlInput);
        setActiveSpreadsheetId(extractSpreadsheetId(urlInput));
        setSheetTitle('Live Google Sheet (Auto-Sync Link)');
        setTabs([]);
        setSelectedTab('');
        setCsvFileName('');
        setHeaders(parsed.headers);
        setRawRows(parsed.rows);
        setColumnMapping(detected);
        columnMappingRef.current = detected;
        setLastSyncedAt(formatSyncTime(new Date()));
        lastBackgroundFetchRef.current = Date.now();
        persistConfig({
          publicSheetUrl: urlInput,
          spreadsheetId: extractSpreadsheetId(urlInput),
          mapping: detected,
        });

        if (allowAutoImport && autoSyncRef.current && parsed.rows.length > 0) {
          const mappedRows = parseRowsWithMapping(parsed.rows, detected);
          await autoImportRows(mappedRows, getCachedWorkspaceAccessToken() || '', 'Auto-Sync');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to fetch Google Sheet link.');
      } finally {
        setImportingRowNum(null);
        setLoadingSheet(false);
      }
    },
    [autoImportRows, persistConfig]
  );

  const fetchSpreadsheetAndRows = useCallback(
    async (
      spreadsheetId: string,
      preferredTab?: string,
      forceReauth = false,
      allowAutoImport = true
    ) => {
      setError(null);
      setLoadingSheet(true);
      try {
        const token = await GoogleSheetsSyncService.ensureSheetsToken(forceReauth);
        setIsAuthorized(true);

        const meta = await GoogleSheetsSyncService.getSpreadsheetMetadata(spreadsheetId, token);
        setSheetTitle(meta.title);
        setTabs(meta.tabs);
        const tabToRead =
          preferredTab && meta.tabs.includes(preferredTab) ? preferredTab : meta.tabs[0];
        setSelectedTab(tabToRead);
        setActiveSpreadsheetId(spreadsheetId);
        setActivePublicUrl('');
        setSheetUrlInput(spreadsheetId);
        setSourceMode('sheet');
        setCsvFileName('');

        const data = await GoogleSheetsSyncService.fetchSheetValues(spreadsheetId, tabToRead, token);
        setHeaders(data.headers);
        setRawRows(data.rows);
        setLastSyncedAt(formatSyncTime(new Date()));
        lastBackgroundFetchRef.current = Date.now();

        const detected = autoDetectColumnMapping(data.headers);
        const saved = loadSavedSheetConfig();
        const savedHasValidCols =
          saved.spreadsheetId === spreadsheetId &&
          saved.mapping &&
          Object.values(saved.mapping).some(
            (idx) => typeof idx === 'number' && idx >= 0 && idx < data.headers.length
          );
        const resolvedMapping = savedHasValidCols && saved.mapping ? saved.mapping : detected;
        setColumnMapping(resolvedMapping);
        columnMappingRef.current = resolvedMapping;
        persistConfig({
          spreadsheetId,
          publicSheetUrl: '',
          tabName: tabToRead,
          mapping: resolvedMapping,
        });

        if (allowAutoImport && autoSyncRef.current && data.rows.length > 0) {
          const latestParsed = parseRowsWithMapping(data.rows, resolvedMapping);
          await autoImportRows(latestParsed, token, 'Auto-Sync');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load Google Sheet.';
        if (msg === 'REAUTH_REQUIRED') {
          setIsAuthorized(false);
          setError(
            'Google Sheets permission is needed. Click "Connect Google Sheets" or share your sheet as "Anyone with the link can view" and click "Load Sheet".'
          );
        } else {
          setError(msg);
        }
      } finally {
        setImportingRowNum(null);
        setLoadingSheet(false);
      }
    },
    [autoImportRows, persistConfig]
  );

  const runBackgroundRefresh = useCallback(async () => {
    if (
      !autoSyncRef.current ||
      autoSyncBusyRef.current ||
      batchSyncing ||
      loadingSheet
    ) {
      return;
    }

    if (sourceModeRef.current === 'public_csv' && activePublicUrlRef.current) {
      autoSyncBusyRef.current = true;
      lastBackgroundFetchRef.current = Date.now();
      try {
        const res = await ApiClient.fetchPublicSheetCsv(activePublicUrlRef.current);
        const parsed = parseCsvText(res.csvText);
        if (parsed.headers.length > 0) {
          setHeaders(parsed.headers);
          setRawRows(parsed.rows);
          setLastSyncedAt(formatSyncTime(new Date()));
          const mapping =
            Object.keys(columnMappingRef.current).length > 0
              ? columnMappingRef.current
              : autoDetectColumnMapping(parsed.headers);
          const latestParsed = parseRowsWithMapping(parsed.rows, mapping);
          await autoImportRows(latestParsed, getCachedWorkspaceAccessToken() || '', 'Auto-Sync');
        }
      } catch {
        // Silent retry on next interval
      } finally {
        setImportingRowNum(null);
        autoSyncBusyRef.current = false;
      }
      return;
    }

    if (
      sourceModeRef.current !== 'sheet' ||
      !activeSpreadsheetIdRef.current ||
      !selectedTabRef.current
    ) {
      return;
    }
    const token = getCachedWorkspaceAccessToken();
    if (!token) return;

    autoSyncBusyRef.current = true;
    lastBackgroundFetchRef.current = Date.now();
    try {
      const latest = await GoogleSheetsSyncService.fetchSheetValues(
        activeSpreadsheetIdRef.current,
        selectedTabRef.current,
        token
      );
      setHeaders(latest.headers);
      setRawRows(latest.rows);
      setLastSyncedAt(formatSyncTime(new Date()));

      const mapping =
        Object.keys(columnMappingRef.current).length > 0
          ? columnMappingRef.current
          : autoDetectColumnMapping(latest.headers);
      const latestParsed = parseRowsWithMapping(latest.rows, mapping);
      await autoImportRows(latestParsed, token, 'Auto-Sync');
    } catch {
      // Silent retry on next scheduled poll or window focus
    } finally {
      setImportingRowNum(null);
      autoSyncBusyRef.current = false;
    }
  }, [autoImportRows, batchSyncing, loadingSheet]);

  const handleAuthorizeAndListSheets = async () => {
    setError(null);
    setLoadingSheet(true);
    try {
      const token = await GoogleSheetsSyncService.ensureSheetsToken(true);
      setIsAuthorized(true);
      const list = await GoogleSheetsSyncService.listSpreadsheets(token);
      setSpreadsheetsList(list);

      const targetId = activeSpreadsheetId || findBestMatchingEkasaSheet(list)?.id || '';
      if (targetId) {
        const matched = list.find((f) => f.id === targetId);
        if (!activeSpreadsheetId && matched) {
          setProgressNote(`Auto-matched Google Sheet "${matched.name}". Syncing latest clients...`);
        }
        await fetchSpreadsheetAndRows(targetId, selectedTab || undefined, false, true);
      } else if (list.length === 0) {
        setProgressNote('Connected to Google Drive, but no spreadsheets were found in your account.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Workspace connection failed.';
      if (msg === 'REAUTH_REQUIRED') {
        setError('Google Sheets/Drive access was denied. Please grant permission in the Google sign-in popup.');
      } else {
        setError(msg);
      }
    } finally {
      setLoadingSheet(false);
    }
  };

  // Auto-connect on mount: either via cached OAuth token OR saved public Google Sheet link
  useEffect(() => {
    const token = getCachedWorkspaceAccessToken();
    if (token) {
      setIsAuthorized(true);
      GoogleSheetsSyncService.listSpreadsheets(token)
        .then((list) => {
          setSpreadsheetsList(list);
          const targetId = initialCfg.spreadsheetId || findBestMatchingEkasaSheet(list)?.id || '';
          if (targetId) {
            void fetchSpreadsheetAndRows(targetId, initialCfg.tabName, false, true);
          } else if (initialCfg.publicSheetUrl) {
            void fetchPublicCsvSheet(initialCfg.publicSheetUrl, true);
          }
        })
        .catch(() => {
          if (initialCfg.publicSheetUrl) {
            void fetchPublicCsvSheet(initialCfg.publicSheetUrl, true);
          }
        });
    } else if (initialCfg.publicSheetUrl) {
      void fetchPublicCsvSheet(initialCfg.publicSheetUrl, true);
    }
  }, [fetchSpreadsheetAndRows, fetchPublicCsvSheet, initialCfg.spreadsheetId, initialCfg.publicSheetUrl, initialCfg.tabName]);

  // Background polling every 45s while connected
  useEffect(() => {
    if (!autoSync) return;
    if (sourceMode !== 'sheet' && sourceMode !== 'public_csv') return;
    const timer = window.setInterval(() => {
      void runBackgroundRefresh();
    }, 45000);
    return () => window.clearInterval(timer);
  }, [autoSync, sourceMode, activeSpreadsheetId, activePublicUrl, selectedTab, runBackgroundRefresh]);

  // Instant refresh when returning to the tab/window
  useEffect(() => {
    const handleResume = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastBackgroundFetchRef.current < 15000) return;
      void runBackgroundRefresh();
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [runBackgroundRefresh]);

  const handleLoadFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sheetUrlInput.trim();
    if (!trimmed) {
      setError('Paste a Google Sheet URL or published CSV link.');
      return;
    }
    const id = extractSpreadsheetId(trimmed);
    const token = getCachedWorkspaceAccessToken();
    // If OAuth token exists & user pasted a spreadsheet ID/URL, try Sheets API first, else use public CSV live-sync!
    if (token && id && !/output=csv|format=csv/i.test(trimmed)) {
      try {
        await fetchSpreadsheetAndRows(id, undefined, false, true);
        return;
      } catch {
        // Fallback smoothly to public CSV endpoint
      }
    }
    await fetchPublicCsvSheet(trimmed, true);
  };

  const handleTabChange = async (tabName: string) => {
    setSelectedTab(tabName);
    persistConfig({ tabName });
    if (activeSpreadsheetId) {
      await fetchSpreadsheetAndRows(activeSpreadsheetId, tabName, false, true);
    }
  };

  const loadCsvTextIntoTable = useCallback(
    async (text: string, displayName: string, autoImportNew = false) => {
      const parsed = parseCsvText(text);
      if (parsed.headers.length === 0) {
        setError('This CSV file appears to be empty.');
        return;
      }
      const detected = autoDetectColumnMapping(parsed.headers);
      setSourceMode('csv');
      setCsvFileName(displayName);
      setSheetTitle(displayName.replace(/\.csv$/i, ''));
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setColumnMapping(detected);
      columnMappingRef.current = detected;
      setLastSyncedAt(formatSyncTime(new Date()));

      const mappedRows = parseRowsWithMapping(parsed.rows, detected);
      if (mappedRows.length === 0) {
        setProgressNote(
          `Loaded "${displayName}" (${parsed.headers.length} columns auto-mapped). Connect your live Google Sheet to auto-sync new submissions.`
        );
      } else {
        setProgressNote(
          `Loaded "${displayName}" with ${mappedRows.length} client row(s) and ${Object.keys(detected).length} mapped columns.`
        );
        if (autoImportNew) {
          await autoImportRows(mappedRows, getCachedWorkspaceAccessToken() || '', 'CSV Sync');
        }
      }
    },
    [autoImportRows]
  );

  const handleCsvFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setProgressNote(null);
    try {
      const text = await file.text();
      await loadCsvTextIntoTable(text, file.name, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read CSV file.');
    }
  };

  const handleLoadAttachedEkasaSheet = async () => {
    setError(null);
    setProgressNote(null);
    setLoadingSheet(true);
    try {
      const res = await fetch('/assets/aistudio/EKASA_Global_356892c4');
      if (!res.ok) throw new Error('Attached EKASA Global CSV sheet not found.');
      const text = await res.text();
      await loadCsvTextIntoTable(text, 'EKASA_Global.csv', false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load attached sheet.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleImportSingleRow = async (row: ParsedSheetClientRow) => {
    setError(null);
    setProgressNote(null);
    setImportingRowNum(row.rowNumber);
    try {
      const hasDriveLink = [
        row.faceUrl,
        row.palmFrontUrl,
        row.palmSecondaryUrl,
        row.handwritingUrl,
        row.voiceUrl,
        row.geniusInsightsUrl,
      ].some((u) => /(?:drive|docs)\.google\.com/i.test(u));

      const cachedToken = getCachedWorkspaceAccessToken() || '';
      const token =
        sourceMode === 'sheet' || hasDriveLink
          ? await GoogleSheetsSyncService.ensureSheetsToken(false)
          : cachedToken;

      const existingMatch = findExistingAssessmentInCRM(row, assessments);
      if (existingMatch) {
        const res = await GoogleSheetsSyncService.updateExistingClientFromSheetRow(
          existingMatch,
          row,
          currentUser,
          token,
          { onProgress: (msg) => setProgressNote(msg) }
        );
        syncedRowKeysRef.current.add(row.rowKey);
        await onRefreshAssessments();
        setProgressNote(
          `Updated "${existingMatch.clientName}" and attached ${res.mediaAdded} photo(s) from the sheet.`
        );
      } else {
        const res = await GoogleSheetsSyncService.importClientRowIntoCRM(row, currentUser, token, {
          autoOnboard,
          autoCompileReport,
          onProgress: (msg) => setProgressNote(msg),
        });
        syncedRowKeysRef.current.add(row.rowKey);
        await onRefreshAssessments();
        setProgressNote(
          `Imported "${res.clientName}" with ${res.mediaCount} photo(s)${
            res.reportReady ? ' — EKASA SEED Report is ready to open!' : '.'
          }`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to import row ${row.rowNumber}.`);
    } finally {
      setImportingRowNum(null);
    }
  };

  const handleSyncAllNew = useCallback(async () => {
    if (newRows.length === 0 || batchSyncing) return;
    setError(null);
    setBatchSyncing(true);
    let importedCount = 0;
    let totalPhotos = 0;
    let reportsReady = 0;
    try {
      const needsDriveToken =
        sourceMode === 'sheet' ||
        newRows.some((r) =>
          [
            r.faceUrl,
            r.palmFrontUrl,
            r.palmSecondaryUrl,
            r.handwritingUrl,
            r.voiceUrl,
            r.geniusInsightsUrl,
          ].some((u) => /(?:drive|docs)\.google\.com/i.test(u))
        );
      const token = needsDriveToken
        ? await GoogleSheetsSyncService.ensureSheetsToken(false)
        : getCachedWorkspaceAccessToken() || '';

      for (const row of newRows) {
        setImportingRowNum(row.rowNumber);
        const res = await GoogleSheetsSyncService.importClientRowIntoCRM(row, currentUser, token, {
          autoOnboard,
          autoCompileReport,
          onProgress: (msg) => setProgressNote(`(${importedCount + 1}/${newRows.length}) ${msg}`),
        });
        syncedRowKeysRef.current.add(row.rowKey);
        importedCount += 1;
        totalPhotos += res.mediaCount;
        if (res.reportReady) reportsReady += 1;
      }
      await onRefreshAssessments();
      setProgressNote(
        `Synced ${importedCount} new client(s) with ${totalPhotos} photo(s)${
          reportsReady > 0 ? ` and auto-built ${reportsReady} ready EKASA SEED report(s)` : ''
        }.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch sheet sync encountered an error.');
    } finally {
      setImportingRowNum(null);
      setBatchSyncing(false);
    }
  }, [
    newRows,
    batchSyncing,
    sourceMode,
    currentUser,
    autoOnboard,
    autoCompileReport,
    onRefreshAssessments,
  ]);

  const handleBackfillAllPhotos = async () => {
    if (existingRows.length === 0 || backfillingPhotos) return;
    setError(null);
    setBackfillingPhotos(true);
    let totalAdded = 0;
    let updatedClients = 0;
    try {
      const token = getCachedWorkspaceAccessToken() || '';
      for (const row of existingRows) {
        const existingMatch = findExistingAssessmentInCRM(row, assessments);
        if (!existingMatch) continue;
        setImportingRowNum(row.rowNumber);
        const res = await GoogleSheetsSyncService.updateExistingClientFromSheetRow(
          existingMatch,
          row,
          currentUser,
          token,
          { onProgress: (msg) => setProgressNote(msg) }
        );
        if (res.mediaAdded > 0) {
          totalAdded += res.mediaAdded;
          updatedClients += 1;
        }
      }
      await onRefreshAssessments();
      setProgressNote(
        totalAdded > 0
          ? `Attached ${totalAdded} missing photo(s) across ${updatedClients} existing client record(s).`
          : 'All existing clients already have every available sheet photo attached.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo backfill failed.');
    } finally {
      setImportingRowNum(null);
      setBackfillingPhotos(false);
    }
  };

  const subtitleText =
    sourceMode === 'sheet' && sheetTitle
      ? `Live Connected: ${sheetTitle} · ${selectedTab || 'Sheet1'}${lastSyncedAt ? ` · Synced ${lastSyncedAt}` : ''}`
      : sourceMode === 'public_csv'
        ? `Live Auto-Sync Sheet Link · ${parsedRows.length} row(s)${lastSyncedAt ? ` · Synced ${lastSyncedAt}` : ''}`
        : sourceMode === 'csv' && csvFileName
          ? `Loaded: ${csvFileName} · ${headers.length} columns · ${parsedRows.length} row(s)`
          : `Paste any Google Sheet link or connect Google Drive to auto-sync clients, photos & reports with zero manual steps.`;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">
            Sheet Auto-Sync &amp; Instant Report Pipeline
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">{subtitleText}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => void handleCsvFileSelected(e)}
          />

          <button
            type="button"
            disabled={loadingSheet}
            onClick={() => void handleLoadAttachedEkasaSheet()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Load EKASA Global Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            disabled={loadingSheet}
            onClick={() => void handleAuthorizeAndListSheets()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 shrink-0 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingSheet ? 'animate-spin' : ''}`} />
            <span>{isAuthorized ? 'Refresh Drive Sheets' : 'Connect Google Sheets'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {progressNote && (
        <div className="p-3 bg-teal-50 border border-teal-200 rounded-md text-xs text-teal-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{progressNote}</span>
        </div>
      )}

      {/* Spreadsheet Selector / URL Input */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        {spreadsheetsList.length > 0 && (
          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Select Sheet from Google Drive
            </label>
            <select
              value={activeSpreadsheetId}
              onChange={(e) => {
                const chosenId = e.target.value;
                if (chosenId) void fetchSpreadsheetAndRows(chosenId, undefined, false, true);
              }}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Choose a spreadsheet...</option>
              {spreadsheetsList.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <form
          onSubmit={(e) => void handleLoadFromUrl(e)}
          className={`${spreadsheetsList.length > 0 ? 'lg:col-span-5' : 'lg:col-span-9'} flex items-end gap-2`}
        >
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Google Sheet Link / Published CSV URL (Works with or without sign-in)
            </label>
            <div className="relative">
              <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={sheetUrlInput}
                onChange={(e) => setSheetUrlInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full pl-8 pr-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loadingSheet}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Auto-Sync Link
          </button>
        </form>

        {tabs.length > 0 ? (
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Sheet Tab</label>
            <select
              value={selectedTab}
              onChange={(e) => void handleTabChange(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              {tabs.map((tab) => (
                <option key={tab} value={tab}>
                  {tab}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="lg:col-span-3 flex items-end">
            <button
              type="button"
              onClick={() => {
                setError(null);
                const detected = autoDetectColumnMapping(EKASA_INTAKE_FORM_TEMPLATE_HEADERS);
                setHeaders(EKASA_INTAKE_FORM_TEMPLATE_HEADERS);
                setColumnMapping(detected);
                columnMappingRef.current = detected;
                setShowMappingEditor((v) => !v);
              }}
              className="w-full px-3 py-2 text-xs font-medium text-[#1E3A5F] bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
            >
              {showMappingEditor ? 'Hide Column Map' : 'Column Mapping'}
            </button>
          </div>
        )}
      </div>

      {/* Sync Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => {
                setAutoSync(e.target.checked);
                autoSyncRef.current = e.target.checked;
                persistConfig({ autoSync: e.target.checked });
              }}
              className="rounded border-slate-300 text-emerald-700"
            />
            <span>Auto-Sync every 45s &amp; on return</span>
          </label>

          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoCompileReport}
              onChange={(e) => {
                setAutoCompileReport(e.target.checked);
                autoCompileReportRef.current = e.target.checked;
                if (e.target.checked) {
                  setAutoOnboard(true);
                  autoOnboardRef.current = true;
                }
                persistConfig({
                  autoCompileReport: e.target.checked,
                  autoOnboard: e.target.checked ? true : autoOnboardRef.current,
                });
              }}
              className="rounded border-slate-300 text-[#1E3A5F]"
            />
            <span className="font-medium text-slate-900">
              Zero-Bottleneck Mode (Auto-Onboard + Score Skills + Build Final Report)
            </span>
          </label>

          {headers.length > 0 && (
            <button
              type="button"
              onClick={() => setShowMappingEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded hover:bg-slate-200 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {showMappingEditor ? 'Hide Map' : `Mapped (${mappedFieldCount})`}
              </span>
            </button>
          )}
        </div>

        {headers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {(sourceMode === 'sheet' || sourceMode === 'public_csv') && (
              <button
                type="button"
                disabled={loadingSheet}
                onClick={() => {
                  if (sourceMode === 'public_csv' && activePublicUrl) {
                    void fetchPublicCsvSheet(activePublicUrl, true);
                  } else if (activeSpreadsheetId) {
                    void fetchSpreadsheetAndRows(activeSpreadsheetId, selectedTab, false, true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSheet ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </button>
            )}

            {existingRows.length > 0 && (
              <button
                type="button"
                disabled={backfillingPhotos || batchSyncing}
                onClick={() => void handleBackfillAllPhotos()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>
                  {backfillingPhotos
                    ? 'Syncing Photos...'
                    : `Sync Missing Photos (${existingRows.length})`}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={newRows.length === 0 || batchSyncing || importingRowNum !== null}
              onClick={() => void handleSyncAllNew()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {batchSyncing
                  ? 'Building Reports...'
                  : `Sync All New (${newRows.length})`}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Column Mapping Editor */}
      {showMappingEditor && headers.length > 0 && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-slate-900">
              Matched Sheet Columns to EKASA Intake Fields ({EKASA_INTAKE_FORM_TEMPLATE_NAME})
            </div>
            <button
              type="button"
              onClick={() => {
                const detected = autoDetectColumnMapping(headers);
                setColumnMapping(detected);
                columnMappingRef.current = detected;
                persistConfig({ mapping: detected });
              }}
              className="text-[11px] font-medium text-[#1E3A5F] hover:underline"
            >
              Reset Auto-Detect
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SHEET_FIELD_LABELS.map((field) => {
              const currentCol = columnMapping[field.key];
              return (
                <div key={field.key}>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {field.label} {field.required ? '*' : ''}
                  </label>
                  <select
                    value={currentCol === undefined ? '' : String(currentCol)}
                    onChange={(e) => {
                      const val = e.target.value;
                      const next: SheetColumnMapping = { ...columnMapping };
                      if (val === '') delete next[field.key];
                      else next[field.key] = Number(val);
                      setColumnMapping(next);
                      columnMappingRef.current = next;
                      persistConfig({ mapping: next });
                    }}
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                  >
                    <option value="">-- Not Mapped --</option>
                    {headers.map((h, idx) => (
                      <option key={`${idx}-${h}`} value={String(idx)}>
                        {h || `Column ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Parsed Rows Preview Table with Live Photo Thumbnails */}
      {parsedRows.length > 0 && (
        <div className="border border-slate-200 rounded-md overflow-x-auto max-h-96 overflow-y-auto ek-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 shadow-[inset_0_-1px_0_#E2E8F0] text-slate-600 font-medium sticky top-0 z-10">
              <tr>
                <th className="py-2 px-3">Row</th>
                <th className="py-2 px-3">Client Details</th>
                <th className="py-2 px-3">Birth Details</th>
                <th className="py-2 px-3">Sheet Photos</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {parsedRows.map((row) => {
                const alreadyInCrm = isRowAlreadyInCRM(row, assessments);
                const isImporting = importingRowNum === row.rowNumber;
                const mediaTags = [
                  row.faceUrl ? 'Face' : null,
                  row.palmFrontUrl ? 'Right Palm' : null,
                  row.palmSecondaryUrl ? 'Left Palm' : null,
                  row.handwritingUrl ? 'Handwriting' : null,
                  row.voiceUrl ? 'Voice' : null,
                  row.geniusInsightsUrl ? 'Chakra' : null,
                ].filter((x): x is string => Boolean(x));

                const facePreviewSrc =
                  row.faceUrl && !/(?:drive|docs)\.google\.com/i.test(row.faceUrl)
                    ? `/api/media/proxy-binary?url=${encodeURIComponent(row.faceUrl)}`
                    : null;

                return (
                  <tr key={`${row.rowNumber}-${row.rowKey}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">
                      #{row.rowNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        {facePreviewSrc ? (
                          <img
                            src={facePreviewSrc}
                            alt={row.clientName}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : null}
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {row.clientName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {row.clientPhone || 'No phone'} · {row.clientEmail || 'No email'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap tabular-nums">
                      {row.birthDate} · {row.birthTime} · {row.birthPlace}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {mediaTags.length === 0 ? (
                        <span className="text-slate-400">None</span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-700">
                          {mediaTags.join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {alreadyInCrm ? (
                        <span className="text-xs font-medium text-teal-700">In CRM</span>
                      ) : (
                        <span className="text-xs font-medium text-amber-700">Ready</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isImporting || batchSyncing || backfillingPhotos}
                        onClick={() => void handleImportSingleRow(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Download className="w-3 h-3" />
                        <span>
                          {isImporting
                            ? alreadyInCrm
                              ? 'Syncing Photos...'
                              : 'Building Report...'
                            : alreadyInCrm
                              ? 'Sync Photos'
                              : 'Import & Build'}
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
