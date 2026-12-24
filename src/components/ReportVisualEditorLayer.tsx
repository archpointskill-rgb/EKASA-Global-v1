import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Heading2,
  Image as ImageIcon,
  Layers,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type {
  ReportCanvasElement,
  ReportCanvasElementType,
  ReportVisualOverrides,
} from '../types/ekasa';
import { compressImageFile } from '../utils/imageCompression';

export interface VisualOutlinePage {
  anchorId: string;
  shortLabel: string;
  pageNumber: number;
  hidden?: boolean;
}

const PALETTE_ITEMS: Array<{
  type: ReportCanvasElementType;
  label: string;
  hint: string;
  icon: typeof Type;
}> = [
  { type: 'text', label: 'Text Box', hint: 'Editable note or paragraph', icon: Type },
  { type: 'heading', label: 'Heading', hint: 'Crimson / serif title', icon: Heading2 },
  { type: 'image', label: 'Image / Stamp', hint: 'Photo, icon, or seal', icon: ImageIcon },
  { type: 'badge', label: 'Callout Box', hint: 'Highlighted frame', icon: Tag },
];

const TEXT_COLOR_SWATCHES = ['#141110', '#8A1219', '#B88D32', '#1E3A5F', '#FFFFFF'];
const BG_COLOR_SWATCHES = [
  { label: 'Clear', value: 'transparent' },
  { label: 'Parchment', value: '#FDF8EE' },
  { label: 'Warm Gold', value: '#F7EED8' },
  { label: 'Lavender', value: '#DFDCFA' },
  { label: 'Crimson', value: '#8A1219' },
  { label: 'White', value: '#FFFFFF' },
];

