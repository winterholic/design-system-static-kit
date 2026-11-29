import {CONTRACT_VERSION, PLATFORM_CONTRACT_VERSION, validateBlueprint} from '@winterholic/design-system-static-kit/service';
import fs from 'node:fs';
import path from 'node:path';

export const dynamic = 'force-dynamic';

function findFile(relPath: string): string | null {
  const candidates = [
    path.join(/*turbopackIgnore: true*/ process.cwd(), relPath),
    path.join(/*turbopackIgnore: true*/ process.cwd(), 'apps', 'web', relPath),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ candidate)) {
        return candidate;
      }
    } catch {}
  }
  return null;
}

function getBuildId(): string | null {
  const envId = process.env.STATIC_KIT_BUILD_ID;
  if (envId && envId.trim()) {
    return envId.trim();
  }
  const filePath = findFile('.next/BUILD_ID');
  if (filePath) {
    try {
      const id = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8').trim();
      if (id) return id;
    } catch {}
  }
  return null;
}

function getBuildGitSha(): string | null {
  const envSha = process.env.STATIC_KIT_BUILD_GIT_SHA;
  if (envSha && /^[0-9a-f]{40}$/i.test(envSha.trim())) {
    return envSha.trim().toLowerCase();
  }
  if (envSha === '') {
    return null;
  }
  const filePath = findFile('.next/build-git-sha.txt');
  if (filePath) {
    try {
      const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8').trim();
      if (/^[0-9a-f]{40}$/i.test(raw)) return raw.toLowerCase();
      if (raw === '') return null;
    } catch {}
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
