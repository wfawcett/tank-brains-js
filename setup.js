// Setup garage: pick 2–5 tanks, give each a brain (built-in / AI-generated /
// recently used / your own), then hit BATTLE!
import { TEAMS } from './sim.js';
import { BRAIN_LIB, loadCustoms, saveCustoms, loadRecent, removeRecent, compileCustom, BRAIN_TEMPLATE } from './brains.js';
import { createCodeEditor, highlightCode } from './edkit.js';

const MAX_TANKS = 5, MIN_TANKS = 2;
const DEF_BRAINS = ['b:seek', 'b:camper', 'b:dodger', 'b:rusher'];

let roster = [
  { name: 'Red',  team: 0, brainKey: 'b:seek'   },
  { name: 'Blue', team: 1, brainKey: 'b:camper' },
];
let seed = 12345;
let hooks = {};                       // { onBattle, onPreview, onSeed, getSeed }
let overlayEl, rosterEl, addBtn, battleBtn, seedIn;

export function getRoster(){ return roster; }

const CSS = `
#setup{position:absolute;inset:0;z-index:8;display:flex;align-items:center;justify-content:center;background:#0007}
#setup .panel{width:660px;max-width:94vw;max-height:92vh;overflow:auto;background:#14181fee;border:1px solid #4a515a;border-radius:14px;padding:20px 24px;color:#e8e2d2}
#setup h1{margin:0;font-size:23px;letter-spacing:1px}
#setup .sub{color:#9aa4ae;font-size:13px;margin:4px 0 14px}
.trow{display:flex;gap:7px;align-items:center;margin-bottom:7px}
.trow .dot{width:14px;height:14px;border-radius:50%;flex:none}
.trow input.name{flex:1;min-width:60px;background:#0e1116;border:1px solid #3a4149;color:#eee;border-radius:6px;padding:6px 8px;font-size:13px}
.trow select{flex:1.7;min-width:110px;background:#0e1116;border:1px solid #3a4149;color:#eee;border-radius:6px;padding:5px;font-size:12px}
.trow button{background:#1d232b;color:#e8e2d2;border:1px solid #555;border-radius:6px;padding:5px 9px;cursor:pointer;font-size:13px}
.trow button:hover{background:#333}
.trow button.on{background:#7a5c1e;border-color:#d8a818}
.trow button:disabled{opacity:.35;cursor:default}
#setup .actions{display:flex;gap:8px;align-items:center;margin:12px 0 14px}
#setup .actions button{background:#1d232b;color:#e8e2d2;border:1px solid #555;border-radius:6px;padding:7px 11px;cursor:pointer;font-size:13px}
#setup .actions button:hover{background:#333}
#setup .spacer{flex:1}
#setup .seedlab{color:#9aa4ae;font-size:12px;display:flex;align-items:center;gap:5px}
#setup .seedlab input{width:90px;background:#0e1116;border:1px solid #3a4149;color:#eee;border-radius:6px;padding:5px 7px;font-size:12px}
#grBattle{display:block;width:100%;background:linear-gradient(#a8801e,#7a5c1e);color:#fff;border:none;border-radius:10px;padding:13px;font-size:19px;font-weight:700;cursor:pointer;letter-spacing:2px}
#grBattle:hover{filter:brightness(1.15)}
#editor{position:absolute;inset:0;z-index:9;display:none;align-items:center;justify-content:center;background:#000a}
#editor.show{display:flex}
#editor .box{width:min(880px,94vw);height:88vh;display:flex;flex-direction:column;background:#14181f;border:1px solid #4a515a;border-radius:12px;padding:16px 18px;color:#e8e2d2}
#editor h2{margin:0 0 8px;font-size:16px}
#editor .row{display:flex;gap:8px;align-items:center;margin-bottom:8px}
#editor .spacer{flex:1}
#editor input.name{flex:1;background:#0e1116;border:1px solid #3a4149;color:#eee;border-radius:6px;padding:6px 8px;font-size:13px}
#editor button{background:#1d232b;color:#e8e2d2;border:1px solid #555;border-radius:6px;padding:7px 12px;cursor:pointer;font-size:13px}
#editor button:hover{background:#333}
#edErr{color:#e88;margin:0 0 8px;font-size:12px;white-space:pre-wrap}
#mgr{position:absolute;inset:0;z-index:9;display:none;align-items:center;justify-content:center;background:#000a}
#mgr.show{display:flex}
#mgr .box{width:min(600px,94vw);max-height:88vh;display:flex;flex-direction:column;background:#14181f;border:1px solid #4a515a;border-radius:12px;padding:16px 18px;color:#e8e2d2}
#mgr h2{margin:0 0 4px;font-size:16px}
#mgr .sub2{color:#9aa4ae;font-size:12px;margin-bottom:10px}
#mgrList{overflow:auto;min-height:0}
#mgr h3{margin:12px 0 5px;font-size:11px;color:#9aa4ae;text-transform:uppercase;letter-spacing:1px}
#mgr h3:first-child{margin-top:0}
.mrow{display:flex;gap:8px;align-items:center;background:#0e1116;border:1px solid #2a313a;border-radius:7px;padding:7px 10px;margin-bottom:6px}
.mrow .nm{font-size:13px;flex:none}
.mrow .desc{color:#78848f;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.mrow .spacer{flex:1}
.mrow .badge{background:#2a313a;color:#9aa4ae;border-radius:4px;padding:1px 6px;font-size:10.5px;flex:none}
.mrow button{background:#1d232b;color:#e8e2d2;border:1px solid #555;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:12px;flex:none}
.mrow button:hover{background:#333}
.mrow button.danger.arm{background:#5c1e1e;border-color:#d85050}
#mgr .row{display:flex;gap:8px;align-items:center;margin-top:12px}
#mgr .row .spacer{flex:1}
#mgr .row button{background:#1d232b;color:#e8e2d2;border:1px solid #555;border-radius:6px;padding:7px 12px;cursor:pointer;font-size:13px}
#mgr .row button:hover{background:#333}
#viewer{position:absolute;inset:0;z-index:10;display:none;align-items:center;justify-content:center;background:#000a}
#viewer.show{display:flex}
#viewer .box{width:min(880px,94vw);height:88vh;display:flex;flex-direction:column;background:#14181f;border:1px solid #4a515a;border-radius:12px;padding:16px 18px;color:#e8e2d2}
#viewer h2{margin:0 0 4px;font-size:16px}
#viewer .sub2{color:#9aa4ae;font-size:12px;margin-bottom:10px}
#viewer pre{flex:1;min-height:0;overflow:auto;background:#0e1116;border:1px solid #3a4149;border-radius:8px;padding:12px 14px;margin:0 0 10px;font:13px/20px ui-monospace,Consolas,"Cascadia Code",Menlo,monospace;color:#cfe3cf;white-space:pre;tab-size:2}
#viewer .row{display:flex;gap:8px;align-items:center}
#viewer .row .spacer{flex:1}
#viewer button{background:#1d232b;color:#e8e2d2;border:1px solid #555;border-radius:6px;padding:7px 12px;cursor:pointer;font-size:13px}
#viewer button:hover{background:#333}
`;
export function initGarage(h){
  hooks = h;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  overlayEl = document.createElement('div');
  overlayEl.id = 'setup';
  overlayEl.innerHTML = `<div class="panel">
    <h1>⚔ TANK BATTLE 3D</h1>
    <div class="sub">Assemble up to ${MAX_TANKS} tanks, give each one a brain, then battle!</div>
    <div id="grRoster"></div>
    <div class="actions">
      <button id="grAdd">+ Add tank</button>
      <button id="grNewBrain">🧠 Create a brain…</button>
      <button id="grManage" title="Edit, duplicate or delete your brains">🗂 Manage brains…</button>
      <span class="spacer"></span>
      <label class="seedlab">Seed <input id="grSeed" type="number" min="1"></label>
      <button id="grDice" title="Random seed">🎲</button>
    </div>
    <button id="grBattle">⚔ BATTLE!</button>
  </div>`;
  document.body.appendChild(overlayEl);
  rosterEl = overlayEl.querySelector('#grRoster');
  addBtn = overlayEl.querySelector('#grAdd');
  battleBtn = overlayEl.querySelector('#grBattle');
  seedIn = overlayEl.querySelector('#grSeed');

  addBtn.onclick = addTank;
  battleBtn.onclick = () => { if (roster.length >= MIN_TANKS) hooks.onBattle && hooks.onBattle(); };
  seedIn.value = seed;
  seedIn.onchange = () => {
    seed = Math.max(1, Math.floor(+seedIn.value) || 1);
    seedIn.value = seed;
    hooks.onSeed && hooks.onSeed(seed);
  };
  overlayEl.querySelector('#grDice').onclick = () => {
    seed = Math.floor(Math.random() * 1e9);
    seedIn.value = seed;
    hooks.onSeed && hooks.onSeed(seed);
  };
  overlayEl.querySelector('#grNewBrain').onclick = () => openEditor(null);
  overlayEl.querySelector('#grManage').onclick = () => { renderManager(); mgrEl.classList.add('show'); };

  buildEditor();
  buildManager();
  buildViewer();
  renderRoster();
}

