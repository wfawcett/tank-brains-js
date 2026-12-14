// edkit — the custom-brain code editor: tall editor with line numbers,
// dependency-free JS syntax highlighting (overlay technique: transparent
// textarea on top of a highlighted <code> layer) and contextual autocomplete
// for the brain API (sensors / command / utils) plus JS keywords.
//
// Used by setup.js: createCodeEditor() -> { root, ta, setCode, getCode }

const FONT = '13px/20px ui-monospace, Consolas, "Cascadia Code", Menlo, monospace';
const LINE_H = 20, PAD_T = 10, PAD_L = 12;

const CSS = `
#edWrap{position:relative;flex:1 1 auto;min-height:0;display:flex;background:#0e1116;border:1px solid #3a4149;border-radius:8px;overflow:hidden}
#edGut{flex:none;width:42px;overflow:hidden;background:#0b0e13;border-right:1px solid #232a33;color:#4a5560;font:${FONT};text-align:right;user-select:none}
#edGutIn{padding:${PAD_T}px 7px ${PAD_T}px 0;white-space:pre;will-change:transform}
#edCod{position:relative;flex:1 1 auto;min-width:0}
#edHl{position:absolute;inset:0;margin:0;overflow:hidden;pointer-events:none}
#edHlIn{display:inline-block;min-width:100%;padding:${PAD_T}px ${PAD_L}px;font:${FONT};color:#cfe3cf;white-space:pre;tab-size:2;will-change:transform}
#edTa{position:absolute;inset:0;width:100%;height:100%;background:transparent;color:transparent;caret-color:#f0ead8;border:none;outline:none;resize:none;padding:${PAD_T}px ${PAD_L}px;font:${FONT};white-space:pre;tab-size:2;overflow:auto}
#edTa::selection{background:#2b4d71}
.edtk-c{color:#7d9a72;font-style:italic}
.edtk-s{color:#ce9178}
.edtk-n{color:#b5cea8}
.edtk-k{color:#569cd6}
.edtk-g{color:#4ec9b0}
.edtk-f{color:#dcdcaa}
#edAc{position:absolute;z-index:20;display:none;min-width:230px;max-width:340px;max-height:236px;overflow:auto;background:#171c24f8;border:1px solid #4a515a;border-radius:7px;box-shadow:0 8px 22px #000a;font:12px/1.4 ui-monospace,Consolas,monospace;color:#e8e2d2}
#edAc .it{display:flex;gap:8px;align-items:baseline;padding:4px 9px;cursor:pointer;white-space:nowrap}
#edAc .it .nm{color:#e8e2d2}
#edAc .it .kd{color:#78848f;font-size:10.5px;margin-left:auto;padding-left:10px}
#edAc .it.sel{background:#2b4d71}
#edAc .it.sel .nm{color:#fff}
`;
let cssDone = false;
function injectCss(){
  if (cssDone) return;
  cssDone = true;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
}
// ---- suggestion data (mirrors BRAIN_TEMPLATE's documented API) ----
const K = (name, kind, doc) => ({ name, kind, doc });
const SUGGESTIONS = [
  // sensors (s.*)
  K('t', 'sensor', 'match time, seconds'), K('dt', 'sensor', 'seconds since last tick'),
  K('health', 'sensor', 'hull HP 0-100'), K('energy', 'sensor', 'energy 0-100'),
  K('speed', 'sensor', 'current speed'), K('x', 'sensor', 'position x'), K('z', 'sensor', 'position z'),
  K('heading', 'sensor', 'hull heading, radians'), K('turretHeading', 'sensor', 'turret heading, radians'),
  K('radarHeading', 'sensor', 'flashlight direction, radians'),
  K('arena', 'sensor', '{width, height}'), K('self', 'sensor', '{id, name, color}'),
  K('radar', 'sensor', 'lit enemies, nearest first'), K('near', 'sensor', 'obstacles within ~220px'),
  // command (c.*)
  K('speed', 'command', '-1..1, negative reverses'), K('heading', 'command', 'target hull heading, radians'),
  K('turretHeading', 'command', 'target turret heading, radians'),
  K('radarHeading', 'command', 'target flashlight heading, radians'),
  K('fire', 'command', '0..1 firing power'), K('intent', 'command', 'status string for the HUD'),
  // utils (u.*)
  K('diff', 'util', 'u.diff(a,b) shortest signed angle'), K('clamp', 'util', 'u.clamp(v,a,b)'),
  K('dist', 'util', 'u.dist(ax,az,bx,bz)'), K('normAngle', 'util', 'u.normAngle(a) to -PI..PI'),
  K('TAU', 'util', 'u.TAU full circle'),
  // radar item fields (t.* when t = s.radar[0])
  K('id', 'radar', 'tank id'), K('name', 'radar', 'tank name'),
  K('distance', 'radar', 'range to target'), K('bearing', 'near', 'angle to obstacle'),
  K('r', 'near', 'obstacle radius'),
  // arena / self fields
  K('width', 'field', 'arena width'), K('height', 'field', 'arena height'),
  K('color', 'field', 'team color'),
  // api handles
  K('s', 'api', 'sensors'), K('c', 'api', 'command object'), K('u', 'api', 'utils'),
  K('brain', 'api', 'the object you define'),
  // JS built-ins
  K('Math', 'global', ''), K('console', 'global', ''), K('Object', 'global', ''),
  K('Array', 'global', ''), K('JSON', 'global', ''), K('String', 'global', ''),
  K('Number', 'global', ''), K('Boolean', 'global', ''), K('Date', 'global', ''),
  K('isNaN', 'global', ''), K('parseInt', 'global', ''), K('parseFloat', 'global', ''),
  K('Math.abs', 'math', ''), K('Math.atan2', 'math', 'atan2(y, x) — heading from dx,dz'),
  K('Math.min', 'math', ''), K('Math.max', 'math', ''), K('Math.floor', 'math', ''),
  K('Math.ceil', 'math', ''), K('Math.round', 'math', ''), K('Math.sqrt', 'math', ''),
  K('Math.hypot', 'math', 'distance helper'), K('Math.sin', 'math', ''), K('Math.cos', 'math', ''),
  K('Math.random', 'math', ''), K('Math.PI', 'math', ''),
  // keywords
  K('const', 'kw', ''), K('let', 'kw', ''), K('var', 'kw', ''), K('function', 'kw', ''),
  K('return', 'kw', ''), K('if', 'kw', ''), K('else', 'kw', ''), K('for', 'kw', ''),
  K('while', 'kw', ''), K('of', 'kw', ''), K('in', 'kw', ''), K('new', 'kw', ''),
  K('class', 'kw', ''), K('this', 'kw', ''), K('true', 'kw', ''), K('false', 'kw', ''),
  K('null', 'kw', ''), K('undefined', 'kw', ''), K('break', 'kw', ''), K('continue', 'kw', ''),
  K('switch', 'kw', ''), K('case', 'kw', ''), K('default', 'kw', ''), K('try', 'kw', ''),
  K('catch', 'kw', ''), K('throw', 'kw', ''), K('typeof', 'kw', ''), K('instanceof', 'kw', ''),
];

