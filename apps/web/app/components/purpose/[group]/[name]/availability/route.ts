import {platformReady, purposeFamilies, materials, assembleComponents, assembleDesign} from '@/features/platform/platform.server';
import {handlePurposeAvailabilityRequest} from '@/features/platform/purpose-handoff-display.server.mjs';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  {params}: {params: Promise<{group: string; name: string}>}
) {
  const {group, name} = await params;
  return handlePurposeAvailabilityRequest(request, {group, name}, {
    platformReady,
    purposeFamilies,
    materials,
    service: {assembleComponents, assembleDesign},
  });
}