export function garageShow(show){
  overlayEl.style.display = show ? 'flex' : 'none';
  if (show){
    seedIn.value = hooks.getSeed ? hooks.getSeed() : seed;
    renderRoster();          // refresh selects (recently-used list may have changed)
  }
}

function addTank(){
  if (roster.length >= MAX_TANKS) return;
  const used = new Set(roster.map(r => r.team));
  let team = 0;
  while (used.has(team) && team < TEAMS.length - 1) team++;
  roster.push({
    name: TEAMS[team].name, team,
    brainKey: DEF_BRAINS[roster.length % DEF_BRAINS.length],
  });
  renderRoster();
  hooks.onPreview && hooks.onPreview();
}

function renderRoster(){
  rosterEl.innerHTML = '';
  roster.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = 'trow';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = TEAMS[r.team].css;
    const name = document.createElement('input');
    name.className = 'name'; name.value = r.name; name.maxLength = 12; name.title = 'Tank name';
    name.oninput = () => { r.name = name.value; };
    const sel = document.createElement('select');
    sel.title = 'Brain';
    fillBrainSelect(sel, r.brainKey);
    sel.onchange = () => { r.brainKey = sel.value; };
    const rm = document.createElement('button');
    rm.className = 'rm'; rm.textContent = '✕';
    rm.title = roster.length <= MIN_TANKS ? 'Need at least 2 tanks' : 'Remove tank';
    rm.disabled = roster.length <= MIN_TANKS;
    rm.onclick = () => {
      roster.splice(i, 1);
      renderRoster();
      hooks.onPreview && hooks.onPreview();
    };
    row.append(dot, name, sel, rm);
    rosterEl.appendChild(row);
  });
  addBtn.disabled = roster.length >= MAX_TANKS;
}
function fillBrainSelect(sel, current){
  const customs = loadCustoms();
  const recent = loadRecent();
  const groups = { 'Recently used': [], 'Built-in': [], 'AI-generated': [], 'My brains': [] };
  const add = (g, key, label, title) => {
    const o = document.createElement('option');
    o.value = key; o.textContent = label;
    if (title) o.title = title;
    groups[g].push(o);
  };
  for (const b of BRAIN_LIB)
    add(b.tag, b.key, b.name, b.desc || '');
  for (const k of recent){
    const lib = BRAIN_LIB.find(b => b.key === k);
    if (lib) add('Recently used', k, lib.name, lib.desc || '');
    else if (customs[k]) add('Recently used', k, customs[k].name + ' (mine)', 'your custom brain');
  }
  for (const [k, c] of Object.entries(customs))
    add('My brains', k, c.name, 'your custom brain');
  sel.innerHTML = '';
  for (const [g, opts] of Object.entries(groups)){
    if (!opts.length) continue;
    const og = document.createElement('optgroup');
    og.label = g;
    opts.forEach(o => og.appendChild(o));
    sel.appendChild(og);
  }
  sel.value = current;
  if (sel.value !== current && sel.options.length) sel.value = sel.options[0].value;
}