// dot-context maps: typing "s." / "c." / "u." / "Math." filters to these
const CTX = {
  s: ['sensor'], c: ['command'], u: ['util'],
  Math: ['math'], t: ['radar', 'near'], r: ['near'], o: ['near'],
  arena: ['field'], self: ['field'],
};

// ---- syntax highlighter (small JS tokenizer, regex driven) ----
const HL_RX = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b(0x[\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b|\b(const|let|var|function|return|if|else|for|while|of|in|new|class|extends|super|this|true|false|null|undefined|break|continue|switch|case|default|try|catch|finally|throw|typeof|instanceof|delete|void|do|async|await|yield|static)\b|\b(Math|Object|Array|JSON|console|String|Number|Boolean|Date|Map|Set|brain|isNaN|parseInt|parseFloat)\b|([A-Za-z_$][\w$]*)(?=\s*\()/g;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function highlightCode(src){
  let out = '', last = 0, m;
  HL_RX.lastIndex = 0;
  while ((m = HL_RX.exec(src))){
    out += esc(src.slice(last, m.index));
    last = HL_RX.lastIndex;
    if (m[1]) out += `<span class="edtk-c">${esc(m[1])}</span>`;
    else if (m[2]) out += `<span class="edtk-s">${esc(m[2])}</span>`;
    else if (m[3]) out += `<span class="edtk-n">${esc(m[3])}</span>`;
    else if (m[4]) out += `<span class="edtk-k">${esc(m[4])}</span>`;
    else if (m[5]) out += `<span class="edtk-g">${esc(m[5])}</span>`;
    else out += `<span class="edtk-f">${esc(m[6])}</span>`;
  }
  out += esc(src.slice(last));
  return src.endsWith('\n') ? out + ' ' : out;   // keep trailing newline visible
}
// ---- editor widget ----
let charW = 6.5;
function measureChar(){
  const sp = document.createElement('span');
  sp.style.cssText = `position:absolute;visibility:hidden;font:${FONT};white-space:pre`;
  sp.textContent = '0000000000';
  document.body.appendChild(sp);
  charW = sp.getBoundingClientRect().width / 10 || 6.5;
  sp.remove();
}

export function createCodeEditor(){
  injectCss();
  measureChar();
  const root = document.createElement('div');
  root.id = 'edWrap';
  root.innerHTML = `
    <div id="edGut"><div id="edGutIn"></div></div>
    <div id="edCod">
      <pre id="edHl"><code id="edHlIn"></code></pre>
      <textarea id="edTa" wrap="off" spellcheck="false" autocomplete="off"></textarea>
      <div id="edAc"></div>
    </div>`;
  const gutIn = root.querySelector('#edGutIn');
  const cod = root.querySelector('#edCod');
  const hlIn = root.querySelector('#edHlIn');
  const ta = root.querySelector('#edTa');
  const ac = root.querySelector('#edAc');

  let acState = null;            // { start, partial, kinds, items, sel }
  let nLines = 0;

  function refresh(){
    const v = ta.value;
    hlIn.innerHTML = highlightCode(v);
    const n = v.split('\n').length;
    if (n !== nLines){
      nLines = n;
      let g = '';
      for (let i = 1; i <= n; i++) g += i + '\n';
      gutIn.textContent = g;
    }
    sync();
  }
  function sync(){
    const t = `translate(${-ta.scrollLeft}px, ${-ta.scrollTop}px)`;
    hlIn.style.transform = t;
    gutIn.style.transform = `translateY(${-ta.scrollTop}px)`;
  }
  ta.addEventListener('scroll', () => { sync(); if (acState) placeAc(); });
  // ---- autocomplete ----
  function ctxOf(before){
    const dot = before.match(/([A-Za-z_$][\w$]*)\s*\.\s*([A-Za-z0-9_$]*)$/);
    if (dot){
      const kinds = CTX[dot[1]];
      if (!kinds) return null;
      return { start: before.length - dot[2].length, partial: dot[2], kinds };
    }
    const w = before.match(/[A-Za-z0-9_$]+$/);
    if (!w) return null;
    return { start: before.length - w[0].length, partial: w[0], kinds: null };
  }
  function rank(st){
    const p = st.partial.toLowerCase();
    const pool = st.kinds ? SUGGESTIONS.filter(s => st.kinds.includes(s.kind)) : SUGGESTIONS;
    const starts = [], has = [];
    for (const s of pool){
      const n = s.name.toLowerCase();
      if (n.startsWith(p)) starts.push(s);
      else if (p && n.includes(p)) has.push(s);
    }
    const by = (a, b) => a.name.localeCompare(b.name);
    return starts.sort(by).concat(has.sort(by)).slice(0, 9);
  }
  function updateAc(){
    const caret = ta.selectionStart;
    if (caret !== ta.selectionEnd) return closeAc();
    const st = ctxOf(ta.value.slice(0, caret));
    if (!st) return closeAc();
    const items = rank(st);
    if (!items.length) return closeAc();
    acState = Object.assign(st, { items, sel: 0 });
    renderAc();
    placeAc();
  }
  function renderAc(){
    ac.innerHTML = '';
    acState.items.forEach((s, i) => {
      const d = document.createElement('div');
      d.className = 'it' + (i === acState.sel ? ' sel' : '');
      if (s.doc) d.title = s.doc;
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = s.name;
      const kd = document.createElement('span'); kd.className = 'kd'; kd.textContent = s.kind;
      d.append(nm, kd);
      d.addEventListener('mousedown', e => { e.preventDefault(); acState.sel = i; acceptAc(); });
      ac.appendChild(d);
    });
  }
  function placeAc(){
    const before = ta.value.slice(0, ta.selectionStart);
    const lines = before.split('\n');
    const line = lines.length - 1, col = lines[lines.length - 1].length;
    const cw = cod.clientWidth, ch = cod.clientHeight;
    ac.style.display = 'block';
    const aw = ac.offsetWidth, ah = ac.offsetHeight;
    let left = PAD_L + col * charW - ta.scrollLeft;
    let top = PAD_T + (line + 1) * LINE_H - ta.scrollTop;
    if (left + aw > cw - 4) left = cw - aw - 4;
    if (left < 4) left = 4;
    if (top + ah > ch - 4) top = PAD_T + line * LINE_H - ta.scrollTop - ah;   // flip above the caret
    if (top < 4) top = 4;
    ac.style.left = left + 'px';
    ac.style.top = top + 'px';
  }
  function closeAc(){ acState = null; ac.style.display = 'none'; }
  function acceptAc(){
    if (!acState) return;
    const it = acState.items[acState.sel];
    const caret = ta.selectionStart;
    ta.value = ta.value.slice(0, acState.start) + it.name + ta.value.slice(caret);
    const pos = acState.start + it.name.length;
    ta.selectionStart = ta.selectionEnd = pos;
    refresh();
    closeAc();
    ta.focus();
  }

  ta.addEventListener('input', () => { refresh(); updateAc(); });
  ta.addEventListener('click', closeAc);
  ta.addEventListener('blur', closeAc);
  ta.addEventListener('keydown', e => {
    if (acState){
      const n = acState.items.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){
        e.preventDefault();
        acState.sel = (acState.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
        renderAc();
        const s = ac.querySelector('.sel');
        if (s) s.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter'){ e.preventDefault(); acceptAc(); return; }
      if (e.key === 'Escape'){ e.preventDefault(); closeAc(); return; }
    }
    if (e.key === 'Tab'){
      e.preventDefault();
      ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
      refresh();
    }
  });

  return {
    root, ta,
    setCode(v){ ta.value = v; refresh(); closeAc(); },
    getCode(){ return ta.value; },
    refresh,
  };
}