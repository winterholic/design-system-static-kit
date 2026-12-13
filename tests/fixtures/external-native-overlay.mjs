import {assembleComponents} from '../../src/service/index.mjs';
import {getPurposeFamily} from '../../src/platform/families/index.mjs';
// Existing native materials only. The fixtures do not create new registry IDs.
export const OVERLAY_WORKSPACES=Object.freeze({
  "navigation": [
    "purpose:navigation.collapsible-sidebar",
    "purpose:navigation.drawer",
    "purpose:navigation.command-menu",
    "purpose:navigation.context-menu"
  ],
  "overlays": [
    "purpose:overlay.drawer",
    "purpose:overlay.popover",
    "purpose:overlay.dropdown-menu",
    "purpose:overlay.contextual-help",
    "purpose:form.group"
  ]
});
export function overlayWorkspace(name,mode='light'){
 const ids=OVERLAY_WORKSPACES[name];if(!ids||!['light','dark'].includes(mode))throw new TypeError('Unknown workspace or mode');
 return assembleComponents({context:'dashboard',mode,density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:ids.map((purpose,i)=>({purpose,visual:'family:quiet',...getPurposeFamily(purpose).example,id:'native-workspace-'+i}))});
}
