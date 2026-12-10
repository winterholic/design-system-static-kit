import 'server-only';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {catalogOverview} from './catalog-model.mjs';

type CatalogIndex = {
  categories: {id: string; itemCount: number}[];
  materials: {id: string; kind: string; label: string}[];
};

// sync-static copies the canonical generated site index into public/ before Next starts or builds.
export function readCatalogIndex(): CatalogIndex {
  return JSON.parse(readFileSync(resolve(process.cwd(), 'public/catalog-index.json'), 'utf8')) as CatalogIndex;
}

// Static files are synchronized before a production build/start. Retain only the
// tiny overview, not the parsed full index; development still reads fresh data.
type Overview = {counts: Record<string, number>; kindOptions: {id: string; label: string}[]; familyOptions: {id: string; label: string}[]};
let productionOverview: Overview | undefined;
export function readCatalogOverview(): Overview {
  if (process.env.NODE_ENV !== 'production') return catalogOverview(readCatalogIndex()) as Overview;
  return productionOverview ??= catalogOverview(readCatalogIndex()) as Overview;
}
