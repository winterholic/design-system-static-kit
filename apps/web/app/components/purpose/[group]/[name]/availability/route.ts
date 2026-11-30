import {platformReady, purposeFamilies, materials, assembleComponents, assembleDesign} from '@/features/platform/platform.server';
import {handlePurposeAvailabilityRequest} from '@/features/platform/purpose-handoff-display.server.mjs';
import {w6bCiEvent} from '@/features/platform/w6b-ci-diagnostic.server';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  {params}: {params: Promise<{group: string; name: string}>}
) {
  const {group, name} = await params;
  const startedAt = process.hrtime.bigint();
  const context = {
    platformReady,
    purposeFamilies,
    materials,
    service: {
      assembleComponents(input: Parameters<typeof assembleComponents>[0]) {
        const diagnostic = process.env.W6B_DIAGNOSTICS === '1';
        const started = process.hrtime.bigint();
        if (diagnostic) w6bCiEvent('availability-core-assembleComponents-start', {selection: input});
        const result = assembleComponents(input);
        if (diagnostic) w6bCiEvent('availability-core-assembleComponents-end', {durationMs: Math.round(Number(process.hrtime.bigint() - started) / 1e4) / 100, ok: result.ok, selection: input});
        return result;
      },
      assembleDesign(input: Parameters<typeof assembleDesign>[0]) {
        const diagnostic = process.env.W6B_DIAGNOSTICS === '1';
        const started = process.hrtime.bigint();
        if (diagnostic) w6bCiEvent('availability-core-assembleDesign-start', {selection: input});
        const result = assembleDesign(input);
        if (diagnostic) w6bCiEvent('availability-core-assembleDesign-end', {durationMs: Math.round(Number(process.hrtime.bigint() - started) / 1e4) / 100, ok: result.ok, selection: input});
        return result;
      },
    },
  };
  w6bCiEvent('availability-handler-start', {group, name});
  const response = handlePurposeAvailabilityRequest(request, {group, name}, context);
  w6bCiEvent('availability-handler-end', {group, name, status: response.status, durationMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1e4) / 100});
  return response;
}