// ---- custom brain editor (create or edit) ----
let editorEl, ed, edName, edErr, edTitle, edEditId = null;
function buildEditor(){
  editorEl = document.createElement('div');
  editorEl.id = 'editor';
  editorEl.innerHTML = `<div class="box">
    <h2 id="edTitle">🧠 Create a brain</h2>
    <div class="row">
      <input class="name" id="edName" value="My Brain" maxlength="18" title="Brain name">
      <span class="spacer"></span>
      <button id="edTemplate">Reset to template</button>
    </div>
    <div id="edSlot"></div>
    <pre id="edErr"></pre>
    <div class="row">
      <button id="edSave">💾 Save brain</button>
      <span class="spacer"></span>
      <button id="edClose">Cancel</button>
    </div>
  </div>`;
  document.body.appendChild(editorEl);
  ed = createCodeEditor();
  editorEl.querySelector('#edSlot').replaceWith(ed.root);
  edName = editorEl.querySelector('#edName');
  edErr = editorEl.querySelector('#edErr');
  edTitle = editorEl.querySelector('#edTitle');
  editorEl.querySelector('#edTemplate').onclick = () => { ed.setCode(BRAIN_TEMPLATE); edErr.textContent = ''; };
  editorEl.querySelector('#edClose').onclick = () => editorEl.classList.remove('show');
  editorEl.querySelector('#edSave').onclick = () => {
    try {
      compileCustom(ed.getCode());                       // validate before saving
      const customs = loadCustoms();
      // editing an existing brain keeps its id (so tanks using it stay linked);
      // a deleted-in-the-meantime id falls back to creating a new brain
      const id = edEditId && customs[edEditId] ? edEditId : 'c' + Date.now().toString(36);
      customs[id] = { name: edName.value.trim() || 'My Brain', code: ed.getCode() };
      saveCustoms(customs);
      edErr.textContent = '';
      editorEl.classList.remove('show');
      renderRoster();                                    // appear in every tank's select
      if (mgrEl.classList.contains('show')) renderManager();
    } catch (e){
      edErr.textContent = 'Error: ' + e.message;
    }
  };
}
// existing: null to create, or { key, name } of a saved custom brain to edit
function openEditor(existing){
  edErr.textContent = '';
  edEditId = existing ? existing.key : null;
  edTitle.textContent = existing ? '✏ Edit brain' : '🧠 Create a brain';
  edName.value = existing ? existing.name : 'My Brain';
  if (existing){
    const c = loadCustoms()[existing.key];
    ed.setCode(c ? c.code : BRAIN_TEMPLATE);
  } else if (!ed.getCode()){
    ed.setCode(BRAIN_TEMPLATE);
  }
  editorEl.classList.add('show');
}

