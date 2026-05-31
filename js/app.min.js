const APP_VERSION = '1.4.0-editable-rows';
let SQL;
let db;
let chartCompass, chartLevel;
let selectedCompassId = null;
let selectedLevelId = null;

const DB_KEY = 'ucsm_topografia_sqlite_v1';
const JSON_BACKUP_KEY = 'ucsm_topografia_json_backup_v1';

window.addEventListener('error', event => {
  console.error('Error global:', event.error || event.message);
  const el = document.getElementById('stDb');
  if (el) el.textContent = 'revisar consola';
});
window.addEventListener('unhandledrejection', event => {
  console.error('Promesa rechazada:', event.reason);
  const el = document.getElementById('stDb');
  if (el) el.textContent = 'error controlado';
});

const $ = (id) => document.getElementById(id);
const fmt = (v, d = 3) => Number.isFinite(Number(v)) ? Number(v).toFixed(d) : '—';
const val = (id) => $(id)?.value?.trim() ?? '';
const num = (id) => val(id) === '' ? null : Number(val(id));

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toast(message, type = 'info') {
  const el = $('toast');
  el.textContent = message;
  el.style.background = type === 'error' ? '#991b1b' : type === 'ok' ? '#14532d' : '#111827';
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3200);
}

function downloadBlob(filename, data, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 800);
}

function parseProgressive(text) {
  const clean = String(text || '').toUpperCase().replace(/[^0-9+.]/g, '');
  if (!clean) return 0;
  if (clean.includes('+')) {
    const [km, m] = clean.split('+');
    return (Number(km || 0) * 1000) + Number(m || 0);
  }
  return Number(clean) || 0;
}

function formatProg(value) {
  if (value === null || value === undefined || value === '') return '—';
  const raw = String(value);
  if (raw.includes('+')) return raw;
  const numVal = parseProgressive(raw);
  if (!Number.isFinite(numVal)) return raw;
  const km = Math.floor(numVal / 1000);
  const m = Math.round((numVal - km * 1000) * 1000) / 1000;
  return `${km}+${String(m.toFixed(3)).padStart(7,'0')}`;
}

function projectData() {
  return all('SELECT * FROM proyecto WHERE id=1')[0] || {};
}

function svgText(x, y, text, opts = {}) {
  const { size = 12, weight = 'normal', anchor = 'start', fill = '#111827', rotate = null } = opts;
  const transform = rotate !== null ? ` transform="rotate(${rotate} ${x} ${y})"` : '';
  return `<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}"${transform}>${escapeHtml(text)}</text>`;
}