export function createDefaultCanvasElement(
  pageId: string,
  type: ReportCanvasElementType,
  xPct = 14,
  yPct = 18,
  imageDataUrl?: string
): ReportCanvasElement {
  const id = `el_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  if (type === 'heading') {
    return {
      id,
      pageId,
      type,
      xPct: Math.max(4, Math.min(60, xPct)),
      yPct: Math.max(4, Math.min(86, yPct)),
      widthPct: 64,
      text: 'Custom Section Title',
      fontSize: 22,
      fontWeight: 'bold',
      textAlign: 'center',
      color: '#8A1219',
      backgroundColor: 'transparent',
      borderRadius: 6,
      opacity: 1,
      zIndex: 20,
    };
  }
  if (type === 'badge') {
    return {
      id,
      pageId,
      type,
      xPct: Math.max(4, Math.min(60, xPct)),
      yPct: Math.max(4, Math.min(84, yPct)),
      widthPct: 54,
      text: 'Highlighted insight or personalised counsellor callout.',
      fontSize: 13,
      fontWeight: 'semibold',
      textAlign: 'center',
      color: '#141110',
      backgroundColor: '#F7EED8',
      borderColor: '#C9A24B',
      borderRadius: 12,
      opacity: 1,
      zIndex: 20,
    };
  }
  if (type === 'image') {
    return {
      id,
      pageId,
      type,
      xPct: Math.max(4, Math.min(68, xPct)),
      yPct: Math.max(4, Math.min(72, yPct)),
      widthPct: 28,
      imageDataUrl: imageDataUrl || '',
      borderRadius: 8,
      opacity: 1,
      zIndex: 20,
    };
  }
  return {
    id,
    pageId,
    type: 'text',
    xPct: Math.max(4, Math.min(56, xPct)),
    yPct: Math.max(4, Math.min(84, yPct)),
    widthPct: 56,
    text: 'Click here to edit this text block. Drag anywhere on the A4 sheet.',
    fontSize: 14,
    fontWeight: 'normal',
    textAlign: 'left',
    color: '#141110',
    backgroundColor: '#FDF8EE',
    borderColor: '#D8B665',
    borderRadius: 8,
    opacity: 1,
    zIndex: 20,
  };
}

interface ReportPageCanvasOverlayProps {
  pageId: string;
  pageLabel?: string;
  editMode: boolean;
  overrides: ReportVisualOverrides;
  onChangeOverrides?: (next: ReportVisualOverrides) => void;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onNotify?: (msg: string) => void;
}

/**
 * Interactive A4 sheet overlay for drag-and-drop canvas elements, full-page background uploads,
 * and file drops. Renders cleanly at exact % coordinates during both editing and A4 PDF print.
 */
export function ReportPageCanvasOverlay({
  pageId,
  pageLabel,
  editMode,
  overrides,
  onChangeOverrides,
  selectedElementId,
  onSelectElement,
  onNotify,
}: ReportPageCanvasOverlayProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [snapCenterX, setSnapCenterX] = useState(false);

  const elements = (overrides.canvasElements || []).filter((el) => el.pageId === pageId);
  const hasCustomPageBg = Boolean(overrides.pageBackgrounds?.[pageId]);

  const updateElements = (updater: (list: ReportCanvasElement[]) => ReportCanvasElement[]) => {
    if (!onChangeOverrides) return;
    const all = overrides.canvasElements || [];
    onChangeOverrides({
      ...overrides,
      canvasElements: updater(all),
    });
  };

  const updateSingleElement = (id: string, patch: Partial<ReportCanvasElement>) => {
    updateElements((all) => all.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleSetPageBackground = async (file: File) => {
    if (!onChangeOverrides) return;
    try {
      const compressed = await compressImageFile(file, 1100, 0.72);
      onChangeOverrides({
        ...overrides,
        pageBackgrounds: {
          ...(overrides.pageBackgrounds || {}),
          [pageId]: compressed.dataUrl,
        },
      });
      onNotify?.(`Updated full-page background for ${pageLabel || pageId}.`);
    } catch {
      onNotify?.('Could not read that background image. Try a PNG or JPG file.');
    }
  };

  const handleClearPageBackground = () => {
    if (!onChangeOverrides || !overrides.pageBackgrounds) return;
    const nextBgs = { ...overrides.pageBackgrounds };
    delete nextBgs[pageId];
    onChangeOverrides({
      ...overrides,
      pageBackgrounds: nextBgs,
    });
  };

  const handleHideThisPage = () => {
    if (!onChangeOverrides) return;
    const hidden = new Set(overrides.hiddenPageIds || []);
    hidden.add(pageId);
    onChangeOverrides({
      ...overrides,
      hiddenPageIds: Array.from(hidden),
    });
  };

  const handleQuickAdd = (type: ReportCanvasElementType) => {
    const newEl = createDefaultCanvasElement(pageId, type, 18, 22);
    updateElements((all) => [...all, newEl]);
    onSelectElement(newEl.id);
  };

  const handleQuickAddImageFile = async (file: File, xPct = 24, yPct = 24) => {
    try {
      const compressed = await compressImageFile(file, 760, 0.78);
      const newEl = createDefaultCanvasElement(pageId, 'image', xPct, yPct, compressed.dataUrl);
      updateElements((all) => [...all, newEl]);
      onSelectElement(newEl.id);
    } catch {
      onNotify?.('Unable to process dropped image.');
    }
  };

  const handleReplaceElementImage = async (id: string, file: File) => {
    try {
      const compressed = await compressImageFile(file, 760, 0.78);
      updateSingleElement(id, { imageDataUrl: compressed.dataUrl });
    } catch {
      onNotify?.('Unable to process uploaded image.');
    }
  };

  const handleDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!editMode) return;
    const hasBlock = e.dataTransfer.types.includes('application/x-ekasa-block');
    const hasFiles = e.dataTransfer.types.includes('Files');
    if (hasBlock || hasFiles) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!dropActive) setDropActive(true);
    }
  };

  const handleDrop = async (e: ReactDragEvent<HTMLDivElement>) => {
    if (!editMode) return;
    setDropActive(false);
    const rect = overlayRef.current?.getBoundingClientRect();
    const xPct = rect ? Math.max(4, Math.min(72, ((e.clientX - rect.left) / rect.width) * 100 - 12)) : 18;
    const yPct = rect ? Math.max(4, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100 - 4)) : 20;

    const blockType = e.dataTransfer.getData('application/x-ekasa-block') as ReportCanvasElementType | '';
    if (blockType === 'text' || blockType === 'heading' || blockType === 'image' || blockType === 'badge') {
      e.preventDefault();
      e.stopPropagation();
      const newEl = createDefaultCanvasElement(pageId, blockType, xPct, yPct);
      updateElements((all) => [...all, newEl]);
      onSelectElement(newEl.id);
      return;
    }

    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      e.preventDefault();
      e.stopPropagation();
      await handleQuickAddImageFile(file, xPct, yPct);
    }
  };

  const startPointerDrag = (el: ReportCanvasElement, startX: number, startY: number) => {
    const container = overlayRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const initXPct = el.xPct;
    const initYPct = el.yPct;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      let nextX = Math.max(0, Math.min(100 - el.widthPct, initXPct + dxPct));
      const nextY = Math.max(0, Math.min(94, initYPct + dyPct));

      // Gentle magnetic center snap when block midpoint is within 1.5% of page center
      const center = nextX + el.widthPct / 2;
      if (Math.abs(center - 50) < 1.5) {
        nextX = 50 - el.widthPct / 2;
        setSnapCenterX(true);
      } else {
        setSnapCenterX(false);
      }

      updateSingleElement(el.id, {
        xPct: Math.round(nextX * 10) / 10,
        yPct: Math.round(nextY * 10) / 10,
      });
    };

    const onUp = () => {
      setSnapCenterX(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startPointerResize = (el: ReportCanvasElement, startX: number) => {
    const container = overlayRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const initWidth = el.widthPct;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const nextWidth = Math.max(10, Math.min(96 - el.xPct, initWidth + dxPct));
      updateSingleElement(el.id, { widthPct: Math.round(nextWidth * 10) / 10 });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Close selection on Escape
  useEffect(() => {
    if (!editMode || !selectedElementId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectElement(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editMode, selectedElementId, onSelectElement]);

  return (
    <div
      ref={overlayRef}
      data-ek-canvas-layer="true"
      onDragOver={handleDragOver}
      onDragLeave={() => setDropActive(false)}
      onDrop={(e) => void handleDrop(e)}
      className={`absolute inset-0 z-30 pointer-events-none ${
        dropActive ? 'ring-4 ring-inset ring-black/70 bg-black/5' : ''
      }`}
    >
      {/* Center alignment snap guide */}
      {editMode && snapCenterX && (
        <div className="no-print absolute top-0 bottom-0 left-1/2 w-px border-l border-dashed border-[#8A1219]/75 pointer-events-none z-40" />
      )}

      {/* Drop hint banner when dragging a palette block or image over the A4 sheet */}
      {editMode && dropActive && (
        <div className="no-print absolute inset-4 border-2 border-dashed border-[#111113] rounded-xl bg-white/70 backdrop-blur-xs flex items-center justify-center z-50 pointer-events-none">
          <div className="px-4 py-2 rounded-lg bg-[#111113] text-white text-xs font-sans font-semibold shadow-lg">
            Release to drop block onto {pageLabel || pageId}
          </div>
        </div>
      )}

      {/* Compact Per-Page Floating Edit Toolbar (Visible ONLY in Visual Edit Mode, hidden on Print) */}
      {editMode && (
        <div
          className="no-print pointer-events-auto absolute top-2 right-2 z-40 flex items-center gap-1 px-2 py-1 rounded-lg bg-[#111113]/88 text-white backdrop-blur-md shadow-md border border-white/15 font-sans text-[10.5px]"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="font-semibold text-white/80 pr-1 border-r border-white/15 max-w-[105px] truncate">
            {pageLabel || pageId}
          </span>
          <label
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/15 cursor-pointer"
            title="Upload full-page background image for this sheet"
          >
            <Upload className="w-3 h-3" />
            <span>Page BG</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void handleSetPageBackground(f);
              }}
            />
          </label>
          {hasCustomPageBg && (
            <button
              type="button"
              onClick={handleClearPageBackground}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-white/15 text-amber-300"
              title="Reset this page's custom background"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleQuickAdd('text')}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-white/15"
            title="Drop a draggable text box on this page"
          >
            <Type className="w-3 h-3" />
          </button>
          <label
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-white/15 cursor-pointer"
            title="Drop an image sticker on this page"
          >
            <ImageIcon className="w-3 h-3" />
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void handleQuickAddImageFile(f);
              }}
            />
          </label>
          <button
            type="button"
            onClick={handleHideThisPage}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-red-500/30 text-white/80 hover:text-white"
            title="Hide this page from the report"
          >
            <EyeOff className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Draggable Freeform Canvas Elements */}
      {elements.map((el) => {
        const isSelected = editMode && selectedElementId === el.id;
        return (
          <div
            key={el.id}
            data-ek-canvas-element="true"
            style={{
              position: 'absolute',
              left: `${el.xPct}%`,
              top: `${el.yPct}%`,
              width: `${el.widthPct}%`,
              zIndex: isSelected ? 45 : el.zIndex || 20,
              opacity: el.opacity ?? 1,
            }}
            className={`${editMode ? 'pointer-events-auto' : 'pointer-events-none'} group`}
            onClick={(e) => {
              if (!editMode) return;
              e.stopPropagation();
              onSelectElement(el.id);
            }}
          >
            {/* Floating Element Style & Action Bar */}
            {isSelected && (
              <div
                className="no-print absolute -top-10 left-0 flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg bg-[#111113] text-white shadow-lg border border-white/15 font-sans text-[10.5px] whitespace-nowrap z-50"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    startPointerDrag(el, e.clientX, e.clientY);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/15 cursor-grab active:cursor-grabbing"
                  title="Drag to move"
                >
                  <Move className="w-3 h-3" />
                  <span>Move</span>
                </button>

                {el.type !== 'image' ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        updateSingleElement(el.id, {
                          fontSize: Math.max(9, (el.fontSize || 14) - 2),
                        })
                      }
                      className="p-1 rounded hover:bg-white/15"
                      title="Decrease font size"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono text-[10px] px-0.5">{el.fontSize || 14}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateSingleElement(el.id, {
                          fontSize: Math.min(44, (el.fontSize || 14) + 2),
                        })
                      }
                      className="p-1 rounded hover:bg-white/15"
                      title="Increase font size"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSingleElement(el.id, {
                          fontWeight: el.fontWeight === 'bold' ? 'normal' : 'bold',
                        })
                      }
                      className={`p-1 rounded ${
                        el.fontWeight === 'bold' ? 'bg-white text-black' : 'hover:bg-white/15'
                      }`}
                      title="Bold"
                    >
                      <Bold className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSingleElement(el.id, { textAlign: 'left' })}
                      className={`p-1 rounded ${
                        el.textAlign === 'left' ? 'bg-white/25' : 'hover:bg-white/15'
                      }`}
                    >
                      <AlignLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSingleElement(el.id, { textAlign: 'center' })}
                      className={`p-1 rounded ${
                        el.textAlign === 'center' ? 'bg-white/25' : 'hover:bg-white/15'
                      }`}
                    >
                      <AlignCenter className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSingleElement(el.id, { textAlign: 'right' })}
                      className={`p-1 rounded ${
                        el.textAlign === 'right' ? 'bg-white/25' : 'hover:bg-white/15'
                      }`}
                    >
                      <AlignRight className="w-3 h-3" />
                    </button>

                    <span className="h-3.5 w-px bg-white/20 mx-0.5" />
                    {TEXT_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateSingleElement(el.id, { color: hex })}
                        className={`w-3.5 h-3.5 rounded-full border ${
                          el.color === hex ? 'border-white scale-110' : 'border-white/40'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={`Text color ${hex}`}
                      />
                    ))}

                    <span className="h-3.5 w-px bg-white/20 mx-0.5" />
                    {BG_COLOR_SWATCHES.map((bg) => (
                      <button
                        key={bg.value}
                        type="button"
                        onClick={() => updateSingleElement(el.id, { backgroundColor: bg.value })}
                        className={`px-1 py-0.5 rounded text-[9px] border ${
                          el.backgroundColor === bg.value
                            ? 'border-white bg-white/20'
                            : 'border-white/20 hover:bg-white/10'
                        }`}
                        title={`Fill: ${bg.label}`}
                      >
                        {bg.label.slice(0, 3)}
                      </button>
                    ))}
                  </>
                ) : (
                  <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/25 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Swap Image</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleReplaceElementImage(el.id, f);
                      }}
                    />
                  </label>
                )}

                <span className="h-3.5 w-px bg-white/20 mx-0.5" />
                <button
                  type="button"
                  onClick={() => {
                    const clone: ReportCanvasElement = {
                      ...el,
                      id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                      xPct: Math.min(82, el.xPct + 3),
                      yPct: Math.min(88, el.yPct + 3),
                    };
                    updateElements((all) => [...all, clone]);
                    onSelectElement(clone.id);
                  }}
                  className="p-1 rounded hover:bg-white/15"
                  title="Duplicate block"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateElements((all) => all.filter((item) => item.id !== el.id));
                    onSelectElement(null);
                  }}
                  className="p-1 rounded hover:bg-red-500/40 text-red-300"
                  title="Delete block"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Element Body */}
            <div
              onPointerDown={(e) => {
                if (!editMode) return;
                // Do not start drag if user is actively typing inside contentEditable
                const target = e.target as HTMLElement;
                if (target.isContentEditable && document.activeElement === target) return;
                if (el.type === 'image') {
                  e.preventDefault();
                  onSelectElement(el.id);
                  startPointerDrag(el, e.clientX, e.clientY);
                }
              }}
              style={{
                backgroundColor:
                  el.type === 'image' ? 'transparent' : el.backgroundColor || 'transparent',
                border:
                  el.borderColor && el.backgroundColor !== 'transparent'
                    ? `1.5px solid ${el.borderColor}`
                    : undefined,
                borderRadius: `${el.borderRadius ?? 8}px`,
              }}
              className={`relative transition-shadow ${
                editMode
                  ? isSelected
                    ? 'ring-2 ring-[#111113] shadow-md'
                    : 'hover:ring-1 hover:ring-dashed hover:ring-[#8A1219]/70'
                  : ''
              }`}
            >
              {/* Drag grip tab on top-left when hovering in edit mode */}
              {editMode && (
                <div
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectElement(el.id);
                    startPointerDrag(el, e.clientX, e.clientY);
                  }}
                  className="no-print absolute -left-2.5 -top-2.5 w-5 h-5 rounded-full bg-[#111113] text-white flex items-center justify-center cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 shadow z-40"
                  title="Drag block"
                >
                  <GripVertical className="w-3 h-3" />
                </div>
              )}

              {el.type === 'image' ? (
                el.imageDataUrl ? (
                  <img
                    src={el.imageDataUrl}
                    alt="Report visual block"
                    draggable={false}
                    className="w-full h-auto block select-none"
                    style={{ borderRadius: `${el.borderRadius ?? 8}px` }}
                  />
                ) : (
                  <label className="no-print flex flex-col items-center justify-center gap-1.5 p-5 border-2 border-dashed border-[#8A1219]/50 rounded-lg bg-[#FDF8EE]/90 text-[#8A1219] text-xs font-sans font-semibold cursor-pointer hover:bg-[#F7EED8]">
                    <Upload className="w-4 h-4" />
                    <span>Click to Upload Image</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleReplaceElementImage(el.id, f);
                      }}
                    />
                  </label>
                )
              ) : (
                <div
                  contentEditable={editMode}
                  suppressContentEditableWarning
                  onFocus={() => onSelectElement(el.id)}
                  onBlur={(e) => {
                    const nextText = e.currentTarget.innerText;
                    if (nextText !== el.text) {
                      updateSingleElement(el.id, { text: nextText });
                    }
                  }}
                  style={{
                    fontSize: `${el.fontSize || 14}px`,
                    fontWeight:
                      el.fontWeight === 'bold' ? 700 : el.fontWeight === 'semibold' ? 600 : 400,
                    textAlign: el.textAlign || 'left',
                    color: el.color || '#141110',
                    lineHeight: 1.45,
                  }}
                  className="px-3 py-2 whitespace-pre-wrap outline-none min-h-[28px]"
                >
                  {el.text || ''}
                </div>
              )}

              {/* Bottom-right resize handle */}
              {isSelected && (
                <div
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    startPointerResize(el, e.clientX);
                  }}
                  className="no-print absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#111113] cursor-ew-resize shadow z-40"
                  title="Drag to resize width"
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface ReportVisualEditorSidebarProps {
  pages: VisualOutlinePage[];
  activePageId: string;
  overrides: ReportVisualOverrides;
  onChangeOverrides: (next: ReportVisualOverrides) => void;
  onJumpToPage: (pageId: string) => void;
  onAddElementToActivePage: (type: ReportCanvasElementType, imageDataUrl?: string) => void;
  onResetAllEdits?: () => void;
  onNotify?: (msg: string) => void;
}

