import 'server-only';
import type {CSSProperties} from 'react';
import {material, typographySpecimen, selectedColorDetail} from '@/features/platform/platform.server';
import {SHELL_COLOR_REQUEST,projectShellColors} from './shell-theme.mjs';

import {SHELL_TYPE_ID,SHELL_SPACING_ID,projectShellType,projectShellSpacing} from './shell-geometry.mjs';

type Theme={typeSource:string;spacingSource:string;source:'core:static-kit/standard/light'|'legacy-fallback';vars?:CSSProperties};
let cached:Theme|undefined;
/** Fixed, compact projection once per server process. No full assembly or client Core import. */
export function shellTheme():Theme{
  if(cached)return cached;
  const {palette,set}=SHELL_COLOR_REQUEST;
  const result=selectedColorDetail(palette,set,'light');
  const vars=result.ok?projectShellColors(result.value.vars):null;
  const type=projectShellType(typographySpecimen(SHELL_TYPE_ID));
  const spacing=projectShellSpacing(material(SHELL_SPACING_ID));
  const theme:Theme={source:vars?'core:static-kit/standard/light':'legacy-fallback',typeSource:type?SHELL_TYPE_ID:'legacy-fallback',spacingSource:spacing?SHELL_SPACING_ID:'legacy-fallback',vars:{...vars,...type,...spacing} as CSSProperties};
  if(vars&&type&&spacing)cached=theme;
  return theme;
}
