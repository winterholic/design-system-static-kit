import 'server-only';
import {materials} from './platform.server';

/** Use the same paginated Core registry as Studio rather than a separate list. */
export function chartPresetChoices(): {id: string; label: string}[] {
  return materials('chart-preset').map(({id, label}) => ({id, label}));
}
