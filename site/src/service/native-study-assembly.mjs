// Shared deterministic assembly boundary for independently implemented studies.
import {fail,badRequest,ok} from './envelope.mjs';
export function attachNativeStudy(base,{fragment,css,script,request,content,metadata,before=true}){
 if(!base.ok)return base;
 const html=before?fragment+base.value.html:base.value.html+fragment,combined=base.value.script+script;
 const standalone=base.value.standalone.replace('</style>',()=>css+'</style>').replace('<body>'+base.value.html,()=>'<body>'+html).replace('<script>'+base.value.script+'</script>',()=>'<script>'+combined+'</script>');
 if(!standalone.includes(fragment)||!standalone.includes('<script>'+combined+'</script>')||!standalone.includes(css))return fail([badRequest('$args','Unexpected Core standalone shape')]);
 return ok({...base.value,html,css:base.value.css+css,script:combined,standalone,envelope:{version:1,preset:request.preset,mode:request.mode,content},...metadata},base.warnings);
}
