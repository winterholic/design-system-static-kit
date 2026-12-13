import {runOperation} from '@/lib/api/rest.mjs';
export const dynamic='force-dynamic';
export function POST(request:Request){return runOperation('assembleNativeStudy',request,{});}
