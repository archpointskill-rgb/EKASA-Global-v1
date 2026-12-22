import { useEffect, useRef, useState } from 'react';
import {
  Crop,
  Eye,
  Focus,
  Image as ImageIcon,
  Maximize2,
  Move,
  RotateCcw,
  RotateCw,
  SunMedium,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AssessmentMediaId } from '../types/ekasa';
import {
  cropImageToRoiDataUrl,
  getDefaultRoiForSlot,
  type ImageQualityAudit,
  type NormalizedRoi,
  type QualityGateSlot,
} from '../utils/imageQualityGate';

interface InteractiveMediaInspectorProps {
  title: string;
  mediaId: AssessmentMediaId;
  slotKey: QualityGateSlot;
  url?: string;
  fileName: string;
  mimeType: string;
  audit?: ImageQualityAudit;
  roi: NormalizedRoi;
  onRoiChange: (next: NormalizedRoi) => void;
  onApplyCrop?: (cropped: { dataUrl: string; base64: string; mimeType: string }) => Promise<void>;
  onOpenFullscreen: () => void;
  onDelete?: () => void;
  deleting?: boolean;
  locked?: boolean;
  showPalmToggle?: boolean;
  palmViewSlot?: 'palm_front' | 'palm_secondary';
  onPalmSlotChange?: (slot: 'palm_front' | 'palm_secondary') => void;
}

type DragMode =
  | { type: 'move'; startX: number; startY: number; orig: NormalizedRoi }
  | { type: 'nw' | 'ne' | 'sw' | 'se'; startX: number; startY: number; orig: NormalizedRoi }
  | { type: 'draw'; anchorX: number; anchorY: number };

