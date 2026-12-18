import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Download,
  SlidersHorizontal,
  Link as LinkIcon,
  Sparkles,
} from 'lucide-react';
import type { ClientAssessment, TeamMember } from '../types/ekasa';
import { getCachedWorkspaceAccessToken } from '../services/firebase';
import {
  GoogleSheetsSyncService,
  SHEET_FIELD_LABELS,
  autoDetectColumnMapping,
  extractSpreadsheetId,
  isRowAlreadyInCRM,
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

const STORAGE_CONFIG_KEY = 'ekasa_google_sheet_sync_config';

interface SavedSheetConfig {
  spreadsheetId: string;
  tabName?: string;
  autoSync?: boolean;
  autoOnboard?: boolean;
  mapping?: SheetColumnMapping;
}

function loadSavedConfig(): SavedSheetConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_CONFIG_KEY);
    return raw ? (JSON.parse(raw) as SavedSheetConfig) : { spreadsheetId: '' };
  } catch {
    return { spreadsheetId: '' };
  }
}

export function GoogleSheetSyncCard({
  currentUser,
  assessments,
  onRefreshAssessments,
}: GoogleSheetSyncCardProps) {
  const initialCfg = useMemo(() => loadSavedConfig(), []);
  const [sheetUrlInput, setSheetUrlInput] = useState(initialCfg.spreadsheetId || '');
  const [activeSpreadsheetId, setActiveSpreadsheetId] = useState(initialCfg.spreadsheetId || '');
  const [sheetTitle, setSheetTitle] = useState('');
  const [tabs, setTabs] = useState<string[]>([]);
  const [selectedTab, setSelectedTab] = useState(initialCfg.tabName || '');

  const [spreadsheetsList, setSpreadsheetsList] = useState<SpreadsheetListItem[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<SheetColumnMapping>(initialCfg.mapping || {});
  const [showMappingEditor, setShowMappingEditor] = useState(false);

  const [autoSync, setAutoSync] = useState(Boolean(initialCfg.autoSync));
  const [autoOnboard, setAutoOnboard] = useState(Boolean(initialCfg.autoOnboard));

  const [isAuthorized, setIsAuthorized] = useState(() => Boolean(getCachedWorkspaceAccessToken()));
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [importingRowNum, setImportingRowNum] = useState<number | null>(null);
  const [batchSyncing, setBatchSyncing] = useState(false);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const persistConfig = useCallback(
    (patch: Partial<SavedSheetConfig>) => {
      const next: SavedSheetConfig = {
        spreadsheetId: patch.spreadsheetId ?? activeSpreadsheetId,
        tabName: patch.tabName ?? selectedTab,
        autoSync: patch.autoSync ?? autoSync,
        autoOnboard: patch.autoOnboard ?? autoOnboard,
        mapping: patch.mapping ?? columnMapping,
      };
      try {
        window.localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    },
    [activeSpreadsheetId, selectedTab, autoSync, autoOnboard, columnMapping]
  );

  const parsedRows = useMemo(() => {
    if (headers.length === 0) return [];
    return parseRowsWithMapping(rawRows, columnMapping);
  }, [headers.length, rawRows, columnMapping]);

  const newRows = useMemo(
    () => parsedRows.filter((row) => !isRowAlreadyInCRM(row, assessments)),
    [parsedRows, assessments]
  );

  const fetchSpreadsheetAndRows = useCallback(
    async (spreadsheetId: string, preferredTab?: string, forceReauth = false) => {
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
        setSheetUrlInput(spreadsheetId);

        const data = await GoogleSheetsSyncService.fetchSheetValues(spreadsheetId, tabToRead, token);
        setHeaders(data.headers);
        setRawRows(data.rows);

        const detected = autoDetectColumnMapping(data.headers);
        const saved = loadSavedConfig();
        const resolvedMapping =
          saved.spreadsheetId === spreadsheetId && saved.mapping && Object.keys(saved.mapping).length > 0
            ? saved.mapping
            : detected;
        setColumnMapping(resolvedMapping);
        persistConfig({
          spreadsheetId,
          tabName: tabToRead,
          mapping: resolvedMapping,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load Google Sheet.';
        if (msg === 'REAUTH_REQUIRED') {
          setIsAuthorized(false);
          setError(
            'Google Sheets & Drive permission is needed. Click "Connect Google Sheets & Drive" to authorize reading your spreadsheet and uploaded Drive photos.'
          );
        } else {
          setError(msg);
        }
      } finally {
        setLoadingSheet(false);
      }
    },
    [persistConfig]
  );

  const handleAuthorizeAndListSheets = async () => {
    setError(null);
    setLoadingSheet(true);
    try {
      const token = await GoogleSheetsSyncService.ensureSheetsToken(true);
      setIsAuthorized(true);
      const list = await GoogleSheetsSyncService.listSpreadsheets(token);
      setSpreadsheetsList(list);
      if (activeSpreadsheetId) {
        await fetchSpreadsheetAndRows(activeSpreadsheetId, selectedTab, false);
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

  // Load Drive spreadsheet list automatically if token is already cached
  useEffect(() => {
    const token = getCachedWorkspaceAccessToken();
    if (!token) return;
    setIsAuthorized(true);
    GoogleSheetsSyncService.listSpreadsheets(token)
      .then((list) => {
        setSpreadsheetsList(list);
        if (initialCfg.spreadsheetId) {
          void fetchSpreadsheetAndRows(initialCfg.spreadsheetId, initialCfg.tabName, false);
        }
      })
      .catch(() => {
        // User may need to re-authorize with updated Sheets/Drive scopes
      });
  }, [fetchSpreadsheetAndRows, initialCfg.spreadsheetId, initialCfg.tabName]);

  const handleLoadFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetUrlInput);
    if (!id) {
      setError('Paste a valid Google Sheets URL (https://docs.google.com/spreadsheets/d/...) or Spreadsheet ID.');
      return;
    }
    await fetchSpreadsheetAndRows(id, undefined, false);
  };

  const handleTabChange = async (tabName: string) => {
    setSelectedTab(tabName);
    persistConfig({ tabName });
    if (activeSpreadsheetId) {
      await fetchSpreadsheetAndRows(activeSpreadsheetId, tabName, false);
    }
  };

  const handleImportSingleRow = async (row: ParsedSheetClientRow) => {
    setError(null);
    setProgressNote(null);
    setImportingRowNum(row.rowNumber);
    try {
      const token = await GoogleSheetsSyncService.ensureSheetsToken(false);
      const res = await GoogleSheetsSyncService.importClientRowIntoCRM(row, currentUser, token, {
        autoOnboard,
        onProgress: (msg) => setProgressNote(msg),
      });
      await onRefreshAssessments();
      setProgressNote(
        `Imported "${res.clientName}" with ${res.mediaCount} attached image/scan file(s) into CRM.`
      );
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
    try {
      const token = await GoogleSheetsSyncService.ensureSheetsToken(false);
      for (const row of newRows) {
        setImportingRowNum(row.rowNumber);
        await GoogleSheetsSyncService.importClientRowIntoCRM(row, currentUser, token, {
          autoOnboard,
          onProgress: (msg) => setProgressNote(`(${importedCount + 1}/${newRows.length}) ${msg}`),
        });
        importedCount += 1;
      }
      await onRefreshAssessments();
      setProgressNote(
        `Auto-synced ${importedCount} new client(s) from Google Sheet "${sheetTitle || activeSpreadsheetId}" with all available details & images.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch Google Sheet sync encountered an error.');
    } finally {
      setImportingRowNum(null);
      setBatchSyncing(false);
    }
  }, [
    newRows,
    batchSyncing,
    currentUser,
    autoOnboard,
    onRefreshAssessments,
    sheetTitle,
    activeSpreadsheetId,
  ]);

  // Auto-Fetch timer (every 60s when enabled & sheet connected)
  const autoSyncBusyRef = useRef(false);
  useEffect(() => {
    if (!autoSync || !activeSpreadsheetId || !selectedTab) return;

    const timer = window.setInterval(async () => {
      if (autoSyncBusyRef.current || batchSyncing || loadingSheet) return;
      const token = getCachedWorkspaceAccessToken();
      if (!token) return;
      autoSyncBusyRef.current = true;
      try {
        const latest = await GoogleSheetsSyncService.fetchSheetValues(
          activeSpreadsheetId,
          selectedTab,
          token
        );
        setHeaders(latest.headers);
        setRawRows(latest.rows);
        const latestParsed = parseRowsWithMapping(latest.rows, columnMapping);
        const latestNew = latestParsed.filter((r) => !isRowAlreadyInCRM(r, assessments));
        if (latestNew.length > 0) {
          let count = 0;
          for (const row of latestNew) {
            setImportingRowNum(row.rowNumber);
            await GoogleSheetsSyncService.importClientRowIntoCRM(row, currentUser, token, {
              autoOnboard,
              onProgress: (msg) => setProgressNote(`Auto-Sync (${count + 1}/${latestNew.length}): ${msg}`),
            });
            count += 1;
          }
          await onRefreshAssessments();
          setProgressNote(`Auto-synced ${count} new client row(s) from Google Sheet.`);
        }
      } catch {
        // Silent background polling retry on next cycle
      } finally {
        setImportingRowNum(null);
        autoSyncBusyRef.current = false;
      }
    }, 60000);

    return () => window.clearInterval(timer);
  }, [
    autoSync,
    activeSpreadsheetId,
    selectedTab,
    batchSyncing,
    loadingSheet,
    columnMapping,
    assessments,
    currentUser,
    autoOnboard,
    onRefreshAssessments,
  ]);

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Google Sheets &amp; Drive Sync
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Import new client rows and Drive photos from your linked Google Sheet into CRM.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingSheet}
          onClick={() => void handleAuthorizeAndListSheets()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 shrink-0 self-start sm:self-auto whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingSheet ? 'animate-spin' : ''}`} />
          <span>{isAuthorized ? 'Refresh Sheets' : 'Connect Google Sheets'}</span>
        </button>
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
                if (chosenId) void fetchSpreadsheetAndRows(chosenId, undefined, false);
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
          className={`${spreadsheetsList.length > 0 ? 'lg:col-span-5' : 'lg:col-span-8'} flex items-end gap-2`}
        >
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Or Paste Google Sheet URL / Spreadsheet ID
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
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap"
          >
            Load Sheet
          </button>
        </form>

        {tabs.length > 0 && (
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sheet Tab ({sheetTitle || 'Loaded'})
            </label>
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
        )}
      </div>

      {/* Sync Controls & Column Mapping Toggle */}
      {headers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => {
                  setAutoSync(e.target.checked);
                  persistConfig({ autoSync: e.target.checked });
                }}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Auto-Fetch new rows (every 60s)</span>
            </label>

            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoOnboard}
                onChange={(e) => {
                  setAutoOnboard(e.target.checked);
                  persistConfig({ autoOnboard: e.target.checked });
                }}
                className="rounded border-slate-300 text-[#1E3A5F]"
              />
              <span>Auto-Assign Client ID &amp; Onboard</span>
            </label>

            <button
              type="button"
              onClick={() => setShowMappingEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded hover:bg-slate-200"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showMappingEditor ? 'Hide Column Map' : 'Column Mapping'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadingSheet}
              onClick={() => void fetchSpreadsheetAndRows(activeSpreadsheetId, selectedTab, false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSheet ? 'animate-spin' : ''}`} />
              <span>Re-Fetch Sheet</span>
            </button>

            <button
              type="button"
              disabled={newRows.length === 0 || batchSyncing || importingRowNum !== null}
              onClick={() => void handleSyncAllNew()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {batchSyncing
                  ? 'Syncing New Clients...'
                  : `Sync All New Clients (${newRows.length})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Column Mapping Editor */}
      {showMappingEditor && headers.length > 0 && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-slate-900">
              Match Your Google Sheet Columns to EKASA Intake Fields
            </div>
            <button
              type="button"
              onClick={() => {
                const detected = autoDetectColumnMapping(headers);
                setColumnMapping(detected);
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

      {/* Parsed Rows Preview Table */}
      {parsedRows.length > 0 && (
        <div className="border border-slate-200 rounded-md overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium sticky top-0">
              <tr>
                <th className="py-2 px-3">Row</th>
                <th className="py-2 px-3">Client Details</th>
                <th className="py-2 px-3">Birth Details</th>
                <th className="py-2 px-3">Images &amp; Scans Found</th>
                <th className="py-2 px-3">CRM Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {parsedRows.map((row) => {
                const alreadyInCrm = isRowAlreadyInCRM(row, assessments);
                const isImporting = importingRowNum === row.rowNumber;
                const mediaTags = [
                  row.faceUrl ? 'Face' : null,
                  row.palmFrontUrl ? 'Palm 1' : null,
                  row.palmSecondaryUrl ? 'Palm 2' : null,
                  row.handwritingUrl ? 'Handwriting' : null,
                  row.voiceUrl ? 'Voice' : null,
                  row.geniusInsightsUrl ? 'Genius Scan' : null,
                ].filter((x): x is string => Boolean(x));

                return (
                  <tr key={`${row.rowNumber}-${row.rowKey}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono text-slate-500">#{row.rowNumber}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{row.clientName}</div>
                      <div className="text-[11px] text-slate-500">
                        {row.clientPhone || 'No phone'} · {row.clientEmail || 'No email'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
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
                        <span className="text-xs font-medium text-teal-700">
                          Synced
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-amber-700">
                          Ready to Import
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isImporting || batchSyncing}
                        onClick={() => void handleImportSingleRow(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Download className="w-3 h-3" />
                        <span>
                          {isImporting
                            ? 'Importing...'
                            : alreadyInCrm
                              ? 'Re-Import'
                              : 'Import Client'}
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
