import {createHash} from 'node:crypto';
import {canonicalJson} from '../studio/compiler.ts';

/** @param {import('./types').PurposeFamily} family */
export function computeFamilySignature(family) {
  const {id, contexts, defaults, variants, props, content, example, children, states, forbidden} = family;
  return createHash('sha256')
    .update(canonicalJson({id, contexts, defaults, variants, props, content, example, children, states, forbidden}))
    .digest('hex').slice(0, 32);
}
