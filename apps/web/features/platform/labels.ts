// Typed aliases are derived from the runtime labels source, preserving its closed contracts.
export {first, MODE_LABEL, purposeOf, PURPOSES, readMode, SEED_ROLES, shortId} from './labels.mjs';
import {MODE_LABEL, PURPOSES} from './labels.mjs';

export type PurposeId = (typeof PURPOSES)[number]['id'];
export type Mode = keyof typeof MODE_LABEL;
