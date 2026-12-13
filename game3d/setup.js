// Setup garage: pick 2–5 tanks, give each a brain (built-in / AI-generated /
// recently used / your own), designate a driver, then hit BATTLE!
import { TEAMS } from './sim.js';
import { BRAIN_LIB, loadCustoms, saveCustoms, loadRecent, compileCustom, BRAIN_TEMPLATE } from './brains.js';

const MAX_TANKS = 5, MIN_TANKS = 2;
const DEF_BRAINS = ['b:seek', 'b:camper', 'b:dodger', 'b:rusher'];

let roster = [
  { name: 'Red',  team: 0, brainKey: 'b:seek',   driver: false },
  { name: 'Blue', team: 1, brainKey: 'b:camper', driver: false },
];
let seed = 12345;
let hooks = {};                       // { onBattle, onPreview, onSeed, getSeed }
let overlayEl, rosterEl, addBtn, battleBtn, seedIn;

export function getRoster(){ return roster; }
export function getDriverIdx(){ return roster.findIndex(r => r.driver); }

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
#editor .box{width:700px;max-width:94vw;max-height:92vh;display:flex;flex-direction:column;background:#14181f;border:1px solid #4a515a;border-radius:12px;padding:16px 18px;color:#e8e2d2}
#editor h2{margin:0 0 8px;font-size:16px}
#editor .row{display:flex;gap:8px;align-items:center;margin-bottom:8px}
#editor .spacer{flex:1}
#editor input.name{flex:1;background:#0e1116;border:1px solid #3a4149;color:#eee;border-radius:6px;padding:6px 8px;font-size:13px}
#editor textarea{min-height:300px;background:#0e1116;color:#cfe3cf;border:1px solid #3a4149;border-radius:8px;padding:10px;font:12px/1.5 ui-monospace,Consolas,monospace;resize:vertical;white-space:pre;overflow:auto}
#editor button{background:#1d232b;color:#e8e2d2;border:1px solid #555;border-radius:6px;padding:7px 12px;cursor:pointer;font-size:13px}
#editor button:hover{background:#333}
#edErr{color:#e88;margin:0 0 8px;font-size:12px;white-space:pre-wrap}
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
  overlayEl.querySelector('#grNewBrain').onclick = openEditor;

  buildEditor();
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
    driver: false,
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
    const drv = document.createElement('button');
    drv.className = r.driver ? 'on' : '';
    drv.textContent = '🎮';
    drv.title = 'Designate as the tank you drive (H in battle)';
    drv.onclick = () => {
      const on = !r.driver;
      roster.forEach(x => x.driver = false);
      r.driver = on;
      renderRoster();
    };
    const rm = document.createElement('button');
    rm.className = 'rm'; rm.textContent = '✕';
    rm.title = roster.length <= MIN_TANKS ? 'Need at least 2 tanks' : 'Remove tank';
    rm.disabled = roster.length <= MIN_TANKS;
    rm.onclick = () => {
      roster.splice(i, 1);
      renderRoster();
      hooks.onPreview && hooks.onPreview();
    };
    row.append(dot, name, sel, drv, rm);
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

// ---- custom brain editor ----
let editorEl, edCode, edName, edErr;
function buildEditor(){
  editorEl = document.createElement('div');
  editorEl.id = 'editor';
  editorEl.innerHTML = `<div class="box">
    <h2>🧠 Create a brain</h2>
    <div class="row">
      <input class="name" id="edName" value="My Brain" maxlength="18" title="Brain name">
      <span class="spacer"></span>
      <button id="edTemplate">Reset to template</button>
    </div>
    <textarea id="edCode" spellcheck="false"></textarea>
    <pre id="edErr"></pre>
    <div class="row">
      <button id="edSave">💾 Save brain</button>
      <span class="spacer"></span>
      <button id="edClose">Cancel</button>
    </div>
  </div>`;
  document.body.appendChild(editorEl);
  edCode = editorEl.querySelector('#edCode');
  edName = editorEl.querySelector('#edName');
  edErr = editorEl.querySelector('#edErr');
  editorEl.querySelector('#edTemplate').onclick = () => { edCode.value = BRAIN_TEMPLATE; edErr.textContent = ''; };
  editorEl.querySelector('#edClose').onclick = () => editorEl.classList.remove('show');
  editorEl.querySelector('#edSave').onclick = () => {
    try {
      compileCustom(edCode.value);                       // validate before saving
      const customs = loadCustoms();
      const id = 'c' + Date.now().toString(36);
      customs[id] = { name: edName.value.trim() || 'My Brain', code: edCode.value };
      saveCustoms(customs);
      edErr.textContent = '';
      editorEl.classList.remove('show');
      renderRoster();                                    // appear in every tank's select
    } catch (e){
      edErr.textContent = 'Error: ' + e.message;
    }
  };
}
function openEditor(){
  edErr.textContent = '';
  if (!edCode.value) edCode.value = BRAIN_TEMPLATE;
  editorEl.classList.add('show');
}