/**
 * Left Drag-and-Drop Inspector Rail:
 * - Drag-and-drop element palette (Text, Heading, Image, Callout)
 * - Full-page template background uploader (All Interior Pages, Cover, Founders, Back Cover)
 * - Drag-and-drop page reordering + hide/show toggles
 */
export function ReportVisualEditorSidebar({
  pages,
  activePageId,
  overrides,
  onChangeOverrides,
  onJumpToPage,
  onAddElementToActivePage,
  onResetAllEdits,
  onNotify,
}: ReportVisualEditorSidebarProps) {
  const [draggedPageId, setDraggedPageId] = useState<string | null>(null);
  const [dragOverPageId, setDragOverPageId] = useState<string | null>(null);

  const bgs = overrides.pageBackgrounds || {};
  const textEditsCount = Object.keys(overrides.inlineTextEdits || {}).length;
  const imgEditsCount = Object.keys(overrides.imageOverrides || {}).length;
  const bgCount = Object.keys(bgs).length;
  const blockCount = (overrides.canvasElements || []).length;
  const hiddenSet = new Set(overrides.hiddenPageIds || []);

  const handleUploadTemplateBg = async (slotKey: string, label: string, file: File) => {
    try {
      const compressed = await compressImageFile(file, 1100, 0.72);
      onChangeOverrides({
        ...overrides,
        pageBackgrounds: {
          ...(overrides.pageBackgrounds || {}),
          [slotKey]: compressed.dataUrl,
        },
      });
      onNotify?.(`Applied custom full-page template background for "${label}".`);
    } catch {
      onNotify?.('Could not read that image. Please upload a PNG, JPG, or WebP file.');
    }
  };

  const handleClearTemplateBg = (slotKey: string) => {
    const nextBgs = { ...(overrides.pageBackgrounds || {}) };
    delete nextBgs[slotKey];
    onChangeOverrides({
      ...overrides,
      pageBackgrounds: nextBgs,
    });
  };

  const handleTogglePageHidden = (pageId: string) => {
    const nextHidden = new Set(overrides.hiddenPageIds || []);
    if (nextHidden.has(pageId)) {
      nextHidden.delete(pageId);
    } else {
      nextHidden.add(pageId);
    }
    onChangeOverrides({
      ...overrides,
      hiddenPageIds: Array.from(nextHidden),
    });
  };

  const handleReorderDrop = (targetPageId: string) => {
    setDragOverPageId(null);
    if (!draggedPageId || draggedPageId === targetPageId) {
      setDraggedPageId(null);
      return;
    }
    const currentOrder = pages.map((p) => p.anchorId);
    const fromIdx = currentOrder.indexOf(draggedPageId);
    const toIdx = currentOrder.indexOf(targetPageId);
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedPageId(null);
      return;
    }
    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    onChangeOverrides({
      ...overrides,
      pageOrder: nextOrder,
    });
    setDraggedPageId(null);
  };

  return (
    <aside className="no-print w-full lg:w-[290px] xl:w-[310px] shrink-0 ek-card !p-0 flex flex-col max-h-full overflow-hidden">
      <div className="px-3.5 py-3 border-b border-[var(--ek-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="w-4 h-4 text-[var(--ek-primary)] shrink-0" />
          <div className="text-xs font-bold text-[var(--ek-charcoal)] truncate">
            Visual Report Studio
          </div>
        </div>
        {onResetAllEdits && (textEditsCount + imgEditsCount + bgCount + blockCount > 0 || (overrides.pageOrder?.length ?? 0) > 0) && (
          <button
            type="button"
            onClick={onResetAllEdits}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--ek-muted)] hover:text-[var(--ek-error)]"
            title="Reset all visual edits, custom backgrounds, and page order"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto ek-scroll p-3.5 space-y-4">
        {/* Live Instruction Hint */}
        <div className="p-2.5 rounded-lg bg-[var(--ek-glass-bg-subtle)] border border-[var(--ek-border)] text-[11px] text-[var(--ek-muted)] leading-relaxed">
          <strong className="text-[var(--ek-charcoal)]">Direct Edit Active:</strong> Click any text on
          the full A4 report to edit inline. Click or drop an image onto any picture to replace it.
          Drag blocks below onto any sheet.
        </div>

        {/* 1. Drag & Drop Block Palette */}
        <div className="space-y-2">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--ek-muted)]">
            1. Drag &amp; Drop onto Any Page
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PALETTE_ITEMS.map((item) => {
              const Icon = item.icon;
              if (item.type === 'image') {
                return (
                  <label
                    key={item.type}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-ekasa-block', item.type);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className="p-2.5 rounded-lg border border-[var(--ek-border)] bg-[var(--ek-glass-bg-strong)] hover:border-[var(--ek-primary)] cursor-grab active:cursor-grabbing flex flex-col gap-1 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ek-charcoal)]">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </div>
                    <span className="text-[10px] text-[var(--ek-muted)] leading-tight">
                      Drag or click to upload
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        try {
                          const compressed = await compressImageFile(f, 760, 0.78);
                          onAddElementToActivePage('image', compressed.dataUrl);
                        } catch {
                          onNotify?.('Could not read that image.');
                        }
                      }}
                    />
                  </label>
                );
              }
              return (
                <button
                  key={item.type}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-ekasa-block', item.type);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => onAddElementToActivePage(item.type)}
                  className="text-left p-2.5 rounded-lg border border-[var(--ek-border)] bg-[var(--ek-glass-bg-strong)] hover:border-[var(--ek-primary)] cursor-grab active:cursor-grabbing flex flex-col gap-1 transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ek-charcoal)]">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] text-[var(--ek-muted)] leading-tight">
                    {item.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Full Report Template Backgrounds */}
        <div className="space-y-2 pt-3 border-t border-[var(--ek-border)]">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--ek-muted)]">
            <Layers className="w-3.5 h-3.5" />
            <span>2. Full Template Backgrounds</span>
          </div>

          <div className="space-y-1.5">
            {(
              [
                { key: 'default_interior', label: 'All Interior Pages BG' },
                { key: 'report-page-01', label: 'Cover Page BG (P1)' },
                { key: 'report-page-04', label: "Founder's Page BG (P4)" },
                { key: 'report-page-24', label: 'Back Cover BG (Last)' },
              ] as const
            ).map((slot) => {
              const hasCustom = Boolean(bgs[slot.key]);
              return (
                <div
                  key={slot.key}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-[var(--ek-border)] bg-[var(--ek-glass-bg-subtle)]"
                >
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--ek-charcoal)] truncate">
                      {slot.label}
                    </div>
                    <div className="text-[10px] text-[var(--ek-muted)]">
                      {hasCustom ? 'Custom template active' : 'Official EKASA default'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {hasCustom && (
                      <button
                        type="button"
                        onClick={() => handleClearTemplateBg(slot.key)}
                        className="p-1 rounded border border-[var(--ek-border)] text-[var(--ek-muted)] hover:text-[var(--ek-error)]"
                        title="Restore EKASA default background"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold rounded bg-[var(--ek-primary)] text-[var(--ek-primary-ink)] cursor-pointer hover:opacity-90">
                      <Upload className="w-3 h-3" />
                      <span>{hasCustom ? 'Swap' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void handleUploadTemplateBg(slot.key, slot.label, f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <label className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[var(--ek-charcoal)] cursor-pointer select-none">
            <span>Hide default gold corner frames</span>
            <input
              type="checkbox"
              checked={Boolean(overrides.hideDefaultCorners)}
              onChange={(e) =>
                onChangeOverrides({
                  ...overrides,
                  hideDefaultCorners: e.target.checked,
                })
              }
              className="accent-[var(--ek-primary)]"
            />
          </label>
        </div>

        {/* 3. Drag & Drop Page Order & Visibility */}
        <div className="space-y-2 pt-3 border-t border-[var(--ek-border)]">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--ek-muted)]">
              3. Drag Pages to Reorder ({pages.filter((p) => !hiddenSet.has(p.anchorId)).length} Active)
            </div>
            {(overrides.pageOrder?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={() =>
                  onChangeOverrides({
                    ...overrides,
                    pageOrder: undefined,
                  })
                }
                className="text-[10px] font-semibold text-[var(--ek-muted)] hover:text-[var(--ek-primary)]"
              >
                Reset order
              </button>
            )}
          </div>

          <div className="space-y-1">
            {pages.map((p) => {
              const isHidden = hiddenSet.has(p.anchorId);
              const isCurrent = activePageId === p.anchorId;
              const isDropTarget = dragOverPageId === p.anchorId && draggedPageId !== p.anchorId;
              return (
                <div
                  key={p.anchorId}
                  draggable
                  onDragStart={(e) => {
                    setDraggedPageId(p.anchorId);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (!draggedPageId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverPageId !== p.anchorId) setDragOverPageId(p.anchorId);
                  }}
                  onDragLeave={() => {
                    if (dragOverPageId === p.anchorId) setDragOverPageId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleReorderDrop(p.anchorId);
                  }}
                  onDragEnd={() => {
                    setDraggedPageId(null);
                    setDragOverPageId(null);
                  }}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md border text-xs transition-colors ${
                    isDropTarget
                      ? 'border-[var(--ek-primary)] bg-[var(--ek-primary-soft)]'
                      : isCurrent
                        ? 'border-[var(--ek-primary)] bg-[var(--ek-primary-soft)]'
                        : 'border-[var(--ek-border)] bg-[var(--ek-glass-bg-subtle)] hover:bg-[var(--ek-cream)]'
                  } ${isHidden ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <GripVertical className="w-3.5 h-3.5 text-[var(--ek-muted)] cursor-grab shrink-0" />
                    <button
                      type="button"
                      onClick={() => onJumpToPage(p.anchorId)}
                      className="text-left flex items-center gap-1.5 min-w-0 flex-1"
                    >
                      <span className="font-mono text-[10px] text-[var(--ek-muted)] w-6 shrink-0">
                        {isHidden ? 'OFF' : `P${p.pageNumber}`}
                      </span>
                      <span className="font-medium text-[var(--ek-charcoal)] truncate text-[11.5px]">
                        {p.shortLabel}
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePageHidden(p.anchorId)}
                    className="p-1 rounded hover:bg-[var(--ek-cream)] text-[var(--ek-muted)] hover:text-[var(--ek-charcoal)] shrink-0"
                    title={isHidden ? 'Show page in report' : 'Hide page from report'}
                  >
                    {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Edit Summary Footer */}
      <div className="px-3.5 py-2.5 border-t border-[var(--ek-border)] bg-[var(--ek-glass-bg-subtle)] text-[10.5px] font-mono text-[var(--ek-muted)] flex flex-wrap items-center justify-between gap-1">
        <span>{textEditsCount} text</span>
        <span>·</span>
        <span>{imgEditsCount} img</span>
        <span>·</span>
        <span>{bgCount} bg</span>
        <span>·</span>
        <span>{blockCount} blocks</span>
      </div>
    </aside>
  );
}
