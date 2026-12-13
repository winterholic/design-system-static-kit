import {renderBorderBeamPilot} from './border-beam-pilot.mjs';
const input=process.argv[2]===undefined?{}:JSON.parse(process.argv[2]);
process.stdout.write(renderBorderBeamPilot(input));