// ---- brain manager: browse the library, edit / duplicate / delete custom brains ----
let mgrEl;
function buildManager(){
  mgrEl = document.createElement('div');
  mgrEl.id = 'mgr';
  mgrEl.innerHTML = `<div class="box">
    <h2>🗂 Brain library</h2>
    <div class="sub2">Edit, duplicate or delete your own brains. Built-in and AI-generated brains are fixed.</div>
    <div id="mgrList"></div>
    <div class="row">
      <button id="mgrNew">🧠 New brain…</button>
      <span class="spacer"></span>
      <button id="mgrClose">Close</button>
    </div>
  </div>`;
  document.body.appendChild(mgrEl);
  mgrEl.querySelector('#mgrNew').onclick = () => { mgrEl.classList.remove('show'); openEditor(null); };
  mgrEl.querySelector('#mgrClose').onclick = () => mgrEl.classList.remove('show');
}
function renderManager(){
  const list = mgrEl.querySelector('#mgrList');
  list.innerHTML = '';
  const customs = loadCustoms();
  const recent = new Set(loadRecent());
  const groups = { 'Built-in': [], 'AI-generated': [], 'My brains': [] };
  for (const b of BRAIN_LIB)
    groups[b.tag].push({ key: b.key, name: b.name, desc: b.desc || '' });
  for (const [k, c] of Object.entries(customs))
    groups['My brains'].push({ key: k, name: c.name, desc: 'your custom brain', custom: true });
  for (const [g, items] of Object.entries(groups)){
    if (!items.length) continue;
    const h = document.createElement('h3');
    h.textContent = g;
    list.appendChild(h);
    for (const it of items) list.appendChild(mgrRow(it, recent));
  }
}
function mgrRow(it, recent){
  const row = document.createElement('div');
  row.className = 'mrow';
  const nm = document.createElement('span');
  nm.className = 'nm'; nm.textContent = it.name; nm.title = it.desc || '';
  row.appendChild(nm);
  if (recent.has(it.key)){
    const b = document.createElement('span');
    b.className = 'badge'; b.textContent = 'recent';
    row.appendChild(b);
  }
  if (it.desc){
    const d = document.createElement('span');
    d.className = 'desc'; d.textContent = it.desc;
    row.appendChild(d);
  }
  const sp = document.createElement('span');
  sp.className = 'spacer';
  row.appendChild(sp);
  const view = document.createElement('button');
  view.textContent = '👁 View'; view.title = 'See the code this brain runs';
  view.onclick = () => viewBrain(it);
  row.appendChild(view);
  if (!it.custom) return row;
  const edit = document.createElement('button');
  edit.textContent = '✏ Edit'; edit.title = 'Edit code and name';
  edit.onclick = () => { mgrEl.classList.remove('show'); openEditor(it); };
  const dup = document.createElement('button');
  dup.textContent = '⧉ Duplicate'; dup.title = 'Make a copy you can edit';
  dup.onclick = () => duplicateBrain(it);
  const del = document.createElement('button');
  del.textContent = '🗑 Delete'; del.className = 'danger'; del.title = 'Delete this brain';
  let armed = false, timer = 0;
  del.onclick = () => {
    if (!armed){                                    // two-step confirm, no native dialog
      armed = true;
      del.textContent = 'Sure?';
      del.classList.add('arm');
      timer = setTimeout(() => { armed = false; del.textContent = '🗑 Delete'; del.classList.remove('arm'); }, 2500);
      return;
    }
    clearTimeout(timer);
    deleteBrain(it.key);
  };
  row.append(edit, dup, del);
  return row;
}
function duplicateBrain(it){
  const customs = loadCustoms();
  const src = customs[it.key];
  if (!src) return;
  const id = 'c' + Date.now().toString(36);
  customs[id] = { name: (src.name + ' copy').slice(0, 18), code: src.code };
  saveCustoms(customs);
  renderManager();
  renderRoster();
}
function deleteBrain(key){
  const customs = loadCustoms();
  delete customs[key];
  saveCustoms(customs);
  removeRecent(key);
  for (const r of roster)                          // tanks using it fall back to the default
    if (r.brainKey === key) r.brainKey = 'b:seek';
  renderManager();
  renderRoster();
}

