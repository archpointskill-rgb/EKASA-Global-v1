import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  BookOpen,
  Layers,
  Database,
  ClipboardCheck,
  Upload,
  Save,
  CheckCircle2,
  AlertCircle,
  FileArchive,
  FolderSync,
  ExternalLink,
  RefreshCw,
  Plus,
  Trash2,
  Sliders,
  Printer,
} from 'lucide-react';
import {
  EKASA_23_PAGE_QA_MAP,
  EKASA_CHECKLIST_GATES,
  EKASA_GLOBAL_SOP_SECTIONS,
  EKASA_REPORT_CHECKLIST_ITEMS,
  buildFullSopAndBlankChecklistPrintHtml,
  printHtmlDocument,
} from '../data/ekasaSopAndChecklist';
import { ApiClient, type SkillDefinitionSummary } from '../services/ApiClient';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { GoogleWorkspaceService } from '../services/GoogleWorkspaceService';
import {
  BIRD_ARCHETYPE_PROFILES,
  CORE_SKILL_IDS,
  EKASA_MODULES_M1_TO_M9,
  type BirdType,
  type CustomSkillParameter,
  type SkillId,
  type TeamMember,
} from '../types/ekasa';

const DEFAULT_SKILL_DRIVE_FOLDER_URL =
  'https://drive.google.com/drive/u/1/folders/104YEnzZQwqklbKpuO-npgPoU88xj1raA';

type DocTab = 'rulebooks' | 'skills_editor' | 'er_diagram' | 'sop';

interface SkillsReferenceViewProps {
  currentUser: TeamMember;
  isCloudSignedIn: boolean;
  canEditSkillsOverride?: boolean;
  initialSelectedSkillId?: string | null;
  onSkillDefinitionsChanged?: (defs: Record<string, SkillDefinitionSummary>) => void;
}

const BIRD_ORDER: BirdType[] = ['Eagle', 'Peacock', 'Dove', 'Owl'];

function slugifySkillId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 42);
}

const STARTER_CUSTOM_FIELDS: CustomSkillParameter[] = [
  { key: 'clarity_score', label: 'Clarity & Focus Index', type: 'scale' },
  { key: 'execution_style', label: 'Execution Pattern', type: 'select', options: ['Structured', 'Adaptive', 'Collaborative', 'Decisive'] },
];

