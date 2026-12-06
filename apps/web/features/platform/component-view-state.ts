import type {PurposeFamily} from './types';
import {
  VISUALS as sharedVisuals,
  contextOf as sharedContextOf,
  contentOf as sharedContentOf,
  cqHref as sharedCqHref,
  readCQ as sharedReadCQ,
  requestFor as sharedRequestFor,
} from './purpose-handoff.mjs';

// Pure TypeScript boundary; parsing and handoff behavior live in the shared runtime module.
export type CQ = {
  visual: string; variant: Record<string, string>; props: Record<string, string | boolean>; content: Record<string, unknown>;
  palette: string | null; set: string | null; type: string | null; mode: 'light' | 'dark'; device: 390 | 1280; placement?: string | null;
};

export const VISUALS: readonly string[] = sharedVisuals;

export function readCQ(
  search: Record<string, string | string[] | undefined>,
  family: PurposeFamily,
  registered?: {visuals: string[]; palettes: string[]; sets: string[]; types: string[]},
): CQ {
  return sharedReadCQ(search, family, registered);
}

export function contentOf(family: PurposeFamily, cq: CQ): Record<string, unknown> {
  return sharedContentOf(family, cq);
}

export function contextOf(family: PurposeFamily): string {
  return sharedContextOf(family);
}

export function requestFor(family: PurposeFamily, cq: CQ, visual = cq.visual) {
  return sharedRequestFor(family, cq, visual);
}

export function cqHref(base: string, family: PurposeFamily, cq: CQ, patch: Partial<CQ> = {}): string {
  return sharedCqHref(base, family, cq, patch);
}

export function contentFormPatch(fields: {name: string; value: string}[], values: Record<string, string>): Record<string, string | null> {
  return Object.fromEntries(fields.flatMap(field => values[field.name] === field.value
    ? []
    : [[`c_${field.name}`, values[field.name] || null]]));
}
