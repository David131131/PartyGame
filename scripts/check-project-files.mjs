import {readFile,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const catalog=JSON.parse(await readFile(path.join(root,'docs/game-files.json'),'utf8'));
const expected=['skywalker','potato','colorrush','coin','laser','rally','sumo','scramble'];
const failures=[],checked=new Set();
async function exists(relative,owner){
  const resolved=path.resolve(root,relative);
  if(!resolved.startsWith(root)){failures.push(`${owner}: path outside project: ${relative}`);return;}
  try{await stat(resolved);checked.add(relative);}catch{failures.push(`${owner}: missing ${relative}`);}
}
async function walk(folder){
  const result=[];
  for(const entry of await readdir(path.join(root,folder),{withFileTypes:true})){
    if(entry.name==='__pycache__')continue;
    const name=path.posix.join(folder,entry.name);
    if(entry.isDirectory())result.push(...await walk(name));else if(entry.isFile())result.push(name);
  }
  return result;
}
if(JSON.stringify(catalog.games.map(g=>g.id))!==JSON.stringify(expected))failures.push('Catalog must list exactly the eight playable games in shelf order.');
for(const g of catalog.games){
  for(const relative of [g.engine,g.renderer,...g.code,...g.assets,...g.tests])await exists(relative,g.name);
  await exists(`docs/games/${g.id}.md`,g.name);
}
for(const [group,files]of Object.entries(catalog.shared))for(const file of files)await exists(file,group);
for(const file of Object.values(catalog.entry))await exists(file,'entry');

const server=await readFile(path.join(root,'server.js'),'utf8');
const routes=new Map([...server.matchAll(/['"](\/[^'"]*)['"]\s*:\s*['"]([^'"]+)['"]/g)].map(m=>[m[1],m[2]]));
for(const [url,file]of routes)await exists('public/'+file,'server route '+url);
const files=[...await walk('public'),...await walk('scripts'),'server.js','lobbySync.js','realtimeSync.js','introMediaServer.js','introductionGate.js'];
let imports=0,references=0;
for(const file of files){
  const ext=path.extname(file);if(!['.js','.mjs','.css','.html'].includes(ext))continue;
  const body=await readFile(path.join(root,file),'utf8');
  if(['.js','.mjs'].includes(ext))for(const m of body.matchAll(/(?:from\s*|import\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g)){
    await exists(path.posix.normalize(path.posix.join(path.posix.dirname(file),m[1].split(/[?#]/)[0])),file+' import');imports++;
  }
  if(file.startsWith('public/')){
    const urls=[...body.matchAll(/['"](\/[A-Za-z0-9_/-]+\.(?:js|css|png|webp|jpeg|svg|m4a|mp4|wav|ttf))(?:[?#][^'"]*)?['"]/g)].map(m=>m[1]);
    if(ext==='.css')for(const m of body.matchAll(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/g)){
      if(m[1].startsWith('data:')||/^https?:/.test(m[1]))continue;
      const relative=m[1].startsWith('/')?'public'+m[1]:path.posix.join(path.posix.dirname(file),m[1]);
      await exists(relative.split(/[?#]/)[0],file+' CSS');references++;
    }
    for(const url of urls){await exists('public'+url,file+' asset');references++;}
  }
}
const docs=['README.md','HANDOFF.md','LOCAL_SETUP.md','DEPLOY.md','HANDSHAKE_SUBMISSION.md',...(await walk('docs')).filter(f=>f.endsWith('.md')&&!f.startsWith('docs/archive/'))];
for(const file of docs){
  const body=await readFile(path.join(root,file),'utf8');
  for(const m of body.matchAll(/\]\(([^)]+)\)/g)){
    const target=m[1].split('#')[0];if(!target||/^[a-z]+:/i.test(target))continue;
    await exists(path.posix.normalize(path.posix.join(path.posix.dirname(file),decodeURIComponent(target))),file+' link');
  }
}
if((await readFile(path.join(root,'public/index.html'),'utf8'))!==(await readFile(path.join(root,'public/home.html'),'utf8')))failures.push('Static root and home menu differ.');
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
else console.log(JSON.stringify({games:catalog.games.length,declaredFiles:checked.size,imports,assetReferences:references,serverAssetRoutes:routes.size,status:'passed'},null,2));