export function SkillsReferenceView({
  currentUser,
  isCloudSignedIn,
  canEditSkillsOverride,
  initialSelectedSkillId,
  onSkillDefinitionsChanged,
}: SkillsReferenceViewProps) {
  const [activeTab, setActiveTab] = useState<DocTab>('rulebooks');
  const [definitions, setDefinitions] = useState<Record<string, SkillDefinitionSummary> | null>(null);
  const [selectedId, setSelectedId] = useState<SkillId>(initialSelectedSkillId || 'face');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Edit existing skill state
  const [editVersion, setEditVersion] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editMethodology, setEditMethodology] = useState('');
  const [editWeight, setEditWeight] = useState<number>(15);
  const [editReportTitle, setEditReportTitle] = useState('');
  const [editChecksText, setEditChecksText] = useState('');
  const [editMarkdown, setEditMarkdown] = useState('');
  const [editCustomFields, setEditCustomFields] = useState<CustomSkillParameter[]>([]);
  const [savingSkill, setSavingSkill] = useState(false);

  // Create new dynamic add-on skill state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newSkillTitle, setNewSkillTitle] = useState('');
  const [newSkillSlug, setNewSkillSlug] = useState('');
  const [newSkillMethodology, setNewSkillMethodology] = useState('Structured Behavioral Scoring Model');
  const [newSkillWeight, setNewSkillWeight] = useState<number>(12);
  const [newSkillReportTitle, setNewSkillReportTitle] = useState('');
  const [newSkillChecks, setNewSkillChecks] = useState(
    'Verify client input observation\nScore each quantitative parameter on 0–100 scale\nConfirm primary Four-Bird signal alignment'
  );
  const [newSkillMarkdown, setNewSkillMarkdown] = useState(
    '# Custom Skill Model Specification\n\n## Evaluation Protocol\n- Score client behavioral and structural markers quantitatively.\n- Output feeds directly into Four-Bird synthesis, Brain Dominance, VAK, and a dedicated Final Report section.'
  );
  const [newCustomFields, setNewCustomFields] = useState<CustomSkillParameter[]>(STARTER_CUSTOM_FIELDS);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<'scale' | 'select' | 'text'>('scale');
  const [newFieldOptions, setNewFieldOptions] = useState('Low, Moderate, High');

  const [zipImportSummary, setZipImportSummary] = useState<string | null>(null);
  const [driveFolderUrl, setDriveFolderUrl] = useState(DEFAULT_SKILL_DRIVE_FOLDER_URL);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [driveSyncProgress, setDriveSyncProgress] = useState<string | null>(null);
  const [driveSyncLog, setDriveSyncLog] = useState<
    Array<{ file: string; matchedSkill: SkillId | null; version?: string; status: string }>
  >([]);

  const canEditSkills =
    canEditSkillsOverride ?? ['super_admin', 'admin', 'it_processor'].includes(currentUser.role);
  const canDeleteCustomSkill = ['super_admin', 'admin'].includes(currentUser.role);

  useEffect(() => {
    ApiClient.getSkillDefinitions()
      .then((defs) => {
        setDefinitions(defs);
        onSkillDefinitionsChanged?.(defs);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load skill models.'));
  }, []);

  useEffect(() => {
    if (initialSelectedSkillId && definitions?.[initialSelectedSkillId]) {
      setSelectedId(initialSelectedSkillId);
    }
  }, [initialSelectedSkillId, definitions]);

  const sortedSkillIds = useMemo(() => {
    if (!definitions) return [] as SkillId[];
    const allIds = Object.keys(definitions);
    const core = CORE_SKILL_IDS.filter((id) => allIds.includes(id));
    const custom = allIds
      .filter((id) => !(CORE_SKILL_IDS as readonly string[]).includes(id))
      .sort((a, b) => (definitions[a]?.title || a).localeCompare(definitions[b]?.title || b));
    return [...core, ...custom];
  }, [definitions]);

  useEffect(() => {
    const def = definitions?.[selectedId];
    if (!def) return;
    setEditVersion(def.version);
    setEditTitle(def.title);
    setEditMethodology(def.methodology);
    setEditWeight(def.weight ?? 15);
    setEditReportTitle(def.reportSectionTitle || def.title);
    setEditChecksText(def.mandatoryChecks.join('\n'));
    setEditMarkdown(def.markdownRulebook);
    setEditCustomFields(def.customFields || []);
  }, [selectedId, definitions]);

  const current = definitions?.[selectedId];

  const handleSaveSkillEdit = async () => {
    if (!current || !canEditSkills) return;
    setError(null);
    setStatusMessage(null);
    setSavingSkill(true);
    try {
      const checks = editChecksText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const updated = await ApiClient.overrideSkillDefinition({
        skillId: selectedId,
        version: editVersion.trim() || current.version,
        title: editTitle.trim() || current.title,
        methodology: editMethodology.trim() || current.methodology,
        sourceFramework: current.sourceFramework,
        mandatoryChecks: checks.length > 0 ? checks : current.mandatoryChecks,
        outputContract: current.outputContract,
        markdownRulebook: editMarkdown,
        isCustom: current.isCustom,
        weight: Math.max(5, Math.min(30, Number(editWeight) || 15)),
        reportSectionTitle: editReportTitle.trim() || editTitle.trim() || current.title,
        customFields: current.isCustom ? editCustomFields : undefined,
      });

      if (isCloudSignedIn) {
        await AssessmentRepository.saveSkillVersion(
          {
            id: selectedId,
            title: updated.title,
            methodology: updated.methodology,
            version: updated.version,
            sourceFramework: updated.sourceFramework,
            mandatoryChecks: updated.mandatoryChecks,
            outputContract: updated.outputContract,
            markdownRulebook: updated.markdownRulebook,
            isCustom: updated.isCustom,
            weight: updated.weight,
            reportSectionTitle: updated.reportSectionTitle,
            customFields: updated.customFields,
          },
          currentUser
        );
      }

      setDefinitions((prev) => {
        const next = prev ? { ...prev, [selectedId]: updated } : { [selectedId]: updated };
        onSkillDefinitionsChanged?.(next);
        return next;
      });
      setStatusMessage(
        `Saved ${updated.title} v${updated.version} (weight ${updated.weight ?? 15}%).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save skill model version.');
    } finally {
      setSavingSkill(false);
    }
  };

  const handleAddCustomParameter = () => {
    const label = newFieldLabel.trim();
    if (!label) return;
    if (newCustomFields.length >= 10) {
      setError('Up to 10 custom parameters are supported per skill model.');
      return;
    }
    const key = slugifySkillId(label) || `param_${newCustomFields.length + 1}`;
    const options =
      newFieldType === 'select'
        ? newFieldOptions
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : undefined;

    setNewCustomFields((prev) => [
      ...prev,
      {
        key,
        label,
        type: newFieldType,
        ...(options && options.length > 0 ? { options } : {}),
      },
    ]);
    setNewFieldLabel('');
  };

  const handleCreateCustomSkill = async () => {
    if (!canEditSkills) return;
    setError(null);
    setStatusMessage(null);

    const title = newSkillTitle.trim();
    const slug = slugifySkillId(newSkillSlug || title);
    if (!title) {
      setError('Enter a clear name for the new skill model.');
      return;
    }
    if (!slug || slug.length < 2) {
      setError('Skill slug must contain at least 2 letters or numbers.');
      return;
    }
    if ((CORE_SKILL_IDS as readonly string[]).includes(slug)) {
      setError(`"${slug}" is reserved by a built-in skill model. Choose a unique name.`);
      return;
    }

    setSavingSkill(true);
    try {
      const checks = newSkillChecks
        .split('\n')
        .map((c) => c.trim())
        .filter(Boolean);
      const reportTitle = newSkillReportTitle.trim() || title;
      const weight = Math.max(5, Math.min(30, Number(newSkillWeight) || 12));

      const created = await ApiClient.overrideSkillDefinition({
        skillId: slug,
        version: '1.0.0',
        title,
        methodology: newSkillMethodology.trim() || 'Deterministic Add-On Skill Model',
        sourceFramework: 'Custom Add-On Skill Model',
        mandatoryChecks:
          checks.length > 0 ? checks : ['Verify input score and Four-Bird signal'],
        outputContract: [
          'primaryTemperamentSignal',
          'score (0-100)',
          'leftBrainBias (%)',
          'vakBias',
          'learningBias',
          'findings',
          ...newCustomFields.map((f) => f.key),
        ],
        markdownRulebook: newSkillMarkdown.trim() || `# ${title}\nDeterministic add-on model.`,
        isCustom: true,
        weight,
        reportSectionTitle: reportTitle,
        customFields: newCustomFields,
      });

      if (isCloudSignedIn) {
        await AssessmentRepository.saveSkillVersion(
          {
            id: slug,
            title: created.title,
            methodology: created.methodology,
            version: created.version,
            sourceFramework: created.sourceFramework,
            mandatoryChecks: created.mandatoryChecks,
            outputContract: created.outputContract,
            markdownRulebook: created.markdownRulebook,
            isCustom: true,
            weight: created.weight,
            reportSectionTitle: created.reportSectionTitle,
            customFields: created.customFields,
          },
          currentUser
        );
      }

      setDefinitions((prev) => {
        const next = prev ? { ...prev, [slug]: created } : { [slug]: created };
        onSkillDefinitionsChanged?.(next);
        return next;
      });
      setSelectedId(slug);
      setShowCreateForm(false);
      setNewSkillTitle('');
      setNewSkillSlug('');
      setNewSkillReportTitle('');
      setNewCustomFields(STARTER_CUSTOM_FIELDS);
      setStatusMessage(
        `Created add-on skill model "${created.title}". It is now active in the Assessment Workbench and Final Report.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create custom skill model.');
    } finally {
      setSavingSkill(false);
    }
  };

  const handleDeleteCustomSkill = async (skillId: SkillId) => {
    if (!canDeleteCustomSkill || !definitions?.[skillId]?.isCustom) return;
    setError(null);
    setStatusMessage(null);
    setSavingSkill(true);
    try {
      await ApiClient.deleteCustomSkillDefinition(skillId);
      if (isCloudSignedIn) {
        await AssessmentRepository.deleteSkillVersion(skillId);
      }
      setDefinitions((prev) => {
        if (!prev) return prev;
        const copy = { ...prev };
        delete copy[skillId];
        onSkillDefinitionsChanged?.(copy);
        return copy;
      });
      setSelectedId('face');
      setStatusMessage(`Removed custom skill model "${skillId}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete custom skill model.');
    } finally {
      setSavingSkill(false);
    }
  };

  const handleZipUpload = async (file: File | undefined) => {
    if (!file || !definitions) return;
    setError(null);
    setStatusMessage(null);
    setZipImportSummary(null);
    setSavingSkill(true);

    try {
      const arrayBuf = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuf);
      const updatedIds: SkillId[] = [];
      let matchedSingleMarkdown: string | null = null;

      for (const [entryName, zipObj] of Object.entries(zip.files)) {
        if (zipObj.dir) continue;
        if (!/\.(md|txt)$/i.test(entryName)) continue;

        const content = await zipObj.async('text');
        const lower = entryName.toLowerCase();
        const matchedId = sortedSkillIds.find(
          (id) =>
            lower.includes(id) ||
            (id === 'handwriting' && lower.includes('graphology')) ||
            (id === 'astrology' && lower.includes('vedic'))
        );

        if (matchedId) {
          const base = definitions[matchedId];
          const versionMatch = content.match(/version[:\s]+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i);
          const nextVer = versionMatch ? versionMatch[1] : `${base.version}-zip`;
          const updated = await ApiClient.overrideSkillDefinition({
            skillId: matchedId,
            version: nextVer,
            title: base.title,
            methodology: base.methodology,
            mandatoryChecks: base.mandatoryChecks,
            markdownRulebook: content.slice(0, 20000),
            isCustom: base.isCustom,
            weight: base.weight,
            reportSectionTitle: base.reportSectionTitle,
            customFields: base.customFields,
          });
          if (isCloudSignedIn) {
            await AssessmentRepository.saveSkillVersion(
              {
                id: matchedId,
                title: updated.title,
                methodology: updated.methodology,
                version: updated.version,
                sourceFramework: updated.sourceFramework,
                mandatoryChecks: updated.mandatoryChecks,
                outputContract: updated.outputContract,
                markdownRulebook: updated.markdownRulebook,
                isCustom: updated.isCustom,
                weight: updated.weight,
                reportSectionTitle: updated.reportSectionTitle,
                customFields: updated.customFields,
              },
              currentUser
            );
          }
          setDefinitions((prev) => {
            const next = prev ? { ...prev, [matchedId]: updated } : prev;
            if (next) onSkillDefinitionsChanged?.(next);
            return next;
          });
          updatedIds.push(matchedId);
        } else if (lower.endsWith('skill.md')) {
          matchedSingleMarkdown = content.slice(0, 20000);
        }
      }

      if (updatedIds.length > 0) {
        setZipImportSummary(
          `Extracted and activated ${updatedIds.length} skill model(s) from ZIP: ${updatedIds.map((s) => s.toUpperCase()).join(', ')}.`
        );
      } else if (matchedSingleMarkdown) {
        setEditMarkdown(matchedSingleMarkdown);
        setEditVersion((v) => (v.includes('-zip') ? v : `${v}-zip`));
        setZipImportSummary(
          `Loaded SKILL.md from "${file.name}" into "${selectedId.toUpperCase()}". Review and click Save Model Version.`
        );
      } else {
        setError('No .md or SKILL.md files found inside the uploaded ZIP archive.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unpack skills ZIP archive.');
    } finally {
      setSavingSkill(false);
    }
  };

  const matchSkillIdFromName = (name: string): SkillId | null => {
    const lower = name.toLowerCase();
    if (/(face|mianxiang|physiognom)/.test(lower)) return 'face';
    if (/(palm|chiromanc|palmistry|hand[-_ ]?read)/.test(lower)) return 'palm';
    if (/(handwriting|grapholog|hw[-_ ])/.test(lower)) return 'handwriting';
    if (/(astrolog|vedic|numerolog|horoscope|dasha|ephemeris)/.test(lower)) return 'astrology';
    if (/(voice|acoustic|pitch|vocal|audio)/.test(lower)) return 'voice';
    if (/(chakra|genius[-_ ]?insight|bio[-_ ]?scan|energetic)/.test(lower)) return 'chakra';
    if (definitions) {
      const customMatch = sortedSkillIds.find(
        (id) => definitions[id]?.isCustom && lower.includes(id.toLowerCase())
      );
      if (customMatch) return customMatch;
    }
    return null;
  };

  const applySkillDocumentContent = async (
    skillId: SkillId,
    content: string,
    suffixTag: string
  ): Promise<SkillDefinitionSummary> => {
    const base = definitions![skillId];
    const versionMatch = content.match(/version[:\s]+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i);
    const nextVer = versionMatch ? versionMatch[1] : `${base.version}-${suffixTag}`;
    const updated = await ApiClient.overrideSkillDefinition({
      skillId,
      version: nextVer,
      title: base.title,
      methodology: base.methodology,
      mandatoryChecks: base.mandatoryChecks,
      markdownRulebook: content.slice(0, 24000),
      isCustom: base.isCustom,
      weight: base.weight,
      reportSectionTitle: base.reportSectionTitle,
      customFields: base.customFields,
    });
    if (isCloudSignedIn) {
      await AssessmentRepository.saveSkillVersion(
        {
          id: skillId,
          title: updated.title,
          methodology: updated.methodology,
          version: updated.version,
          sourceFramework: updated.sourceFramework,
          mandatoryChecks: updated.mandatoryChecks,
          outputContract: updated.outputContract,
          markdownRulebook: updated.markdownRulebook,
          isCustom: updated.isCustom,
          weight: updated.weight,
          reportSectionTitle: updated.reportSectionTitle,
          customFields: updated.customFields,
        },
        currentUser
      );
    }
    setDefinitions((prev) => {
      const next = prev ? { ...prev, [skillId]: updated } : prev;
      if (next) onSkillDefinitionsChanged?.(next);
      return next;
    });
    return updated;
  };

  const handleSyncFromDriveFolder = async () => {
    if (!definitions || !canEditSkills) return;
    setError(null);
    setStatusMessage(null);
    setZipImportSummary(null);
    setDriveSyncLog([]);
    setSyncingDrive(true);
    setDriveSyncProgress('Connecting to Google Drive...');

    try {
      const files = await GoogleWorkspaceService.listAndReadSkillFilesFromDriveFolder(
        driveFolderUrl,
        (msg) => setDriveSyncProgress(msg)
      );

      if (files.length === 0) {
        setError('No Google Docs, .md, .txt, or .zip skill files were found in that folder.');
        return;
      }

      const logEntries: Array<{
        file: string;
        matchedSkill: SkillId | null;
        version?: string;
        status: string;
      }> = [];
      let upgradedCount = 0;

      for (const entry of files) {
        if (entry.zipBuffer) {
          setDriveSyncProgress(`Unpacking "${entry.pathLabel}"...`);
          const zip = await JSZip.loadAsync(entry.zipBuffer);
          let zipMatched = 0;
          for (const [innerName, zipObj] of Object.entries(zip.files)) {
            if (zipObj.dir || !/\.(md|markdown|txt)$/i.test(innerName)) continue;
            const matchedId = matchSkillIdFromName(innerName);
            if (!matchedId) continue;
            const content = await zipObj.async('text');
            const updated = await applySkillDocumentContent(matchedId, content, 'drive');
            logEntries.push({
              file: `${entry.pathLabel} → ${innerName}`,
              matchedSkill: matchedId,
              version: updated.version,
              status: 'Upgraded',
            });
            upgradedCount += 1;
            zipMatched += 1;
          }
          if (zipMatched === 0) {
            logEntries.push({
              file: entry.pathLabel,
              matchedSkill: null,
              status: 'Skipped (no matching skill .md inside ZIP)',
            });
          }
          continue;
        }

        if (!entry.textContent || !entry.textContent.trim()) continue;
        const matchedId = matchSkillIdFromName(entry.pathLabel);
        if (matchedId) {
          setDriveSyncProgress(`Upgrading ${matchedId.toUpperCase()} from "${entry.pathLabel}"...`);
          const updated = await applySkillDocumentContent(matchedId, entry.textContent, 'drive');
          logEntries.push({
            file: entry.pathLabel,
            matchedSkill: matchedId,
            version: updated.version,
            status: 'Upgraded',
          });
          upgradedCount += 1;
        } else {
          logEntries.push({
            file: entry.pathLabel,
            matchedSkill: null,
            status: 'Unmatched filename — include a skill name in the document title',
          });
        }
      }

      setDriveSyncLog(logEntries);
      if (upgradedCount > 0) {
        setStatusMessage(
          `Synced and upgraded ${upgradedCount} skill rulebook document(s) from Google Drive.`
        );
      } else {
        setError(
          `Scanned ${files.length} file(s), but none matched a skill model name.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sync skill documents from Google Drive.'
      );
    } finally {
      setSyncingDrive(false);
      setDriveSyncProgress(null);
    }
  };

  const customCount = sortedSkillIds.filter((id) => definitions?.[id]?.isCustom).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Skill Models Studio
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Each skill works as an independent scoring model ({CORE_SKILL_IDS.length} core · {customCount} add-on). Add custom models and include their numeric outputs directly in the Final Report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {canEditSkills && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('skills_editor');
                setShowCreateForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Skill Model</span>
            </button>
          )}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('rulebooks')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'rulebooks' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active Models
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('skills_editor')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'skills_editor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Add / Edit Models
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('er_diagram')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'er_diagram' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Data Schema
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sop')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'sop' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SOP &amp; QA Checklist
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {(statusMessage || zipImportSummary) && (
        <div className="p-3 bg-teal-50 border border-teal-200 rounded-md text-xs text-teal-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusMessage || zipImportSummary}</span>
        </div>
      )}

      {activeTab === 'rulebooks' && (
        <div className="space-y-6">
          {/* Authoritative Four-Bird DISC / DOPE Matrix */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-800">
                Four-Bird Personality Framework (DISC / DOPE Reference Matrix)
              </div>
              <div className="text-xs text-slate-500">Used by all skill models</div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Bird</th>
                    <th className="py-2.5 px-4 font-semibold">DISC / DOPE Role</th>
                    <th className="py-2.5 px-4 font-semibold">Core Strengths</th>
                    <th className="py-2.5 px-4 font-semibold">Blind Spots / Stress Behavior</th>
                    <th className="py-2.5 px-4 font-semibold">Best Fit at Work</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {BIRD_ORDER.map((bird) => {
                    const row = BIRD_ARCHETYPE_PROFILES[bird];
                    return (
                      <tr key={bird} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                          {row.displayName}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[#1E3A5F] whitespace-nowrap">
                          {row.discRole}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{row.coreStrengths}</td>
                        <td className="py-2.5 px-4 text-slate-600">{row.blindSpots}</td>
                        <td className="py-2.5 px-4 text-slate-700">{row.bestFitAtWork}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {definitions && current && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                {sortedSkillIds.map((id) => {
                  const def = definitions[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedId(id)}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        selectedId === id ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">{def.title}</span>
                        <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
                          {def.weight ?? 15}%
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        v{def.version} · {def.isCustom ? 'Add-On Model' : 'Core Model'} · {def.methodology}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#1E3A5F]" />
                      <span>{current.title}</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {current.sourceFramework} · Version {current.version} · Synthesis Weight {current.weight ?? 15}%
                    </p>
                  </div>
                  {canEditSkills && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('skills_editor')}
                      className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      Edit Model
                    </button>
                  )}
                </div>

                {current.customFields && current.customFields.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-slate-500" />
                      <span>Custom Scoring Parameters ({current.customFields.length})</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {current.customFields.map((field) => (
                        <div
                          key={field.key}
                          className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs"
                        >
                          <div className="font-medium text-slate-900">{field.label}</div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                            {field.type === 'scale'
                              ? '0–100 numeric score'
                              : field.type === 'select'
                                ? `Choices: ${(field.options || []).join(', ')}`
                                : 'Free text observation'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2">
                    Mandatory Verification Checks
                  </h3>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                    {current.mandatoryChecks.map((chk) => (
                      <li key={chk}>{chk}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-slate-500" />
                    <span>Model Numeric Output Contract</span>
                  </h3>
                  <div className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
                    {current.outputContract.join(' · ')}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2">
                    Model Scoring Specification
                  </h3>
                  <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-4 whitespace-pre-wrap leading-relaxed">
                    {current.markdownRulebook}
                  </pre>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
              Platform Modules Overview (M1–M9)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-200">
              {EKASA_MODULES_M1_TO_M9.map((mod) => (
                <div key={mod.code} className="bg-white p-4">
                  <div className="font-mono text-xs font-semibold text-[#1E3A5F]">{mod.code}</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">{mod.name}</div>
                  <div className="text-xs text-slate-600 mt-1">{mod.scope}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'skills_editor' && definitions && (
        <div className="space-y-6">
          {/* Dynamic Add-On Skill Model Creator */}
          {canEditSkills && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Create Dynamic Add-On Skill Model
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Add any new skill (for example: Signature Analysis, Body Language, Enneagram, Posture, or Career Aptitude). Once created, it appears in every client workbench and adds its own numeric output section to the Final Report.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showCreateForm ? 'Hide Creator' : 'New Skill Model'}</span>
                </button>
              </div>

              {showCreateForm && (
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Skill Model Name
                      </label>
                      <input
                        type="text"
                        value={newSkillTitle}
                        onChange={(e) => {
                          setNewSkillTitle(e.target.value);
                          setNewSkillSlug(slugifySkillId(e.target.value));
                          if (!newSkillReportTitle) {
                            setNewSkillReportTitle(e.target.value);
                          }
                        }}
                        placeholder="e.g. Signature & Ink Dynamics"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Model Slug ID
                      </label>
                      <input
                        type="text"
                        value={newSkillSlug}
                        onChange={(e) => setNewSkillSlug(slugifySkillId(e.target.value))}
                        placeholder="signature_dynamics"
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Methodology Label
                      </label>
                      <input
                        type="text"
                        value={newSkillMethodology}
                        onChange={(e) => setNewSkillMethodology(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Final Report Section Title
                      </label>
                      <input
                        type="text"
                        value={newSkillReportTitle}
                        onChange={(e) => setNewSkillReportTitle(e.target.value)}
                        placeholder="Defaults to Skill Model Name"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Synthesis Weight (5–30%)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={30}
                        value={newSkillWeight}
                        onChange={(e) => setNewSkillWeight(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Custom Parameter Builder */}
                  <div className="border border-slate-200 rounded-md p-4 bg-slate-50/70 space-y-3">
                    <div className="text-xs font-semibold text-slate-800">
                      Scoring Parameters (Scored per client in Workbench &amp; printed in Final Report)
                    </div>

                    <div className="space-y-2">
                      {newCustomFields.map((field, idx) => (
                        <div
                          key={`${field.key}-${idx}`}
                          className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-slate-900">{field.label}</span>
                            <span className="text-slate-400 mx-1.5">·</span>
                            <span className="font-mono text-slate-500">{field.type}</span>
                            {field.options && (
                              <span className="text-slate-500 ml-1.5">
                                ({field.options.join(', ')})
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setNewCustomFields((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-slate-400 hover:text-red-600 p-1"
                            aria-label="Remove parameter"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-200">
                      <input
                        type="text"
                        value={newFieldLabel}
                        onChange={(e) => setNewFieldLabel(e.target.value)}
                        placeholder="New parameter name (e.g. Posture Stability)"
                        className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                      />
                      <select
                        value={newFieldType}
                        onChange={(e) =>
                          setNewFieldType(e.target.value as 'scale' | 'select' | 'text')
                        }
                        className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                      >
                        <option value="scale">0–100 Score</option>
                        <option value="select">Choice List</option>
                        <option value="text">Text Note</option>
                      </select>
                      {newFieldType === 'select' ? (
                        <input
                          type="text"
                          value={newFieldOptions}
                          onChange={(e) => setNewFieldOptions(e.target.value)}
                          placeholder="Option A, Option B, Option C"
                          className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                        />
                      ) : (
                        <div className="sm:col-span-3 text-[11px] text-slate-500 flex items-center px-1">
                          {newFieldType === 'scale' ? 'Numeric 0–100 input' : 'Short text field'}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleAddCustomParameter}
                        className="sm:col-span-2 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-100 whitespace-nowrap"
                      >
                        Add Field
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Verification Checklist (one per line)
                      </label>
                      <textarea
                        rows={4}
                        value={newSkillChecks}
                        onChange={(e) => setNewSkillChecks(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Scoring Rulebook Notes
                      </label>
                      <textarea
                        rows={4}
                        value={newSkillMarkdown}
                        onChange={(e) => setNewSkillMarkdown(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingSkill}
                      onClick={() => void handleCreateCustomSkill()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{savingSkill ? 'Creating...' : 'Create & Activate Skill Model'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ZIP & Drive Import Tools */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <FileArchive className="w-5 h-5 text-[#1E3A5F] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Upload Skill Rulebook ZIP Bundle
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Import a <code>.zip</code> containing <code>face.md</code>, <code>palm.md</code>, <code>handwriting.md</code>, <code>astrology.md</code>, <code>voice.md</code>, or <code>chakra.md</code>.
                  </p>
                </div>
              </div>
              <div>
                <label
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md whitespace-nowrap ${
                    canEditSkills && !savingSkill
                      ? 'hover:bg-[#162C49] cursor-pointer'
                      : 'opacity-50 cursor-not-allowed'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{savingSkill ? 'Processing ZIP...' : 'Upload Skills .ZIP'}</span>
                  <input
                    type="file"
                    accept=".zip,application/zip"
                    disabled={!canEditSkills || savingSkill}
                    className="hidden"
                    onChange={(e) => void handleZipUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <FolderSync className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Sync Rulebooks from Google Drive
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Pull updated Docs, Markdown, or ZIP files straight from your Drive folder.
                    </p>
                  </div>
                </div>
                <a
                  href={driveFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={driveFolderUrl}
                  disabled={!canEditSkills || syncingDrive}
                  onChange={(e) => setDriveFolderUrl(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  disabled={!canEditSkills || syncingDrive}
                  onClick={() => void handleSyncFromDriveFolder()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingDrive ? 'animate-spin' : ''}`} />
                  <span>{syncingDrive ? 'Syncing...' : 'Sync Drive'}</span>
                </button>
              </div>
              {driveSyncProgress && (
                <div className="text-xs text-slate-600 font-mono">{driveSyncProgress}</div>
              )}
              {driveSyncLog.length > 0 && (
                <div className="border border-slate-200 rounded-md divide-y divide-slate-200 bg-slate-50/50 text-xs max-h-36 overflow-y-auto">
                  {driveSyncLog.map((item, idx) => (
                    <div
                      key={`${item.file}-${idx}`}
                      className="px-3 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-mono text-slate-800 truncate">{item.file}</span>
                      <span
                        className={`font-medium whitespace-nowrap ${
                          item.matchedSkill ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {item.matchedSkill
                          ? `${item.matchedSkill.toUpperCase()} v${item.version}`
                          : item.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Model Selector + Editor */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {sortedSkillIds.map((id) => {
                const def = definitions[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedId(id)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      selectedId === id ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{def.title}</span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                        {def.weight ?? 15}%
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 mt-0.5">
                      v{def.version} · {def.isCustom ? 'Add-On' : 'Core'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              {!canEditSkills && (
                <div className="p-3 bg-slate-100 border border-slate-200 rounded text-xs text-slate-700">
                  Read-only mode. Ask your Admin to enable Skill Models editing access for your account.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Model Title
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSkills}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Version
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSkills}
                    value={editVersion}
                    onChange={(e) => setEditVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Weight (%)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    disabled={!canEditSkills}
                    value={editWeight}
                    onChange={(e) => setEditWeight(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Methodology Label
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSkills}
                    value={editMethodology}
                    onChange={(e) => setEditMethodology(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Final Report Section Title
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSkills}
                    value={editReportTitle}
                    onChange={(e) => setEditReportTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mandatory Verification Checks (one per line)
                </label>
                <textarea
                  rows={4}
                  disabled={!canEditSkills}
                  value={editChecksText}
                  onChange={(e) => setEditChecksText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Model Rulebook &amp; Evaluation Specification
                </label>
                <textarea
                  rows={10}
                  disabled={!canEditSkills}
                  value={editMarkdown}
                  onChange={(e) => setEditMarkdown(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <div>
                  {current?.isCustom && canDeleteCustomSkill && (
                    <button
                      type="button"
                      disabled={savingSkill}
                      onClick={() => void handleDeleteCustomSkill(selectedId)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Custom Model</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!canEditSkills || savingSkill}
                  onClick={() => void handleSaveSkillEdit()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingSkill ? 'Saving...' : 'Save Model Version'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'er_diagram' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Database className="w-4 h-4 text-[#1E3A5F]" />
            <h2 className="text-base font-semibold text-slate-900">
              Data Schema &amp; Collections (Arch Point Wellness)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                name: 'TeamMember & CV',
                path: '/teamMembers/{uid} + /cv/current',
                rel: 'Owner + Admin Directory',
                fields: ['PK uid', 'displayName, phone, designation', 'role (super_admin|admin|employee|it_processor|counsellor|client)', 'status (pending|active|suspended)', 'subcollection /cv/current'],
              },
              {
                name: 'StaffDirectory',
                path: '/staffDirectory/{uid}',
                rel: 'Counsellor & Staff Assignment',
                fields: ['PK uid', 'displayName', 'role, status, specialty'],
              },
              {
                name: 'Assessment (Client Record)',
                path: '/assessments/{assessmentId}',
                rel: 'Intake → Verified → Analysis → Report → Delivered',
                fields: ['PK id', 'clientCode (APW-EKS-...)', 'clientName, clientEmail, clientPhone', 'birthDate, anniversaryDate, birthTime, birthPlace', 'paymentStatus, onboardingVerified', 'counsellingSession, reportNotes, counsellingNotes'],
              },
              {
                name: 'SkillVerification',
                path: '.../skills/{skillId}',
                rel: 'N : 1 Assessment (6 core + dynamic add-on models)',
                fields: ['PK skillId (core or custom slug)', 'status (pending|draft|confirmed)', 'structuredData (numeric scores & traits)', 'verifiedNotes', 'confirmedByUid'],
              },
              {
                name: 'LockedReport',
                path: '.../reports/current',
                rel: '1 : 1 Assessment (Quantitative Output + Report Text)',
                fields: ['PK reportId ("current")', 'integrityHash (SHA-256)', 'coreData (Birds, Brain %, Learning %, VAK %, Leadership %, Skills, Astro)', 'phrasing (report text)', 'lockedByUid, status'],
              },
              {
                name: 'SkillDefinition',
                path: '/skillDefinitions/{skillId}',
                rel: 'Core & Dynamic Add-On Skill Models',
                fields: ['PK id', 'version, title, methodology', 'isCustom, weight (5–30%), reportSectionTitle', 'customFields[], mandatoryChecks', 'markdownRulebook, updatedByUid'],
              },
            ].map((entity) => (
              <div key={entity.name} className="border border-slate-200 rounded-md p-4 bg-slate-50/60 space-y-2">
                <div className="text-sm font-semibold text-slate-900">{entity.name}</div>
                <div className="text-xs font-mono text-[#1E3A5F]">{entity.path}</div>
                <div className="text-xs text-slate-500">{entity.rel}</div>
                <ul className="pt-2 border-t border-slate-200 space-y-1 text-xs font-mono text-slate-700">
                  {entity.fields.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'sop' && (
        <div className="space-y-6">
          {/* SOP Header Banner */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="text-xs font-semibold text-[#801218]">
                Arch Point Wellness Pvt. Ltd. · Operational Standard v2.0
              </div>
              <h2 className="text-lg font-bold text-[#1E3A5F]">
                EKASA Global Standard Operating Procedure (SOP) &amp; Per-Report QA Checklist
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Governing workflow for the 4-Core-Skill EKASA Global Edition (Face Reading, Palm Reading,
                Handwriting Graphology, and Horoscope/Numerology). Voice Vibration is excluded; 7 Chakras
                remains optional and OFF by default; Kingfisher is the official analytical archetype name;
                every client report carries its own saved 18-point QA checklist inside the Assessment Portal
                and Report Preview.
              </p>
            </div>
            <button
              type="button"
              onClick={() => printHtmlDocument(buildFullSopAndBlankChecklistPrintHtml())}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save Full SOP &amp; Blank Checklist</span>
            </button>
          </div>

          {/* 5 Operational SOP Sections */}
          <div className="space-y-4">
            {EKASA_GLOBAL_SOP_SECTIONS.map((section) => (
              <section
                key={section.id}
                className="bg-white border border-slate-200 rounded-lg p-6 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-xs font-mono font-semibold text-[#801218]">
                      {section.number}
                    </span>
                    <h3 className="text-base font-semibold text-slate-900">{section.title}</h3>
                  </div>
                  <div className="text-xs text-slate-500">
                    Owner: <strong className="text-slate-700">{section.owner}</strong>
                    <span aria-hidden="true"> · </span>
                    SLA: <strong className="text-slate-700">{section.sla}</strong>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700">
                  <strong className="text-slate-900">Objective:</strong> {section.objective}
                </p>

                <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {section.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>

                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-md text-xs text-amber-900 space-y-1">
                  <div className="font-semibold">Mandatory Controls</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {section.criticalControls.map((ctrl, idx) => (
                      <li key={idx}>{ctrl}</li>
                    ))}
                  </ul>
                </div>
              </section>
            ))}
          </div>

          {/* 23-Page EKASA Global Report Page-by-Page QA Map */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  23-Page EKASA Global Report — Page-by-Page Visual QA Reference
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Standard edition (7 Chakras excluded by default; enable Chakra or PAEI add-on pages only when requested).
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">23 Standard A4 Pages</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap">Page(s)</th>
                    <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap">Section</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Required Visual &amp; Data Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {EKASA_23_PAGE_QA_MAP.map((row) => (
                    <tr key={row.pages} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#801218] whitespace-nowrap">
                        {row.pages}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {row.section}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{row.mustVerify}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Master 18-Point Per-Report QA Checklist Reference */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Master Per-Report Quality Assurance Checklist (5 Gates · 18 Checkpoints)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sign off each item interactively per client inside the Assessment Portal or Report Preview toolbar.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ClipboardCheck className="w-4 h-4 text-[#1E3A5F]" />
                <span>Saved per client in Firestore</span>
              </div>
            </div>
            <div className="divide-y divide-slate-200">
              {EKASA_CHECKLIST_GATES.map((gate) => {
                const items = EKASA_REPORT_CHECKLIST_ITEMS.filter((i) => i.gateId === gate.id);
                return (
                  <div key={gate.id} className="p-5 space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-semibold text-[#1E3A5F]">
                        {gate.stepNumber}. {gate.title}
                      </h4>
                      <span className="text-xs text-slate-500">{gate.ownerRole}</span>
                    </div>
                    <div className="overflow-x-auto border border-slate-200 rounded-md">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="text-left px-3 py-2 font-semibold w-14">Ref</th>
                            <th className="text-left px-3 py-2 font-semibold">Checkpoint</th>
                            <th className="text-left px-3 py-2 font-semibold w-28">Owner</th>
                            <th className="text-left px-3 py-2 font-semibold w-28">Gate Type</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3 py-2 font-mono text-slate-500">{item.code}</td>
                              <td className="px-3 py-2">
                                <div className="font-medium text-slate-900">{item.title}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">{item.description}</div>
                              </td>
                              <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{item.ownerRole}</td>
                              <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                                {item.requiredForRelease ? 'Pre-Release' : 'Post-Release'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
