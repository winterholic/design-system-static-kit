import 'server-only';
import type {CSSProperties} from 'react';
import {selectedColorDetail} from '@/features/platform/platform.server';
import {SHELL_COLOR_REQUEST,projectShellColors} from './shell-theme.mjs';

type Theme={source:'core:static-kit/standard/light'|'legacy-fallback';vars?:CSSProperties};
let cached:Theme|undefined;
/** Fixed, compact projection once per server process. No full assembly or client Core import. */
export function shellTheme():Theme{
  if(cached)return cached;
  const {palette,set}=SHELL_COLOR_REQUEST;
  const result=selectedColorDetail(palette,set,'light');
  const vars=result.ok?projectShellColors(result.value.vars):null;
  if(!vars)return {source:'legacy-fallback'};
  cached={source:'core:static-kit/standard/light',vars:vars as CSSProperties};
  return cached;
}
