import {platformReady, purposeFamilies, materials, assembleComponents, assembleDesign} from '@/features/platform/platform.server';
import {handlePurposeAvailabilityRequestAsync} from '@/features/platform/purpose-handoff-display.server.mjs';
import {w6bCiEvent} from '@/features/platform/w6b-ci-diagnostic.server';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  {params}: {params: Promise<{group: string; name: string}>}
) {
  const {group, name} = await params;
  w6bCiEvent('availability-handler-start', {group, name});
  const response = await handlePurposeAvailabilityRequestAsync(request, {group, name}, {
    platformReady,
    purposeFamilies,
    materials,
    service: {assembleComponents, assembleDesign},
    diagnosticRequestId: request.headers.get('x-w6b-diag-id'),
  });
  w6bCiEvent('availability-handler-end', {group, name, status: response.status});
  return response;
}