function svgRect(x,y,w,h,opts={}){ const {fill='none',stroke='#334155',sw=1,rx=0}=opts; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" rx="${rx}" />`; }
function svgLine(x1,y1,x2,y2,opts={}){ const {stroke='#334155',sw=1,dash=''}=opts; return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" ${dash?`stroke-dasharray="${dash}"`:''} />`; }

function buildCompassPrintableSheet() {
  const host = $('printCompassSheet');
  if (!host) return;
  const rows = all('SELECT * FROM brujula ORDER BY id');
  const p = projectData();
  if (!rows.length) { host.innerHTML = '<p class="print-caption">No hay puntos de brújula para generar la lámina.</p>'; return; }
  const base = firstBase();
  const pts = [{ punto: 'BASE', este: base.e, norte: base.n, dh: 0, azimut: 0, dn: 0, de: 0, obs: 'Punto inicial' }, ...rows.map(r => ({ ...r, este: Number(r.este), norte: Number(r.norte), dh: Number(r.dh), azimut: Number(r.azimut), dn: Number(r.dn), de: Number(r.de) }))];
  let minE = Math.min(...pts.map(p => p.este)), maxE = Math.max(...pts.map(p => p.este));
  let minN = Math.min(...pts.map(p => p.norte)), maxN = Math.max(...pts.map(p => p.norte));
  let rangeE = maxE - minE || 1, rangeN = maxN - minN || 1;
  const padE = rangeE * 0.12 + 5, padN = rangeN * 0.12 + 5;
  minE -= padE; maxE += padE; minN -= padN; maxN += padN; rangeE = maxE - minE; rangeN = maxN - minN;
  const W = 1123, H = 794;
  const titleH = 84, footH = 46, left = 38, right = 36, top = 30, bottom = 20;
  const mapX = left, mapY = top + titleH, mapW = 660, mapH = H - mapY - footH - bottom;
  const tableX = mapX + mapW + 20, tableY = mapY, tableW = W - tableX - right, tableH = mapH;
  const fx = e => mapX + ((e - minE) / rangeE) * mapW;
  const fy = n => mapY + mapH - ((n - minN) / rangeN) * mapH;
  const polyline = pts.map(p => `${fx(p.este)},${fy(p.norte)}`).join(' ');
  const totalDist = rows.reduce((a,r)=>a+Number(r.dh||0),0);
  const closeP = all("SELECT * FROM cierres WHERE modulo='planta' ORDER BY id DESC LIMIT 1")[0];
  let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  svg += svgRect(10,10,W-20,H-20,{stroke:'#0b1f3a',sw:2,rx:8});
  svg += svgRect(left,top,W-left-right,titleH,{stroke:'#0b1f3a',sw:1.5});
  svg += svgText(left+18, top+28, 'UNIVERSIDAD CATÓLICA DE SANTA MARÍA', {size:20, weight:'bold', fill:'#0b1f3a'});
  svg += svgText(left+18, top+52, 'PLANO DE POLIGONAL POR BRÚJULA · LÁMINA TÉCNICA DE IMPRESIÓN', {size:14, weight:'bold', fill:'#1f2937'});
  svg += svgText(W-right-10, top+28, `Proyecto: ${p.nombre || 'Sin nombre'}`, {size:12, weight:'bold', anchor:'end'});
  svg += svgText(W-right-10, top+47, `Ubicación: ${[p.region,p.provincia,p.distrito].filter(Boolean).join(' / ') || '—'}`, {size:11, anchor:'end'});
  svg += svgText(W-right-10, top+66, `Responsable: ${p.responsable || '—'}`, {size:11, anchor:'end'});
  svg += svgRect(mapX,mapY,mapW,mapH,{stroke:'#334155',sw:1.2});
  const gridCount=10;
  for(let i=0;i<=gridCount;i++){
    const x = mapX + (i/gridCount)*mapW; const y = mapY + (i/gridCount)*mapH;
    svg += svgLine(x,mapY,x,mapY+mapH,{stroke:'#d6deea',sw:0.8,dash:'4 4'});
    svg += svgText(x, mapY+mapH+14, fmt(minE + (i/gridCount)*rangeE,2), {size:9, anchor:'middle', fill:'#475569'});
    svg += svgLine(mapX,y,mapX+mapW,y,{stroke:'#d6deea',sw:0.8,dash:'4 4'});
    svg += svgText(mapX-4, y+3, fmt(maxN - (i/gridCount)*rangeN,2), {size:9, anchor:'end', fill:'#475569'});
  }
  svg += svgText(mapX + mapW/2, mapY+mapH+30, 'ESTE (m)', {size:11, weight:'bold', anchor:'middle'});
  svg += svgText(mapX-28, mapY + mapH/2, 'NORTE (m)', {size:11, weight:'bold', anchor:'middle', rotate:-90});
  svg += `<polyline points="${polyline}" fill="none" stroke="#1f6feb" stroke-width="2.5" />`;
  pts.forEach((pnt, idx) => {
    svg += `<circle cx="${fx(pnt.este)}" cy="${fy(pnt.norte)}" r="4.2" fill="${idx===0?'#f59e0b':'#e11d48'}" stroke="#fff" stroke-width="1.3" />`;
    svg += svgText(fx(pnt.este)+7, fy(pnt.norte)-7, pnt.punto, {size:10, weight:'bold', fill:'#111827'});
  });
  // North arrow and scale
  const nax = mapX + mapW - 42, nay = mapY + 60;
  svg += svgLine(nax,nay+32,nax,nay-18,{stroke:'#111827',sw:2});
  svg += `<polygon points="${nax},${nay-28} ${nax-8},${nay-10} ${nax+8},${nay-10}" fill="#111827" />`;
  svg += svgText(nax, nay-36, 'N', {size:14, weight:'bold', anchor:'middle'});
  const scalePx = Math.min(120, mapW*0.2);
  const scaleMeters = (rangeE * (scalePx / mapW));
  const sy = mapY + mapH - 28, sx = mapX + 26;
  svg += svgLine(sx,sy,sx+scalePx,sy,{stroke:'#111827',sw:2.2});
  svg += svgLine(sx,sy-6,sx,sy+6,{stroke:'#111827',sw:2.2});
  svg += svgLine(sx+scalePx,sy-6,sx+scalePx,sy+6,{stroke:'#111827',sw:2.2});
  svg += svgText(sx+scalePx/2, sy-10, `Escala gráfica ≈ ${fmt(scaleMeters,1)} m`, {size:10, anchor:'middle'});
  // table
  svg += svgRect(tableX,tableY,tableW,tableH,{stroke:'#334155',sw:1.2});
  svg += svgText(tableX+8, tableY+18, 'CUADRO DE COORDENADAS Y RESUMEN', {size:12, weight:'bold', fill:'#0b1f3a'});
  const cols = [ ['PTO',52], ['AZ (°)',54], ['DH',48], ['ΔN',56], ['ΔE',56], ['NORTE',82], ['ESTE',82] ];
  let x=tableX+8, y=tableY+30, rowH=19;
  cols.forEach(([name,w])=>{ svg += svgRect(x,y,w,rowH,{fill:'#0b1f3a',stroke:'#fff',sw:0.8}); svg += svgText(x+w/2,y+13,name,{size:9,weight:'bold',anchor:'middle',fill:'#fff'}); x+=w; });
  const tabRows = pts;
  tabRows.forEach((r,idx)=>{ let cx=tableX+8, ry=y+rowH*(idx+1); cols.forEach(([name,w],ci)=>{ svg += svgRect(cx,ry,w,rowH,{fill: idx%2===0?'#f8fafc':'#eef4ff', stroke:'#cbd5e1', sw:0.6}); const vals=[r.punto, fmt(r.azimut,2), fmt(r.dh,2), fmt(r.dn,2), fmt(r.de,2), fmt(r.norte,2), fmt(r.este,2)]; svg += svgText(cx + (ci===0?4:w-4), ry+13, vals[ci], {size:8.5, anchor: ci===0?'start':'end', fill:'#111827'}); cx += w; }); });
  const summaryY = y + rowH*(tabRows.length+2) + 10;
  svg += svgText(tableX+10, summaryY, `Total de vértices medidos: ${rows.length}`, {size:11, weight:'bold'});
  svg += svgText(tableX+10, summaryY+18, `Distancia acumulada: ${fmt(totalDist,3)} m`, {size:11});
  svg += svgText(tableX+10, summaryY+36, `Base inicial: N ${fmt(base.n,3)} · E ${fmt(base.e,3)}`, {size:11});
  svg += svgText(tableX+10, summaryY+54, `Coordenada final: N ${fmt(pts[pts.length-1].norte,3)} · E ${fmt(pts[pts.length-1].este,3)}`, {size:11});
  svg += svgText(tableX+10, summaryY+72, `Observación de cierre: ${closeP?.estado || 'No evaluado'}`, {size:10.5, fill: closeP ? '#0f5132' : '#475569'});
  svg += svgText(tableX+10, tableY+tableH-26, 'Convención: azimut medido desde el norte en sentido horario. Cálculo: ΔN = DH·cos(Az), ΔE = DH·sin(Az).', {size:9.5, fill:'#475569'});
  svg += svgText(W/2, H-18, 'Suite Topográfica Web UCSM · Lámina generada para impresión', {size:10, anchor:'middle', fill:'#64748b'});
  svg += `</svg>`;
  host.innerHTML = svg;
}

function buildLevelPrintableSheet() {
  const host = $('printLevelSheet');
  if (!host) return;
  const rows = all('SELECT * FROM nivelacion ORDER BY id');
  const p = projectData();
  if (!rows.length) { host.innerHTML = '<p class="print-caption">No hay datos de nivelación para generar el perfil tipo guitarra.</p>'; return; }
  const W = 1123, H = 794, left = 34, right = 26, top = 28, titleH = 82, footH = 32;
  const plotX = left+20, plotY = top+titleH, plotW = W-left-right-60, plotH = 300;
  const tableX = plotX, tableY = plotY + plotH + 20, tableW = plotW, tableH = 280;
  const progVals = rows.map((r,i)=>{ const n=parseProgressive(r.prog); return Number.isFinite(n)&&n>0?n:i*20; });
  const cotaVals = rows.map(r=>Number(r.cota));
  const aiVals = rows.map(r=>Number(r.ai));
  let minX = Math.min(...progVals), maxX = Math.max(...progVals); if (minX===maxX){ minX-=10; maxX+=10; }
  let minY = Math.min(...cotaVals), maxY = Math.max(...cotaVals); const aiMax = Math.max(...aiVals); maxY = Math.max(maxY, aiMax);
  const yPad = Math.max(0.5,(maxY-minY)*0.18 || 1); minY -= yPad; maxY += yPad;
  const fx = x => plotX + ((x-minX)/(maxX-minX))*plotW;
  const fy = y => plotY + plotH - ((y-minY)/(maxY-minY))*plotH;
  const terrain = rows.map((r,i)=>`${fx(progVals[i])},${fy(Number(r.cota))}`).join(' ');
  const pFirst = rows[0], pLast = rows[rows.length-1];
  const levelClose = all("SELECT * FROM cierres WHERE modulo='nivelacion' ORDER BY id DESC LIMIT 1")[0];
  let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  svg += svgRect(10,10,W-20,H-20,{stroke:'#0b1f3a',sw:2,rx:8});
  svg += svgRect(left,top,W-left-right,titleH,{stroke:'#0b1f3a',sw:1.5});
  svg += svgText(left+18, top+28, 'UNIVERSIDAD CATÓLICA DE SANTA MARÍA', {size:20, weight:'bold', fill:'#0b1f3a'});
  svg += svgText(left+18, top+52, 'PERFIL LONGITUDINAL TIPO GUITARRA · LÁMINA DE IMPRESIÓN', {size:14, weight:'bold'});
  svg += svgText(W-right-10, top+28, `Proyecto: ${p.nombre || 'Sin nombre'}`, {size:12, weight:'bold', anchor:'end'});
  svg += svgText(W-right-10, top+47, `Tipo: ${rows[0]?.tipo?.replaceAll('_',' ') || '—'}`, {size:11, anchor:'end'});
  svg += svgText(W-right-10, top+66, `Responsable: ${p.responsable || '—'}`, {size:11, anchor:'end'});
  svg += svgRect(plotX, plotY, plotW, plotH, {stroke:'#334155', sw:1.2});
  for(let i=0;i<=8;i++){
    const y = plotY + (i/8)*plotH;
    const value = maxY - (i/8)*(maxY-minY);
    svg += svgLine(plotX,y,plotX+plotW,y,{stroke:'#d6deea',sw:0.8,dash:'4 4'});
    svg += svgText(plotX-6,y+3,fmt(value,2),{size:9,anchor:'end',fill:'#475569'});
  }
  rows.forEach((r,i)=>{
    const x = fx(progVals[i]);
    svg += svgLine(x,plotY,x,plotY+plotH,{stroke:'#d6deea',sw:0.8,dash:'4 4'});
    svg += svgText(x, plotY+plotH+12, r.prog, {size:8.5, anchor:'middle', fill:'#475569'});
  });
  // terrain fill and line
  const fillPts = `${fx(progVals[0])},${plotY+plotH} ${terrain} ${fx(progVals[progVals.length-1])},${plotY+plotH}`;
  svg += `<polygon points="${fillPts}" fill="#dbeafe" opacity="0.9" />`;
  svg += `<polyline points="${terrain}" fill="none" stroke="#b91c1c" stroke-width="2.5" />`;
  rows.forEach((r,i)=>{ const x=fx(progVals[i]), y=fy(Number(r.cota)); svg += `<circle cx="${x}" cy="${y}" r="3.8" fill="#0b1f3a" />`; svg += svgText(x, y-8, fmt(r.cota,2), {size:8.5, anchor:'middle', fill:'#111827'}); });
  svg += svgText(plotX+plotW/2, plotY+plotH+28, 'PROGRESIVA / ESTACIÓN', {size:11, weight:'bold', anchor:'middle'});
  svg += svgText(plotX-36, plotY+plotH/2, 'COTA (m)', {size:11, weight:'bold', anchor:'middle', rotate:-90});
  // Guitar table
  svg += svgText(plotX, tableY-6, 'CUADRO TIPO GUITARRA', {size:12, weight:'bold', fill:'#0b1f3a'});
  const rowLabels = ['PROG','COTA','AI','VA','VI','VD','OBS'];
  const labelW = 84;
  const colCount = rows.length;
  const cellW = Math.max(54, (tableW-labelW)/Math.max(colCount,1));
  const actualW = labelW + cellW*colCount;
  const startX = tableX;
  const rowH = 34;
  rowLabels.forEach((lab,ri)=>{
    const y = tableY + ri*rowH;
    svg += svgRect(startX, y, labelW, rowH, {fill:'#0b1f3a', stroke:'#fff', sw:0.8});
    svg += svgText(startX+labelW/2, y+22, lab, {size:10, weight:'bold', anchor:'middle', fill:'#fff'});
  });
  rows.forEach((r,ci)=>{
    const x = startX + labelW + ci*cellW;
    const vals = [r.prog, fmt(r.cota,3), fmt(r.ai,3), fmt(r.va,3), fmt(r.vi,3), fmt(r.vd,3), r.obs || ''];
    rowLabels.forEach((_,ri)=>{
      const y = tableY + ri*rowH;
      svg += svgRect(x, y, cellW, rowH, {fill: ci%2===0?'#f8fafc':'#eef4ff', stroke:'#cbd5e1', sw:0.6});
      const text = vals[ri];
      const rotate = ri===6 ? -90 : null;
      if (ri===6) svg += svgText(x + cellW/2 + 2, y + rowH - 4, text, {size:8, anchor:'middle', fill:'#111827', rotate});
      else svg += svgText(x + cellW/2, y + 21, text, {size:8.5, anchor:'middle', fill:'#111827'});
    });
  });
  const summaryY = tableY + rowLabels.length*rowH + 18;
  svg += svgText(plotX, summaryY, `Resumen: estaciones ${rows.length} · cota inicial ${fmt(pFirst.cota,3)} m · cota final ${fmt(pLast.cota,3)} m`, {size:10.5, weight:'bold'});
  svg += svgText(plotX, summaryY+16, `Cierre altimétrico: ${levelClose ? `${fmt(levelClose.error_alt,3)} m / tolerancia ${fmt(levelClose.tolerancia,3)} m` : 'No evaluado'}`, {size:10.5, fill: levelClose ? '#0f5132' : '#475569'});
  svg += svgText(plotX, summaryY+32, 'Método aplicado: Altura de instrumento (AI = Cota conocida + VA; Cota punto = AI − VI/VD).', {size:9.5, fill:'#475569'});
  svg += svgText(W/2, H-18, 'Suite Topográfica Web UCSM · Perfil tipo guitarra generado para impresión', {size:10, anchor:'middle', fill:'#64748b'});
  svg += `</svg>`;
  host.innerHTML = svg;
}

function printProfessionalSheets() {
  const compassHost = $('printCompassSheet');
  const levelHost = $('printLevelSheet');
  if (!compassHost?.innerHTML && !levelHost?.innerHTML) { toast('Primero genere los gráficos.', 'error'); return; }
  const styles = `<style>body{margin:0;font-family:Arial,sans-serif;background:#fff} .sheet{width:100%;page-break-after:always} .sheet:last-child{page-break-after:auto} svg{display:block;width:100%;height:auto}</style>`;
  const win = window.open('', '_blank');
  if (!win) { toast('El navegador bloqueó la ventana de impresión.', 'error'); return; }
  win.document.write(`<!DOCTYPE html><html><head><title>Láminas Topográficas UCSM</title>${styles}</head><body><div class="sheet">${compassHost.innerHTML}</div><div class="sheet">${levelHost.innerHTML}</div><script>window.onload=()=>{setTimeout(()=>window.print(),300)}<\/script></body></html>`);
  win.document.close();
}

function run(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function scalar(sql, params = []) {
  const rows = all(sql, params);
  if (!rows.length) return null;
  return Object.values(rows[0])[0];
}

function ensureProjectRow() {
  try {
    createSchema();
    if (Number(scalar('SELECT COUNT(*) FROM proyecto')) === 0) {
      run(`INSERT INTO proyecto(id,nombre,entidad,region,provincia,distrito,direccion,responsable,docente)
           VALUES(1,'','','','','','','','')`);
    }
  } catch (err) {
    console.error('No se pudo asegurar proyecto:', err);
  }
}

function exportDataObject() {
  return {
    version: APP_VERSION,
    exported_at: new Date().toISOString(),
    proyecto: all('SELECT * FROM proyecto WHERE id=1')[0] || {},
    brujula: all('SELECT * FROM brujula ORDER BY id'),
    nivelacion: all('SELECT * FROM nivelacion ORDER BY id'),
    cierres: all('SELECT * FROM cierres ORDER BY id')
  };
}

function backupJsonToLocalStorage() {
  try {
    localStorage.setItem(JSON_BACKUP_KEY, JSON.stringify(exportDataObject()));
    return true;
  } catch (err) {
    console.warn('No se pudo guardar respaldo JSON en localStorage:', err);
    return false;
  }
}

function downloadJsonBackup(filename = 'Topografia_UCSM_respaldo.json') {
  try {
    downloadBlob(filename, JSON.stringify(exportDataObject(), null, 2), 'application/json');
    toast('Respaldo JSON descargado correctamente.', 'ok');
  } catch (err) {
    console.error(err);
    toast('No se pudo descargar el respaldo JSON.', 'error');
  }
}

function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ucsm-topografia-web', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveToIndexedDB(bytes) {
  const idb = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction('files', 'readwrite');
    tx.objectStore('files').put(bytes, DB_KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function loadFromIndexedDB() {
  const idb = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction('files', 'readonly');
    const req = tx.objectStore('files').get(DB_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function deleteFromIndexedDB() {
  const idb = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction('files', 'readwrite');
    tx.objectStore('files').delete(DB_KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function initDb() {
  try {
    if (typeof initSqlJs !== 'function' && typeof window.initSqlJs !== 'function') {
      throw new Error('sql.js no se cargó. Revise conexión a internet o ejecute con servidor local.');
    }
    const init = typeof initSqlJs === 'function' ? initSqlJs : window.initSqlJs;
    SQL = await init({ locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/${file}` });
    const bytes = await loadFromIndexedDB().catch(err => {
      console.warn('IndexedDB no disponible, se iniciará base nueva:', err);
      return null;
    });
    db = bytes ? new SQL.Database(new Uint8Array(bytes)) : new SQL.Database();
    ensureProjectRow();
    $('stDb').textContent = 'SQLite listo';
    await persist();
    loadProjectForm();
    refreshAll();
  } catch (err) {
    console.error('Fallo al iniciar SQLite:', err);
    $('stDb').textContent = 'error SQLite';
    throw err;
  }
}

function createSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS proyecto(
      id INTEGER PRIMARY KEY CHECK(id=1),
      nombre TEXT, entidad TEXT, region TEXT, provincia TEXT, distrito TEXT, direccion TEXT,
      responsable TEXT, docente TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS brujula(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      punto TEXT NOT NULL,
      azimut REAL NOT NULL,
      dh REAL NOT NULL,
      dn REAL NOT NULL,
      de REAL NOT NULL,
      norte REAL NOT NULL,
      este REAL NOT NULL,
      obs TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS nivelacion(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL,
      prog TEXT NOT NULL,
      va REAL,
      vi REAL,
      vd REAL,
      ai REAL NOT NULL,
      cota REAL NOT NULL,
      obs TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS cierres(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      modulo TEXT NOT NULL,
      error_n REAL,
      error_e REAL,
      error_alt REAL,
      tolerancia REAL,
      estado TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

async function persist() {
  if (!db) return false;
  let savedIndexed = false;
  try {
    const bytes = db.export();
    await saveToIndexedDB(bytes);
    savedIndexed = true;
  } catch (err) {
    console.warn('IndexedDB falló; se usará respaldo JSON local:', err);
  }
  const savedJson = backupJsonToLocalStorage();
  const st = $('stDb');
  if (st) st.textContent = savedIndexed ? 'guardado' : (savedJson ? 'respaldo local' : 'sin guardar');
  return savedIndexed || savedJson;
}

function loadProjectForm() {
  const p = all('SELECT * FROM proyecto WHERE id=1')[0];
  if (!p) return;
  $('projectName').value = p.nombre || '';
  $('projectEntity').value = p.entidad || '';
  $('region').value = p.region || '';
  $('province').value = p.provincia || '';
  $('district').value = p.distrito || '';
  $('address').value = p.direccion || '';
  $('responsible').value = p.responsable || '';
  $('teacher').value = p.docente || '';
}

async function saveProject() {
  run(`UPDATE proyecto SET nombre=?, entidad=?, region=?, provincia=?, distrito=?, direccion=?, responsable=?, docente=?, updated_at=CURRENT_TIMESTAMP WHERE id=1`, [
    val('projectName'), val('projectEntity'), val('region'), val('province'), val('district'), val('address'), val('responsible'), val('teacher')
  ]);
  await persist();
  refreshStatus();
  toast('Datos del proyecto guardados.', 'ok');
}

function firstBase() {
  return { n: Number(val('n0') || 0), e: Number(val('e0') || 0) };
}

function clearCompassForm() {
  ['cPoint', 'cAz', 'cDh', 'cObs'].forEach(id => { if ($(id)) $(id).value = ''; });
}

function clearLevelForm() {
  ['lProg', 'lVa', 'lVi', 'lVd', 'lObs'].forEach(id => { if ($(id)) $(id).value = ''; });
}

function getCompassInputRow() {
  const punto = val('cPoint');
  const az = num('cAz');
  const dh = num('cDh');
  if (!punto || az === null || dh === null || !Number.isFinite(az) || !Number.isFinite(dh)) {
    toast('Complete punto, azimut y distancia con valores válidos.', 'error');
    return null;
  }
  if (az < 0 || az >= 360) { toast('El azimut debe estar entre 0° y menor a 360°.', 'error'); return null; }
  if (dh <= 0) { toast('La distancia horizontal debe ser mayor que cero.', 'error'); return null; }
  return { punto, azimut: az, dh, obs: val('cObs') };
}

function getLevelInputRow() {
  const tipo = val('levelType') || 'simple_abierta';
  const prog = val('lProg');
  const va = num('lVa');
  const vi = num('lVi');
  const vd = num('lVd');
  if (!prog) { toast('Ingrese progresiva o estación.', 'error'); return null; }
  if (va === null && vi === null && vd === null) { toast('Ingrese al menos una lectura VA, VI o VD.', 'error'); return null; }
  return { tipo, prog, va, vi, vd, obs: val('lObs') };
}

function recalcCompassRows(rawRows) {
  let base = firstBase();
  return rawRows.map(r => {
    const az = Number(r.azimut);
    const dh = Number(r.dh);
    const dn = Math.cos(az * Math.PI / 180) * dh;
    const de = Math.sin(az * Math.PI / 180) * dh;
    const norte = base.n + dn;
    const este = base.e + de;
    base = { n: norte, e: este };
    return { punto: r.punto, azimut: az, dh, dn, de, norte, este, obs: r.obs || '' };
  });
}

function recalcLevelRows(rawRows) {
  let last = null;
  const bm = Number(val('bm0') || 0);
  return rawRows.map(r => {
    const va = r.va === null || r.va === undefined || r.va === '' ? null : Number(r.va);
    const vi = r.vi === null || r.vi === undefined || r.vi === '' ? null : Number(r.vi);
    const vd = r.vd === null || r.vd === undefined || r.vd === '' ? null : Number(r.vd);
    let ai, cota;
    if (!last) {
      ai = va !== null ? bm + va : bm;
      cota = bm;
    } else {
      const aiPrev = Number(last.ai);
      const cotaPrev = Number(last.cota);
      if (vd !== null) { cota = aiPrev - vd; ai = va !== null ? cota + va : cota; }
      else if (vi !== null) { cota = aiPrev - vi; ai = aiPrev; }
      else { cota = cotaPrev; ai = va !== null ? cota + va : aiPrev; }
    }
    last = { ai, cota };
    return { tipo: r.tipo || 'simple_abierta', prog: r.prog, va, vi, vd, ai, cota, obs: r.obs || '' };
  });
}

function rebuildCompassTableFromRows(rawRows) {
  db.run('DELETE FROM brujula; DELETE FROM sqlite_sequence WHERE name="brujula";');
  const calculated = recalcCompassRows(rawRows);
  calculated.forEach(r => run('INSERT INTO brujula(punto,azimut,dh,dn,de,norte,este,obs) VALUES(?,?,?,?,?,?,?,?)', [r.punto, r.azimut, r.dh, r.dn, r.de, r.norte, r.este, r.obs]));
}

function rebuildLevelTableFromRows(rawRows) {
  db.run('DELETE FROM nivelacion; DELETE FROM sqlite_sequence WHERE name="nivelacion";');
  const calculated = recalcLevelRows(rawRows);
  calculated.forEach(r => run('INSERT INTO nivelacion(tipo,prog,va,vi,vd,ai,cota,obs) VALUES(?,?,?,?,?,?,?,?)', [r.tipo, r.prog, r.va, r.vi, r.vd, r.ai, r.cota, r.obs]));
}

function currentCompassRawRows() {
  return all('SELECT id,punto,azimut,dh,obs FROM brujula ORDER BY id').map(r => ({ id: Number(r.id), punto: r.punto, azimut: Number(r.azimut), dh: Number(r.dh), obs: r.obs || '' }));
}

function currentLevelRawRows() {
  return all('SELECT id,tipo,prog,va,vi,vd,obs FROM nivelacion ORDER BY id').map(r => ({ id: Number(r.id), tipo: r.tipo, prog: r.prog, va: r.va === null || r.va === undefined ? null : Number(r.va), vi: r.vi === null || r.vi === undefined ? null : Number(r.vi), vd: r.vd === null || r.vd === undefined ? null : Number(r.vd), obs: r.obs || '' }));
}

function cancelCompassSelection(clearForm = false) {
  selectedCompassId = null;
  const st = $('compassSelectionStatus');
  if (st) { st.textContent = 'Sin fila seleccionada. Al añadir, el registro irá al final.'; st.classList.remove('active'); }
  if (clearForm) clearCompassForm();
  document.querySelectorAll('#tblCompass tr.selected').forEach(tr => tr.classList.remove('selected'));
}

function cancelLevelSelection(clearForm = false) {
  selectedLevelId = null;
  const st = $('levelSelectionStatus');
  if (st) { st.textContent = 'Sin fila seleccionada. Al añadir, el registro irá al final.'; st.classList.remove('active'); }
  if (clearForm) clearLevelForm();
  document.querySelectorAll('#tblLevel tr.selected').forEach(tr => tr.classList.remove('selected'));
}

function selectCompassRow(id) {
  const r = all('SELECT * FROM brujula WHERE id=?', [id])[0];
  if (!r) return;
  selectedCompassId = Number(id);
  $('cPoint').value = r.punto || '';
  $('cAz').value = Number(r.azimut);
  $('cDh').value = Number(r.dh);
  $('cObs').value = r.obs || '';
  const st = $('compassSelectionStatus');
  if (st) { st.textContent = `Fila seleccionada: ${r.punto}. Puede modificar, borrar o añadir debajo de esta fila.`; st.classList.add('active'); }
  refreshCompassTable();
}

function selectLevelRow(id) {
  const r = all('SELECT * FROM nivelacion WHERE id=?', [id])[0];
  if (!r) return;
  selectedLevelId = Number(id);
  $('levelType').value = r.tipo || 'simple_abierta';
  $('lProg').value = r.prog || '';
  $('lVa').value = r.va ?? '';
  $('lVi').value = r.vi ?? '';
  $('lVd').value = r.vd ?? '';
  $('lObs').value = r.obs || '';
  const st = $('levelSelectionStatus');
  if (st) { st.textContent = `Fila seleccionada: ${r.prog}. Puede modificar, borrar o añadir debajo de esta fila.`; st.classList.add('active'); }
  refreshLevelTable();
}

function recalculateStoredRows() {
  rebuildCompassTableFromRows(currentCompassRawRows());
  rebuildLevelTableFromRows(currentLevelRawRows());
}

async function addCompass() {
  const row = getCompassInputRow();
  if (!row) return;
  const rows = currentCompassRawRows();
  const idx = selectedCompassId ? rows.findIndex(r => r.id === selectedCompassId) : -1;
  const insertAt = idx >= 0 ? idx + 1 : rows.length;
  rows.splice(insertAt, 0, row);
  rebuildCompassTableFromRows(rows);
  await persist();
  cancelCompassSelection(true);
  refreshAll();
  toast(idx >= 0 ? 'Punto añadido debajo de la fila seleccionada.' : 'Punto añadido al final.', 'ok');
}

async function updateCompass() {
  if (!selectedCompassId) { toast('Seleccione primero una fila de brújula para modificar.', 'error'); return; }
  const row = getCompassInputRow();
  if (!row) return;
  const rows = currentCompassRawRows();
  const idx = rows.findIndex(r => r.id === selectedCompassId);
  if (idx < 0) { cancelCompassSelection(); toast('La fila seleccionada ya no existe.', 'error'); return; }
  rows[idx] = { ...rows[idx], ...row };
  rebuildCompassTableFromRows(rows);
  await persist();
  cancelCompassSelection(true);
  refreshAll();
  toast('Fila de brújula modificada y coordenadas recalculadas.', 'ok');
}

async function deleteCompassSelected() {
  if (!selectedCompassId) { toast('Seleccione primero una fila de brújula para borrar.', 'error'); return; }
  const rows = currentCompassRawRows().filter(r => r.id !== selectedCompassId);
  rebuildCompassTableFromRows(rows);
  await persist();
  cancelCompassSelection(true);
  refreshAll();
  toast('Fila de brújula borrada y coordenadas recalculadas.', 'ok');
}

async function calcCompassClose() {
  const cn = num('closeN');
  const ce = num('closeE');
  const last = all('SELECT norte, este FROM brujula ORDER BY id DESC LIMIT 1')[0];
  if (!last || cn === null || ce === null) { toast('Ingrese norte/este esperado de cierre y al menos un punto.', 'error'); return; }
  const errN = Number(last.norte) - cn;
  const errE = Number(last.este) - ce;
  const err = Math.sqrt(errN ** 2 + errE ** 2);
  const dist = Number(scalar('SELECT COALESCE(SUM(dh),0) FROM brujula')) || 0;
  const precision = err > 0 ? dist / err : Infinity;
  const estado = precision >= 1000 ? 'Aceptable referencial' : 'Revisar cierre';
  run('INSERT INTO cierres(modulo,error_n,error_e,error_alt,tolerancia,estado) VALUES(?,?,?,?,?,?)', ['planta', errN, errE, null, null, `${estado}; error=${fmt(err,3)} m; precisión 1:${fmt(precision,0)}`]);
  await persist();
  refreshAll();
  toast(`Cierre planta: ${fmt(err,3)} m · ${estado}`, precision >= 1000 ? 'ok' : 'error');
}

async function clearCompass() {
  if (!confirm('¿Limpiar todos los datos de brújula?')) return;
  db.run('DELETE FROM brujula; DELETE FROM sqlite_sequence WHERE name="brujula";');
  cancelCompassSelection(true);
  await persist();
  refreshAll();
}

async function addLevel() {
  const row = getLevelInputRow();
  if (!row) return;
  const rows = currentLevelRawRows();
  const idx = selectedLevelId ? rows.findIndex(r => r.id === selectedLevelId) : -1;
  const insertAt = idx >= 0 ? idx + 1 : rows.length;
  rows.splice(insertAt, 0, row);
  rebuildLevelTableFromRows(rows);
  await persist();
  cancelLevelSelection(true);
  refreshAll();
  toast(idx >= 0 ? 'Lectura añadida debajo de la fila seleccionada.' : 'Lectura añadida al final.', 'ok');
}

async function updateLevel() {
  if (!selectedLevelId) { toast('Seleccione primero una fila de nivelación para modificar.', 'error'); return; }
  const row = getLevelInputRow();
  if (!row) return;
  const rows = currentLevelRawRows();
  const idx = rows.findIndex(r => r.id === selectedLevelId);
  if (idx < 0) { cancelLevelSelection(); toast('La fila seleccionada ya no existe.', 'error'); return; }
  rows[idx] = { ...rows[idx], ...row };
  rebuildLevelTableFromRows(rows);
  await persist();
  cancelLevelSelection(true);
  refreshAll();
  toast('Fila de nivelación modificada y cotas recalculadas.', 'ok');
}

async function deleteLevelSelected() {
  if (!selectedLevelId) { toast('Seleccione primero una fila de nivelación para borrar.', 'error'); return; }
  const rows = currentLevelRawRows().filter(r => r.id !== selectedLevelId);
  rebuildLevelTableFromRows(rows);
  await persist();
  cancelLevelSelection(true);
  refreshAll();
  toast('Fila de nivelación borrada y cotas recalculadas.', 'ok');
}

async function evaluateLevelClose() {
  const expected = num('expectedCota');
  const last = all('SELECT cota FROM nivelacion ORDER BY id DESC LIMIT 1')[0];
  if (!last || expected === null) { toast('Ingrese cota final esperada y lecturas de nivelación.', 'error'); return; }
  const rows = all('SELECT prog FROM nivelacion ORDER BY id');
  const dist = rows.length > 1 ? Math.max(...rows.map(r => parseProgressive(r.prog))) - Math.min(...rows.map(r => parseProgressive(r.prog))) : 0;
  const km = Math.max(dist / 1000, 0.001);
  const tol = (Number(val('tolMm') || 12) / 1000) * Math.sqrt(km);
  const err = Number(last.cota) - expected;
  const estado = Math.abs(err) <= tol ? 'Aceptable' : 'No aceptable: revisar lecturas';
  run('INSERT INTO cierres(modulo,error_n,error_e,error_alt,tolerancia,estado) VALUES(?,?,?,?,?,?)', ['nivelacion', null, null, err, tol, estado]);
  await persist();
  refreshAll();
  toast(`Cierre altimétrico: error ${fmt(err,3)} m; tolerancia ${fmt(tol,3)} m`, Math.abs(err) <= tol ? 'ok' : 'error');
}

async function clearLevel() {
  if (!confirm('¿Limpiar todos los datos de nivelación?')) return;
  db.run('DELETE FROM nivelacion; DELETE FROM sqlite_sequence WHERE name="nivelacion";');
  cancelLevelSelection(true);
  await persist();
  refreshAll();
}

function tableHtml(headers, rows, map) {
  const head = `<thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>`;
  const body = `<tbody>${rows.map(r => `<tr>${map(r).map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  return head + body;
}

function refreshCompassTable() {
  const rows = all('SELECT * FROM brujula ORDER BY id');
  const headers = ['N°','Punto','Azimut','DH','ΔN','ΔE','Norte','Este','Obs'];
  const head = `<thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>`;
  const body = `<tbody>${rows.map((r,i) => `<tr class="selectable-row ${Number(r.id)===selectedCompassId?'selected':''}" data-id="${r.id}"><td>${i+1}</td><td>${escapeHtml(r.punto)}</td><td>${escapeHtml(fmt(r.azimut,4))}</td><td>${escapeHtml(fmt(r.dh,3))}</td><td>${escapeHtml(fmt(r.dn,3))}</td><td>${escapeHtml(fmt(r.de,3))}</td><td>${escapeHtml(fmt(r.norte,3))}</td><td>${escapeHtml(fmt(r.este,3))}</td><td>${escapeHtml(r.obs)}</td></tr>`).join('')}</tbody>`;
  $('tblCompass').innerHTML = head + body;
  document.querySelectorAll('#tblCompass tbody tr').forEach(tr => tr.addEventListener('click', () => selectCompassRow(Number(tr.dataset.id))));
}

function refreshLevelTable() {
  const rows = all('SELECT * FROM nivelacion ORDER BY id');
  const headers = ['N°','Tipo','Prog','VA','VI','VD','AI','Cota','Obs'];
  const head = `<thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>`;
  const body = `<tbody>${rows.map((r,i) => `<tr class="selectable-row ${Number(r.id)===selectedLevelId?'selected':''}" data-id="${r.id}"><td>${i+1}</td><td>${escapeHtml(r.tipo)}</td><td>${escapeHtml(r.prog)}</td><td>${escapeHtml(fmt(r.va,3))}</td><td>${escapeHtml(fmt(r.vi,3))}</td><td>${escapeHtml(fmt(r.vd,3))}</td><td>${escapeHtml(fmt(r.ai,3))}</td><td>${escapeHtml(fmt(r.cota,3))}</td><td>${escapeHtml(r.obs)}</td></tr>`).join('')}</tbody>`;
  $('tblLevel').innerHTML = head + body;
  document.querySelectorAll('#tblLevel tbody tr').forEach(tr => tr.addEventListener('click', () => selectLevelRow(Number(tr.dataset.id))));
}

function refreshStatus() {
  const p = all('SELECT * FROM proyecto WHERE id=1')[0] || {};
  const cCount = Number(scalar('SELECT COUNT(*) FROM brujula')) || 0;
  const lCount = Number(scalar('SELECT COUNT(*) FROM nivelacion')) || 0;
  const dist = Number(scalar('SELECT COALESCE(SUM(dh),0) FROM brujula')) || 0;
  const lastCota = scalar('SELECT cota FROM nivelacion ORDER BY id DESC LIMIT 1');
  const closeP = all("SELECT estado,error_n,error_e FROM cierres WHERE modulo='planta' ORDER BY id DESC LIMIT 1")[0];
  const closeL = all("SELECT estado,error_alt,tolerancia FROM cierres WHERE modulo='nivelacion' ORDER BY id DESC LIMIT 1")[0];
  $('stProject').textContent = p.nombre || 'Sin nombre';
  $('stCompass').textContent = `${cCount} pts`;
  $('stLevel').textContent = `${lCount} lecturas`;
  $('kpiDist').textContent = `${fmt(dist,2)} m`;
  $('kpiCota').textContent = lastCota === null ? '—' : `${fmt(lastCota,3)} m`;
  $('kpiCierrePlanta').textContent = closeP ? closeP.estado : '—';
  $('kpiCierreNivel').textContent = closeL ? `${fmt(closeL.error_alt,3)} m / tol ${fmt(closeL.tolerancia,3)} m` : '—';
  const status = (closeP?.estado || closeL?.estado || (cCount || lCount ? 'en proceso' : 'pendiente'));
  $('stSituation').textContent = status;
}

function refreshCharts() {
  const compass = all('SELECT * FROM brujula ORDER BY id');
  const base = firstBase();
  const xy = [{ x: base.e, y: base.n, label: 'Base' }, ...compass.map(r => ({ x: Number(r.este), y: Number(r.norte), label: r.punto }))];
  const ctxC = $('chartCompass');
  if (chartCompass) chartCompass.destroy();
  chartCompass = new Chart(ctxC, {
    type: 'scatter',
    data: { datasets: [{ label: 'Poligonal', data: xy, showLine: true, tension: 0, pointRadius: 5, pointHoverRadius: 7, borderColor: '#1f6feb', backgroundColor: '#1f6feb' }] },
    options: { responsive: true, maintainAspectRatio: false, parsing: false, plugins: { legend: { display: true }, tooltip: { callbacks: { label: ctx => `${xy[ctx.dataIndex]?.label}: E ${fmt(ctx.raw.x,2)}, N ${fmt(ctx.raw.y,2)}` } } }, scales: { x: { title: { display: true, text: 'Este (X)' }, ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: 'Norte (Y)' }, ticks: { maxTicksLimit: 8 } } } }
  });
  const lev = all('SELECT * FROM nivelacion ORDER BY id');
  const ctxL = $('chartLevel');
  if (chartLevel) chartLevel.destroy();
  chartLevel = new Chart(ctxL, {
    type: 'line',
    data: { labels: lev.map(r => r.prog), datasets: [{ label: 'Cota terreno', data: lev.map(r => Number(r.cota)), tension: 0.15, borderColor: '#b91c1c', backgroundColor: 'rgba(185,28,28,0.10)', fill: true, pointRadius: 4, pointHoverRadius: 6 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true } }, scales: { y: { title: { display: true, text: 'Cota (m)' } }, x: { title: { display: true, text: 'Progresiva / estación' } } } }
  });
  buildCompassPrintableSheet();
  buildLevelPrintableSheet();
}

function refreshAll() {
  refreshCompassTable();
  refreshLevelTable();
  refreshStatus();
  refreshCharts();
}

function exportExcel() {
  const proyecto = all('SELECT * FROM proyecto');
  const brujula = all('SELECT punto,azimut,dh,dn,de,norte,este,obs FROM brujula ORDER BY id');
  const nivelacion = all('SELECT tipo,prog,va,vi,vd,ai,cota,obs FROM nivelacion ORDER BY id');
  const cierres = all('SELECT modulo,error_n,error_e,error_alt,tolerancia,estado,created_at FROM cierres ORDER BY id');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(proyecto), 'Proyecto');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brujula), 'Brujula');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(nivelacion), 'Nivelacion');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cierres), 'Cierres');
  XLSX.writeFile(wb, 'Reporte_Topografico_UCSM.xlsx');
}

function exportPdf() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape' });
  const p = all('SELECT * FROM proyecto WHERE id=1')[0] || {};
  doc.setFontSize(15); doc.text('UNIVERSIDAD CATÓLICA DE SANTA MARÍA', 14, 14);
  doc.setFontSize(12); doc.text('Reporte técnico topográfico web', 14, 22);
  doc.setFontSize(9);
  doc.text(`Proyecto: ${p.nombre || ''} | Ubicación: ${p.distrito || ''}, ${p.provincia || ''}, ${p.region || ''}`, 14, 30);
  const br = all('SELECT punto,azimut,dh,dn,de,norte,este,obs FROM brujula ORDER BY id');
  doc.autoTable({ startY: 38, head: [['Punto','Azimut','DH','DN','DE','Norte','Este','Obs']], body: br.map(r => [r.punto, fmt(r.azimut,4), fmt(r.dh,3), fmt(r.dn,3), fmt(r.de,3), fmt(r.norte,3), fmt(r.este,3), r.obs || '']), styles: { fontSize: 7 }, headStyles: { fillColor: [11,31,58] } });
  const lev = all('SELECT tipo,prog,va,vi,vd,ai,cota,obs FROM nivelacion ORDER BY id');
  doc.addPage('landscape');
  doc.setFontSize(14); doc.text('Libreta de nivelación', 14, 14);
  doc.autoTable({ startY: 22, head: [['Tipo','Prog','VA','VI','VD','AI','Cota','Obs']], body: lev.map(r => [r.tipo, r.prog, fmt(r.va,3), fmt(r.vi,3), fmt(r.vd,3), fmt(r.ai,3), fmt(r.cota,3), r.obs || '']), styles: { fontSize: 7 }, headStyles: { fillColor: [11,31,58] } });
  doc.save('Reporte_Topografico_UCSM.pdf');
}

function dxfHeader() {
  return '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1021\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n';
}
function dxfLine(x1, y1, x2, y2) {
  return `0\nLINE\n8\nPOLIGONAL\n10\n${x1}\n20\n${y1}\n30\n0\n11\n${x2}\n21\n${y2}\n31\n0\n`;
}
function dxfText(x, y, text) {
  return `0\nTEXT\n8\nETIQUETAS\n10\n${x}\n20\n${y}\n30\n0\n40\n2.5\n1\n${String(text).replace(/[\r\n]+/g,' ').replace(/[^\w\sÁÉÍÓÚÜÑáéíóúüñ.\-+:/]/g,'')}\n`;
}
function exportDxf() {
  const rows = all('SELECT * FROM brujula ORDER BY id');
  if (!rows.length) { toast('No hay puntos de brújula para exportar.', 'error'); return; }
  const base = firstBase();
  const pts = [{ punto: 'BASE', este: base.e, norte: base.n }, ...rows];
  let dxf = dxfHeader();
  for (let i = 0; i < pts.length - 1; i++) dxf += dxfLine(pts[i].este, pts[i].norte, pts[i+1].este, pts[i+1].norte);
  for (const p of pts) dxf += dxfText(Number(p.este)+2, Number(p.norte)+2, p.punto);
  dxf += '0\nENDSEC\n0\nEOF\n';
  downloadBlob('Poligonal_UCSM.dxf', dxf, 'application/dxf');
}

function exportScr() {
  const rows = all('SELECT * FROM brujula ORDER BY id');
  if (!rows.length) { toast('No hay puntos de brújula para exportar.', 'error'); return; }
  const base = firstBase();
  let scr = 'OSMODE 0\nPLINE\n';
  scr += `${fmt(base.e,4)},${fmt(base.n,4)}\n`;
  rows.forEach(r => scr += `${fmt(r.este,4)},${fmt(r.norte,4)}\n`);
  scr += '\n';
  scr += `TEXT\n${fmt(base.e+2,4)},${fmt(base.n+2,4)}\n2\n0\nBASE\n`;
  rows.forEach(r => scr += `TEXT\n${fmt(Number(r.este)+2,4)},${fmt(Number(r.norte)+2,4)}\n2\n0\n${r.punto}\n`);
  scr += 'ZOOM\nEXTENTS\n';
  downloadBlob('Poligonal_UCSM.scr', scr, 'text/plain');
}

function exportSqlite() { downloadBlob('Topografia_UCSM.sqlite', db.export(), 'application/vnd.sqlite3'); }

function exportJson() {
  downloadJsonBackup('Topografia_UCSM.json');
}

async function importSqlite(file) {
  try {
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const nextDb = new SQL.Database(bytes);
    if (db) db.close();
    db = nextDb;
    ensureProjectRow();
    await persist();
    loadProjectForm();
    refreshAll();
    toast('SQLite importado correctamente.', 'ok');
  } catch (err) {
    console.error(err);
    toast('No se pudo importar SQLite. Verifique que sea un archivo .sqlite válido.', 'error');
  }
}

async function importJson(file) {
  try {
    if (!file) return;
    const data = JSON.parse(await file.text());
    ensureProjectRow();
    db.run('DELETE FROM brujula;');
    db.run('DELETE FROM nivelacion;');
    db.run('DELETE FROM cierres;');
    db.run('DELETE FROM sqlite_sequence WHERE name IN ("brujula","nivelacion","cierres");');
    const p = data.proyecto || {};
    run(`UPDATE proyecto SET nombre=?,entidad=?,region=?,provincia=?,distrito=?,direccion=?,responsable=?,docente=?,updated_at=CURRENT_TIMESTAMP WHERE id=1`, [
      p.nombre || '', p.entidad || '', p.region || '', p.provincia || '', p.distrito || '', p.direccion || '', p.responsable || '', p.docente || ''
    ]);
    let countB = 0, countL = 0;
    (data.brujula || []).forEach(r => {
      const punto = r.punto || r.Punto || r.pto || `P-${countB+1}`;
      const azimut = Number(r.azimut ?? r.Azimut ?? r.az ?? 0);
      const dh = Number(r.dh ?? r.DH ?? r.distancia ?? 0);
      const dn = Number(r.dn ?? r.DN ?? 0);
      const de = Number(r.de ?? r.DE ?? 0);
      const norte = Number(r.norte ?? r.Norte ?? 0);
      const este = Number(r.este ?? r.Este ?? 0);
      if (!punto || !Number.isFinite(azimut) || !Number.isFinite(dh) || !Number.isFinite(norte) || !Number.isFinite(este)) return;
      run('INSERT INTO brujula(punto,azimut,dh,dn,de,norte,este,obs) VALUES(?,?,?,?,?,?,?,?)', [punto, azimut, dh, dn, de, norte, este, r.obs || r.Obs || 'Importado JSON']);
      countB++;
    });
    (data.nivelacion || []).forEach(r => {
      const tipo = r.tipo || 'simple_abierta';
      const prog = r.prog || r.Prog || r.estacion || `E-${countL+1}`;
      const va = toNullableNumber(r.va ?? r.VA);
      const vi = toNullableNumber(r.vi ?? r.VI);
      const vd = toNullableNumber(r.vd ?? r.VD);
      const ai = Number(r.ai ?? r.AI ?? 0);
      const cota = Number(r.cota ?? r.Cota ?? 0);
      if (!prog || !Number.isFinite(ai) || !Number.isFinite(cota)) return;
      run('INSERT INTO nivelacion(tipo,prog,va,vi,vd,ai,cota,obs) VALUES(?,?,?,?,?,?,?,?)', [tipo, prog, va, vi, vd, ai, cota, r.obs || r.Obs || 'Importado JSON']);
      countL++;
    });
    recalculateStoredRows();
    cancelCompassSelection(true);
    cancelLevelSelection(true);
    await persist();
    loadProjectForm();
    refreshAll();
    toast(`JSON importado: ${countB} puntos y ${countL} lecturas.`, 'ok');
  } catch (err) {
    console.error(err);
    toast('No se pudo importar JSON. Verifique el formato del archivo.', 'error');
  }
}

function toNullableNumber(value) {
  if (value === null || value === undefined || value === '' || value === '-' || String(value).toUpperCase() === 'NULL') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function importSpreadsheet(file) {
  try {
    if (!file) return;
    const ext = file.name.toLowerCase().split('.').pop();
    let count = 0;
    if (ext === 'csv' || ext === 'txt') {
      const text = await file.text();
      const rows = text.split(/\r?\n/).filter(Boolean).map(line => line.split(/[;,\t]/).map(x => x.trim()));
      count += importRowsAsCompass(rows);
    } else {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const brName = wb.SheetNames.find(n => /bruj|planta|trazo|coord|punto/i.test(n)) || wb.SheetNames[0];
      const lvName = wb.SheetNames.find(n => /nivel|libreta|cota/i.test(n));
      const br = XLSX.utils.sheet_to_json(wb.Sheets[brName], { header: 1, defval: '' });
      count += importRowsAsCompass(br);
      if (lvName) count += await importRowsAsLevel(XLSX.utils.sheet_to_json(wb.Sheets[lvName], { header: 1, defval: '' }));
    }
    await persist();
    refreshAll();
    if (count > 0) toast(`Importación finalizada: ${count} filas incorporadas.`, 'ok');
    else toast('No se encontraron filas válidas para importar. Revise columnas: Punto, Azimut, DH o Prog, VA, VI, VD.', 'error');
  } catch (err) {
    console.error(err);
    toast('No se pudo importar Excel/CSV. Revise que el archivo no esté dañado y tenga columnas válidas.', 'error');
  }
}

function importRowsAsCompass(rows) {
  let imported = 0;
  const current = currentCompassRawRows();
  for (const row of rows) {
    if (!row || row.length < 3) continue;
    const joined = row.join(' ');
    if (/punto|azimut|dist|norte|este|coorden/i.test(joined)) continue;
    const punto = String(row[0] || '').trim();
    const az = Number(String(row[1]).replace(',', '.'));
    const dh = Number(String(row[2]).replace(',', '.'));
    if (!punto || !Number.isFinite(az) || !Number.isFinite(dh) || dh <= 0) continue;
    current.push({ punto, azimut: az, dh, obs: row[3] || 'Importado' });
    imported++;
  }
  if (imported) rebuildCompassTableFromRows(current);
  return imported;
}

async function importRowsAsLevel(rows) {
  let imported = 0;
  const current = currentLevelRawRows();
  for (const row of rows) {
    if (!row || row.length < 4) continue;
    if (/prog|estaci|vista|cota|altura/i.test(row.join(' '))) continue;
    const prog = String(row[0] || '').trim();
    const va = toNullableNumber(String(row[1]).replace(',', '.'));
    const vi = toNullableNumber(String(row[2]).replace(',', '.'));
    const vd = toNullableNumber(String(row[3]).replace(',', '.'));
    if (!prog || [va,vi,vd].every(x => x === null)) continue;
    current.push({ tipo: val('levelType') || 'simple_abierta', prog, va, vi, vd, obs: row[4] || 'Importado' });
    imported++;
  }
  if (imported) rebuildLevelTableFromRows(current);
  return imported;
}

async function importPdf(file) {
  try {
    if (!file) return;
    const pdfjs = await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map(it => it.str).join(' ') + '\n';
    }
    const matches = [...text.matchAll(/([A-Z]{0,3}[-_]?\d+)\s+([0-9]+(?:[\.,][0-9]+)?)\s+([0-9]+(?:[\.,][0-9]+)?)/gi)];
    if (!matches.length) { toast('No se detectaron filas tabulares de brújula en el PDF. Use Excel/CSV para mayor precisión.', 'error'); return; }
    const count = importRowsAsCompass(matches.map(m => [m[1], m[2].replace(',', '.'), m[3].replace(',', '.'), 'Importado desde PDF']));
    await persist();
    refreshAll();
    toast(`PDF leído: ${count} posibles puntos importados.`, count > 0 ? 'ok' : 'error');
  } catch (err) {
    console.error(err);
    toast('No se pudo importar el PDF. Recomendado: usar Excel/CSV o el JSON del sistema.', 'error');
  }
}

function setupMobileLayout() {
  const menuBtn = $('btnMobileMenu');
  const closeBtn = $('btnCloseMenu');
  const sidebar = $('sidebar');
  const backdrop = $('navBackdrop');
  if (!menuBtn || !sidebar || !backdrop) return;

  const closeMenu = () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('show');
    document.body.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
  };

  const openMenu = () => {
    sidebar.classList.add('open');
    backdrop.classList.add('show');
    document.body.classList.add('menu-open');
    menuBtn.setAttribute('aria-expanded', 'true');
  };

  menuBtn.addEventListener('click', () => sidebar.classList.contains('open') ? closeMenu() : openMenu());
  closeBtn?.addEventListener('click', closeMenu);
  backdrop.addEventListener('click', closeMenu);
  window.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', () => { if (window.innerWidth > 768) closeMenu(); });
  window.closeMobileMenu = closeMenu;
}

function bindNavigation() {
  setupMobileLayout();
  document.querySelectorAll('.nav').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      btn.classList.add('active');
      $(btn.dataset.view).classList.add('active');
      if (typeof window.closeMobileMenu === 'function') window.closeMobileMenu();
      window.scrollTo({ top: 0, behavior: window.innerWidth <= 768 ? 'smooth' : 'auto' });
      setTimeout(refreshCharts, 120);
    });
  });
}

function bindEvents() {
  bindNavigation();
  $('btnProject').addEventListener('click', saveProject);
  $('btnAddCompass').addEventListener('click', addCompass);
  $('btnUpdateCompass').addEventListener('click', updateCompass);
  $('btnDeleteCompass').addEventListener('click', deleteCompassSelected);
  $('btnCancelCompassSelection').addEventListener('click', () => { cancelCompassSelection(true); refreshCompassTable(); });
  $('btnCalcClose').addEventListener('click', calcCompassClose);
  $('btnClearCompass').addEventListener('click', clearCompass);
  $('btnAddLevel').addEventListener('click', addLevel);
  $('btnUpdateLevel').addEventListener('click', updateLevel);
  $('btnDeleteLevel').addEventListener('click', deleteLevelSelected);
  $('btnCancelLevelSelection').addEventListener('click', () => { cancelLevelSelection(true); refreshLevelTable(); });
  $('btnLevelClose').addEventListener('click', evaluateLevelClose);
  $('btnClearLevel').addEventListener('click', clearLevel);
  $('btnRefreshCharts').addEventListener('click', () => { refreshCharts(); toast('Gráficos y láminas actualizados.', 'ok'); });
  $('btnPrintSheets').addEventListener('click', printProfessionalSheets);
  $('btnSave').addEventListener('click', async () => { const ok = await persist(); toast(ok ? 'Proyecto guardado en el navegador. También puede descargar respaldo JSON.' : 'No se pudo guardar en navegador; descargue respaldo JSON.', ok ? 'ok' : 'error'); });
  $('btnDownloadBackup')?.addEventListener('click', () => downloadJsonBackup('Topografia_UCSM_respaldo.json'));
  $('btnDownloadBackup2')?.addEventListener('click', () => downloadJsonBackup('Topografia_UCSM_respaldo.json'));
  $('btnNew').addEventListener('click', async () => {
    if (!confirm('¿Crear un proyecto nuevo y borrar la base local?')) return;
    db.close(); await deleteFromIndexedDB(); db = new SQL.Database(); createSchema();
    run(`INSERT INTO proyecto(id,nombre,entidad,region,provincia,distrito,direccion,responsable,docente) VALUES(1,'','','','','','','','')`);
    cancelCompassSelection(true);
    cancelLevelSelection(true);
    await persist(); loadProjectForm(); refreshAll(); toast('Proyecto nuevo creado.', 'ok');
  });
  $('btnExportXlsx').addEventListener('click', exportExcel);
  $('btnExportPdf').addEventListener('click', exportPdf);
  $('btnExportDxf').addEventListener('click', exportDxf);
  $('btnExportScr').addEventListener('click', exportScr);
  $('btnExportSqlite').addEventListener('click', exportSqlite);
  $('btnExportJson').addEventListener('click', exportJson);
  $('importSqlite').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await importSqlite(f); e.target.value=''; });
  $('importJson').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await importJson(f); e.target.value=''; });
  $('importSpreadsheet').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await importSpreadsheet(f); e.target.value=''; });
  $('importPdf').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await importPdf(f); e.target.value=''; });
}

window.addEventListener('DOMContentLoaded', async () => {
  bindEvents();
  try {
    await initDb();
    toast('Sistema listo para trabajar.', 'ok');
  } catch (err) {
    console.error(err);
    $('stDb').textContent = 'error';
    toast('No se pudo iniciar SQLite. Ejecute con servidor local y revise conexión para cargar sql.js.', 'error');
  }
});
