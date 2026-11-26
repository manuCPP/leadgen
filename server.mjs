import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const envFile = await readFile(path.join(root, '.env'), 'utf8').catch(() => '');
for (const line of envFile.split(/\r?\n/)) {
  const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2');
}
const port = Number(process.env.PORT || 3000);
const token = process.env.APIFY_API_TOKEN || process.env.APIFY_TOKEN || '';
const fields = new Set(['location','locations','province','operation','sellerType','propertyType','area','minPrice','maxPrice','minSize','maxSize','minRooms','maxRooms','minBedrooms','maxBedrooms','bathrooms','floor','condition','furnished','garage','garden','balcony','terrace','cellar','lift','pool','seaView','airConditioning','autonomousHeating','virtualTour','requirePhone','excludeAuctions','includeDetails','includeAgencyDetails','includePriceChanges','onlyPriceDrops','minPriceDropPercent','includeKeywords','excludeKeywords','latitude','longitude','radiusKm','polygon','sortBy','maxItems','maxItemsPerSearch','maxPagesPerSearch','postedAfter','language','monitorMode','monitorStoreName','skipFirstRun','resetMonitor','splitLargeSearches','maxConcurrency','listingIds','startUrls','urlsFromFile','proxyConfiguration']);
const checkboxFields = new Set(['furnished','garage','garden','balcony','terrace','cellar','lift','pool','seaView','airConditioning','autonomousHeating','virtualTour','requirePhone','excludeAuctions','includeDetails','includeAgencyDetails','includePriceChanges','onlyPriceDrops','monitorMode','skipFirstRun','resetMonitor','splitLargeSearches']);
function send(res, status, body, type='application/json; charset=utf-8') { res.writeHead(status, {'Content-Type':type,'Cache-Control':'no-store'}); res.end(typeof body==='string'?body:JSON.stringify(body)); }
async function search(req,res) {
  if (!token) return send(res, 503, {error:'Configura APIFY_API_TOKEN nel file .env per avviare ricerche.'});
  let raw=''; for await (const chunk of req) { raw+=chunk; if(raw.length>1_000_000) return send(res,413,{error:'Richiesta troppo grande.'}); }
  let input; try { input=JSON.parse(raw); } catch { return send(res,400,{error:'JSON non valido.'}); }
  const actorInput={};
  for (const [key,value] of Object.entries(input)) {
    if (!fields.has(key) || value===undefined || value===null || value==='') continue;
    if (checkboxFields.has(key)) { if (value===true || value==='true') actorInput[key]=true; continue; }
    if (['minPrice','maxPrice','minSize','maxSize','minRooms','maxRooms','minBedrooms','maxBedrooms','minPriceDropPercent','latitude','longitude','radiusKm','maxItems','maxItemsPerSearch','maxPagesPerSearch','maxConcurrency'].includes(key)) { const n=Number(value); if(Number.isFinite(n)) actorInput[key]=n; continue; }
    if (['floor','includeKeywords','excludeKeywords','listingIds','locations'].includes(key)) { actorInput[key]=Array.isArray(value)?value:String(value).split(',').map(x=>x.trim()).filter(Boolean); continue; }
    actorInput[key]=value;
  }
  try {
    const url=new URL('https://api.apify.com/v2/acts/topapi~immobiliare-scraper/run-sync-get-dataset-items');
    url.searchParams.set('token',token); url.searchParams.set('format','json'); url.searchParams.set('clean','true'); url.searchParams.set('limit',String(Math.min(200,Math.max(1,Number(actorInput.maxItems)||100))));
    const upstream=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(actorInput),signal:AbortSignal.timeout(180_000)});
    const text=await upstream.text(); let data; try{data=JSON.parse(text)}catch{data={error:text.slice(0,1000)}}
    if(!upstream.ok) return send(res,upstream.status,{error:data?.error?.message||data?.error||`Apify ha risposto ${upstream.status}`,details:data});
    const rows=Array.isArray(data)?data:(data?.items||data?.data?.items||[]);
    const city=(actorInput.location||'').toLowerCase();
    const filtered=city.includes('scandiano')?rows.filter(x=>(x.city||'').toLowerCase()==='scandiano' && (x.province||'').toLowerCase().includes('reggio')):rows;
    return send(res,200,{count:filtered.length,totalReturned:rows.length,items:filtered,runSummary:data?.runSummary||null});
  } catch(e) { return send(res,502,{error:e.name==='TimeoutError'?'La ricerca ha superato il limite di attesa. Riduci i risultati o riprova.':e.message}); }
}
createServer(async (req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(req.method==='GET'&&pathname==='/api/status') return send(res,200,{configured:Boolean(token)});
  if(req.method==='POST'&&pathname==='/api/search') return search(req,res);
  if(req.method==='GET'&&(pathname==='/'||pathname==='/index.html')) { try{return send(res,200,await readFile(path.join(root,'public','index.html'),'utf8'),'text/html; charset=utf-8')}catch{return send(res,500,'Pagina non disponibile','text/plain')} }
  if(req.method==='GET'&&pathname==='/app.js') { try{return send(res,200,await readFile(path.join(root,'public','app.js'),'utf8'),'text/javascript; charset=utf-8')}catch{return send(res,404,'Not found','text/plain')} }
  if(req.method==='GET'&&pathname==='/styles.css') { try{return send(res,200,await readFile(path.join(root,'public','styles.css'),'utf8'),'text/css; charset=utf-8')}catch{return send(res,404,'Not found','text/plain')} }
  send(res,404,{error:'Not found'});
}).listen(port,()=>console.log(`Ricerca Immobiliare attiva su http://localhost:${port}`));