// ---- read-only code viewer: every brain, library or custom, is real code ----
let viewerEl, vwTitle, vwSub, vwCode;
function buildViewer(){
  viewerEl = document.createElement('div');
  viewerEl.id = 'viewer';
  viewerEl.innerHTML = `<div class="box">
    <h2 id="vwTitle"></h2>
    <div class="sub2" id="vwSub"></div>
    <pre><code id="vwCode"></code></pre>
    <div class="row">
      <span class="spacer"></span>
      <button id="vwClose">Close</button>
    </div>
  </div>`;
  document.body.appendChild(viewerEl);
  vwTitle = viewerEl.querySelector('#vwTitle');
  vwSub = viewerEl.querySelector('#vwSub');
  vwCode = viewerEl.querySelector('#vwCode');
  viewerEl.querySelector('#vwClose').onclick = () => viewerEl.classList.remove('show');
}
function viewBrain(it){
  let sub;
  if (it.custom){
    const c = loadCustoms()[it.key];
    openViewer(it.name, 'Your code, exactly as saved.', c ? c.code : '');
    return;
  }
  const lib = BRAIN_LIB.find(b => b.key === it.key);
  const code = lib && lib.factory ? lib.factory.toString() : '// source unavailable';
  sub = (it.desc ? it.desc + '. ' : '') +
        'The actual JavaScript that runs, straight from brains.js — s = sensors, c = command, u = utils.';
  openViewer(it.name, sub, code);
}
function openViewer(name, sub, code){
  vwTitle.textContent = '👁 ' + name;
  vwSub.textContent = sub;
  vwCode.innerHTML = highlightCode(code);
  viewerEl.scrollTop = 0;
  viewerEl.querySelector('pre').scrollTop = 0;
  viewerEl.classList.add('show');
}
