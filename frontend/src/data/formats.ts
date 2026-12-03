/**
 * Design formats.
 *
 * The canvas is never hard-coded to a poster size. Everything the app renders
 * goes through this registry, so adding a business card or a 16:9 thumbnail
 * is a data change, not a code change.
 */

export type FormatGroup = 'print' | 'social' | 'video' | 'web';

export interface DesignFormat {
  id: string;
  label: string;
  width: number;
  height: number;
  group: FormatGroup;
  /** short helper shown in pickers */
  hint: string;
  /** preferred export DPI for print formats */
  dpi?: number;
}

export const FORMATS: DesignFormat[] = [
  { id: 'instagram-post', label: 'Instagram Post', width: 1080, height: 1080, group: 'social', hint: 'Square feed post' },
  { id: 'instagram-story', label: 'Instagram Story', width: 1080, height: 1920, group: 'social', hint: 'Full-screen vertical' },
  { id: 'facebook-post', label: 'Facebook Post', width: 1200, height: 630, group: 'social', hint: 'Link preview ratio' },
  { id: 'youtube-thumbnail', label: 'YouTube Thumbnail', width: 1280, height: 720, group: 'video', hint: '16:9 thumbnail' },
  { id: 'twitter-post', label: 'X / Twitter Post', width: 1600, height: 900, group: 'social', hint: 'Timeline image' },
  { id: 'linkedin-post', label: 'LinkedIn Post', width: 1200, height: 1200, group: 'social', hint: 'Square professional' },
  { id: 'pinterest-pin', label: 'Pinterest Pin', width: 1000, height: 1500, group: 'social', hint: '2:3 vertical' },
  { id: 'poster-a3', label: 'Poster A3', width: 3508, height: 4961, group: 'print', hint: '297 × 420 mm', dpi: 300 },
  { id: 'poster-a4', label: 'A4', width: 2480, height: 3508, group: 'print', hint: '210 × 297 mm', dpi: 300 },
  { id: 'flyer-a5', label: 'Flyer A5', width: 1748, height: 2480, group: 'print', hint: '148 × 210 mm', dpi: 300 },
  { id: 'business-card', label: 'Business Card', width: 1050, height: 600, group: 'print', hint: '89 × 51 mm', dpi: 300 },
  { id: 'presentation-16-9', label: 'Presentation', width: 1920, height: 1080, group: 'web', hint: '16:9 slide' },
  { id: 'certificate', label: 'Certificate', width: 3508, height: 2480, group: 'print', hint: 'A4 landscape · 297 × 210 mm', dpi: 300 },
  { id: 'custom', label: 'Custom size', width: 1080, height: 1080, group: 'web', hint: 'Set your own dimensions' },
];

export const FORMAT_GROUPS: { id: FormatGroup; label: string }[] = [
  { id: 'social', label: 'Social' },
  { id: 'video', label: 'Video & web' },
  { id: 'print', label: 'Print' },
  { id: 'web', label: 'Screens' },
];

export function getFormat(id: string | undefined): DesignFormat | undefined {
  if (!id) return undefined;
  return FORMATS.find((f) => f.id === id);
}

export function formatLabel(id: string | undefined): string {
  return getFormat(id)?.label ?? 'Custom';
}

/** Nearest named format for an arbitrary size — used when a design is imported. */
export function matchFormat(width: number, height: number): DesignFormat | undefined {
  return FORMATS.find((f) => f.width === width && f.height === height);
}

export function aspectRatio(format: Pick<DesignFormat, 'width' | 'height'>): number {
  return format.width / format.height;
}
