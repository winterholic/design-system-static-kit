import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const root=new URL('../../',import.meta.url);
const manifestPath='docs/dev/external-materials/pilot-border-beam.json';
const expected=Object.freeze({id:'magic-ui-border-beam-pilot',sourceId:'magic-ui',url:'https://github.com/magicuidesign/magicui',commit:'56da040f33c58a697d7c39bff9ea1d5eb50646d3',license:'MIT',licensePath:'LICENSE.md',licenseBlob:'30efc351ba9c469535dc012930ba6ee30c23f957',sourcePath:'apps/www/registry/magicui/border-beam.tsx',sourceBlob:'f35bb34ccbeb836013f4b3b4b4bebe1084a8482d',registryPath:'apps/www/registry.json',registryBlob:'5b203438abf2118380e5a8010f6b437bde81bb7f',localLicense:'third_party/magic-ui/56da040f33c58a697d7c39bff9ea1d5eb50646d3/LICENSE.md',localSource:'third_party/magic-ui/56da040f33c58a697d7c39bff9ea1d5eb50646d3/border-beam.tsx.txt'});
const blobHash=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const repoRead=path=>readFileSync(new URL(path,root));
function fail(message){throw new Error('EXT_PILOT_RIGHTS: '+message);}
export function verifyBorderBeamEvidence(manifest,read=repoRead){
  if(!manifest||manifest.version!==1||manifest.id!==expected.id||manifest.status!=='isolated-candidate')fail('invalid manifest');
  const source=manifest.source??{},local=manifest.local??{},adaptation=manifest.adaptation??{};
  for(const key of ['url','commit','license','licensePath','licenseBlob','sourcePath','sourceBlob','registryPath','registryBlob'])if(source[key]!==expected[key])fail('unexpected '+key);
  if(source.id!==expected.sourceId||local.license!==expected.localLicense||local.source!==expected.localSource)fail('unexpected source or local path');
  if(adaptation.mode!=='adapt'||adaptation.scope!=='isolated CLI HTML specimen, not platform registration'||typeof adaptation.description!=='string'||!adaptation.description.trim())fail('unexpected adaptation');
  for(const key of ['runtimeDependencies','assets','externalRequests'])if(!Array.isArray(adaptation[key])||adaptation[key].length!==0)fail('unreviewed '+key);
  const license=Buffer.from(read(expected.localLicense)),original=Buffer.from(read(expected.localSource));
  if(blobHash(license)!==expected.licenseBlob||blobHash(original)!==expected.sourceBlob)fail('source/license byte drift');
  return Object.freeze({license:license.toString('utf8'),url:expected.url+'/blob/'+expected.commit+'/'+expected.sourcePath,commit:expected.commit,sourceBlob:expected.sourceBlob});
}
export function readBorderBeamEvidence(){return verifyBorderBeamEvidence(JSON.parse(repoRead(manifestPath).toString('utf8')));}
