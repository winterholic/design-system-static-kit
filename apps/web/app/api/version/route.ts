import {CONTRACT_VERSION, PLATFORM_CONTRACT_VERSION, validateBlueprint} from '@winterholic/design-system-static-kit/service';

export const dynamic = 'force-dynamic';

function getBuildId(): string | null {
  const envId = process.env.STATIC_KIT_BUILD_ID;
  if (envId && envId.trim()) {
    return envId.trim();
  }
  return null;
}

function getBuildGitSha(): string | null {
  const envSha = process.env.STATIC_KIT_BUILD_GIT_SHA;
  if (envSha && /^[0-9a-f]{40}$/i.test(envSha.trim())) {
    return envSha.trim().toLowerCase();
  }
  return null;
}

export async function GET() {
  const blueprintProbe = validateBlueprint({});
  const catalogVersion = blueprintProbe.catalogVersion;
  const contractVersion = CONTRACT_VERSION;
  const platformContractVersion = PLATFORM_CONTRACT_VERSION;
  const engineVersion = `${platformContractVersion}/${contractVersion}`;
  const commitSha = getBuildGitSha();
  const buildId = getBuildId();

  return Response.json(
    {
      gitCommitSha: commitSha,
      commitSha: commitSha,
      catalogVersion,
      platformContractVersion,
      contractVersion,
      engineVersion,
      compilerVersion: engineVersion,
      buildId,
    },
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    }
  );
}

export async function HEAD() {
  return new Response(null, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

const methodNotAllowed = () =>
  new Response(null, {
    status: 405,
    headers: {
      allow: 'GET, HEAD',
      'cache-control': 'no-store',
    },
  });

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
};
