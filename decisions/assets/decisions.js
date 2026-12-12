/* Decision paths: UI. Data in data.js (window.DecisionData), codec in ../five-modes/assets/codec.js (window.FiveModes),
   Form claims and layouts in 00_Ontology_Core/form_claims.json. */
(function () {
    'use strict';
    const F = window.FiveModes;
    const D = window.DecisionData;
    const $ = id => document.getElementById(id);
    const STORE = 'shdccp-decision-paths-v1';
    const MODE_SLUG = ['signal', 'address', 'meaning', 'memory', 'carrier'];
    const fx = f => '0x' + f.toString(16).toUpperCase();
    let claims = null; // form_claims.json
    let claimsError = null;
    let stopSpin = null;
    const weights = {}; // decision id -> criterion weights

    function h(tag, attrs, ...kids) {
        const e = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k === 'class') e.className = v;
            else if (k === 'text') e.textContent = v;
            else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
            else e.setAttribute(k, v === true ? '' : v);
        }
        for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
        return e;
    }
    const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
    const table = (head, rows, cls) => h('table', { class: 'grid' + (cls ? ' ' + cls : '') },
        h('thead', {}, h('tr', {}, head.map(c => h('th', { scope: 'col' }, c)))),
        h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => (c && c.td) ? h('td', { class: c.cls }, c.td) : h('td', {}, c))))));
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

    // ---- choices (this browser only) ----
    function load() { try { return JSON.parse(localStorage.getItem(STORE)) || { decisions: {}, forms: {} }; } catch { return { decisions: {}, forms: {} }; } }
    function save(c) { try { localStorage.setItem(STORE, JSON.stringify(c)); } catch { /* storage blocked: choice lives until reload */ } }
    let choices = load();

    function logRow(date, text, where) { return `| ${date} | ${text.replace(/\|/g, '/')} | ${where} |`; }
    function decisionEntry(d) {
        const c = choices.decisions[d.id]; if (!c) return null;
        const o = d.options.find(x => x.id === c.option);
        return logRow(c.date, `Chose option ${o.id} (${o.label}) on the decision page${c.option === d.recommended ? ', the recommended option' : ', not the recommended option ' + d.recommended}.${c.note ? ' Reason: ' + c.note : ''}`, `/decisions/#/decisions/${d.id}`);
    }
    function formEntry(slug) {
        const c = choices.forms[slug]; if (!c) return null;
        const v = c.value == null ? 'no scripture Form' : fx(c.value);
        return logRow(c.date, `Chose ${v} for scripture in Mode ${F.MODES[D.FORM_PATHS[slug].mode - 1].roman} ${F.MODES[D.FORM_PATHS[slug].mode - 1].name}.${c.note ? ' Reason: ' + c.note : ''}`, `/decisions/#/forms/${slug}`);
    }

    // ---- claims ----
    const claimsAt = (form, pos) => (claims ? claims.claims : []).filter(c => c.form === form && (pos === undefined || c.position === pos));
    function overlaps(lo) {
        const hi = lo + 3;
        return claims.layouts.map(L => {
            if (L.form[0] === lo && L.form[1] === hi) return { L, agrees: true, hits: [] };
            const hits = L.fields.concat([['its Form', L.form[0], L.form[1]]]).filter(([, a, b]) => !(b < lo || a > hi)).map(([n, a, b]) => `${n} (${a}–${b})`);
            return { L, agrees: false, hits };
        });
    }
    const nibble = (hex, lo) => Number((BigInt('0x' + hex) >> BigInt(lo)) & 0xFn);

    // ---- solids (exact vertex sets; edges = pairs at the minimum distance) ----
    const PHI = (1 + Math.sqrt(5)) / 2;
    function solidVerts(name) {
        const s = [1, -1], out = [];
        if (name === 'tetrahedron') return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
        if (name === 'cube') { for (const a of s) for (const b of s) for (const c of s) out.push([a, b, c]); return out; }
        if (name === 'octahedron') return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
        if (name === 'icosahedron') { for (const a of s) for (const b of s) out.push([0, a, b * PHI], [a, b * PHI, 0], [a * PHI, 0, b]); return out; }
        for (const a of s) for (const b of s) for (const c of s) out.push([a, b, c]);
        for (const a of s) for (const b of s) out.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [a * PHI, 0, b / PHI]);
        return out;
    }
    function solidEdges(v) {
        const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        let min = Infinity;
        for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) min = Math.min(min, d(v[i], v[j]));
        const e = [];
        for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (Math.abs(d(v[i], v[j]) - min) < 1e-9) e.push([i, j]);
        return e;
    }
    function solidView(mode) {
        const v = solidVerts(mode.solid), e = solidEdges(v);
        const r = Math.max(...v.map(p => Math.hypot(...p)));
        const svg = svgEl('svg', { viewBox: '-1.25 -1.25 2.5 2.5', class: 'solid-svg', role: 'img', 'aria-label': `${mode.solid}, ${v.length} vertices and ${e.length} edges` });
        const lines = e.map(() => { const l = svgEl('line', { stroke: mode.color, 'stroke-width': 0.02, 'stroke-linecap': 'round' }); svg.append(l); return l; });
        const dots = v.map(() => { const c = svgEl('circle', { r: 0.035, fill: '#e2e8f0' }); svg.append(c); return c; });
        let ax = 0.5, ay = 0.6, drag = null, raf = 0, alive = true;
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        function draw() {
            const [cx, sx, cy, sy] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay)];
            const p = v.map(([x, y, z]) => { const x1 = x * cy + z * sy, z1 = -x * sy + z * cy; const y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx; return [x1 / r, y1 / r, z2 / r]; });
            e.forEach(([i, j], k) => { const l = lines[k]; l.setAttribute('x1', p[i][0]); l.setAttribute('y1', p[i][1]); l.setAttribute('x2', p[j][0]); l.setAttribute('y2', p[j][1]); l.setAttribute('opacity', 0.45 + 0.275 * (p[i][2] + p[j][2] + 2) / 2); });
            p.forEach((q, k) => { dots[k].setAttribute('cx', q[0]); dots[k].setAttribute('cy', q[1]); });
        }
        function tick() { if (!alive) return; if (!drag && !reduce) { ay += 0.006; ax += 0.002; } draw(); raf = requestAnimationFrame(tick); }
        svg.addEventListener('pointerdown', ev => { drag = [ev.clientX, ev.clientY]; svg.setPointerCapture(ev.pointerId); });
        svg.addEventListener('pointermove', ev => { if (!drag) return; ay += (ev.clientX - drag[0]) * 0.01; ax += (ev.clientY - drag[1]) * 0.01; drag = [ev.clientX, ev.clientY]; draw(); });
        svg.addEventListener('pointerup', () => { drag = null; });
        draw(); raf = requestAnimationFrame(tick);
        return { svg, V: v.length, E: e.length, stop: () => { alive = false; cancelAnimationFrame(raf); } };
    }

    // ---- views ----
    function overview() {
        const blocked = D.DECISIONS.filter(d => d.blocks).map(d => d.id).join(', ');
        const decided = D.DECISIONS.filter(d => d.decided);
        const open = D.DECISIONS.length - decided.length;
        return [
            h('section', { class: 'panel' },
                h('h2', {}, 'Paths'),
                h('p', {}, `${decided.map(d => `${d.id} is decided (${d.options.find(o => o.id === d.decided.option).label}, ${d.decided.date})`).join('; ')}${decided.length ? '. ' : ''}${open} ${open === 1 ? 'decision is' : 'decisions are'} open${blocked ? `; ${blocked} blocks code` : ', and none blocks code'}. Each path below has a folder in the repository with a README and a LOG.`),
                h('div', { class: 'cards' },
                    h('a', { class: 'card', href: '#/forms' }, h('h3', {}, 'The five forms'), h('p', {}, 'One path per Platonic solid: its Form values, who claims each value, its default kernel, and which value scripture should use.')),
                    D.DECISIONS.map(d => h('a', { class: 'card', href: `#/decisions/${d.id}`, 'data-decision': d.id },
                        h('h3', {}, `${d.id} · ${d.title}`),
                        h('p', {}, h('span', { class: d.decided ? 'badge rec' : 'badge open' }, d.status + (d.decided ? ' ' + d.decided.option : '')), d.blocks ? h('span', { class: 'badge block' }, 'blocks code') : null,
                            h('span', { class: 'badge rec' }, 'recommended ' + d.recommended),
                            choices.decisions[d.id] ? h('span', { class: 'badge mine' }, 'your choice ' + choices.decisions[d.id].option) : null),
                        h('p', { class: 'note' }, d.question))),
                    h('a', { class: 'card', href: '#/compare' }, h('h3', {}, 'Compare'), h('p', {}, 'All four decisions side by side, plus weighted scoring of each decision’s options.')),
                    h('a', { class: 'card', href: '#/log' }, h('h3', {}, 'Log'), h('p', {}, 'The dated record from every path, and export of your choices.')))),
        ];
    }

    function formsIndex() {
        return [h('section', { class: 'panel' },
            h('h2', {}, 'The five forms'),
            h('p', {}, 'Each mode owns a range of Form values. Pick a solid to walk its path. Scripture assignments assume D1 option A (Form at bits 60–63).'),
            h('div', { class: 'cards' }, F.MODES.map((m, i) => {
                const p = D.FORM_PATHS[MODE_SLUG[i]];
                const mine = choices.forms[MODE_SLUG[i]];
                return h('a', { class: 'card', href: `#/forms/${MODE_SLUG[i]}`, style: `border-left:4px solid ${m.color}` },
                    h('h3', {}, `${m.roman} ${m.name} · ${m.solid}`),
                    h('p', { class: 'mono' }, `Forms ${fx(m.forms[0])}–${fx(m.forms[1])} · default kernel ${fx(m.defaultForm)}`),
                    h('p', {}, h('span', { class: 'badge rec' }, 'scripture: ' + (p.recommended == null ? 'none' : fx(p.recommended))),
                        mine ? h('span', { class: 'badge mine' }, 'yours: ' + (mine.value == null ? 'none' : fx(mine.value))) : null));
            })))];
    }

    function formPath(slug, valueArg) {
        const p = D.FORM_PATHS[slug]; if (!p) return notFound();
        const m = F.MODES[p.mode - 1], k = F.KERNELS[p.mode];
        const range = []; for (let f = m.forms[0]; f <= m.forms[1]; f++) range.push(f);
        const sel = valueArg !== undefined && range.includes(valueArg) ? valueArg : m.defaultForm;
        const sv = solidView(m); stopSpin = sv.stop;
        const vef = m.vef;
        const dual = F.MODES.find(x => x.solid === m.dual);
        const here = claimsAt(sel, '60-63'), elsewhere = claimsAt(sel).filter(c => c.position !== '60-63');

        // Workbench for the default kernel.
        const inputs = {};
        const out = h('p', { class: 'wordout', 'aria-live': 'polite' });
        const msg = h('p', { 'aria-live': 'polite' });
        function recompute() {
            const vals = {}; for (const [n, inp] of Object.entries(inputs)) vals[n] = Number(inp.value);
            try {
                const w = F.pack(k, vals); out.textContent = '0x' + F.hex(w);
                const why = F.validate(k, vals); msg.className = why ? 'bad' : 'good'; msg.textContent = why || `Valid ${k.name} word; mode(${fx(F.readForm(w))}) = ${F.modeNumber(F.readForm(w))}.`;
            } catch (err) { out.textContent = '—'; msg.className = 'bad'; msg.textContent = err.message; }
        }
        const fields = k.fields.filter(fd => fd.type !== 'multiplexer').map(fd => {
            const [lo, hi] = F.fieldRange(fd);
            const inp = h('input', { type: 'number', min: lo, max: hi, value: 0, 'data-field': fd.name, oninput: recompute });
            inputs[fd.name] = inp;
            return h('label', {}, `${fd.name} (${fd.lo}–${fd.hi}, ${fd.type})`, inp);
        });

        const note = h('textarea', { 'aria-label': 'Reason for this choice (optional)', placeholder: 'Reason (optional)' });
        const mine = choices.forms[slug];
        const choose = value => { choices.forms[slug] = { value, note: note.value.trim(), date: today() }; save(choices); route(); };
        const avoid = D.AVOID[sel];

        const view = [h('section', { class: 'panel', 'data-form-path': slug },
            h('h2', {}, `${m.roman} ${m.name} · the ${m.solid}`),
            h('div', { class: 'two' },
                h('div', {}, sv.svg, h('p', { class: 'note' }, `Drawn from its vertex set: V = ${sv.V}, E = ${sv.E}. Spec: (V, E, F) = (${vef.join(', ')}), V − E + F = ${vef[0] - vef[1] + vef[2]}. Drag to turn.`)),
                h('div', {},
                    h('p', {}, h('strong', {}, m.what), `. Domain ${m.domain}. Dual: ${m.dual}${dual && dual !== m ? ` (Mode ${dual.roman} ${dual.name})` : ' (self-dual)'}.`),
                    h('p', {}, h('strong', {}, 'In scripture: '), p.scripture),
                    h('p', {}, h('strong', {}, 'Recommended scripture Form: '), p.recommended == null ? 'none' : fx(p.recommended), '. ', p.why),
                    h('h3', {}, 'Choose a Form value in this mode'),
                    h('div', { class: 'values', role: 'group', 'aria-label': 'Form values' }, range.map(f => h('button', { type: 'button', 'aria-pressed': String(f === sel), 'data-value': f, onclick: () => { location.hash = `#/forms/${slug}/${f}`; } }, fx(f)))),
                    h('h3', {}, `Who claims ${fx(sel)} at bits 60–63`),
                    claims ? (here.length ? table(['Consumer', 'Meaning'], here.map(c => [c.consumer, c.name]), 'claims-here') : h('p', {}, 'No claims recorded.')) : h('p', { class: 'bad' }, claimsError || 'Loading claims…'),
                    avoid ? h('p', { class: 'warn' }, `Avoid ${fx(sel)} for scripture: ${avoid}`) : null,
                    elsewhere.length ? h('details', {}, h('summary', {}, `Claims of ${fx(sel)} at other positions (${elsewhere.length})`), table(['Position', 'Consumer', 'Meaning'], elsewhere.map(c => [c.position || 'not recorded', c.consumer, c.name]))) : null,
                    h('div', { class: 'subpaths' },
                        h('button', { class: 'btn primary', type: 'button', 'data-choose-form': sel, onclick: () => choose(sel) }, `Use ${fx(sel)} for scripture`),
                        h('button', { class: 'btn', type: 'button', 'data-choose-form': 'none', onclick: () => choose(null) }, 'No scripture Form in this mode')),
                    note,
                    mine ? h('p', { 'data-mine': '' }, h('span', { class: 'badge mine' }, 'your choice'), mine.value == null ? 'none' : fx(mine.value), ` (${mine.date}). Log entry for decisions/forms/LOG.md:`, h('pre', { class: 'export' }, formEntry(slug))) : null))),
        h('section', { class: 'panel' },
            h('h2', {}, `Default kernel ${fx(k.form)} · ${k.name}`),
            h('p', { class: 'note' }, `${k.file}, ${k.status}. Enter field values; the word is packed by the five-modes reference codec.`),
            h('div', { class: 'fields' }, fields), out, msg)];
        setTimeout(recompute);
        return view;
    }

    function bitStrip(lo, otherLo) {
        return h('div', { class: 'bits', 'aria-hidden': 'true' }, Array.from({ length: 64 }, (_, i) => {
            const b = 63 - i;
            const on = b >= lo && b <= lo + 3, other = otherLo.some(o => b >= o && b <= o + 3);
            return h('span', { class: on ? 'on' : other ? 'other' : '', title: 'bit ' + b }, b);
        }));
    }

    function d1Option(d, o) {
        const pos = D.POSITIONS.find(p => p.id === o.pos);
        const others = D.POSITIONS.filter(p => p !== pos).map(p => p.lo);
        const ov = claims ? overlaps(pos.lo) : [];
        const fam = {};
        for (const w of D.REFERENCE_WORDS) { const r = fam[w.family] || (fam[w.family] = { home: w.home, ok: 0, n: 0 }); r.n++; if (nibble(w.hex, pos.lo) === w.form) r.ok++; }
        return h('section', { class: 'panel', 'data-option-path': o.id },
            h('h2', {}, `Option ${o.id} · ${o.label}`),
            bitStrip(pos.lo, others),
            h('p', { class: 'bitlegend' }, 'Bit 63 on the left. Cyan: this option. Amber: the other two options.'),
            h('p', {}, o.summary), h('p', {}, h('strong', {}, 'Consequence: '), o.consequence),
            h('h3', {}, 'Collisions with other layouts (method step 4)'),
            claims ? table(['Layout', 'Used by', 'Under this option'], ov.map(x => [x.L.name, x.L.users.join('; '), x.agrees ? { td: 'agrees: its Form is here', cls: 'ok' } : { td: x.hits.length ? 'overlaps ' + x.hits.join(', ') : 'no overlap', cls: x.hits.length ? 'warn' : 'no' }]), 'overlaps') : h('p', { class: 'bad' }, claimsError || 'Loading…'),
            h('h3', {}, 'Reference words read at this position (method step 5)'),
            table(['Family', 'Home position', 'Read the intended Form'], Object.entries(fam).map(([f, r]) => [f, r.home, { td: `${r.ok}/${r.n}`, cls: r.ok === r.n ? 'ok' : r.ok ? 'warn' : 'no' }]), 'refwords'),
            h('p', { class: 'note' }, 'Each family reads correctly only at its own home, so this step cannot choose; a partial count is a word misread by chance.'));
    }

    function decoder() {
        const inp = h('input', { type: 'text', value: '9841D88D8B003CEA', 'aria-label': '64-bit word in hex', size: 20 });
        const out = h('div', { 'aria-live': 'polite' });
        function run() {
            try {
                const w = F.parseWord(inp.value), hx = F.hex(w);
                out.replaceChildren(table(['Option', 'Form read', 'Five-modes mode if read here', 'Claims of that value at that position'], D.POSITIONS.map(p => {
                    const f = nibble(hx, p.lo);
                    const cs = claimsAt(f, p.id).map(c => `${c.consumer}: ${c.name}`).join('; ');
                    return [`${p.short} · ${p.label}`, fx(f), `${F.MODES[F.modeNumber(f) - 1].roman} ${F.MODES[F.modeNumber(f) - 1].name}`, cs || '—'];
                }), 'decoder'));
            } catch (e) { out.replaceChildren(h('p', { class: 'bad' }, e.message)); }
        }
        inp.addEventListener('input', run); setTimeout(run);
        return h('section', { class: 'panel' }, h('h2', {}, 'Read any word under all three options'),
            h('p', {}, 'Paste a 64-bit word. The same bits give a different Form, and a different meaning, under each position.'),
            h('p', { class: 'decode' }, inp), out);
    }

    function decisionPath(id, optId) {
        const d = D.DECISIONS.find(x => x.id === id); if (!d) return notFound();
        const o = optId ? d.options.find(x => x.id === optId) : null;
        if (optId && !o) return notFound();
        const mine = choices.decisions[d.id];
        const note = h('textarea', { 'aria-label': 'Reason for this choice (optional)', placeholder: 'Reason (optional)' });
        const choose = opt => { choices.decisions[d.id] = { option: opt, note: note.value.trim(), date: today() }; save(choices); route(); };
        const parts = [h('section', { class: 'panel', 'data-decision-path': d.id },
            h('h2', {}, `${d.id} · ${d.title}`),
            h('p', {}, h('span', { class: d.decided ? 'badge rec' : 'badge open' }, d.status + (d.decided ? ' ' + d.decided.option : '')), d.blocks ? h('span', { class: 'badge block' }, 'blocks code') : null, h('span', { class: 'badge rec' }, 'recommended ' + d.recommended), mine ? h('span', { class: 'badge mine' }, 'your choice ' + mine.option) : null),
            h('p', {}, d.question),
            h('p', { class: 'note' }, 'Record: ', h('a', { href: `https://github.com/BioChainAI/SHD-CCP/tree/main/${d.path}` }, d.path), ` · Gates ${d.phase} · Depends on ${d.dependsOn.join(', ') || 'nothing'} · Reversible: ${d.reversible}`),
            h('nav', { class: 'subpaths', 'aria-label': 'Option paths' },
                h('a', { href: `#/decisions/${d.id}`, 'aria-current': String(!o) }, 'All options'),
                d.options.map(x => h('a', { href: `#/decisions/${d.id}/${x.id}`, 'aria-current': String(o === x) }, `${x.id} · ${x.label}`))),
            o ? null : table(['Option', 'What it means', 'Consequence'], d.options.map(x => [`${x.id} · ${x.label}${x.id === d.recommended ? ' (recommended)' : ''}`, x.summary, x.consequence]), 'options'))];
        if (d.id === 'D1' && !o) parts.push(h('section', { class: 'panel' }, h('h2', {}, 'Method: how to pick the position'),
            h('ol', { class: 'steps' }, d.method.map(([t, s, st]) => h('li', { class: st }, h('strong', {}, t), st === 'done' ? ' · done' : ' · to do', h('br'), s)))));
        if (d.id === 'D1' && o) parts.push(d1Option(d, o));
        if (d.id === 'D1') parts.push(decoder());
        if (o && d.id !== 'D1') parts.push(h('section', { class: 'panel', 'data-option-path': o.id }, h('h2', {}, `Option ${o.id} · ${o.label}`), h('p', {}, o.summary), h('p', {}, h('strong', {}, 'Consequence: '), o.consequence),
            table(['Criterion', 'Score (0–3, project judgement)'], d.criteria.map((c, i) => [c, String(d.scores[o.id][i])]))));
        parts.push(h('section', { class: 'panel' }, h('h2', {}, 'Record your choice'),
            h('div', { class: 'subpaths' }, d.options.map(x => h('button', { class: 'btn' + (x.id === d.recommended ? ' primary' : ''), type: 'button', 'data-choose': x.id, onclick: () => choose(x.id) }, `Choose ${x.id}`))),
            note,
            mine ? h('div', { 'data-mine': '' }, h('p', {}, `Your choice: ${mine.option} (${mine.date}). Paste this at the top of ${d.path}LOG.md and open a pull request:`), h('pre', { class: 'export' }, decisionEntry(d))) : h('p', { class: 'note' }, 'Nothing chosen yet in this browser.')));
        return parts;
    }

    function score(d) {
        const w = weights[d.id] || (weights[d.id] = d.criteria.map(() => 1));
        const max = 3 * w.reduce((a, b) => a + b, 0) || 1;
        return d.options.map(o => ({ o, s: d.scores[o.id].reduce((a, x, i) => a + x * w[i], 0), max })).sort((a, b) => b.s - a.s);
    }
    function compare() {
        const rows = [
            ['Blocks code today', ...D.DECISIONS.map(d => d.blocks ? { td: 'Yes', cls: 'warn' } : 'No')],
            ['Gates', ...D.DECISIONS.map(d => d.phase)],
            ['Depends on', ...D.DECISIONS.map(d => d.dependsOn.join(', ') || '—')],
            ['Reversible later', ...D.DECISIONS.map(d => d.reversible)],
            ['Cost of waiting', ...D.DECISIONS.map(d => d.waiting)],
            ['Recommended', ...D.DECISIONS.map(d => { const o = d.options.find(x => x.id === d.recommended); return `${o.id} · ${o.label}`; })],
            ['Decided', ...D.DECISIONS.map(d => d.decided ? { td: `${d.decided.option} · ${d.options.find(x => x.id === d.decided.option).label} (${d.decided.date})`, cls: 'ok' } : '—')],
            ['Your choice', ...D.DECISIONS.map(d => { const c = choices.decisions[d.id]; return c ? { td: `${c.option} · ${d.options.find(x => x.id === c.option).label}`, cls: c.option === d.recommended ? 'ok' : 'warn' } : '—'; })],
        ];
        const scoring = D.DECISIONS.map(d => {
            const box = h('div', { 'data-ranking': d.id });
            const draw = () => box.replaceChildren(...score(d).map(({ o, s, max }, i) => h('div', { style: 'margin:0.3rem 0' },
                h('div', { class: 'mono' }, `${i + 1}. ${o.id} · ${o.label} — ${s}/${max}${o.id === d.recommended ? ' (recommended)' : ''}`),
                h('div', { class: 'bar', style: `width:${Math.round(100 * s / max)}%` }))));
            const sliders = d.criteria.map((c, i) => h('label', {}, `${c}: weight `, h('input', { type: 'range', min: 0, max: 3, value: (weights[d.id] || [])[i] ?? 1, 'data-weight': `${d.id}-${i}`, oninput: e => { score(d); weights[d.id][i] = Number(e.target.value); draw(); } })));
            score(d); draw();
            return h('article', { class: 'card' }, h('h3', {}, h('a', { href: `#/decisions/${d.id}` }, `${d.id} · ${d.title}`)), h('div', { class: 'weights' }, sliders), box);
        });
        const all = [...D.DECISIONS.map(decisionEntry), ...MODE_SLUG.map(formEntry)].filter(Boolean);
        return [h('section', { class: 'panel' }, h('h2', {}, 'The four decisions side by side'),
            table(['', ...D.DECISIONS.map(d => `${d.id} · ${d.title}`)], rows, 'across'),
            h('p', {}, 'Suggested order: D1 first (the only blocker and the only costly reversal), then D3 and D2 before Phase 1 starts, then D4 before Phase 5.')),
        h('section', { class: 'panel' }, h('h2', {}, 'Weigh the options within each decision'),
            h('p', { class: 'note' }, 'Scores are 0–3 and are the project’s judgement, recorded in COMPARISON.md; D1’s follow its measured reach. Move the weights to see whether the ranking is robust.'),
            h('div', { class: 'cards' }, scoring)),
        h('section', { class: 'panel' }, h('h2', {}, 'Export all your choices'),
            all.length ? h('pre', { class: 'export', 'data-export-all': '' }, all.join('\n')) : h('p', { class: 'note' }, 'No choices recorded in this browser yet.'))];
    }

    function logView() {
        const mine = [...D.DECISIONS.map(d => choices.decisions[d.id] ? { date: choices.decisions[d.id].date, path: d.id, text: decisionEntry(d) } : null), ...MODE_SLUG.map(s => choices.forms[s] ? { date: choices.forms[s].date, path: 'forms', text: formEntry(s) } : null)].filter(Boolean);
        return [h('section', { class: 'panel' }, h('h2', {}, 'Repository log'),
            h('p', { class: 'note' }, 'Mirrors the LOG.md file in each path, newest first.'),
            table(['Date', 'Path', 'Entry'], D.LOG.map(e => [e.date, h('a', { href: e.path === 'forms' ? '#/forms' : `#/decisions/${e.path}` }, e.path), e.text]), 'repo-log')),
        h('section', { class: 'panel' }, h('h2', {}, 'Your choices in this browser'),
            mine.length ? h('pre', { class: 'export' }, mine.map(m => m.text).join('\n')) : h('p', { class: 'note' }, 'None yet.'),
            h('button', { class: 'btn', type: 'button', 'data-clear': '', onclick: () => { choices = { decisions: {}, forms: {} }; save(choices); route(); } }, 'Clear my choices'))];
    }

    function notFound() { return [h('section', { class: 'panel' }, h('h2', {}, 'No such path'), h('p', {}, h('a', { href: '#/' }, 'Back to the overview')))]; }

    function route() {
        if (stopSpin) { stopSpin(); stopSpin = null; }
        const parts = (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean);
        let view, trail = ['paths'];
        if (!parts.length) view = overview();
        else if (parts[0] === 'forms' && !parts[1]) { view = formsIndex(); trail.push('forms'); }
        else if (parts[0] === 'forms') { const v = parts[2] !== undefined ? Number(parts[2]) : undefined; view = formPath(parts[1], Number.isInteger(v) ? v : undefined); trail.push('forms', parts[1]); if (parts[2] !== undefined) trail.push(fx(Number(parts[2]) || 0)); }
        else if (parts[0] === 'decisions' && parts[1]) { view = decisionPath(parts[1], parts[2]); trail.push(...parts.slice(1)); }
        else if (parts[0] === 'compare') { view = compare(); trail.push('compare'); }
        else if (parts[0] === 'log') { view = logView(); trail.push('log'); }
        else view = notFound();
        $('view').replaceChildren(...view);
        $('trail').textContent = trail.join(' / ');
        const key = '#/' + parts.slice(0, parts[0] === 'decisions' ? 2 : 1).join('/');
        for (const a of $('nav').querySelectorAll('a')) a.setAttribute('aria-current', a.getAttribute('href') === key || (key === '#/' && a.getAttribute('href') === '#/') ? 'page' : 'false');
    }

    window.addEventListener('hashchange', () => { route(); $('view').focus({ preventScroll: true }); });
    fetch('../SHD-CCP_Kernel_Ontology/00_Ontology_Core/form_claims.json')
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(j => { claims = j; })
        .catch(e => { claimsError = `Could not load form_claims.json (${e.message}). Serve the repository over HTTP to see the claims.`; })
        .finally(() => { route(); window.__decisionsReady = true; });
})();