const MIN_BOX = 0.12;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function InteractiveMediaInspector({
  title,
  mediaId,
  slotKey,
  url,
  fileName,
  audit,
  roi,
  onRoiChange,
  onApplyCrop,
  onOpenFullscreen,
  onDelete,
  deleting = false,
  locked = false,
  showPalmToggle = false,
  palmViewSlot = 'palm_front',
  onPalmSlotChange,
}: InteractiveMediaInspectorProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [enhance, setEnhance] = useState<boolean>(false);
  const [showRoi, setShowRoi] = useState<boolean>(true);
  const [focusCropPreview, setFocusCropPreview] = useState<boolean>(false);
  const [applyingCrop, setApplyingCrop] = useState<boolean>(false);
  const [cropFeedback, setCropFeedback] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragMode | null>(null);

  // Reset transient zoom preview when switching media
  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setFocusCropPreview(false);
    setCropFeedback(null);
  }, [url, mediaId]);

  const getRelativePoint = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    return {
      x: clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1),
      y: clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1),
    };
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const mode = dragRef.current;
      if (!mode) return;
      e.preventDefault();
      const pt = getRelativePoint(e.clientX, e.clientY);

      if (mode.type === 'move') {
        const dx = pt.x - mode.startX;
        const dy = pt.y - mode.startY;
        const nx = clamp(mode.orig.x + dx, 0, 1 - mode.orig.w);
        const ny = clamp(mode.orig.y + dy, 0, 1 - mode.orig.h);
        onRoiChange({ ...mode.orig, x: Number(nx.toFixed(4)), y: Number(ny.toFixed(4)) });
      } else if (mode.type === 'draw') {
        const x0 = Math.min(mode.anchorX, pt.x);
        const y0 = Math.min(mode.anchorY, pt.y);
        const w = Math.max(MIN_BOX, Math.abs(pt.x - mode.anchorX));
        const h = Math.max(MIN_BOX, Math.abs(pt.y - mode.anchorY));
        onRoiChange({
          x: Number(clamp(x0, 0, 1 - MIN_BOX).toFixed(4)),
          y: Number(clamp(y0, 0, 1 - MIN_BOX).toFixed(4)),
          w: Number(Math.min(w, 1 - x0).toFixed(4)),
          h: Number(Math.min(h, 1 - y0).toFixed(4)),
        });
      } else {
        const orig = mode.orig;
        let x1 = orig.x;
        let y1 = orig.y;
        let x2 = orig.x + orig.w;
        let y2 = orig.y + orig.h;

        if (mode.type === 'nw' || mode.type === 'sw') x1 = clamp(pt.x, 0, x2 - MIN_BOX);
        if (mode.type === 'ne' || mode.type === 'se') x2 = clamp(pt.x, x1 + MIN_BOX, 1);
        if (mode.type === 'nw' || mode.type === 'ne') y1 = clamp(pt.y, 0, y2 - MIN_BOX);
        if (mode.type === 'sw' || mode.type === 'se') y2 = clamp(pt.y, y1 + MIN_BOX, 1);

        onRoiChange({
          x: Number(x1.toFixed(4)),
          y: Number(y1.toFixed(4)),
          w: Number((x2 - x1).toFixed(4)),
          h: Number((y2 - y1).toFixed(4)),
        });
      }
    };

    const handlePointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onRoiChange]);

  const handleZoomToSelection = () => {
    setFocusCropPreview((prev) => !prev);
  };

  const handleSaveCroppedRegion = async () => {
    if (!url || !onApplyCrop) return;
    setApplyingCrop(true);
    setCropFeedback(null);
    try {
      const cropped = await cropImageToRoiDataUrl(url, roi, rotation, 920);
      await onApplyCrop(cropped);
      setRotation(0);
      setZoom(1);
      setFocusCropPreview(false);
      onRoiChange({ x: 0.04, y: 0.04, w: 0.92, h: 0.92 });
      setCropFeedback('Cropped region saved to client dossier & report.');
    } catch (err) {
      setCropFeedback(err instanceof Error ? err.message : 'Unable to save crop.');
    } finally {
      setApplyingCrop(false);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-md overflow-hidden lg:sticky lg:top-4">
      {/* Top Inspection Toolbar */}
      <div className="px-3 py-2 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-semibold text-slate-700 truncate">{title}</span>
          {showPalmToggle && onPalmSlotChange && (
            <div className="inline-flex rounded border border-slate-200 overflow-hidden text-[10px] font-medium">
              <button
                type="button"
                onClick={() => onPalmSlotChange('palm_front')}
                className={`px-2 py-0.5 ${
                  palmViewSlot === 'palm_front' ? 'bg-[#1E3A5F] text-white' : 'bg-white text-slate-600'
                }`}
              >
                Palm 1
              </button>
              <button
                type="button"
                onClick={() => onPalmSlotChange('palm_secondary')}
                className={`px-2 py-0.5 ${
                  palmViewSlot === 'palm_secondary' ? 'bg-[#1E3A5F] text-white' : 'bg-white text-slate-600'
                }`}
              >
                Palm 2
              </button>
            </div>
          )}
        </div>

        {url && (
          <div className="flex items-center gap-0.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setFocusCropPreview(false);
                setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
              }}
              className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-slate-100"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-slate-600 w-9 text-center tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                setFocusCropPreview(false);
                setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))));
              }}
              className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-slate-100"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-slate-100"
              title="Rotate 90°"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEnhance((e) => !e)}
              className={`p-1 rounded ${
                enhance ? 'bg-amber-100 text-amber-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Enhance clarity (contrast & brightness)"
            >
              <SunMedium className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowRoi((m) => !m)}
              className={`p-1 rounded ${
                showRoi ? 'bg-[#EEF3F8] text-[#1E3A5F]' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Show/Hide draggable selection frame"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomToSelection}
              className={`p-1 rounded ${
                focusCropPreview
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Zoom into selected region"
            >
              <Focus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setRotation(0);
                setEnhance(false);
                setFocusCropPreview(false);
                onRoiChange(getDefaultRoiForSlot(slotKey));
              }}
              className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-slate-100"
              title="Reset zoom, rotation & selection frame"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={onOpenFullscreen}
              className="p-1 text-[#1E3A5F] hover:bg-slate-100 rounded"
              title="Open fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            {!locked && onDelete && (
              <button
                type="button"
                disabled={deleting}
                onClick={onDelete}
                className="p-1 text-red-600 hover:bg-red-50 rounded disabled:opacity-50"
                title="Delete junk photo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {url ? (
        <>
          {/* Interactive Draggable & Resizable ROI Stage */}
          <div
            ref={scrollWrapRef}
            className="relative h-80 lg:h-[340px] overflow-auto bg-slate-900/10 flex items-center justify-center p-2 select-none"
          >
            {focusCropPreview ? (
              /* Magnified view strictly of the selected region */
              <div className="relative w-full h-full overflow-hidden rounded border border-teal-500/70 bg-slate-950 flex items-center justify-center">
                <div
                  className="relative w-full h-full overflow-hidden"
                  style={{
                    filter: enhance ? 'contrast(1.24) brightness(1.08)' : 'none',
                  }}
                >
                  <img
                    src={url}
                    alt={`${fileName} zoomed selection`}
                    className="w-full h-full object-contain pointer-events-none"
                    style={{
                      transformOrigin: `${(roi.x + roi.w / 2) * 100}% ${(roi.y + roi.h / 2) * 100}%`,
                      transform: `scale(${Math.min(4.2, 0.95 / Math.max(roi.w, roi.h))}) rotate(${rotation}deg)`,
                      transition: 'transform 180ms ease',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFocusCropPreview(false)}
                  className="absolute top-2 right-2 px-2 py-1 text-[10px] font-semibold bg-slate-900/80 text-white rounded hover:bg-slate-900"
                >
                  Back to Full Frame
                </button>
              </div>
            ) : (
              <div
                ref={stageRef}
                onPointerDown={(e) => {
                  if (!showRoi || locked) return;
                  if (e.target !== e.currentTarget && (e.target as HTMLElement).dataset.roiEl) return;
                  const pt = getRelativePoint(e.clientX, e.clientY);
                  dragRef.current = { type: 'draw', anchorX: pt.x, anchorY: pt.y };
                }}
                style={{
                  width: zoom > 1 ? `${Math.round(zoom * 100)}%` : 'auto',
                  maxWidth: zoom === 1 ? '100%' : 'none',
                  maxHeight: zoom === 1 ? '100%' : 'none',
                }}
                className="relative inline-block cursor-crosshair touch-none"
              >
                <img
                  src={url}
                  alt={fileName}
                  draggable={false}
                  style={{
                    maxHeight: zoom === 1 ? '316px' : 'none',
                    width: zoom > 1 ? '100%' : 'auto',
                    transform: `rotate(${rotation}deg)`,
                    filter: enhance ? 'contrast(1.24) brightness(1.08)' : 'none',
                    transition: 'transform 180ms ease, filter 150ms ease',
                  }}
                  className="block rounded border border-slate-200 bg-white select-none object-contain pointer-events-none"
                />

                {showRoi && (
                  <div
                    data-roi-el="box"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const pt = getRelativePoint(e.clientX, e.clientY);
                      dragRef.current = { type: 'move', startX: pt.x, startY: pt.y, orig: { ...roi } };
                    }}
                    style={{
                      left: `${roi.x * 100}%`,
                      top: `${roi.y * 100}%`,
                      width: `${roi.w * 100}%`,
                      height: `${roi.h * 100}%`,
                      boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.42)',
                    }}
                    className={`absolute border-2 border-dashed border-teal-400 cursor-move ${
                      mediaId === 'face' ? 'rounded-2xl' : 'rounded-md'
                    }`}
                  >
                    {/* Subtle center move hint */}
                    <span className="pointer-events-none absolute top-1 left-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900/70 text-[9px] font-medium text-teal-200">
                      <Move className="w-2.5 h-2.5" />
                      Drag / Resize
                    </span>

                    {/* 4 Corner Resize Handles */}
                    {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                      const posClass =
                        corner === 'nw'
                          ? '-top-2 -left-2 cursor-nwse-resize'
                          : corner === 'ne'
                            ? '-top-2 -right-2 cursor-nesw-resize'
                            : corner === 'sw'
                              ? '-bottom-2 -left-2 cursor-nesw-resize'
                              : '-bottom-2 -right-2 cursor-nwse-resize';
                      return (
                        <button
                          key={corner}
                          type="button"
                          data-roi-el="handle"
                          aria-label={`Resize ${corner}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const pt = getRelativePoint(e.clientX, e.clientY);
                            dragRef.current = {
                              type: corner,
                              startX: pt.x,
                              startY: pt.y,
                              orig: { ...roi },
                            };
                          }}
                          className={`absolute ${posClass} w-4 h-4 rounded-full bg-teal-400 border-2 border-white shadow`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Selection Action Strip */}
          <div className="px-3 py-1.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-500">
              Drag box or corners onto exact {slotKey === 'face' ? 'face' : slotKey === 'palm' ? 'palm' : 'handwriting'}.
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleZoomToSelection}
                className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded"
              >
                <Focus className="w-3 h-3" />
                {focusCropPreview ? 'Full Photo' : 'Zoom Selection'}
              </button>
              {!locked && onApplyCrop && (
                <button
                  type="button"
                  disabled={applyingCrop}
                  onClick={() => void handleSaveCroppedRegion()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded disabled:opacity-50"
                >
                  <Crop className="w-3 h-3" />
                  {applyingCrop ? 'Cropping...' : 'Save Crop to Report'}
                </button>
              )}
            </div>
          </div>

          {cropFeedback && (
            <div className="px-3 py-1.5 bg-teal-50 border-t border-teal-200 text-[11px] font-medium text-teal-900">
              {cropFeedback}
            </div>
          )}

          {/* Quality Gate Output strictly for Selected ROI */}
          {audit && (
            <div
              className={`px-3 py-2 border-t text-[11px] space-y-1 ${
                audit.status === 'fail'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : audit.status === 'warn'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span>
                  ROI Quality Gate:{' '}
                  {audit.status === 'pass'
                    ? 'Clear Selected Subject'
                    : audit.status === 'warn'
                      ? 'Adjust Selection / Lighting'
                      : 'Subject Missing Inside Box'}
                </span>
                <span className="font-mono tabular-nums">{audit.score}/100</span>
              </div>
              <div className="text-[10.5px] opacity-85 font-mono">
                {audit.width}×{audit.height}px · Sharpness {audit.sharpnessScore}% · Bg Clutter{' '}
                {audit.backgroundClutterPct}%
                {slotKey === 'face' ? ` · Eye Glare ${audit.glarePct}%` : ''}
              </div>
              {audit.issues.length > 0 && (
                <ul className="list-disc pl-4 space-y-0.5 leading-snug">
                  {audit.issues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="h-44 flex flex-col items-center justify-center text-center px-4 text-xs text-slate-400">
          <ImageIcon className="w-6 h-6 mb-1.5 opacity-60" />
          <span>No {title.toLowerCase()} uploaded yet. Upload above to inspect side-by-side.</span>
        </div>
      )}
    </div>
  );
}
