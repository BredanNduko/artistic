/**
 * Export service.
 *
 * Every format produces a real Blob from the same renderer the canvas uses —
 * no screenshotting, no DOM capture.
 *
 * PDF: the design is rendered at print resolution and placed on a page of the
 * correct physical size. Print formats (A4, A3, business card…) carry a DPI in
 * data/formats.ts, so an A4 design at 300 DPI becomes a true 210 × 297 mm page.
 * Screen formats are mapped at 96 DPI (CSS pixels). The page content is a
 * high-resolution image, so text is not selectable — fine for printing and
 * sharing, and an exact match for what the canvas shows. pdf-lib is loaded on
 * demand so it adds nothing to the main bundle.
 */

import type { DesignDocument } from '@/engine';
import { renderSceneToBlob, renderSceneToDataURL } from '@/engine';
import { FORMATS } from '@/data/formats';
import { slugify } from '@/lib/utils';

export type ExportFormat = 'png' | 'jpg' | 'pdf';

export interface ExportOptions {
  format: ExportFormat;
  /** 1 = design resolution, 2 = retina, 0.5 = half */
  scale?: number;
  quality?: number;
  /** flatten transparency onto this colour (required for JPG) */
  background?: string;
  /** transparent PNG keeps alpha; JPG always flattens */
  transparent?: boolean;
  filename?: string;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  format: ExportFormat;
  size: number;
}

export interface ExportService {
  exportPNG(design: DesignDocument, options?: Partial<ExportOptions>): Promise<ExportResult>;
  exportJPG(design: DesignDocument, options?: Partial<ExportOptions>): Promise<ExportResult>;
  exportPDF(design: DesignDocument, options?: Partial<ExportOptions>): Promise<ExportResult>;
  /** Render a small preview used for project thumbnails. */
  thumbnail(design: DesignDocument, maxSize?: number): Promise<string>;
}

/* ------------------------------------------------------------------ */

function filenameFor(doc: DesignDocument, format: ExportFormat): string {
  return `${slugify(doc.name)}.${format === 'jpg' ? 'jpg' : format}`;
}

export const exportService: ExportService = {
  async exportPNG(design, options = {}) {
    const scale = options.scale ?? 1;
    const blob = await renderSceneToBlob(design, {
      pixelRatio: scale,
      mime: 'image/png',
    });
    return {
      blob,
      filename: options.filename ?? filenameFor(design, 'png'),
      width: Math.round(design.width * scale),
      height: Math.round(design.height * scale),
      format: 'png',
      size: blob.size,
    };
  },

  async exportJPG(design, options = {}) {
    const scale = options.scale ?? 1;
    // JPG has no alpha channel: always flatten onto a solid colour.
    const blob = await renderSceneToBlob(design, {
      pixelRatio: scale,
      mime: 'image/jpeg',
      quality: options.quality ?? 0.92,
      padding: 0,
      background:
        options.background ??
        (typeof design.background === 'string' ? design.background : '#ffffff'),
    });
    return {
      blob,
      filename: options.filename ?? filenameFor(design, 'jpg'),
      width: Math.round(design.width * scale),
      height: Math.round(design.height * scale),
      format: 'jpg',
      size: blob.size,
    };
  },

  async exportPDF(design, options = {}) {
    const page = pdfPageSize(design);
    const scale = pdfRenderScale(design, options.scale);

    const [{ PDFDocument }, image] = await Promise.all([
      import('pdf-lib'),
      renderSceneToBlob(design, { pixelRatio: scale, mime: 'image/png' }),
    ]);

    const pdf = await PDFDocument.create();
    pdf.setTitle(design.name || 'Untitled design');
    pdf.setCreator('DesignForge');
    pdf.setProducer('DesignForge');
    pdf.setCreationDate(new Date());

    const embedded = await pdf.embedPng(await image.arrayBuffer());
    pdf
      .addPage([page.widthPt, page.heightPt])
      .drawImage(embedded, { x: 0, y: 0, width: page.widthPt, height: page.heightPt });

    const bytes = await pdf.save();
    const blob = new Blob([bytes.slice().buffer], { type: 'application/pdf' });
    return {
      blob,
      filename: options.filename ?? filenameFor(design, 'pdf'),
      width: Math.round(design.width * scale),
      height: Math.round(design.height * scale),
      format: 'pdf',
      size: blob.size,
    };
  },

  async thumbnail(design, maxSize = 512) {
    const ratio = Math.min(maxSize / design.width, maxSize / design.height, 1);
    return renderSceneToDataURL(design, { pixelRatio: Math.max(0.12, ratio) });
  },
};

/* ------------------------------------------------------------------ */
/* PDF sizing                                                          */
/* ------------------------------------------------------------------ */

const POINTS_PER_INCH = 72;
const SCREEN_DPI = 96;
/** Keep the render canvas well under browser limits (~268 MP in Chromium). */
const MAX_PDF_RENDER_PIXELS = 60_000_000;

/** DPI the design was authored at: the format's print DPI, otherwise CSS pixels. */
export function designDpi(design: DesignDocument): number {
  const format = FORMATS.find((f) => f.id === design.metadata?.format);
  return format?.dpi ?? SCREEN_DPI;
}

/** Physical page size for a design, in PDF points and millimetres. */
export function pdfPageSize(design: DesignDocument) {
  const dpi = designDpi(design);
  const widthIn = design.width / dpi;
  const heightIn = design.height / dpi;
  return {
    dpi,
    widthPt: widthIn * POINTS_PER_INCH,
    heightPt: heightIn * POINTS_PER_INCH,
    widthMm: Math.round(widthIn * 25.4),
    heightMm: Math.round(heightIn * 25.4),
  };
}

/**
 * Render scale for PDF. Print formats are already authored at print DPI, so 1×
 * is enough; screen formats default to 2× for crisp output. Large requests are
 * capped so the canvas never exceeds browser limits.
 */
export function pdfRenderScale(design: DesignDocument, requested?: number): number {
  const wanted = requested ?? (designDpi(design) >= 200 ? 1 : 2);
  const maxScale = Math.sqrt(MAX_PDF_RENDER_PIXELS / Math.max(1, design.width * design.height));
  return Math.max(0.25, Math.min(wanted, maxScale));
}

export const EXPORT_PRESETS: { id: string; label: string; scale: number; hint: string }[] = [
  { id: 'standard', label: 'Standard', scale: 1, hint: 'Design resolution' },
  { id: 'high', label: 'High (2x)', scale: 2, hint: 'Retina / print-ready' },
  { id: 'ultra', label: 'Ultra (3x)', scale: 3, hint: 'Large format print' },
  { id: 'web', label: 'Web (0.5x)', scale: 0.5, hint: 'Smaller file size' },
];
