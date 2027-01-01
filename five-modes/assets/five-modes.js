/* Five Platonic modes explorer: UI. The codec lives in codec.js (window.FiveModes). */
(function () {
    'use strict';
    const F = window.FiveModes;
    const USE_CASES = window.FIVE_MODES_USE_CASES || [];
    const { MODES, KERNELS, KINDS, hex } = F;
    const $ = id => document.getElementById(id);

    const FIELD_COLORS = ['#f472b6', '#60a5fa', '#34d399', '#fbbf24', '#a78bfa', '#f87171', '#22d3ee', '#fb923c', '#a3e635', '#e879f9', '#2dd4bf', '#facc15'];
    const HEADER_COLOR = '#94a3b8';
    const fieldColor = (kernel, fd) => fd.type === 'multiplexer' ? HEADER_COLOR : FIELD_COLORS[kernel.fields.indexOf(fd) % FIELD_COLORS.length];
    const formHex = f => '0x' + f.toString(16).toUpperCase();

    function h(tag, attrs, ...kids) {
        const e = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k === 'class') e.className = v;
            else if (k === 'text') e.textContent = v;
            else if (k === 'html') e.innerHTML = v;
            else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
            else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) e.style.setProperty(sk, sv);
            else e.setAttribute(k, v === true ? '' : v);
        }
        for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
        return e;
    }
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function renderMath(root) {
        if (typeof window.renderMathInElement !== 'function') return;
        try {
            window.renderMathInElement(root, {
                delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
                throwOnError: false,
            });
        } catch (_) { /* leave the TeX source visible */ }
    }

    function modeBadge(m, extra) {
        return h('span', { class: 'mode-badge', style: { '--c': m.color } }, `${m.roman} ${m.name}`, extra || '');
    }

    // Default field values per mode (the reference test vectors where there is one).
    const wbValues = {
        1: { A_w: 1, B_i: 1, C_j: 1, D_k: 1 },
        2: { X: 3 << 16, Y: 1 << 16, Z: 0, Octree_Level: 2 },
        3: { Q1_Signifier: 0x1234, Q2_Signified: 0xBEEF, Q3_Context: 43, ECC_Metric_Tensor: 0xABC },
        4: Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['Face_' + String(i + 1).padStart(2, '0') + '_State', i + 1])),
        5: { Frame: 0, Kind: 4, Sequence: 7, Carried_Payload: 0xDEADBEEF },
    };
    let wbMode = 1;
    let viewMode = 1;

    // ===================================================================
    // 1 · Modes: tabs, details, 3D viewer, Form decoder
    // ===================================================================
    function buildModeTabs(container, onPick, current) {
        container.replaceChildren(...MODES.map(m => h('button', {
            type: 'button', role: 'tab', class: 'mode-tab', style: { '--c': m.color },
            'aria-selected': String(m.n === current), 'data-mode': m.n,
            onclick: () => onPick(m.n),
        }, h('span', { class: 'roman' }, m.roman), ' ', m.name, h('small', {}, m.solid))));
    }
    function markTabs(container, n) {
        container.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.mode === n)));
    }

    function renderModeDetail(n) {
        const m = MODES[n - 1], k = KERNELS[n];
        const [V, E, Fc] = m.vef;
        const rows = k.fields.map(fd => h('tr', {},
            h('td', {}, h('span', { class: 'swatch', style: { background: fieldColor(k, fd) } })),
            h('td', { class: 'mono' }, `${fd.lo}–${fd.hi}`),
            h('td', { class: 'mono' }, fd.name),
            h('td', { class: 'mono' }, fd.type),
        ));
        $('mode-detail').replaceChildren(
            h('h3', {}, modeBadge(m), ' ', h('span', { class: 'solid-name' }, m.solid)),
            h('p', { class: 'what' }, m.what + '.'),
            h('dl', { class: 'facts' },
                h('dt', {}, 'Schläfli'), h('dd', { class: 'mono' }, `{${m.schlafli.join(',')}}`),
                h('dt', {}, 'V, E, F'), h('dd', { class: 'mono' }, `${V}, ${E}, ${Fc}  (V − E + F = ${V - E + Fc})`),
                h('dt', {}, 'Dual'), h('dd', {}, m.dual === m.solid ? 'itself (self-dual)' : `${m.dual} → ${MODES.find(x => x.solid === m.dual).name} mode`),
                h('dt', {}, 'Domain'), h('dd', { class: 'mono' }, m.domain),
                h('dt', {}, 'Forms'), h('dd', { class: 'mono' }, m.forms[0] === m.forms[1] ? formHex(m.forms[0]) : `${formHex(m.forms[0])}–${formHex(m.forms[1])}`),
                h('dt', {}, 'Default kernel'), h('dd', {}, h('span', { class: 'mono' }, formHex(k.form)), ` ${k.name} `, h('span', { class: 'tag' }, k.status)),
                h('dt', {}, 'Mnemonic'), h('dd', {}, `${m.element} (no normative weight)`),
            ),
            h('table', { class: 'field-table' }, h('thead', {}, h('tr', {}, h('th', {}), h('th', {}, 'Bits'), h('th', {}, 'Field'), h('th', {}, 'Type'))), h('tbody', {}, rows)),
            h('button', { type: 'button', class: 'btn', onclick: () => { selectWorkbench(n); $('workbench').scrollIntoView(); } }, 'Open this kernel in the workbench →'),
        );
    }

    function selectViewMode(n) {
        viewMode = n;
        markTabs($('mode-tabs'), n);
        renderModeDetail(n);
        viewer.show(n);
    }

    function buildFormGrid() {
        const grid = $('form-grid');
        for (let f = 0; f < 16; f++) {
            const m = F.modeOfForm(f);
            const isDefault = KERNELS[m.n].form === f;
            grid.append(h('button', {
                type: 'button', class: 'form-cell' + (isDefault ? ' default' : ''), style: { '--c': m.color },
                'data-form': f, title: `Form ${formHex(f)}: Mode ${m.roman} ${m.name}${isDefault ? ' (default kernel)' : ''}`,
                onclick: () => explainForm(f),
            }, h('span', { class: 'mono' }, formHex(f)), h('small', {}, m.roman)));
        }
    }
    function explainForm(f) {
        document.querySelectorAll('.form-cell').forEach(c => c.classList.toggle('active', +c.dataset.form === f));
        const m = F.modeOfForm(f);
        const bin = f.toString(2).padStart(4, '0');
        const rule = f === 0xF ? `form == 0xF → mode 5` : `form ${bin}₂ >> 2 = ${(f >> 2).toString(2).padStart(2, '0')}₂ = ${f >> 2}; + 1 → mode ${m.n}`;
        $('form-explain').textContent = `${formHex(f)}: ${rule} → ${m.roman} ${m.name} (${m.solid}). ` +
            (KERNELS[m.n].form === f ? `This is the default kernel, ${KERNELS[m.n].name}.` : `Other kernels at this Form are read by layout from the registry; the mode is already known.`);
        if (viewMode !== m.n) selectViewMode(m.n);
    }

    // ---- 3D viewer -------------------------------------------------------
    const viewer = (() => {
        let renderer, scene, camera, controls, spinGroup, solidGroup, current = 0, ok = false;
        const R = 1.3;
        const container = () => $('solid-canvas');

        function geometryFor(solid, radius) {
            const T = window.THREE;
            switch (solid) {
                case 'tetrahedron': return new T.TetrahedronGeometry(radius);
                case 'cube': { const s = 2 * radius / Math.sqrt(3); return new T.BoxGeometry(s, s, s).toNonIndexed(); }
                case 'octahedron': return new T.OctahedronGeometry(radius);
                case 'icosahedron': return new T.IcosahedronGeometry(radius);
                case 'dodecahedron': return new T.DodecahedronGeometry(radius);
            }
        }
        // Group the triangles of a non-indexed geometry into the solid's faces (coplanar triangles).
        function faceGroups(geom) {
            const pos = geom.attributes.position, keys = new Map(), tri = [];
            const T = window.THREE, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
            for (let i = 0; i < pos.count; i += 3) {
                a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
                const n = new T.Vector3().subVectors(c, b).cross(new T.Vector3().subVectors(a, b)).normalize();
                const key = [n.x, n.y, n.z].map(v => v.toFixed(3)).join(',');
                if (!keys.has(key)) keys.set(key, { index: keys.size, normal: n, d: Math.abs(n.dot(a)) });
                tri.push(keys.get(key).index);
            }
            return { tri, faces: [...keys.values()] };
        }
        function uniqueVertices(geom) {
            const pos = geom.attributes.position, seen = new Map();
            for (let i = 0; i < pos.count; i++) {
                const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => v.toFixed(3)).join(',');
                if (!seen.has(key)) seen.set(key, [pos.getX(i), pos.getY(i), pos.getZ(i)]);
            }
            return [...seen.values()];
        }

        function init() {
            const T = window.THREE;
            if (!T) return false;
            try {
                renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
            } catch (e) {
                container().append(h('p', { class: 'no-webgl' }, 'This browser could not start WebGL, so the 3D solid is not shown. Everything else on the page works.'));
                return false;
            }
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            container().append(renderer.domElement);
            scene = new T.Scene();
            camera = new T.PerspectiveCamera(40, 1, 0.1, 100);
            camera.position.set(2.6, 1.8, 3.6);
            scene.add(new T.AmbientLight(0xffffff, 0.45));
            const key = new T.DirectionalLight(0xffffff, 0.9); key.position.set(3, 5, 4); scene.add(key);
            const rim = new T.DirectionalLight(0x66ccff, 0.35); rim.position.set(-4, -2, -3); scene.add(rim);
            if (T.OrbitControls) { controls = new T.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.enablePan = false; }
            spinGroup = new T.Group(); scene.add(spinGroup);
            new ResizeObserver(resize).observe(container());
            resize();
            ['show-dual', 'show-verts'].forEach(id => $(id).addEventListener('change', () => show(current, true)));
            let last = performance.now();
            const tick = now => {
                const dt = Math.min(0.05, (now - last) / 1000); last = now;
                if ($('spin').checked && !matchMedia('(prefers-reduced-motion: reduce)').matches) spinGroup.rotation.y += dt * 0.5;
                if (controls) controls.update();
                renderer.render(scene, camera);
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
            return true;
        }
        function resize() {
            const el = container(), w = el.clientWidth || 400, hgt = el.clientHeight || 360;
            renderer.setSize(w, hgt); camera.aspect = w / hgt; camera.updateProjectionMatrix();
        }

        function show(n, force) {
            if (!ok) return;
            if (n === current && !force) { refreshLive(); return; }
            current = n;
            const T = window.THREE, m = MODES[n - 1];
            if (solidGroup) { spinGroup.remove(solidGroup); solidGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
            solidGroup = new T.Group();
            const geom = geometryFor(m.solid, R);
            const groups = faceGroups(geom);
            geom.userData.groups = groups;
            const colors = new Float32Array(geom.attributes.position.count * 3);
            geom.setAttribute('color', new T.BufferAttribute(colors, 3));
            const mesh = new T.Mesh(geom, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.82, metalness: 0.15, roughness: 0.55, side: T.DoubleSide }));
            mesh.name = 'solid';
            solidGroup.add(mesh);
            solidGroup.add(new T.LineSegments(new T.EdgesGeometry(geom), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })));
            if ($('show-verts').checked) {
                const pts = uniqueVertices(geom).flat();
                const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
                solidGroup.add(new T.Points(pg, new T.PointsMaterial({ color: 0xffffff, size: 0.12 })));
            }
            if ($('show-dual').checked) {
                const dualGeom = geometryFor(m.dual, R);
                const s = groups.faces[0].d / R * (m.dual === m.solid ? -1 : 1);
                const dual = new T.LineSegments(new T.EdgesGeometry(dualGeom), new T.LineBasicMaterial({ color: new T.Color(MODES.find(x => x.solid === m.dual).color) }));
                dual.scale.setScalar(s);
                solidGroup.add(dual);
                const dpts = groups.faces.map(f => f.normal.clone().multiplyScalar(f.d).toArray()).flat();
                const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dpts, 3));
                solidGroup.add(new T.Points(dg, new T.PointsMaterial({ color: 0xffff88, size: 0.1 })));
            }
            spinGroup.add(solidGroup);
            refreshLive();
        }

        // Colours (Memory faces) and orientation (Signal quaternion) from the workbench.
        function refreshLive() {
            if (!ok || !solidGroup) return;
            const T = window.THREE, m = MODES[current - 1];
            const mesh = solidGroup.getObjectByName('solid');
            const { tri, faces } = mesh.geometry.userData.groups;
            const col = mesh.geometry.attributes.color, base = new T.Color(m.color), c = new T.Color();
            for (let t = 0; t < tri.length; t++) {
                if (current === 4) {
                    const v = wbValues[4]['Face_' + String(tri[t] + 1).padStart(2, '0') + '_State'] || 0;
                    c.setHSL((tri[t] / faces.length), 0.75, 0.18 + 0.5 * (v / 31));
                } else {
                    c.copy(base).multiplyScalar(0.75 + 0.25 * ((tri[t] % 3) / 2));
                }
                for (let k = 0; k < 3; k++) col.setXYZ(t * 3 + k, c.r, c.g, c.b);
            }
            col.needsUpdate = true;
            solidGroup.quaternion.identity();
            if (current === 1) {
                const v = wbValues[1];
                const q = new T.Quaternion(v.B_i, v.C_j, v.D_k, v.A_w);
                if (q.length() > 0) solidGroup.quaternion.copy(q.normalize());
            }
        }
        return {
            start() { ok = init(); if (ok) show(viewMode, true); },
            show, refreshLive,
        };
    })();

    // ===================================================================
    // 2 · Mathematics: Schläfli tool and the V/E/F table
    // ===================================================================
    const SOLID_BY_PQ = { '3,3': 'tetrahedron', '4,3': 'cube', '3,4': 'octahedron', '5,3': 'dodecahedron', '3,5': 'icosahedron' };
    function schlafli() {
        const p = Math.round(+$('sch-p').value), q = Math.round(+$('sch-q').value);
        const out = $('sch-out');
        if (!(p >= 3 && q >= 3)) { out.textContent = 'p and q must be at least 3.'; return; }
        const k = (p - 2) * (q - 2);
        if (k < 4) {
            const E = 2 * p * q / (4 - k), V = 2 * E / q, Fc = 2 * E / p;
            const solid = SOLID_BY_PQ[p + ',' + q];
            const m = MODES.find(x => x.solid === solid);
            out.textContent = `(p−2)(q−2) = ${k} < 4 → {${p},${q}} is the ${solid}: V=${V}, E=${E}, F=${Fc}, V−E+F=${V - E + Fc} → Mode ${m.roman} ${m.name}`;
        } else if (k === 4) {
            out.textContent = `(p−2)(q−2) = 4 → the angles at a vertex sum to exactly 2π: {${p},${q}} tiles the flat plane, it does not close into a solid.`;
        } else {
            out.textContent = `(p−2)(q−2) = ${k} > 4 → the angles exceed 2π: {${p},${q}} is a hyperbolic tiling, not a solid.`;
        }
    }
    function vefTable() {
        $('vef-table').querySelector('tbody').replaceChildren(...MODES.map(m => {
            const [V, E, Fc] = m.vef;
            return h('tr', {}, h('td', {}, modeBadge(m)), h('td', { class: 'mono' }, `{${m.schlafli}}`), h('td', {}, V), h('td', {}, E), h('td', {}, Fc), h('td', {}, V - E + Fc), h('td', {}, m.dual));
        }));
    }

    // ===================================================================
    // 3 · Workbench
    // ===================================================================
    function wbWord() {
        return F.pack(KERNELS[wbMode], wbValues[wbMode]);
    }

    function bitMap(container, word, kernel, opts = {}) {
        const cells = [];
        for (let b = 63; b >= 0; b--) {
            const fd = kernel ? kernel.fields.find(x => b >= x.lo && b <= x.hi) : null;
            const on = word != null && ((word >> BigInt(b)) & 1n) === 1n;
            const active = !opts.active || (fd && opts.active.has(fd.name));
            const cls = ['bit', on ? 'on' : 'off'];
            if (!active) cls.push('dim');
            if (fd && b === fd.lo) cls.push('field-end');
            if (opts.flipped && opts.flipped.has(b)) cls.push('flipped');
            cells.push(h('span', {
                class: cls.join(' '), style: fd ? { '--c': fieldColor(kernel, fd) } : null,
                title: `bit ${b}${fd ? ' · ' + fd.name : ''} = ${on ? 1 : 0}`,
            }, word == null ? '·' : (on ? '1' : '0')));
        }
        container.replaceChildren(...cells);
    }

    function selectWorkbench(n) {
        wbMode = n;
        markTabs($('wb-tabs'), n);
        const k = KERNELS[n], m = MODES[n - 1];
        $('wb-kernel-title').replaceChildren(modeBadge(m), ' ', `${formHex(k.form)} ${k.name}`);
        $('wb-kernel-meta').textContent = `${k.file} · ${k.status} · ${m.domain}`;
        const box = $('wb-fields');
        box.className = 'wb-fields' + (n === 4 ? ' compact' : '');
        const extras = [];
        if (n === 1) {
            const units = [[2, 0, 0, 0], [-2, 0, 0, 0], [0, 2, 0, 0], [0, 0, 2, 0], [0, 0, 0, 2], [1, 1, 1, 1], [1, -1, 1, 1], [1, 1, -1, 1], [1, 1, 1, -1], [-1, 1, 1, 1], [1, -1, -1, -1]];
            extras.push(h('label', { class: 'field wide' }, 'Hurwitz unit (2T) ',
                h('select', { onchange: e => { const u = JSON.parse(e.target.value); Object.assign(wbValues[1], { A_w: u[0], B_i: u[1], C_j: u[2], D_k: u[3] }); selectWorkbench(1); } },
                    h('option', { value: '' }, 'choose…'),
                    units.map(u => h('option', { value: JSON.stringify(u) }, `2q = (${u.join(', ')})`)))));
        }
        if (n === 2) {
            extras.push(h('button', { type: 'button', class: 'btn small', onclick: () => {
                const v = wbValues[2], L = Math.min(18, v.Octree_Level), low = 2 ** (18 - L) - 1;
                ['X', 'Y', 'Z'].forEach(a => { v[a] = v[a] & ~low & 0x3FFFF; });
                selectWorkbench(2);
            } }, 'Snap coordinates to level'));
        }
        const shown = k.fields.filter(fd => fd.type !== 'multiplexer');
        if (n !== 4) shown.reverse();
        box.replaceChildren(...shown.map(fd => {
            const [lo, hi] = F.fieldRange(fd);
            const input = h('input', { type: 'number', class: 'mono', min: lo, max: hi, step: 1, value: wbValues[n][fd.name], 'data-field': fd.name, 'aria-label': fd.name });
            input.addEventListener('input', () => { wbValues[n][fd.name] = input.value === '' ? NaN : Number(input.value); updateWorkbench(); });
            return h('label', { class: 'field', style: { '--c': fieldColor(k, fd) } },
                h('span', { class: 'fname mono' }, fd.name), h('span', { class: 'frange mono' }, `${fd.type} · bits ${fd.lo}–${fd.hi} · ${lo}…${hi}`), input,
                n === 4 ? null : h('span', { class: 'fnote' }, fd.note));
        }), ...extras);
        $('wb-legend').replaceChildren(...k.fields.map(fd => h('span', { class: 'leg' }, h('span', { class: 'swatch', style: { background: fieldColor(k, fd) } }), fd.name)));
        updateWorkbench();
    }

    function updateWorkbench() {
        const k = KERNELS[wbMode], m = MODES[wbMode - 1], v = wbValues[wbMode];
        let word = null, err = null;
        try { word = wbWord(); } catch (e) { err = e.message; }
        bitMap($('wb-bits'), word, k);
        $('wb-hex').textContent = word == null ? '—' : hex(word);
        $('wb-mode').replaceChildren(word == null ? '—' : h('span', {}, `Form ${formHex(F.readForm(word))} → `, modeBadge(F.modeOfForm(F.readForm(word)))));
        const reason = err || F.validate(k, v);
        $('wb-check').replaceChildren(h('span', { class: reason ? 'bad' : 'good' }, reason ? '✗ ' + reason : '✓ valid ' + (k.check ? `(${k.check} rule passes)` : '(any payload is valid)')));
        $('wb-insight').replaceChildren(...(err ? [] : insight(wbMode, v, word)));
        if (viewMode === wbMode) viewer.refreshLive();
    }

    function insight(n, v, word) {
        const out = [];
        if (n === 1) {
            const q = [v.A_w, v.B_i, v.C_j, v.D_k].map(x => x / 2);
            const N = (v.A_w ** 2 + v.B_i ** 2 + v.C_j ** 2 + v.D_k ** 2) / 4;
            out.push(h('p', {}, `q = ${q[0]} + ${q[1]}i + ${q[2]}j + ${q[3]}k, N(q) = ${N}` + (N === 1 ? ' → a unit: one of the 24 elements of 2T.' : '')));
            if (N > 0) {
                const len = Math.sqrt(N), ang = 2 * Math.acos(Math.max(-1, Math.min(1, q[0] / len))) * 180 / Math.PI;
                const s = Math.hypot(q[1], q[2], q[3]);
                out.push(h('p', {}, s < 1e-12 ? 'As a rotation (after normalising): the identity.' :
                    `As a rotation (after normalising): ${ang.toFixed(1)}° about (${q.slice(1).map(x => (x / s).toFixed(3)).join(', ')}). The solid in section 1 shows it in Signal mode.`));
            }
        } else if (n === 2) {
            const L = v.Octree_Level;
            if (L <= 18) {
                const sh = 18 - L, cell = ['X', 'Y', 'Z'].map(a => v[a] >> sh);
                let morton = 0n;
                for (let b = L - 1; b >= 0; b--) for (const c of [cell[2], cell[1], cell[0]]) morton = (morton << 1n) | BigInt((c >> b) & 1);
                out.push(h('p', {}, `Level ${L}: ${L === 0 ? '1 cell (the whole space)' : `8^${L} = ${(8n ** BigInt(L)).toLocaleString()} cells`} of side ${2 ** sh}. This cell’s index is (${cell.join(', ')}).`));
                out.push(h('p', {}, `Morton (Z-order) key of the cell: 0x${morton.toString(16).toUpperCase()} (${3 * L} bits).`));
            }
        } else if (n === 3) {
            out.push(h('p', {}, `Triplet ⟨signifier ${v.Q1_Signifier}, signified ${v.Q2_Signified}, context ${v.Q3_Context}⟩ with residual 0x${v.ECC_Metric_Tensor.toString(16).toUpperCase().padStart(3, '0')}. 48 payload bits of 64: η = 0.75.`));
        } else if (n === 4) {
            out.push(h('div', { class: 'faces' }, ...Array.from({ length: 12 }, (_, i) => {
                const s = v['Face_' + String(i + 1).padStart(2, '0') + '_State'];
                return h('span', { class: 'face', style: { '--l': `${18 + 50 * (s / 31)}%`, '--hue': `${360 * i / 12}` }, title: `Engine ${i + 1}: state ${s}` }, h('small', {}, i + 1), s);
            })));
            out.push(h('p', {}, 'The faces of the dodecahedron in section 1 (Memory) brighten with each state. State codes are still open in RFC 04.'));
        } else if (n === 5) {
            const frames = ['single', 'first', 'middle', 'last'];
            const kind = KINDS[v.Kind];
            const bytes = [24, 16, 8, 0].map(s => (v.Carried_Payload >>> s) & 0xFF);
            const ascii = bytes.map(b => b >= 32 && b < 127 ? String.fromCharCode(b) : '·').join('');
            out.push(h('p', {}, `Frame ${v.Frame} (${frames[v.Frame]}), Kind ${v.Kind} = ${kind ? kind.name : (KINDS[v.Kind ^ 512] ? `sealed ${KINDS[v.Kind ^ 512].name}` : [0, 511, 512, 1023].includes(v.Kind) ? 'reserved' : 'not registered')}, Sequence ${v.Sequence}. Payload as bytes: ${bytes.map(b => b.toString(16).padStart(2, '0')).join(' ')} “${ascii}”.`));
            if (v.Frame === 1 && kind) out.push(h('p', {}, `With Frame 1 this is shaped like an envelope header: a segment of Kind ${v.Kind} whose body is ${v.Carried_Payload} bytes.`));
        }
        return out;
    }

    function randomValues(n) {
        const r = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
        if (n === 1) { const p = r(0, 1); const g = () => 2 * r(-500, 500) + p; return { A_w: g(), B_i: g(), C_j: g(), D_k: g() }; }
        if (n === 2) { const L = r(0, 18), sh = 18 - L, g = () => (L ? r(0, 2 ** L - 1) : 0) * 2 ** sh; return { X: g(), Y: g(), Z: g(), Octree_Level: L }; }
        if (n === 3) return { Q1_Signifier: r(0, 65535), Q2_Signified: r(0, 65535), Q3_Context: r(0, 65535), ECC_Metric_Tensor: r(0, 4095) };
        if (n === 4) return Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['Face_' + String(i + 1).padStart(2, '0') + '_State', r(0, 31)]));
        return { Frame: r(0, 3), Kind: r(1, 4), Sequence: r(0, 65535), Carried_Payload: r(0, 2 ** 32 - 1) };
    }

    function decodeWord(e) {
        e.preventDefault();
        const out = $('wb-decode-out');
        let word;
        try { word = F.parseWord($('wb-decode-in').value); } catch (err) { out.textContent = err.message; out.className = 'decode-out bad'; return; }
        const form = F.readForm(word), m = F.modeOfForm(form), k = KERNELS[m.n];
        out.className = 'decode-out';
        if (form !== k.form) {
            out.textContent = `${hex(word)}: Form ${formHex(form)} → Mode ${m.roman} ${m.name}. Its layout is kernel ${formHex(form)}’s, not the default ${formHex(k.form)}, so this page stops at the mode.`;
            return;
        }
        const vals = F.unpack(k, word);
        delete vals.Form_ID_Header;
        const prev = wbMode === m.n ? wbWord() : null;
        wbValues[m.n] = vals;
        selectWorkbench(m.n);
        let msg = `${hex(word)}: Form ${formHex(form)} → Mode ${m.roman} ${m.name}, unpacked into the fields above.`;
        if (m.n === 4 && prev != null) {
            const x = prev ^ word, changed = [];
            for (let i = 0; i < 12; i++) if ((x >> BigInt(5 * i)) & 31n) changed.push(i + 1);
            msg += changed.length ? ` Compared with the previous Memory word, engines ${changed.join(', ')} changed (XOR ${hex(x)}).` : ' No engine changed from the previous Memory word.';
        }
        out.textContent = msg;
    }

    // ===================================================================
    // 4 · Envelope lab
    // ===================================================================
    const GOLDEN = ['9841D88D8B003CEA', '98BE82D670000100', '90BE83983D0001FF', '9036B17BB9000B06'];
    const HELLO = '986E84316800051400000006b4596d96cb78';
    const LEX = 'opaque placeholder bytes standing in for a LEXICON/2 text — not a real entry';
    const env = { segments: [], sealed: [], flips: new Set(), error: null };

    function wordsToBytes(text) {
        const words = text.split(/[\s,]+/).filter(Boolean).map(F.parseWord);
        return F.fromWords(words, words.length * 8);
    }
    function segData(s) {
        if (s.kind === 'LEXICON2_TEXT') return new TextEncoder().encode(s.text);
        if (s.kind === 'SHDCCP2_STREAM') return F.hexToBytes(s.text.replace(/\s+/g, ''));
        return wordsToBytes(s.text);
    }
    function defaultSegment(kind) {
        if (kind === 'FIVE_MODES_TILES') return { kind, text: hex(F.pack(KERNELS[2], { X: 3 << 16, Y: 1 << 16, Z: 0, Octree_Level: 2 })) };
        if (kind === 'SHDCCP2_STREAM') return { kind, text: HELLO };
        if (kind === 'BLACKWELL_WORDS') return { kind, text: GOLDEN.join('\n') };
        return { kind, text: LEX };
    }
    function resetEnvelope() {
        env.segments = ['FIVE_MODES_TILES', 'SHDCCP2_STREAM', 'BLACKWELL_WORDS', 'LEXICON2_TEXT'].map(defaultSegment);
        renderSegments(); reseal();
    }

    function renderSegments() {
        $('env-segments').replaceChildren(...env.segments.map((s, i) => {
            const kid = F.KIND_ID[s.kind];
            const ta = h('textarea', { class: 'mono', rows: s.kind === 'BLACKWELL_WORDS' ? 4 : 2, spellcheck: 'false', 'aria-label': `Segment ${i} content` });
            ta.value = s.text;
            const note = h('p', { class: 'seg-note' });
            const describe = () => {
                try {
                    if (s.kind === 'BLACKWELL_WORDS') {
                        const ws = F.toWords(segData(s));
                        note.textContent = ws.map(w => `${hex(w)} ${F.even(w) ? 'even ✓' : 'odd ✗'}`).join(' · ');
                    } else if (s.kind === 'FIVE_MODES_TILES') {
                        note.textContent = F.toWords(segData(s)).map(w => { const m = F.modeOfForm(F.readForm(w)); return `${hex(w)} → ${m.roman} ${m.name}`; }).join(' · ');
                    } else note.textContent = `${segData(s).length} bytes`;
                } catch (e) { note.textContent = e.message; }
            };
            ta.addEventListener('input', () => { s.text = ta.value; describe(); reseal(); });
            describe();
            return h('div', { class: 'segment' },
                h('div', { class: 'seg-head' }, h('strong', {}, `Segment ${i}`), ' ', h('span', { class: 'tag' }, `Kind ${kid} · ${s.kind}`),
                    KINDS[kid].rowParity ? h('span', { class: 'tag good' }, 'row + column parity') : h('span', { class: 'tag' }, 'column parity'),
                    h('button', { type: 'button', class: 'btn tiny ghost', 'aria-label': `Remove segment ${i}`, onclick: () => { env.segments.splice(i, 1); renderSegments(); reseal(); } }, '✕')),
                h('p', { class: 'seg-reader' }, KINDS[kid].reader),
                ta, note);
        }));
    }

    function reseal() {
        env.flips.clear();
        try {
            env.sealed = F.seal(env.segments.map(s => ({ kind: s.kind, data: segData(s) })));
            env.error = null;
        } catch (e) { env.sealed = []; env.error = e.message; }
        $('env-seal-error').textContent = env.error ? 'Cannot seal: ' + env.error : '';
        renderEnvelope();
    }

    const damaged = () => env.sealed.map((w, i) => {
        let x = w;
        for (const key of env.flips) { const [wi, b] = key.split(':').map(Number); if (wi === i) x ^= 1n << BigInt(b); }
        return x;
    });
    function toggleFlip(i, b) {
        const key = `${i}:${b}`;
        if (env.flips.has(key)) env.flips.delete(key); else env.flips.add(key);
        renderEnvelope();
    }

    // Roles of each sealed word, from the clean stream.
    function roles() {
        const out = [];
        const { segments } = F.inspect(env.sealed);
        segments.forEach(s => {
            out[s.start] = { role: 'H', seg: s };
            for (let j = s.start + 1; j < s.end; j++) out[j] = { role: 'B', seg: s, j: j - s.start - 1 };
            out[s.end] = { role: 'T', seg: s };
        });
        return out;
    }

    function renderEnvelope() {
        const words = damaged(), role = roles(), result = F.inspect(words);
        $('env-count').textContent = env.sealed.length ? `${env.sealed.length} words · ${env.flips.size} flipped` : '';
        const rows = words.map((w, i) => {
            const r = role[i] || { role: '?' };
            const flippedBits = new Set([...env.flips].filter(k => +k.split(':')[0] === i).map(k => +k.split(':')[1]));
            const bits = [];
            for (let b = 63; b >= 0; b--) {
                const on = ((w >> BigInt(b)) & 1n) === 1n;
                bits.push(h('span', { class: 'ebit' + (on ? ' on' : '') + (flippedBits.has(b) ? ' flipped' : '') + (b % 8 === 0 ? ' gap' : ''), 'data-bit': b, title: `word ${i}, bit ${b}` }));
            }
            const strip = h('span', { class: 'estrip', onclick: e => { const b = e.target.dataset.bit; if (b != null) toggleFlip(i, +b); } }, bits);
            const rowOdd = r.role === 'B' && KINDS[r.seg.kind].rowParity && !F.even(w);
            let note = '';
            if (r.role === 'H') { const [k, seq, nb] = F.parseHeader(env.sealed[i]); note = `header · Kind ${k} · seq ${seq} · ${nb} B`; }
            else if (r.role === 'T') note = 'column parity T';
            else if (r.role === 'B' && r.seg.kind === 1) { const m = F.modeOfForm(F.readForm(w)); note = `tile → ${m.roman} ${m.name}`; }
            else if (r.role === 'B') note = KINDS[r.seg.kind].name.toLowerCase();
            return h('div', { class: `eword role-${r.role}` + (flippedBits.size ? ' hit' : '') },
                h('span', { class: 'eidx mono' }, i), h('span', { class: 'erole' }, r.role + (r.seg ? r.seg.seq : '')),
                h('span', { class: 'ehex mono' }, hex(w)), strip,
                h('span', { class: 'epar' }, rowOdd ? '●' : flippedBits.size ? '◆' : ''), h('span', { class: 'enote' }, note));
        });
        const syn = result.segments.map(s => h('div', { class: 'eword syndrome' },
            h('span', { class: 'eidx' }), h('span', { class: 'erole' }, 'S' + s.seq), h('span', { class: 'ehex mono' }, hex(s.syndrome)),
            h('span', { class: 'enote' }, s.syndrome ? `syndrome of segment ${s.seq} ≠ 0` : `segment ${s.seq}: S = 0`)));
        $('env-words').replaceChildren(...rows, ...syn);
        renderReport(result);
        renderGrid(words, role, result);
    }

    function renderReport(result) {
        const box = $('env-report');
        if (!env.sealed.length) { box.replaceChildren(); return; }
        const items = result.segments.map(s => {
            const label = { ok: '✓ intact', corrected: '✓ corrected', detected: '⚠ damage detected', refused: '✗ refused' }[s.status];
            let detail = '';
            if (s.status === 'corrected') detail = `Row ${s.corrected.word} was the only odd row and S had one bit set (bit ${s.corrected.bit}), so that bit was flipped back.`;
            else if (s.status === 'detected') detail = 'Column parity failed. This Kind has no row parity, so the bit cannot be located: ask for a resend.';
            else if (s.status === 'refused') detail = s.error.replace(/^segment \d+: /, '') + '. More than one flip, or a flip outside the body: the reader refuses rather than guess.';
            else if (env.flips.size && s.kind !== 3) detail = 'No damage seen. (Two flips in the same column cancel in T and slip past a segment without row parity.)';
            let content = '';
            if (s.status === 'ok' || s.status === 'corrected') {
                try {
                    if (s.kind === 2) { const back = F.shdccp2FromBytes(s.data); content = `re-hexed: ${back} ${back === HELLO ? '(byte-exact with the input frame)' : ''}`; }
                    else if (s.kind === 4) content = `text: “${new TextDecoder().decode(s.data)}”`;
                    else content = `${s.body.length} word(s): ${s.body.map(hex).join(' ')}`;
                } catch (e) { content = e.message; }
            }
            return h('li', { class: 'rep ' + s.status }, h('strong', {}, `Segment ${s.seq} · ${s.kindName}: ${label}`), detail ? h('p', {}, detail) : null, content ? h('p', { class: 'mono small' }, content) : null);
        });
        if (result.fatal) items.push(h('li', { class: 'rep refused' }, h('strong', {}, `✗ stream stops at word ${result.fatal.at}`), h('p', {}, result.fatal.error + '. The reader cannot find the next segment boundary.')));
        box.replaceChildren(h('ul', {}, items));
    }

    function renderGrid(words, role, result) {
        const box = $('env-grid');
        const seg = result.segments.find(s => s.kind === 3) || null;
        const cleanSeg = F.inspect(env.sealed).segments.find(s => s.kind === 3);
        if (!cleanSeg) { box.replaceChildren(h('p', { class: 'hint' }, 'Add a BLACKWELL_WORDS segment to see the 2-D parity grid.')); return; }
        const body = words.slice(cleanSeg.start + 1, cleanSeg.end);
        const S = seg ? seg.syndrome : 0n;
        const table = h('div', { class: 'pgrid', style: { '--cols': 64 } });
        body.forEach((w, j) => {
            const odd = !F.even(w);
            for (let b = 63; b >= 0; b--) {
                const on = ((w >> BigInt(b)) & 1n) === 1n;
                const col = ((S >> BigInt(b)) & 1n) === 1n;
                const hit = env.flips.has(`${cleanSeg.start + 1 + j}:${b}`);
                table.append(h('span', { class: 'pc' + (on ? ' on' : '') + (odd ? ' oddrow' : '') + (col ? ' synd' : '') + (odd && col ? ' cross' : '') + (hit ? ' hit' : ''), title: `B${j + 1} bit ${b}` }));
            }
        });
        for (let b = 63; b >= 0; b--) table.append(h('span', { class: 'pc srow' + (((S >> BigInt(b)) & 1n) ? ' synd on' : '') , title: `S bit ${b}` }));
        box.replaceChildren(
            h('div', { class: 'pgrid-wrap' },
                h('div', { class: 'pgrid-rows' }, ...body.map((w, j) => h('span', { class: F.even(w) ? '' : 'odd' }, `B${j + 1} ${F.even(w) ? 'even' : 'ODD'}`)), h('span', {}, 'S')),
                table),
            h('p', { class: 'hint' }, seg ? `Column syndrome S = ${hex(S)} · odd rows: ${seg.oddRows.length ? seg.oddRows.map(j => 'B' + (j + 1)).join(', ') : 'none'} · result: ${seg.status}` : 'The stream broke before this segment.'));
    }

    function injectFault(kind) {
        if (!env.sealed.length) return;
        env.flips.clear();
        const segs = F.inspect(env.sealed).segments;
        const r = n => Math.floor(Math.random() * n);
        const bw = segs.find(s => s.kind === 3), other = segs.find(s => s.kind !== 3);
        const bodyWord = s => s.start + 1 + r(s.end - s.start - 1);
        if (kind === 'one-blackwell' && bw) env.flips.add(`${bodyWord(bw)}:${r(64)}`);
        else if (kind === 'two-blackwell' && bw) { const w = bodyWord(bw), a = r(64); let b = r(64); while (b === a) b = r(64); env.flips.add(`${w}:${a}`); env.flips.add(`${w}:${b}`); }
        else if (kind === 'one-other' && other) env.flips.add(`${bodyWord(other)}:${r(64)}`);
        else if (kind === 'header') env.flips.add(`${(bw || segs[0]).start}:${32 + r(16)}`);
        else if (kind === 'column') {
            const s = segs.find(x => x.kind !== 3 && x.end - x.start - 1 >= 2) || bw;
            if (s) { const b = r(64), a = s.start + 1 + r(s.end - s.start - 1); let c = s.start + 1 + r(s.end - s.start - 1); while (c === a) c = s.start + 1 + r(s.end - s.start - 1); env.flips.add(`${a}:${b}`); env.flips.add(`${c}:${b}`); }
        }
        renderEnvelope();
    }

    // ===================================================================
    // 5 · Data tracer
    // ===================================================================
    const STAGES = [
        ['kernel', 'Kernel', 'layout'], ['pack', 'Pack', 'fields → R0'], ['header', 'Header', 'Form ID'], ['validate', 'Validate', 'mode rule'],
        ['seal', 'Seal', 'H · B · T'], ['transit', 'Transit', 'link'], ['check', 'Check', 'syndrome'], ['dispatch', 'Dispatch', 'nibble → mode'],
        ['unpack', 'Unpack', 'R0 → fields'], ['memory', 'Memory', 'bank write'],
    ];
    const tr = { steps: [], i: -1, timer: null, mem: { 1: [], 2: [], 3: [], 4: [], 5: [] }, slot: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, committed: false, source: 'workbench', seq: 0 };

    function traceSources() {
        const sel = $('tr-source');
        const opts = [h('option', { value: 'workbench' }, 'Workbench word (current)')];
        MODES.forEach(m => opts.push(h('option', { value: 'default:' + m.n }, `${m.roman} ${m.name} · reference example`)));
        USE_CASES.forEach((u, i) => { if (u.preset) opts.push(h('option', { value: 'uc:' + i }, `${MODES[u.mode - 1].roman} · ${u.title}`)); });
        sel.replaceChildren(...opts);
    }
    const DEFAULTS = JSON.parse(JSON.stringify(wbValues));
    function sourceValues(src) {
        if (src === 'workbench') return { mode: wbMode, values: { ...wbValues[wbMode] } };
        if (src.startsWith('default:')) { const n = +src.split(':')[1]; return { mode: n, values: { ...DEFAULTS[n] } }; }
        const u = USE_CASES[+src.split(':')[1]];
        return { mode: u.mode, values: { ...u.preset }, title: u.title };
    }

    function summarize(n, v) {
        if (n === 1) return `2q = (${v.A_w}, ${v.B_i}, ${v.C_j}, ${v.D_k})`;
        if (n === 2) return `L${v.Octree_Level} (${v.X}, ${v.Y}, ${v.Z})`;
        if (n === 3) return `⟨${v.Q1_Signifier}, ${v.Q2_Signified}, ${v.Q3_Context}⟩`;
        if (n === 4) return Array.from({ length: 12 }, (_, i) => v['Face_' + String(i + 1).padStart(2, '0') + '_State']).join('·');
        return `kind ${v.Kind} seq ${v.Sequence} 0x${v.Carried_Payload.toString(16).toUpperCase()}`;
    }

    function buildTrace(src, fault) {
        const { mode, values } = sourceValues(src);
        const k = KERNELS[mode], m = MODES[mode - 1];
        const steps = [];
        const regs = { R0: null, H: null, T: null, S: null, MODE: null };
        const push = (stage, title, body, log, extra = {}) => steps.push({ stage, title, body, log, regs: { ...regs }, ...extra });
        const fieldTable = k.fields.map(fd => `<tr><td><span class="swatch" style="background:${fieldColor(k, fd)}"></span></td><td class="mono">${fd.lo}–${fd.hi}</td><td class="mono">${esc(fd.name)}</td><td class="mono">${fd.type}</td></tr>`).join('');

        push('kernel', `Load kernel ${formHex(k.form)} ${k.name}`,
            `<p>The writer looks up the default kernel of Mode ${m.roman} ${m.name} (${m.solid}), <code>${k.file}</code>. Its <code>Bit_Allocation</code> says where every field goes. Bit 0 is the least significant bit.</p><table class="field-table">${fieldTable}</table>`,
            `kernel ${formHex(k.form)} "${k.name}" loaded: ${k.fields.length} fields`, { word: null, active: new Set() });

        let r0 = 0n;
        const packed = new Set();
        for (const fd of k.fields.filter(x => x.type !== 'multiplexer')) {
            const v = values[fd.name];
            const mask = (1n << BigInt(fd.width)) - 1n;
            const raw = BigInt(v) & mask;
            const shifted = raw << BigInt(fd.lo);
            r0 |= shifted; regs.R0 = r0; packed.add(fd.name);
            push('pack', `Pack ${fd.name}`,
                `<p><code>${esc(fd.name)}</code> = ${v} (${fd.type}, ${fd.width} bits)${fd.signed && v < 0 ? `; negative, so it is stored in two’s complement as ${raw} = ${v} + 2<sup>${fd.width}</sup>` : ''}.</p>
                 <p class="mono small">(${v} &amp; 0x${mask.toString(16).toUpperCase()}) &lt;&lt; ${fd.lo} = ${hex(shifted)}<br>R0 |= … → ${hex(r0)}</p>`,
                `pack ${fd.name}=${v} → bits ${fd.lo}-${fd.hi}; R0=${hex(r0)}`, { word: r0, active: new Set(packed), focus: fd.name });
        }
        r0 |= BigInt(k.form) << 60n; regs.R0 = r0; regs.MODE = `${m.roman} ${m.name}`;
        packed.add('Form_ID_Header');
        push('header', 'Write the Form ID header',
            `<p>The Form ID ${formHex(k.form)} goes in bits 60–63, so any reader can find the mode before it knows the layout.</p><p class="mono small">R0 |= ${formHex(k.form)} &lt;&lt; 60 → ${hex(r0)}<br>mode = (form == 0xF) ? 5 : (${k.form} &gt;&gt; 2) + 1 = ${m.n}</p>`,
            `header Form ${formHex(k.form)} → mode ${m.n} ${m.name}; R0=${hex(r0)}`, { word: r0, active: new Set(packed) });

        const reason = F.validate(k, values);
        if (reason) {
            push('validate', 'Validation fails: the writer refuses', `<p class="bad">${esc(reason)}.</p><p>The word never leaves the writer. Fix the fields in the workbench and trace again.</p>`,
                `validate: FAIL (${reason})`, { word: r0, end: true });
            return steps;
        }
        push('validate', 'Validate the payload',
            `<p>${k.check === 'hurwitz' ? 'Hurwitz rule: the four doubled coordinates share one parity.' : k.check === 'octree' ? `Octree rule: bits below level ${values.Octree_Level} are zero and the level is at most 18.` : 'This kernel puts no rule on its payload: every 60-bit value is a valid word.'} ✓</p>`,
            `validate: ok (${k.check || 'no rule'})`, { word: r0 });

        const seq = tr.seq++ & 0xFFFF;
        const H = F.headerWord(1, seq, 8), T = H ^ r0;
        regs.H = H;
        push('seal', 'Seal: Carrier header H',
            `<p>The tile is shipped as a one-word segment of Kind 1 (FIVE_MODES_TILES). The header is itself a Mode V Carrier tile:</p>
             <p class="mono small">Form 0xF · Frame 1 (first) · Kind 1 · Sequence ${seq} · Carried_Payload 8 bytes<br>H = ${hex(H)}</p>`,
            `seal: H=${hex(H)} (kind 1, seq ${seq}, 8 bytes)`, { word: H, kernel: KERNELS[5] });
        regs.T = T;
        push('seal', 'Seal: column parity T',
            `<p>T is the XOR of every word in the segment, so any reader can check it without knowing the Kind.</p><p class="mono small">T = H ⊕ B₁ = ${hex(H)} ⊕ ${hex(r0)} = ${hex(T)}</p>`,
            `seal: T=${hex(T)}; segment = [H, B1, T]`, { word: T, kernel: null });

        const sent = [H, r0, T];
        const recv = sent.slice();
        let flipWord = -1, flipBit = -1;
        if (fault === 'body') { flipWord = 1; flipBit = Math.floor(Math.random() * 64); }
        if (fault === 'header') { flipWord = 0; flipBit = 32 + Math.floor(Math.random() * 16); }
        if (flipWord >= 0) recv[flipWord] ^= 1n << BigInt(flipBit);
        push('transit', flipWord < 0 ? 'Transit over a clean link' : `Transit: bit ${flipBit} of ${flipWord ? 'B₁' : 'H'} flips`,
            `<p class="mono small">sent     ${sent.map(hex).join(' ')}<br>received ${recv.map(hex).join(' ')}</p>${flipWord < 0 ? '<p>All three words arrive unchanged.</p>' : `<p>Noise flipped bit ${flipBit} of ${flipWord ? 'the tile' : 'the header (its Sequence field)'}.</p>`}`,
            flipWord < 0 ? 'transit: clean' : `transit: bit ${flipBit} of word ${flipWord} flipped`,
            { word: recv[1], kernel: k, flipped: flipWord === 1 ? new Set([flipBit]) : new Set() });

        const S = recv[0] ^ recv[1] ^ recv[2];
        regs.S = S;
        if (S !== 0n) {
            push('check', 'Check: column parity fails',
                `<p class="mono small">S = H′ ⊕ B′₁ ⊕ T′ = ${hex(S)} ≠ 0</p><p>Kind 1 has no row parity, so the reader knows the segment is damaged but cannot tell which word or bit. It drops the segment and asks for a resend. Nothing reaches memory. (Blackwell segments, Kind 3, could have fixed this; try section 4.)</p>`,
                `check: S=${hex(S)} ≠ 0 → segment dropped, resend requested`, { word: recv[1], kernel: k, flipped: flipWord === 1 ? new Set([flipBit]) : new Set(), end: true });
            return steps;
        }
        push('check', 'Check: column parity holds',
            `<p class="mono small">header → Kind 1, Sequence ${seq}, 8 bytes → 1 body word<br>S = H′ ⊕ B′₁ ⊕ T′ = ${hex(S)}</p><p>S = 0: the segment is intact.</p>`,
            `check: S=0 → intact`, { word: recv[1], kernel: k });

        const form = F.readForm(recv[1]), rm = F.modeOfForm(form);
        push('dispatch', `Dispatch: Form ${formHex(form)} → ${rm.roman} ${rm.name}`,
            `<p>The reader looks only at bits 60–63, before it knows the layout:</p><p class="mono small">form = B₁ &gt;&gt; 60 = ${formHex(form)}<br>mode = ${form === 0xF ? '5 (form is 0xF)' : `(${form} &gt;&gt; 2) + 1 = ${rm.n}`} → ${rm.name} (${rm.solid})<br>route → Mode ${rm.roman} handler, default kernel ${formHex(KERNELS[rm.n].form)}</p>`,
            `dispatch: form ${formHex(form)} → mode ${rm.n} ${rm.name}`, { word: recv[1], kernel: k, active: new Set(['Form_ID_Header']) });

        const out = F.unpack(KERNELS[rm.n], recv[1]);
        const rows = KERNELS[rm.n].fields.map(fd => `<tr><td><span class="swatch" style="background:${fieldColor(k, fd)}"></span></td><td class="mono">${esc(fd.name)}</td><td class="mono">${out[fd.name]}</td><td class="mono small">(R0 &gt;&gt; ${fd.lo}) &amp; 0x${((1n << BigInt(fd.width)) - 1n).toString(16).toUpperCase()}${fd.signed ? ', sign-extended' : ''}</td></tr>`).join('');
        push('unpack', 'Unpack the fields',
            `<p>Each field is shifted down and masked; signed fields are sign-extended.</p><table class="field-table">${rows}</table>`,
            `unpack: ${KERNELS[rm.n].fields.filter(f => f.type !== 'multiplexer').map(f => `${f.name}=${out[f.name]}`).join(' ')}`, { word: recv[1], kernel: k });

        const slot = tr.slot[rm.n] % 4;
        const addr = 0x1000 * rm.n + 8 * slot;
        const summary = summarize(rm.n, out);
        push('memory', `Write to bank ${rm.roman} at 0x${addr.toString(16).toUpperCase()}`,
            `<p>The word lands in the ${rm.name} bank, slot ${slot}. In this teaching model each mode owns one bank at 0x${(0x1000 * rm.n).toString(16).toUpperCase()}, so storage is routed by nibble without parsing the layout.</p><p class="mono small">MEM[0x${addr.toString(16).toUpperCase()}] ← ${hex(recv[1])}</p>`,
            `memory: MEM[0x${addr.toString(16).toUpperCase()}] ← ${hex(recv[1])} (${rm.name})`,
            { word: recv[1], kernel: k, write: { mode: rm.n, slot, addr, word: recv[1], summary }, end: true });
        return steps;
    }

    function resetTrace() {
        stopPlay();
        // Keep the previous trace's write if it got that far.
        const prev = tr.steps[tr.i];
        if (prev && prev.write && !tr.committed) commitWrite(prev.write);
        tr.source = $('tr-source').value;
        tr.steps = buildTrace(tr.source, $('tr-fault').value);
        tr.i = -1; tr.committed = false;
        renderTrace();
    }
    function commitWrite(wr) {
        tr.mem[wr.mode][wr.slot] = wr;
        tr.slot[wr.mode] = wr.slot + 1;
        tr.committed = true;
    }
    function stepTrace(d) {
        const ni = Math.max(-1, Math.min(tr.steps.length - 1, tr.i + d));
        if (ni === tr.i) return false;
        tr.i = ni; renderTrace(); return true;
    }
    function stopPlay() { if (tr.timer) { clearTimeout(tr.timer); tr.timer = null; $('tr-play').textContent = '▶ Play'; } }
    function play() {
        if (tr.timer) { stopPlay(); return; }
        if (tr.i >= tr.steps.length - 1) resetTrace();
        $('tr-play').textContent = '❚❚ Pause';
        const go = () => { if (stepTrace(1) && tr.i < tr.steps.length - 1) tr.timer = setTimeout(go, +$('tr-speed').value); else stopPlay(); };
        tr.timer = setTimeout(go, 10);
    }

    function renderTrace() {
        const s = tr.steps[tr.i];
        const cur = s ? s.stage : null;
        const reached = new Set(tr.steps.slice(0, tr.i + 1).map(x => x.stage));
        const failedAt = s && s.end && s.stage !== 'memory' ? s.stage : null;
        $('tr-pipeline').replaceChildren(...STAGES.map(([id, name, sub], idx) => h('li', {
            class: 'stage' + (id === cur ? ' current' : reached.has(id) ? ' done' : '') + (id === failedAt ? ' failed' : ''),
        }, h('span', { class: 'snum' }, idx + 1), h('strong', {}, name), h('small', {}, sub))));
        $('tr-step-title').textContent = s ? s.title : 'Ready: press Step or Play';
        $('tr-step-counter').textContent = `step ${tr.i + 1} of ${tr.steps.length}`;
        $('tr-step-body').innerHTML = s ? s.body : '<p>The tracer follows the word chosen above. Pick a fault to see what the reader does with damage.</p>';
        $('tr-back').disabled = tr.i < 0; $('tr-step').disabled = tr.i >= tr.steps.length - 1;
        const kernel = s && 'kernel' in s ? s.kernel : KERNELS[sourceValues(tr.source).mode];
        bitMap($('tr-bits'), s ? s.word : null, kernel, { active: s && s.active, flipped: s && s.flipped });
        const regs = s ? s.regs : {};
        const note = { R0: 'working register (tile)', H: 'Carrier header', T: 'column parity', S: 'receiver syndrome', MODE: 'dispatch result' };
        $('tr-regs').replaceChildren(h('tbody', {}, ...['R0', 'H', 'T', 'S', 'MODE'].map(r => h('tr', { class: regs[r] != null ? 'set' : '' },
            h('th', { class: 'mono' }, r), h('td', { class: 'mono' }, regs[r] == null ? '—' : typeof regs[r] === 'bigint' ? hex(regs[r]) : regs[r]), h('td', { class: 'small' }, note[r])))));
        const mem = JSON.parse(JSON.stringify(tr.mem, (k, v) => typeof v === 'bigint' ? hex(v) : v));
        if (s && s.write) mem[s.write.mode][s.write.slot] = { ...s.write, word: hex(s.write.word), fresh: true };
        $('tr-memory').replaceChildren(...MODES.map(m => h('div', { class: 'bank', style: { '--c': m.color } },
            h('div', { class: 'bank-head' }, `${m.roman} ${m.name} · 0x${(0x1000 * m.n).toString(16).toUpperCase()}`),
            ...[0, 1, 2, 3].map(sl => { const w = mem[m.n][sl]; return h('div', { class: 'slot' + (w && w.fresh ? ' fresh' : '') },
                h('span', { class: 'mono addr' }, '0x' + (0x1000 * m.n + 8 * sl).toString(16).toUpperCase()),
                h('span', { class: 'mono' }, w ? w.word : '················'), h('span', { class: 'small' }, w ? w.summary : '')); }))));
        $('tr-log').replaceChildren(...tr.steps.slice(0, tr.i + 1).map((x, i) => h('li', { class: i === tr.i ? 'current' : '' }, x.log)));
    }

    // ===================================================================
    // 6 · Use cases
    // ===================================================================
    let ucFilter = 'all';
    function renderUseCases() {
        const q = $('uc-search').value.trim().toLowerCase();
        const list = USE_CASES.map((u, i) => ({ u, i })).filter(({ u }) =>
            (ucFilter === 'all' || String(u.mode) === ucFilter) &&
            (!q || (u.title + ' ' + u.text + ' ' + (u.how || '')).toLowerCase().includes(q)));
        $('uc-count').textContent = `${list.length} of ${USE_CASES.length} use cases`;
        $('uc-list').replaceChildren(...list.map(({ u, i }) => {
            const m = MODES[u.mode - 1];
            return h('article', { class: 'uc', style: { '--c': m ? m.color : '#e2e8f0' } },
                h('div', { class: 'uc-head' }, m ? modeBadge(m) : h('span', { class: 'mode-badge', style: { '--c': '#e2e8f0' } }, 'Across modes')),
                h('h3', {}, u.title), h('p', {}, u.text),
                u.how ? h('p', { class: 'how' }, u.how) : null,
                u.kernel ? h('p', { class: 'how' }, 'Kernel: ' + u.kernel) : null,
                h('div', { class: 'row-buttons' },
                    u.preset ? h('button', { type: 'button', class: 'btn small', onclick: () => { wbValues[u.mode] = { ...u.preset }; selectWorkbench(u.mode); $('workbench').scrollIntoView(); } }, 'Open in workbench') : null,
                    u.preset ? h('button', { type: 'button', class: 'btn small', onclick: () => { $('tr-source').value = 'uc:' + i; resetTrace(); $('tracer').scrollIntoView(); } }, 'Trace it') : null,
                    u.envelope ? h('button', { type: 'button', class: 'btn small', onclick: () => $('envelope').scrollIntoView() }, 'Open envelope lab') : null));
        }));
    }
    function buildChips() {
        const chips = [['all', 'All'], ...MODES.map(m => [String(m.n), `${m.roman} ${m.name}`]), ['0', 'Across modes']];
        $('uc-chips').replaceChildren(...chips.map(([v, label]) => h('button', {
            type: 'button', class: 'chip', 'aria-pressed': String(v === ucFilter), 'data-filter': v,
            style: v !== 'all' && v !== '0' ? { '--c': MODES[+v - 1].color } : null,
            onclick: () => { ucFilter = v; buildChips(); renderUseCases(); },
        }, label)));
    }

    // ===================================================================
    // Boot
    // ===================================================================
    function boot() {
        buildModeTabs($('mode-tabs'), selectViewMode, viewMode);
        renderModeDetail(viewMode);
        buildFormGrid();
        vefTable();
        ['sch-p', 'sch-q'].forEach(id => $(id).addEventListener('input', schlafli));
        schlafli();

        buildModeTabs($('wb-tabs'), selectWorkbench, wbMode);
        selectWorkbench(wbMode);
        $('wb-random').addEventListener('click', () => { wbValues[wbMode] = randomValues(wbMode); selectWorkbench(wbMode); });
        $('wb-decode').addEventListener('submit', decodeWord);
        $('wb-to-tracer').addEventListener('click', () => { $('tr-source').value = 'workbench'; resetTrace(); $('tracer').scrollIntoView(); });
        $('wb-to-envelope').addEventListener('click', () => {
            let w; try { w = wbWord(); } catch (e) { return; }
            env.segments.push({ kind: 'FIVE_MODES_TILES', text: hex(w) });
            renderSegments(); reseal(); $('envelope').scrollIntoView();
        });

        $('env-add').addEventListener('click', () => { env.segments.push(defaultSegment($('env-add-kind').value)); renderSegments(); reseal(); });
        $('env-reset').addEventListener('click', resetEnvelope);
        $('env-heal').addEventListener('click', () => { env.flips.clear(); renderEnvelope(); });
        document.querySelectorAll('[data-fault]').forEach(b => b.addEventListener('click', () => injectFault(b.dataset.fault)));
        resetEnvelope();

        traceSources();
        $('tr-source').addEventListener('change', resetTrace);
        $('tr-fault').addEventListener('change', resetTrace);
        $('tr-reset').addEventListener('click', resetTrace);
        $('tr-step').addEventListener('click', () => { stopPlay(); stepTrace(1); });
        $('tr-back').addEventListener('click', () => { stopPlay(); stepTrace(-1); });
        $('tr-play').addEventListener('click', play);
        resetTrace();

        buildChips();
        $('uc-search').addEventListener('input', renderUseCases);
        renderUseCases();

        renderMath(document.body);
        viewer.start();
        window.__fiveModesReady = true;
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
