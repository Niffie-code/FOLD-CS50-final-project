// CS50 attribution: OpenAI Codex assisted with this initial interface and implementation.
// jsPDF writes PDF containers. fflate provides lossless gzip and ZIP encoding.
const $ = selector => document.querySelector(selector);
const tools = [
  {id:'pdf',title:'Photos to PDF',icon:'file-pdf',desc:'Turn page photos into one ordered PDF.'},
  {id:'compress',title:'Compress file',icon:'arrows-in-simple',desc:'Reduce an image or compress any file with gzip.'},
  {id:'zip',title:'Create ZIP',icon:'file-zip',desc:'Bundle files or a whole folder for submission.'}
];
let records = [], page = 'home', busy = false;
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
// CS50 attribution: Codex assisted with integrating the local Phosphor sprite.
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'ph-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', 'vendor/phosphor/regular.svg#' + name);
  svg.append(use);
  return svg;
}
function iconTile(name) {
  const tile = el('span', undefined, 'tile');
  tile.append(icon(name));
  return tile;
}
function action(title, handler, cls) {
  const button = el('button',title,cls);
  button.type = 'button';
  button.addEventListener('click',handler);
  return button;
}
const database = new Promise((resolve,reject) => {
  const request = indexedDB.open(document.documentElement.dataset.account ? 'fold-classwork-'+document.documentElement.dataset.account : 'fold-classwork',1);
  request.onupgradeneeded = () => request.result.createObjectStore('entries',{keyPath:'id'});
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function storeEntries(entries) {
  const db = await database;
  await new Promise((resolve,reject) => {
    const tx = db.transaction('entries','readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    entries.forEach(entry => tx.objectStore('entries').put(entry));
  });
  records.unshift(...entries);
  renderLibrary();
}
async function loadEntries() {
  const db = await database;
  records = await new Promise((resolve,reject) => {
    const req = db.transaction('entries').objectStore('entries').getAll();
    req.onsuccess = () => resolve(req.result.sort((a,b)=>b.date-a.date));
    req.onerror = () => reject(req.error);
  });
  renderLibrary();
}
const bytes = n => n < 1000 ? n+' B' : n < 1000000 ? (n/1000).toFixed(1)+' KB' : (n/1000000).toFixed(2)+' MB';
function download(blob,name) {
  const url = URL.createObjectURL(blob), link = el('a');
  link.href=url; link.download=name; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function modal(title,desc) {
  const box = $('#body'); box.replaceChildren(el('h2',title),el('p',desc,'muted'));
  box.querySelector('h2').id='paneltitle';
  if (!$('#panel').open) $('#panel').showModal();
  return box;
}
function field(box,title,type,options={}) {
  const label=el('label',title), input=el('input');
  Object.assign(input,{type},options); label.append(input); box.append(label); return input;
}
function navigate(next) {
  page=next; $('#home').hidden=next!=='home'; $('#crumb').textContent=next==='home'?'Overview':'Classwork';
  document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===next));
  $('#worktitle').textContent=next==='home'?'Recent classwork':'Classwork';
  $('#allwork').textContent=next==='home'?'View all':'Add classwork';
  if (next !== 'home') $('#allwork').prepend(icon('plus'), ' ');
  renderLibrary();
}
function renderLibrary() {
  const list=$('#entries'); list.replaceChildren();
  $('#libraryfilter').hidden=page==='home'||!records.length;
  if(!records.length){
    const empty=el('div',undefined,'empty'), copy=el('div');
    copy.append(el('b','Your classwork lives here'),el('p','Save your first assignment or class activity.','muted'));
    empty.append(iconTile('folder-open'),copy,action('Add files',()=>saveForm())); list.append(empty); return;
  }
  const query = $('#libraryquery').value.trim().toLowerCase();
  const visible = page==='home' ? records.slice(0,4) : records.filter(r =>
    [r.file.name,r.course,r.kind].some(value=>value.toLowerCase().includes(query)));
  if (!visible.length) list.append(el('p','No matching classwork.'),action('Clear filter',()=>{
    $('#libraryquery').value=''; renderLibrary(); $('#libraryquery').focus();
  }));
  for(const r of visible){
    const row=el('div',undefined,'row'), name=el('div',undefined,'name');
    name.append(el('b',r.file.name),el('span',r.course+' · '+r.kind+' · '+bytes(r.file.size),'muted'));
    row.append(name,action('Use in tool',()=>chooseTool(r)),action('Download',()=>download(r.file,r.file.name))); list.append(row);
  }
}
function chooseTool(r) {
  const box=modal('Use in a tool',r.file.name), buttons=el('div',undefined,'actions');
  for(const t of tools) buttons.append(action(t.title,()=>toolForm(t,[r.file])));
  box.append(buttons);
}
function saveForm(initial=[]) {
  const box=modal('Add classwork','Files are stored in this browser. Keep a separate copy of important work.');
  const course=field(box,'Class name','text',{placeholder:'e.g. Physics',maxLength:80});
  const label=el('label','Entry type'), kind=el('select');
  for(const text of ['Assignment','Class activity']) kind.add(new Option(text,text));
  label.append(kind); box.append(label);
  const input=field(box,'Files','file',{multiple:true}), msg=el('p',undefined,'note');
  let selected = Array.from(initial);
  const count = el('p',undefined,'muted');
  function showFiles() {
    count.textContent = selected.length ? selected.map(f=>f.name).join(', ') : '';
  }
  input.onchange=()=>{selected=Array.from(input.files);showFiles();};
  box.append(count); showFiles(); course.focus();
  msg.role='status';
  const save=action('Save classwork',async()=>{
    if(!course.value.trim() || !selected.length){msg.textContent='Choose files and enter a class name.';return;}
    save.disabled=true;
    try{
      await storeEntries(Array.from(selected,file=>({id:crypto.randomUUID(),course:course.value.trim(),kind:kind.value,date:Date.now(),file})));
      $('#panel').close(); $('#status').textContent='Classwork saved on this device.';
    }catch{msg.textContent='Unable to save. Check available browser storage.';save.disabled=false;}
  },'primary');
  box.append(save,msg);
}
async function photo(file) {
  const img=new Image(),url=URL.createObjectURL(file);
  try{img.src=url;await img.decode();return img;}catch{throw Error('Cannot open '+file.name+' as an image. Try a JPEG, PNG or WebP.');}finally{URL.revokeObjectURL(url);}
}
function raster(img,limit) {
  const scale=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight)),canvas=el('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale)); canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d'); ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas;
}
async function makePDF(files,target) {
  let blob;
  for(const [limit,quality] of [[2400,.9],[2000,.78],[1600,.67],[1200,.55],[900,.45]]){
    const pdf=new jspdf.jsPDF({unit:'mm',format:'a4',compress:true});
    for(const [index,f] of files.entries()){
      const canvas=raster(await photo(f),limit);
      if(index) pdf.addPage();
      const ratio=Math.min(194/canvas.width,281/canvas.height),w=canvas.width*ratio,h=canvas.height*ratio;
      pdf.addImage(canvas.toDataURL('image/jpeg',quality),'JPEG',(210-w)/2,(297-h)/2,w,h);
      canvas.width=canvas.height=1;
    }
    blob=pdf.output('blob'); if(!target||blob.size<=target)break;
  }
  return blob;
}
function encode(fn,data,options) {
  return new Promise((resolve,reject)=>fn(data,options,(err,result)=>err?reject(err):resolve(result)));
}
async function generate(t,files,target,mode) {
  if(t.id==='pdf')return {blob:await makePDF(files,target),name:'classwork.pdf'};
  if(t.id==='compress'){
    const f=files[0];
    if(mode==='JPEG'){
      const canvas=raster(await photo(f),2400);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.72));
      if(!blob)throw Error('Image compression failed.');
      return {blob,name:f.name.replace(/\.[^.]+$/,'')+'-compressed.jpg'};
    }
    return {blob:new Blob([await encode(fflate.gzip,new Uint8Array(await f.arrayBuffer()),{level:6})]),name:f.name+'.gz'};
  }
  const tree=Object.create(null);
  for(const f of files){
    const path=f.webkitRelativePath||f.name;
    if(path in tree)throw Error('Two files use the same archive path: '+path+'. Remove one or rename it.');
    tree[path]=new Uint8Array(await f.arrayBuffer());
  }
  return {blob:new Blob([await encode(fflate.zip,tree,{level:6})],{type:'application/zip'}),name:'classwork.zip'};
}
function toolForm(t,initial=[]) {
  const box=modal(t.title,t.desc),files=initial.slice(), single=t.id==='compress';
  const input=field(box,'Choose '+(single?'a file':'files'),'file',{multiple:!single,accept:t.id==='pdf'?'image/*':''});
  let target,mode;
  if(t.id==='zip'){const folder=field(box,'Or choose a folder','file',{multiple:true}); folder.setAttribute('webkitdirectory','');folder.onchange=()=>add(folder);}
  if(t.id==='pdf')target=field(box,'Maximum PDF size in MB (optional)','number',{min:0.01,step:'any',placeholder:'e.g. 2'});
  if(single){
    const label=el('label','Compression format');mode=el('select');
    mode.add(new Option('Gzip · any file, lossless','gzip'));mode.add(new Option('JPEG · smaller image, white background','JPEG'));
    label.append(mode);box.append(label);
  }
  const picker=el('select');picker.setAttribute('aria-label','Add from classwork');
  picker.add(new Option('Choose from saved classwork…',''));
  for(const r of records)picker.add(new Option(r.course+' / '+r.file.name,r.id));
  if(records.length)box.append(picker);
  const queue=el('div',undefined,'queue'),msg=el('p',undefined,'note'),out=el('div',undefined,'actions');
  msg.role='status';
  function refresh(){
    msg.textContent='';out.replaceChildren();queue.replaceChildren();
    files.forEach((f,i)=>{
      const row=el('div');row.append(el('span',(f.webkitRelativePath||f.name)+' · '+bytes(f.size)));
      if(t.id==='pdf'&&i>0)row.append(action('Move up',()=>{[files[i-1],files[i]]=[files[i],files[i-1]];refresh();}));
      row.append(action('Remove',()=>{files.splice(i,1);refresh();}));queue.append(row);
    });
    run.disabled=!files.length;
  }
  function add(input){if(single)files.length=0;files.push(...input.files);input.value='';refresh();}
  input.onchange=()=>add(input);
  picker.onchange=()=>{const r=records.find(r=>r.id===picker.value);if(r){if(single)files.length=0;files.push(r.file);picker.value='';refresh();}};
  const run=action(t.id==='pdf'?'Create PDF':t.title,async()=>{
    if(target && !target.reportValidity())return;
    const max=Number(target?.value||0)*1000000;
    busy=true;const controls=[...$('#panel').querySelectorAll('input,button,select')];controls.forEach(c=>c.disabled=true);
    msg.textContent='Processing files…';out.replaceChildren();
    try{
      const original=files.reduce((n,f)=>n+f.size,0);
      const result=await generate(t,files,max,mode?.value);
      msg.textContent=bytes(result.blob.size)+(max?(result.blob.size<=max?' · Fits your limit':' · Still above your limit'):'')+(single?' · Original '+bytes(original):'');
      out.append(action('Download '+result.name,()=>download(result.blob,result.name),'primary'),
        action('Save to classwork',()=>saveForm([new File([result.blob],result.name,{type:result.blob.type})])));
    }catch(err){msg.textContent=err.message||'Could not process these files.';}
    finally{busy=false;controls.forEach(c=>c.disabled=false);}
  },'primary');
  for(const input of [target,mode].filter(Boolean))input.oninput=()=>{out.replaceChildren();msg.textContent='';};
  box.append(queue,run,msg,out);refresh();
}
function search(){
  const box=modal('Search workspace','Find a tool, class, or saved file.'),input=field(box,'Search','search'),results=el('div',undefined,'results');
  function update(){
    results.replaceChildren();const q=input.value.trim().toLowerCase();
    for(const t of tools)if((t.title+t.desc).toLowerCase().includes(q))results.append(action(t.title,()=>toolForm(t)));
    for(const r of records)if((r.course+' '+r.file.name).toLowerCase().includes(q))results.append(action(r.course+' / '+r.file.name,()=>chooseTool(r)));
    if(!results.childElementCount)results.append(el('p','No matches.'));
  }
  box.append(results);
  input.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('button')?.focus();}
    if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click();}
  });
  input.oninput=update;update();input.focus();
}
for(const t of tools){
  const shortcut = action(t.title,()=>toolForm(t));
  shortcut.prepend(icon(t.icon), ' ');
  $('#toolnav').append(shortcut);
  const card=action('',()=>toolForm(t),'card');card.append(iconTile(t.icon),el('h3',t.title),el('p',t.desc));$('#cards').append(card);
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page));
$('#allwork').onclick=()=>page==='home'?navigate('library'):saveForm();
$('#search').onclick=search; $('#savework').onclick=()=>saveForm();
$('#panel').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
document.addEventListener('keydown',e=>{if(!busy&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search();}});
navigate('home');loadEntries().catch(()=>$('#status').textContent='Browser storage is unavailable. File tools still work.');

$('#libraryquery').oninput=renderLibrary;
const hero=$('.hero');
hero.addEventListener('dragover',event=>{
  if(event.dataTransfer.types.includes('Files')){event.preventDefault();hero.classList.add('dropping');}
});
hero.addEventListener('dragleave',event=>{
  if(!hero.contains(event.relatedTarget))hero.classList.remove('dropping');
});
hero.addEventListener('drop',event=>{
  event.preventDefault();hero.classList.remove('dropping');
  if(event.dataTransfer.files.length)saveForm(event.dataTransfer.files);
});
$('kbd').textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';

// CS50 attribution: Codex assisted with the landing page's direct tool links.
const requestedTool = tools.find(tool => tool.id === new URLSearchParams(location.search).get('tool'));
if (requestedTool) toolForm(requestedTool);
