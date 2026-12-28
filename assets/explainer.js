/***********************************************************************
         * 0. MATH TYPESETTING (KaTeX auto-render with a plain-text fallback)
         ***********************************************************************/
        // Formulas are written as $...$ (inline) or $$...$$ (display) in the markup and in the
        // strings below. Call typesetMath() on any element whose text is replaced at runtime.
        const KATEX_OPTIONS = {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false }
            ],
            throwOnError: false,
            ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option'],
            ignoredClasses: ['katex', 'no-math']
        };

        // Operators and relations carry their own spacing; a space after a command is ignored, as in TeX.
        const TEX_SYMBOLS = {
            times: ' × ', in: ' ∈ ', pm: ' ± ', bmod: ' mod ', cos: ' cos ', sin: ' sin ',
            Theta: 'Θ', Phi: 'Φ', Delta: 'Δ', tau: 'τ', omega: 'ω'
        };
        const SUPERSCRIPT_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
        const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';

        // Used only if KaTeX failed to load: shows readable Unicode instead of LaTeX source.
        function texToPlain(tex) {
            return tex
                .replace(/\\text\{([^}]*)\}/g, '$1')
                .replace(/\\mathbb\{Z\}/g, 'ℤ')
                .replace(/\^\\circ/g, '°')
                .replace(/\\([A-Za-z]+) ?/g, (match, name) => TEX_SYMBOLS[name] ?? match)
                .replace(/\\([{}])/g, '$1')
                .replace(/\^\{?(\d+)\}?/g, (match, digits) => [...digits].map(d => SUPERSCRIPT_DIGITS[d]).join(''))
                .replace(/_\{?(\d)\}?/g, (match, digit) => SUBSCRIPT_DIGITS[digit])
                .replace(/_\{([^}]*)\}/g, '_$1')
                .replace(/\s+/g, ' ')
                .replace(/\( /g, '(')
                .trim();
        }

        function plainMathFallback(root) {
            const skip = new Set(KATEX_OPTIONS.ignoredTags.map(tag => tag.toUpperCase()));
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
                acceptNode(node) {
                    for (let el = node.parentElement; el && el !== root.parentElement; el = el.parentElement) {
                        if (skip.has(el.tagName)) return NodeFilter.FILTER_REJECT;
                    }
                    return node.nodeValue.includes('$') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
                }
            });
            const nodes = [];
            while (walker.nextNode()) nodes.push(walker.currentNode);
            nodes.forEach(node => {
                node.nodeValue = node.nodeValue.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (match, display, inline) => texToPlain(display || inline));
            });
        }

        function typesetMath(element) {
            if (!element) return;
            if (typeof window.renderMathInElement === 'function') {
                try {
                    window.renderMathInElement(element, KATEX_OPTIONS);
                    return;
                } catch (_) { /* Fall back to plain text below. */ }
            }
            plainMathFallback(element);
        }

        function setMathText(id, value) {
            const el = document.getElementById(id);
            if (!el) return;
            el.textContent = value;
            typesetMath(el);
        }

        /***********************************************************************
         * 1. GLOBAL STATE & CONCEPT SEEDS (64-BIT BIG-ENDIAN SPLIT INTO 4x16b)
         ***********************************************************************/
        // We store each 64-bit register as four 16-bit unsigned slabs: [Z3, Z2, Z1, Z0]
        // The concept words use default layout 5, III Meaning (Form 8): signifier [15:0], signified [31:16], context [47:32].
        // Their values are picked by hand, and the ECC field [59:48] stays 0 because no rule for filling it is specified yet.
        const CONCEPT_PRESETS = {
            cat:      { label: '"cat"',      layout: 'meaning', slabs: [0x8000, 0x6A01, 0x8520, 0x0012], theta: 42,  phi: 18 },
            dog:      { label: '"dog"',      layout: 'meaning', slabs: [0x8000, 0x6A01, 0x8520, 0x0018], theta: 42,  phi: 24 },
            wolf:     { label: '"wolf"',     layout: 'meaning', slabs: [0x8000, 0x6A01, 0x8522, 0x0038], theta: 44,  phi: 56 },
            car:      { label: '"car"',      layout: 'meaning', slabs: [0x8000, 0x9104, 0x11B0, 0x00C4], theta: 215, phi: 196 },
            pi_float: { label: 'π (Form 3)', layout: 'einstein-tile', slabs: [0x3000, 0x0000, 0x4049, 0x0FDB], theta: 90,  phi: 45 }
        };

        const { LAYOUTS, byId: LAYOUT_BY_ID, EXAMPLES: LAYOUT_EXAMPLES, STYLES } = window.KernelLayouts;

        let currentSlabs = [...CONCEPT_PRESETS.cat.slabs];
        let currentLayout = 'meaning';
        let activeSlabFilter = 'all';

        // Plain names for the fields whose names in default_layouts.json are short.
        const FIELD_LABELS = {
            form_id: 'Form ID', q1: 'signifier', q2: 'signified', q3: 'context', ecc: 'ECC', quat32: 'quaternion (32 bits)', payload16: 'payload (16 bits)',
            rx: 'mod 881', ry: 'mod 883', rz: 'mod 887', r1: 'zero', r2: 'zero', r3: 'zero', halo: 'South Halo', a_w: 'a (w)', b_i: 'b (i)', c_j: 'c (j)', d_k: 'd (k)'
        };
        const fieldLabel = f => FIELD_LABELS[f.name] || f.name.replace(/^face(\d+)$/, 'engine $1').replace(/_/g, ' ');
        const FIELD_COLORS = ['#22d3ee', '#c084fc', '#34d399', '#fbbf24', '#60a5fa', '#f472b6', '#a3e635', '#fb923c'];
        const fieldColor = f => f.name === 'form_id' ? '#fda4af'
            : f.zero ? '#94a3b8'
            : FIELD_COLORS[LAYOUT_BY_ID[currentLayout].fields.filter(x => x.name !== 'form_id' && !x.zero).findIndex(x => x.name === f.name) % FIELD_COLORS.length];
        const currentWord = () => currentSlabs.reduce((w, s) => (w << 16n) | BigInt(s), 0n);
        const wordToSlabs = w => [48n, 32n, 16n, 0n].map(s => Number((w >> s) & 0xFFFFn));

        /***********************************************************************
         * 2. MODULE 00: 7-STAGE PIPELINE TRACER
         ***********************************************************************/
        const PIPELINE_STAGES = [
            {
                step: 1,
                short: '01. Ingest',
                title: '1. Symbolic or Tensor Ingestion (Bypassing Raw ASCII)',
                hw: 'Target: SHD-CCP Compiler / Grand Codex Encoder',
                desc: 'Instead of slicing text into arbitrary sub-word tokens or raw 1960s ASCII bytes, the encoder identifies either the concept’s invariant structural coordinates in the Grand Codex OR slices a 4D tensor into a Quad-Slice v = [w, x, y, z].',
                takeaway: 'Key Takeaway: We eliminate the "Alphabetical Phonebook" scrambling tax before a single bit hits the compute engine.',
                code: `// Input Concept: "cat" vs "dog"\n// Legacy ASCII: "cat" = 0x636174, "dog" = 0x646F67 (9 bits apart, random)\n// SHD-CCP Compiler Output:\nuint64_t seed_cat = 0x80006A0185200012ULL; // III Meaning, Form 8\nuint64_t seed_dog = 0x80006A0185200018ULL;`
            },
            {
                step: 2,
                short: '02. Pseudo-FPGA',
                title: '2. Pseudo-FPGA 64-Bit Register Allocation (Kind and Form ID Routing)',
                hw: 'Target: 64-Bit Register, Twelve Default Layouts',
                desc: 'The 64-bit register acts as a polymorphic pseudo-FPGA: the same 64 bits can hold any of twelve default layouts. The Kind, in the header of the envelope that carries the word, names the layout or the family it belongs to. The 4-bit Form ID, always at bits 60–63, then says how that layout reads the rest. In the five default kernels (Kind 1) the Form alone picks the layout: 0–3 Signal, 4–7 Address, 8–11 Meaning, 12–14 Memory, 15 Carrier.',
                takeaway: 'Key Takeaway: The Form ID is always the first hex digit, so a reader can route a word before it knows the rest of the layout.',
                code: `unsigned form = word >> 60;          // bits [63:60] in all twelve layouts\n\n// Kind 1: the Form picks the default kernel\nint mode = (form == 15) ? 5 : (form >> 2) + 1;\n\n// "cat" is Form 8, so mode 3, III Meaning:\nuint16_t signifier = word;           // [15:00]\nuint16_t signified = word >> 16;     // [31:16]\nuint16_t context   = word >> 32;     // [47:32]\nuint16_t ecc       = (word >> 48) & 0xFFF; // [59:48]`
            },
            {
                step: 3,
                short: '03. 4×4×4 Cube',
                title: '3. Bijective $4 \\times 4 \\times 4$ Voxel Lattice & 8 Ghost Cubes ($\\mathbb{Z}_4^3$ Ring)',
                hw: 'Target: 3D Spatial LUT & 2D Planar Slab Kernels',
                desc: 'Because $4 \\times 4 \\times 4 = 64$, bit index $i \\in [0, 63]$ maps bijectively to the 3D coordinate $(x, y, z) \\in \\{0,1,2,3\\}^3$ via the base-4 decomposition $i = 16z + 4y + x$. The primary cube is surrounded by 8 bounding Ghost Cubes that enforce modular wrap-around ($x \\pm 1 \\bmod 4$) without edge clipping.',
                takeaway: 'Key Takeaway: Every 16-bit slab is a physical $4 \\times 4$ horizontal Z-layer, allowing 2D geometric kernels to execute in 1 cycle.',
                code: `// Base-4 Bijection: bit_index = 16*z + 4*y + x\ninline int coordToBit(int x, int y, int z) {\n  return ((z & 3) << 4) | ((y & 3) << 2) | (x & 3);\n}\n// Applying 2D Inner Core Kernel (0x0660) to Slab Z=3:\nreg.z3_upper ^= 0x0660;`
            },
            {
                step: 4,
                short: '04. Torus Pump',
                title: '4. Toroidal Manifold Projection & 720:1 Spinor Pathing',
                hw: 'Target: Torsional Markov Pump ($T^2$ Manifold)',
                desc: 'The discrete $4 \\times 4 \\times 4$ cube projects onto a continuous torus $T^2 = S^1 \\times S^1$. For a III Meaning word, the signified (slab Z=1) sets the major toroidal angle $\\Theta$ (ontological family), and the signifier (slab Z=0) sets the minor poloidal angle $\\Phi$ (fine variation). State transitions flow along Frenet-Serret helical geodesics.',
                takeaway: 'Key Takeaway: "cat" and "dog" share $\\Theta = 42^\\circ$ on the major ring and differ only by $\\Delta\\Phi = 6^\\circ$ on the minor poloidal ring.',
                code: `// Toroidal Projection from 64-bit Register:\ndouble Theta = ((reg >> 16) & 0xFFFF) * (2.0 * M_PI / 65536.0);\ndouble Phi   = (reg & 0xFFFF) * (2.0 * M_PI / 65536.0);\n// "cat" vs "dog": ΔTheta = 0.000 rad, ΔPhi = 0.104 rad (6 deg)`
            },
            {
                step: 5,
                short: '05. Cymatic',
                title: '5. 4-Phase Cymatic Cascade & Tri-Tier Governance',
                hw: 'Target: GPU Vertex Shaders & (3,7) Torus Knot Core',
                desc: 'Three Micro-Agents (A: $0^\\circ$ Master Clock, B: $+120^\\circ$, C: $-120^\\circ$) project the seed into 3D waves, governed by the Meso TQF Sieve triangle and bounced orthogonally via qTri() inside the $4 \\times 4 \\times 4$ Macro Manhattan $L_1$ matrix before colliding at the central $(3,7)$ Torus Knot.',
                takeaway: 'Key Takeaway: Symmetric forward ($+\\omega$) and inverse ($-\\omega$) streams annihilate to $\\Delta T = 0$; any skew returns up the Zeta-Pole.',
                code: `// Tri-Tier Equilibrium Check at Zero-Point (0,0,0):\nconst double derivedMacroFreq = state.agents.A.frequency;\ndouble tqfSkew = abs(T_A - T_B) + abs(T_B - T_C) + abs(T_C - T_A);\nuint16_t delta_T = (tqfSkew == 0) ? 0 : quantizeError(tqfSkew);`
            },
            {
                step: 6,
                short: '06. LPF+Falcon',
                title: '6. 128-Bit LPF Encapsulation & Post-Quantum Falcon Chaining',
                hw: 'Target: Network Phy / Falcon-512 & Falcon-1024 Signer',
                desc: 'The 64-bit core register is framed by a 32-bit Header and 32-bit CRC32 Footer to form a 16-Byte (128-bit) Logical Packet Frame (LPF). It is then cryptographically chained using post-quantum Falcon-512 (1,348 B chained) or Falcon-1024 (2,576 B chained).',
                takeaway: 'Key Takeaway: At 1 Gbps, Chained-512 transmits in 10.78 μs (92,730 packets/sec)—nearly 1,000× faster than the 10ms target.',
                code: `// Logical Packet Frame (LPF = 16 Bytes / 128 Bits)\nstruct LPF_128 {\n  uint32_t header_meta;  // 4 Bytes (Routing / Version)\n  uint64_t shd_ccp_core; // 8 Bytes (64-Bit Cubic Register)\n  uint32_t crc32_footer; // 4 Bytes (Hardware Integrity)\n}; // + Falcon-512 Sig (666B) + PrevSig (666B) = 1,348 Bytes`
            },
            {
                step: 7,
                short: '07. O(1) ALU',
                title: '7. Single-Cycle $O(1)$ Hardware ALU Execution',
                hw: 'Target: Standard 64-Bit CPU / FPGA ALU Register',
                desc: 'At the receiving node, computing semantic similarity or reconstructing lossless tensors requires zero matrix multiplications. A single 64-bit bitwise XOR followed by POPCNT measures exact topological distance across any hierarchy tier in 1 CPU clock cycle.',
                takeaway: 'Key Takeaway: Emergence is no longer brute-forced at runtime because the 64-bit integer itself is strictly geometric.',
                code: `// Single-Cycle O(1) Semantic Similarity in Hardware:\nuint64_t diff = seed_cat ^ seed_dog; // 0x0000_0000_0000_000A\nint macro_dist = __builtin_popcountll(diff & 0xFFFFFFFFFFFF0000ULL); // 0!\nint fine_dist  = __builtin_popcountll(diff & 0x000000000000FFFFULL); // 2 bits`
            }
        ];

        let currentPipelineIdx = 0;

        function renderPipelineStage() {
            const pillsContainer = document.getElementById('pipeline-pills');
            if (!pillsContainer) return;

            pillsContainer.innerHTML = PIPELINE_STAGES.map((st, idx) => {
                const active = idx === currentPipelineIdx;
                return `<button type="button" onclick="setPipelineStage(${idx})" aria-current="${active ? 'step' : 'false'}" class="p-2.5 rounded-xl text-left font-mono text-xs border transition cursor-pointer ${
                    active
                        ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-md shadow-cyan-500/10'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }">
                    <div class="text-[10px] ${active ? 'text-cyan-300' : 'text-slate-500'}">STEP 0${st.step}</div>
                    <div class="font-bold truncate mt-0.5">${st.short}</div>
                </button>`;
            }).join('');

            const stage = PIPELINE_STAGES[currentPipelineIdx];
            const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
            setTxt('pipe-stage-badge', `STAGE ${stage.step} OF 7`);
            setMathText('pipe-stage-hw', stage.hw);
            setMathText('pipe-stage-title', stage.title);
            setMathText('pipe-stage-desc', stage.desc);
            setMathText('pipe-stage-takeaway', stage.takeaway);
            setTxt('pipe-stage-code', stage.code);
        }

        function setPipelineStage(idx) {
            currentPipelineIdx = idx;
            renderPipelineStage();
        }

        function stepPipeline(delta) {
            currentPipelineIdx = (currentPipelineIdx + delta + PIPELINE_STAGES.length) % PIPELINE_STAGES.length;
            renderPipelineStage();
        }

        /***********************************************************************
         * 3. MODULE 01: ASCII TRAP INTERACTIVE LAB
         ***********************************************************************/
        const ASCII_PAIRS = {
            cat_dog: {
                labelA: '"cat"', bitsA: '01100011 01100001 01110100 (0x636174)',
                labelB: '"dog"', bitsB: '01100100 01101111 01100111 (0x646F67)',
                hamming: '9 bits flipped (Zero shared letters)',
                asciiVerdict: 'High Entropy Scrambling',
                asciiExp: 'In raw ASCII, "cat" and "dog" share zero characters in position and differ by 9 bits. A neural network fed raw ASCII must spend massive parameter layers unlearning this arbitrary spelling difference.',
                shdHexA: '0x8000_6A01_8520_0012',
                shdHexB: '0x8000_6A01_8520_0018',
                shdXor: '0x0000_0000_0000 (100% Match in Upper 48b!)',
                shdVerdict: 'Identical Major Orbit ($\\Theta = 42^\\circ$)',
                shdExp: 'Written as III Meaning words (Form 8), "cat" and "dog" share the same context (0x6A01) and the same signified (0x8520), which sets the major orbit. Only 2 bits differ, both in the signifier, the lowest 16 bits.'
            },
            cat_car: {
                labelA: '"cat"', bitsA: '01100011 01100001 01110100 (0x636174)',
                labelB: '"car"', bitsB: '01100011 01100001 01110010 (0x636172)',
                hamming: 'Only 2 bits flipped! (Deceptive Trap)',
                asciiVerdict: 'Deceptive Bit Proximity',
                asciiExp: 'Because "cat" and "car" share the letters "c-a-", their raw ASCII binary differs by only 2 bits! A byte-level model starts with the false assumption that a feline and an automobile are nearly identical.',
                shdHexA: '0x8000_6A01_8520_0012',
                shdHexB: '0x8000_9104_11B0_00C4',
                shdXor: '0x0000_FB05_9490 (14 Bits Flipped)',
                shdVerdict: 'Antipodal Orbits ($\\Delta\\Theta = 173^\\circ$)',
                shdExp: 'SHD-CCP places "cat" (living mammal) and "car" (mechanical vehicle) in opposite octants of the $4 \\times 4 \\times 4$ cube and antipodal rings on the torus. A single hardware XOR immediately separates them.'
            },
            gold_silver: {
                labelA: '"Gold"', bitsA: '01000111 01101111 01101100 01100100',
                labelB: '"Silver"', bitsB: '01010011 01101001 01101100 01110110...',
                hamming: '14+ bits flipped (Filed by Spelling)',
                asciiVerdict: 'Alphabetical Phonebook',
                asciiExp: 'In an alphabetical phonebook, "Gold" sits next to "Gadolinium" and "Silver" sits next to "Silicon". Spelling hides the fact that both are Group 11 coinage metals with $d^{10}s^1$ valence shells.',
                shdHexA: '0x8000_8820_4C10_002A',
                shdHexB: '0x8000_8820_4C10_001A',
                shdXor: '0x0000_0000_0000 (Identical Group 11 Track)',
                shdVerdict: '3D Periodic Table Orbit',
                shdExp: 'Just like the Periodic Table aligns Copper, Silver, and Gold in a single column, SHD-CCP puts what they share in the context and signified fields, bits [47:16], and varies only the signifier in [15:00].'
            }
        };

        function selectAsciiPair(key) {
            const p = ASCII_PAIRS[key];
            if (!p) return;
            ['cat_dog', 'cat_car', 'gold_silver'].forEach(k => {
                const btn = document.getElementById('pair-btn-' + k);
                if (btn) {
                    btn.className = (k === key)
                        ? 'px-3 py-1.5 rounded-xl text-xs font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-pointer'
                        : 'px-3 py-1.5 rounded-xl text-xs font-mono bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer';
                }
            });
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('ascii-label-a', p.labelA);
            setTxt('ascii-bits-a', p.bitsA);
            setTxt('ascii-label-b', p.labelB);
            setTxt('ascii-bits-b', p.bitsB);
            setTxt('ascii-hamming', p.hamming);
            setTxt('ascii-verdict-badge', p.asciiVerdict);
            setMathText('ascii-explanation', p.asciiExp);

            setTxt('shd-label-a', p.labelA);
            setTxt('shd-hex-a', p.shdHexA);
            setTxt('shd-label-b', p.labelB);
            setTxt('shd-hex-b', p.shdHexB);
            setTxt('shd-upper-xor', p.shdXor);
            setMathText('shd-verdict-badge', p.shdVerdict);
            setMathText('shd-explanation', p.shdExp);
        }

        /***********************************************************************
         * 4. MODULE 02: 64-BIT CUBIC REGISTER, PSEUDO-FPGA & 2D KERNEL DESIGNER
         ***********************************************************************/
        function getBit(bitIndex) {
            const slabIdx = 3 - Math.floor(bitIndex / 16); // Z=3 is slabs[0], Z=0 is slabs[3]
            const offset = bitIndex % 16;
            return (currentSlabs[slabIdx] >> offset) & 1;
        }

        function toggleBit(bitIndex) {
            const slabIdx = 3 - Math.floor(bitIndex / 16);
            const offset = bitIndex % 16;
            currentSlabs[slabIdx] ^= (1 << offset);
            currentSlabs[slabIdx] &= 0xFFFF;
            const active = document.activeElement;
            const grid = active && active.closest('#bit-grid-container, #planar-slabs-container');
            refreshAllRegisterViews();
            if (grid) {
                const replacement = grid.querySelector('[data-bit-index="' + bitIndex + '"]');
                if (replacement) replacement.focus({ preventScroll: true });
            }
        }

        function formatHex16(v) {
            return (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
        }

        function renderLayoutButtons() {
            const container = document.getElementById('layout-buttons');
            if (!container) return;
            container.innerHTML = LAYOUTS.map(l => {
                const active = l.id === currentLayout;
                const forms = l.forms[0] === l.forms[1] ? `Form ${l.forms[0]}` : `Forms ${l.forms[0]}–${l.forms[1]}`;
                const kinds = l.kinds.length ? `Kind ${l.kinds.join(', ')}` : 'no Kind yet';
                return `<button type="button" id="layout-btn-${l.id}" onclick="setKernelLayout('${l.id}')" aria-pressed="${active}" class="p-2.5 rounded-xl text-left border transition cursor-pointer ${active ? 'bg-cyan-500/15 border-cyan-500/50' : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'}">
                    <div class="text-[11px] font-mono ${l.legacy ? 'text-slate-400' : 'text-cyan-300'} font-bold">${l.number} · ${forms} · ${kinds}</div>
                    <div class="text-xs text-white font-semibold mt-0.5">${l.name}</div>
                    <div class="text-[11px] text-slate-400 mt-1">${l.holds}</div>
                </button>`;
            }).join('');
        }

        // Shows the layout's own example word, since a word made for one layout means nothing in another.
        function setKernelLayout(id) {
            if (!LAYOUT_BY_ID[id]) return;
            const hadFocus = document.activeElement && document.activeElement.id.startsWith('layout-btn-');
            currentLayout = id;
            currentSlabs = wordToSlabs(LAYOUT_EXAMPLES[id].word);
            renderLayoutButtons();
            if (hadFocus) document.getElementById('layout-btn-' + id).focus({ preventScroll: true });
            refreshAllRegisterViews();
        }

        function loadConceptPreset(key) {
            const preset = CONCEPT_PRESETS[key];
            if (!preset) return;
            currentLayout = preset.layout;
            currentSlabs = [...preset.slabs];
            renderLayoutButtons();
            const thetaSlider = document.getElementById('torus-theta-slider');
            const phiSlider = document.getElementById('torus-phi-slider');
            if (thetaSlider && phiSlider) {
                thetaSlider.value = preset.theta;
                phiSlider.value = preset.phi;
                updateTorusSliders();
            }
            refreshAllRegisterViews();
        }

        function setSlabFilter(filterVal) {
            activeSlabFilter = filterVal;
            update3DCubeVoxels();
        }

        function apply2DKernel(mask16) {
            const targetEl = document.getElementById('kernel-target-slab');
            const opEl = document.getElementById('kernel-op-mode');
            const target = targetEl ? targetEl.value : 'all';
            const op = opEl ? opEl.value : 'write';

            for (let z = 0; z < 4; z++) {
                if (target === 'all' || parseInt(target, 10) === z) {
                    const idx = 3 - z;
                    if (op === 'write') currentSlabs[idx] = mask16 & 0xFFFF;
                    else if (op === 'xor') currentSlabs[idx] = (currentSlabs[idx] ^ mask16) & 0xFFFF;
                    else if (op === 'or')  currentSlabs[idx] = (currentSlabs[idx] | mask16) & 0xFFFF;
                    else if (op === 'and') currentSlabs[idx] = (currentSlabs[idx] & mask16) & 0xFFFF;
                }
            }
            refreshAllRegisterViews();
        }

        function rotate2DSlabs90() {
            const targetEl = document.getElementById('kernel-target-slab');
            const target = targetEl ? targetEl.value : 'all';

            for (let z = 0; z < 4; z++) {
                if (target === 'all' || parseInt(target, 10) === z) {
                    const idx = 3 - z;
                    const oldSlab = currentSlabs[idx];
                    let newSlab = 0;
                    for (let y = 0; y < 4; y++) {
                        for (let x = 0; x < 4; x++) {
                            const oldBit = (oldSlab >> (y * 4 + x)) & 1;
                            const newX = 3 - y;
                            const newY = x;
                            if (oldBit) {
                                newSlab |= (1 << (newY * 4 + newX));
                            }
                        }
                    }
                    currentSlabs[idx] = newSlab & 0xFFFF;
                }
            }
            refreshAllRegisterViews();
        }

        function refreshAllRegisterViews() {
            const hexStr = `0x${formatHex16(currentSlabs[0])}_${formatHex16(currentSlabs[1])}_${formatHex16(currentSlabs[2])}_${formatHex16(currentSlabs[3])}`;
            const hexEl = document.getElementById('live-register-hex');
            if (hexEl) hexEl.textContent = hexStr;

            let pop = 0;
            for (let i = 0; i < 64; i++) pop += getBit(i);
            const popEl = document.getElementById('live-register-popcnt');
            if (popEl) popEl.textContent = `${pop} / 64 bits`;

            const layout = LAYOUT_BY_ID[currentLayout];
            const word = currentWord();
            const fault = window.KernelLayouts.problem(currentLayout, word);
            const badgeEl = document.getElementById('layout-badge');
            if (badgeEl) badgeEl.textContent = `${layout.legacy ? 'Legacy layout' : 'Layout'} ${layout.number} · ${layout.name}`;
            const statusEl = document.getElementById('layout-status');
            if (statusEl) {
                const preset = Object.values(CONCEPT_PRESETS).find(p => p.slabs.every((s, i) => s === currentSlabs[i]));
                statusEl.textContent = fault ? `Not valid in layout ${layout.number}: ${fault}.`
                    : word === LAYOUT_EXAMPLES[currentLayout].word ? LAYOUT_EXAMPLES[currentLayout].says
                    : preset ? `The guide’s example word for ${preset.label}. Its numbers are picked by hand.`
                    : `This word is valid in layout ${layout.number}.`;
                statusEl.className = `text-xs ${fault ? 'text-amber-300' : 'text-slate-300'}`;
            }

            const cardsContainer = document.getElementById('layout-field-cards');
            if (cardsContainer) {
                const values = window.KernelLayouts.unpack(currentLayout, word);
                cardsContainer.innerHTML = layout.fields.map(f => {
                    const v = values[f.name];
                    const range = f.width === 1 ? `[${f.lsb}]` : `[${f.lsb + f.width - 1}:${f.lsb}]`;
                    const note = f.name === 'style' ? ` ${STYLES[v] || ''}` : f.width >= 8 && !f.signed ? ` · 0x${v.toString(16).toUpperCase()}` : '';
                    return `<div class="p-2 rounded-lg border bg-black/30 font-mono text-[11px]" style="border-color:${fieldColor(f)}66">
                        <div class="flex items-center justify-between gap-2" style="color:${fieldColor(f)}"><span class="font-bold">${fieldLabel(f)}</span><span>${range}</span></div>
                        <div class="text-white break-all">${v}${note}</div>
                    </div>`;
                }).join('');
            }

            renderBitGrid();
            renderPlanarSlabs();
            update3DCubeVoxels();
        }

        function renderBitGrid() {
            const container = document.getElementById('bit-grid-container');
            if (!container) return;

            let html = '';
            for (let b = 63; b >= 0; b--) {
                const val = getBit(b);
                const z = Math.floor(b / 16);
                const field = window.KernelLayouts.fieldAt(currentLayout, b);
                const color = fieldColor(field);
                const style = val ? `color:${color};border-color:${color};background:${color}33` : `border-color:${color}40`;
                html += `<button type="button" data-bit-index="${b}" onclick="toggleBit(${b})" aria-label="Bit ${b}, ${fieldLabel(field)}" aria-pressed="${val === 1}" title="Bit ${b}: ${fieldLabel(field)} (Z=${z})" class="bit-cell h-7 rounded border text-xs font-mono flex items-center justify-center cursor-pointer ${val ? 'font-bold' : 'bg-slate-900 text-slate-500'}" style="${style}">${val}</button>`;
            }
            container.innerHTML = html;
        }

        function renderPlanarSlabs() {
            const container = document.getElementById('planar-slabs-container');
            if (!container) return;

            const slabColors = [
                { z: 3, name: 'Z=3 Top Slab [63:48]', active: 'bg-cyan-500/40 border-cyan-400 text-white', border: 'border-cyan-500/30' },
                { z: 2, name: 'Z=2 Upper-Mid [47:32]', active: 'bg-purple-500/40 border-purple-400 text-white', border: 'border-purple-500/30' },
                { z: 1, name: 'Z=1 Lower-Mid [31:16]', active: 'bg-emerald-500/40 border-emerald-400 text-white', border: 'border-emerald-500/30' },
                { z: 0, name: 'Z=0 Base Slab [15:00]', active: 'bg-amber-500/40 border-amber-400 text-white', border: 'border-amber-500/30' }
            ];

            container.innerHTML = slabColors.map((sc, idx) => {
                const slabVal = currentSlabs[idx];
                let cellsHtml = '';
                for (let y = 3; y >= 0; y--) {
                    for (let x = 0; x < 4; x++) {
                        const bitIndex = sc.z * 16 + y * 4 + x;
                        const bitVal = getBit(bitIndex);
                        const cellCls = bitVal
                            ? `${sc.active} font-bold shadow-sm`
                            : 'bg-slate-900/90 border-slate-800 text-slate-500 hover:border-slate-700';
                        cellsHtml += `<button type="button" data-bit-index="${bitIndex}" onclick="toggleBit(${bitIndex})" aria-label="Bit ${bitIndex}, slab Z ${sc.z}, x ${x}, y ${y}" aria-pressed="${bitVal === 1}" class="h-9 rounded-lg border font-mono text-xs flex flex-col items-center justify-center cursor-pointer transition ${cellCls}">
                            <span>${bitVal}</span>
                            <span class="text-[9px] opacity-60">(${x},${y})</span>
                        </button>`;
                    }
                }
                return `<div class="p-3 rounded-xl bg-black/40 border ${sc.border} space-y-2">
                    <div class="flex items-center justify-between font-mono text-xs">
                        <span class="text-white font-semibold">${sc.name}</span>
                        <span class="text-slate-400">0x${formatHex16(slabVal)}</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">${cellsHtml}</div>
                </div>`;
            }).join('');
        }

        /***********************************************************************
         * 5. THREE.JS SCENE 1: 4x4x4 CUBIC VOXEL LATTICE + 8 GHOST CUBES
         ***********************************************************************/
        let cubeScene, cubeCamera, cubeRenderer, cubeGroup, ghostGroup;
        let cubeAutoRotate = false;
        let showGhostCubes = true;
        const voxelMeshes = [];

        function toggleCubeAutoRotate() {
            cubeAutoRotate = !cubeAutoRotate;
            const btn = document.getElementById('cube-autorotate-btn');
            if (!btn) return;
            if (cubeAutoRotate) {
                btn.textContent = '⟳ Auto-Rotate: ON';
                btn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30 transition cursor-pointer';
            } else {
                btn.textContent = '⟳ Auto-Rotate: OFF';
                btn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition cursor-pointer';
            }
        }

        function toggleGhostCubes() {
            showGhostCubes = !showGhostCubes;
            if (ghostGroup) ghostGroup.visible = showGhostCubes;
            const btn = document.getElementById('ghost-cubes-btn');
            if (!btn) return;
            btn.textContent = showGhostCubes ? '8 Ghost Cubes: ON' : '8 Ghost Cubes: OFF';
            btn.className = showGhostCubes
                ? 'px-2.5 py-1 rounded-lg text-[11px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30 transition cursor-pointer'
                : 'px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition cursor-pointer';
        }

        function init3DCubeScene() {
            const container = document.getElementById('cube-canvas-container');
            if (!container) return;
            if (typeof THREE === 'undefined') {
                container.textContent = '3D rendering is unavailable. The controls and register views remain usable.';
                return;
            }

            const w = container.clientWidth || 500;
            const h = container.clientHeight || 380;

            cubeScene = new THREE.Scene();
            cubeCamera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
            cubeCamera.position.set(6.2, 5.2, 7.2);
            cubeCamera.lookAt(0, 0, 0);

            try {
                cubeRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
                cubeRenderer.setSize(w, h);
                cubeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
                container.innerHTML = '';
                container.appendChild(cubeRenderer.domElement);
            } catch (e) {
                container.textContent = 'WebGL is unavailable. Use the register views and controls below.';
                return;
            }

            const ambient = new THREE.AmbientLight(0xffffff, 0.75);
            cubeScene.add(ambient);
            const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
            dirLight.position.set(8, 12, 10);
            cubeScene.add(dirLight);

            cubeGroup = new THREE.Group();
            cubeScene.add(cubeGroup);

            // Build 4x4x4 = 64 Voxels
            const spacing = 0.88;
            const offset = 1.5 * spacing;
            const geo = new THREE.BoxGeometry(0.56, 0.56, 0.56);

            voxelMeshes.length = 0;
            for (let b = 0; b < 64; b++) {
                const x = b & 3;
                const y = (b >> 2) & 3;
                const z = (b >> 4) & 3;

                const mat = new THREE.MeshStandardMaterial({
                    color: 0x22d3ee,
                    roughness: 0.25,
                    metalness: 0.3,
                    transparent: true,
                    opacity: 0.9
                });
                const mesh = new THREE.Mesh(geo, mat);
                mesh.position.set(x * spacing - offset, z * spacing - offset, y * spacing - offset);
                mesh.userData = { bitIndex: b, zSlab: z };
                cubeGroup.add(mesh);
                voxelMeshes.push(mesh);
            }

            // Build 8 Bounding Ghost Cubes around corners
            ghostGroup = new THREE.Group();
            const ghostGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
            const ghostEdges = new THREE.EdgesGeometry(ghostGeo);
            const ghostMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 });

            const corners = [-2.2, 2.2];
            corners.forEach(cx => {
                corners.forEach(cy => {
                    corners.forEach(cz => {
                        const wire = new THREE.LineSegments(ghostEdges, ghostMat);
                        wire.position.set(cx, cy, cz);
                        ghostGroup.add(wire);
                    });
                });
            });
            cubeGroup.add(ghostGroup);

            bindExplainerOrbit(cubeRenderer.domElement, cubeGroup, 'Cubic register visualization. Drag horizontally to rotate; use the bit controls to edit.');
            keepRendererSized(container, cubeRenderer, cubeCamera);

            update3DCubeVoxels();
        }

        function update3DCubeVoxels() {
            if (!voxelMeshes.length) return;
            const zColors = [0xf59e0b, 0x10b981, 0xa855f7, 0x22d3ee]; // Z=0,1,2,3

            for (let b = 0; b < voxelMeshes.length; b++) {
                const mesh = voxelMeshes[b];
                const bitVal = getBit(b);
                const z = mesh.userData.zSlab;
                const matchesFilter = (activeSlabFilter === 'all' || activeSlabFilter === z);

                if (bitVal === 1) {
                    mesh.material.color.setHex(zColors[z]);
                    mesh.material.emissive.setHex(zColors[z]);
                    mesh.material.emissiveIntensity = matchesFilter ? 0.35 : 0.05;
                    mesh.material.opacity = matchesFilter ? 0.95 : 0.15;
                    mesh.scale.setScalar(matchesFilter ? 1.0 : 0.65);
                } else {
                    mesh.material.color.setHex(0x1e293b);
                    mesh.material.emissive.setHex(0x000000);
                    mesh.material.emissiveIntensity = 0;
                    mesh.material.opacity = matchesFilter ? 0.22 : 0.05;
                    mesh.scale.setScalar(0.55);
                }
            }
        }

        /***********************************************************************
         * 6. THREE.JS SCENE 2: TOROIDAL MANIFOLD & TORSIONAL MARKOV PUMP
         ***********************************************************************/
        let torusScene, torusCamera, torusRenderer, torusGroup, helixLine, probeMesh;
        let markovPumpRunning = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let pumpPhase = 0;
        const TORUS_R = 2.85;
        const TORUS_r = 1.05;

        function torusCoords(thetaRad, phiRad, rOffset = 0) {
            const r = TORUS_r + rOffset;
            return new THREE.Vector3(
                (TORUS_R + r * Math.cos(phiRad)) * Math.cos(thetaRad),
                r * Math.sin(phiRad),
                (TORUS_R + r * Math.cos(phiRad)) * Math.sin(thetaRad)
            );
        }

        function init3DTorusScene() {
            const container = document.getElementById('torus-canvas-container');
            if (!container) return;
            if (typeof THREE === 'undefined') {
                container.textContent = '3D rendering is unavailable. The controls and register views remain usable.';
                return;
            }

            const w = container.clientWidth || 600;
            const h = container.clientHeight || 390;

            torusScene = new THREE.Scene();
            torusCamera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
            torusCamera.position.set(0, 5.8, 7.8);
            torusCamera.lookAt(0, 0, 0);

            try {
                torusRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
                torusRenderer.setSize(w, h);
                torusRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
                container.innerHTML = '';
                container.appendChild(torusRenderer.domElement);
            } catch (e) {
                container.textContent = 'WebGL is unavailable. Use the register views and controls below.';
                return;
            }

            torusScene.add(new THREE.AmbientLight(0xffffff, 0.8));
            const dLight = new THREE.DirectionalLight(0xffffff, 0.9);
            dLight.position.set(5, 10, 7);
            torusScene.add(dLight);

            torusGroup = new THREE.Group();
            torusScene.add(torusGroup);

            // Wireframe Torus
            const tGeo = new THREE.TorusGeometry(TORUS_R, TORUS_r, 24, 64);
            tGeo.rotateX(Math.PI / 2);
            const tMat = new THREE.MeshBasicMaterial({ color: 0x334155, wireframe: true, transparent: true, opacity: 0.32 });
            torusGroup.add(new THREE.Mesh(tGeo, tMat));

            // Fixed Orbital Markers: "cat", "dog", "car"
            const markers = [
                { theta: 42,  phi: 18,  color: 0x10b981 }, // cat
                { theta: 42,  phi: 24,  color: 0x22d3ee }, // dog
                { theta: 215, phi: 196, color: 0xf59e0b }  // car
            ];
            markers.forEach(m => {
                const pos = torusCoords(m.theta * Math.PI / 180, m.phi * Math.PI / 180, 0.06);
                const sphere = new THREE.Mesh(
                    new THREE.SphereGeometry(0.16, 16, 16),
                    new THREE.MeshBasicMaterial({ color: m.color })
                );
                sphere.position.copy(pos);
                torusGroup.add(sphere);
            });

            // Active Probe Sphere
            probeMesh = new THREE.Mesh(
                new THREE.SphereGeometry(0.2, 20, 20),
                new THREE.MeshBasicMaterial({ color: 0xc084fc })
            );
            torusGroup.add(probeMesh);

            rebuildHelixGeodesic(7);
            updateTorusSliders();

            bindExplainerOrbit(torusRenderer.domElement, torusGroup, 'Toroidal manifold visualization. Drag horizontally to rotate; use the angle sliders to change the probe.');
            keepRendererSized(container, torusRenderer, torusCamera);
        }

        function rebuildHelixGeodesic(tauRatio) {
            if (!torusGroup) return;
            if (helixLine) {
                torusGroup.remove(helixLine);
                helixLine.geometry.dispose();
                helixLine.material.dispose();
            }
            const pts = [];
            const steps = 360;
            for (let i = 0; i <= steps; i++) {
                const t = (i / steps) * Math.PI * 2 * 3;
                const phi = t * (tauRatio / 3);
                pts.push(torusCoords(t, phi, 0.03));
            }
            const geo = new THREE.BufferGeometry().setFromPoints(pts);
            const mat = new THREE.LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.65 });
            helixLine = new THREE.Line(geo, mat);
            torusGroup.add(helixLine);
        }

        function updateTorusSliders() {
            const thEl = document.getElementById('torus-theta-slider');
            const phEl = document.getElementById('torus-phi-slider');
            const tauEl = document.getElementById('torus-tau-slider');
            if (!thEl || !phEl || !tauEl) return;

            const thDeg = parseFloat(thEl.value);
            const phDeg = parseFloat(phEl.value);
            const tau = parseInt(tauEl.value, 10);

            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('torus-theta-val', thDeg + '°');
            setTxt('torus-phi-val', phDeg + '°');
            setTxt('torus-tau-val', tau + ':3 Knot');

            rebuildHelixGeodesic(tau);

            if (probeMesh) {
                const pos = torusCoords(thDeg * Math.PI / 180, phDeg * Math.PI / 180, 0.08);
                probeMesh.position.copy(pos);
                setTxt('torus-live-xyz', `Probe XYZ: (${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)})`);
            }
        }

        function toggleMarkovPump() {
            markovPumpRunning = !markovPumpRunning;
            const btn = document.getElementById('torus-pump-btn');
            if (btn) {
                btn.textContent = markovPumpRunning ? '⏸ Torsional Markov Pump: RUNNING' : '▶ Torsional Markov Pump: PAUSED';
                btn.setAttribute('aria-pressed', String(markovPumpRunning));
            }
        }

        /***********************************************************************
         * 7. MODULE 04: O(1) HARDWARE ALU COMPARATOR
         ***********************************************************************/
        function popcount16(v) {
            let n = v & 0xFFFF;
            let count = 0;
            while (n) { count += n & 1; n >>= 1; }
            return count;
        }

        function runAluComparison() {
            const selA = document.getElementById('alu-select-a');
            const selB = document.getElementById('alu-select-b');
            const grid = document.getElementById('alu-results-grid');
            if (!selA || !selB || !grid) return;

            const a = CONCEPT_PRESETS[selA.value] || CONCEPT_PRESETS.cat;
            const b = CONCEPT_PRESETS[selB.value] || CONCEPT_PRESETS.dog;

            const xorSlabs = [
                a.slabs[0] ^ b.slabs[0],
                a.slabs[1] ^ b.slabs[1],
                a.slabs[2] ^ b.slabs[2],
                a.slabs[3] ^ b.slabs[3]
            ];
            const macroDist = popcount16(xorSlabs[0]) + popcount16(xorSlabs[1]) + popcount16(xorSlabs[2]);
            const fineDist  = popcount16(xorSlabs[3]);
            const totalDist = macroDist + fineDist;
            const similarityPct = ((64 - totalDist) / 64 * 100).toFixed(1);

            grid.innerHTML = `
                <div class="glass-sub p-4 rounded-2xl border border-slate-800 space-y-2">
                    <div class="text-slate-400">REGISTER A (${a.label})</div>
                    <div class="text-sm font-bold text-cyan-300">0x${formatHex16(a.slabs[0])}_${formatHex16(a.slabs[1])}_${formatHex16(a.slabs[2])}_${formatHex16(a.slabs[3])}</div>
                    <div class="text-slate-400 pt-1">REGISTER B (${b.label})</div>
                    <div class="text-sm font-bold text-purple-300">0x${formatHex16(b.slabs[0])}_${formatHex16(b.slabs[1])}_${formatHex16(b.slabs[2])}_${formatHex16(b.slabs[3])}</div>
                </div>
                <div class="glass-sub p-4 rounded-2xl border border-cyan-500/30 space-y-2">
                    <div class="text-slate-400">SINGLE-CYCLE ALU <code class="text-cyan-300">A ^ B</code> RESULT</div>
                    <div class="text-sm font-bold text-amber-300">0x${formatHex16(xorSlabs[0])}_${formatHex16(xorSlabs[1])}_${formatHex16(xorSlabs[2])}_${formatHex16(xorSlabs[3])}</div>
                    <div class="text-xs text-slate-300 pt-1">Upper 48-Bit Macro/Meso Distance: <strong class="text-emerald-400">${macroDist} bits</strong></div>
                    <div class="text-xs text-slate-300">Lower 16-Bit Poloidal $\\Delta\\Phi$ Distance: <strong class="text-cyan-400">${fineDist} bits</strong></div>
                </div>
                <div class="glass-sub p-4 rounded-2xl border border-emerald-500/30 flex flex-col justify-between">
                    <div class="text-slate-400">$O(1)$ TOPOLOGICAL RESONANCE</div>
                    <div class="text-2xl font-extrabold text-emerald-400 my-1">${similarityPct}% Match</div>
                    <div class="text-[11px] text-slate-300">${macroDist === 0 ? '✅ Homologous Toroidal Orbit (Identical Upper 48 Bits)' : '⚠️ Divergent Ontological Manifold Orbit'}</div>
                </div>
            `;
            typesetMath(grid);
        }

        /***********************************************************************
         * 8. MODULE 05: CYMATIC CASCADE & TQF SIEVE SIMULATOR
         ***********************************************************************/
        function updateCymaticSimulator() {
            const sA = document.getElementById('cym-a-slider');
            const sB = document.getElementById('cym-b-slider');
            const sC = document.getElementById('cym-c-slider');
            if (!sA || !sB || !sC) return;

            const vA = parseInt(sA.value, 10);
            const vB = parseInt(sB.value, 10);
            const vC = parseInt(sC.value, 10);

            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('cym-a-val', vA);
            setTxt('cym-b-val', vB);
            setTxt('cym-c-val', vC);

            const diff = Math.abs(vA - vB) + Math.abs(vB - vC) + Math.abs(vC - vA);
            const skewPct = (diff / 1.7).toFixed(1);
            const deltaT = Math.round(diff * 1.4);

            setTxt('cym-tqf-skew', `${skewPct}% ${diff === 0 ? '(Symmetric)' : '(Warped TQF)'}`);
            setMathText('cym-delta-t', `$\\Delta T = ${deltaT}$ ${deltaT === 0 ? '(Crystallized)' : '(Zeta Feedback)'}`);

            const pill = document.getElementById('cym-status-pill');
            if (pill) {
                if (deltaT === 0) {
                    pill.textContent = 'Phase Cancellation: 100% (Equilibrium)';
                    pill.className = 'px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300';
                } else {
                    pill.textContent = `Asymmetric Collision: Routing $\\Delta T = ${deltaT}$`;
                    pill.className = 'px-2 py-0.5 rounded bg-amber-500/20 text-amber-300';
                }
                typesetMath(pill);
            }

            // Update SVG TQF Triangle coordinates
            const cx = 160, cy = 130;
            const rA = 30 + vA * 0.9;
            const rB = 30 + vB * 0.9;
            const rC = 30 + vC * 0.9;

            const ax = cx, ay = cy - rA;
            const bx = cx + rB * Math.cos(Math.PI / 6), by = cy + rB * Math.sin(Math.PI / 6);
            const cxNode = cx - rC * Math.cos(Math.PI / 6), cyNode = cy + rC * Math.sin(Math.PI / 6);

            const poly = document.getElementById('cym-tqf-poly');
            if (poly) poly.setAttribute('points', `${ax},${ay} ${bx},${by} ${cxNode},${cyNode}`);

            const setCircle = (id, x, y) => {
                const c = document.getElementById(id);
                if (c) { c.setAttribute('cx', x); c.setAttribute('cy', y); }
            };
            setCircle('cym-node-a', ax, ay);
            setCircle('cym-node-b', bx, by);
            setCircle('cym-node-c', cxNode, cyNode);
        }

        function harmonizeCymaticAgents() {
            const sA = document.getElementById('cym-a-slider');
            const sB = document.getElementById('cym-b-slider');
            const sC = document.getElementById('cym-c-slider');
            if (sA && sB && sC) {
                sB.value = sA.value;
                sC.value = sA.value;
                updateCymaticSimulator();
            }
        }

        /***********************************************************************
         * 9. MODULE 06: TTP MODE A & FALCON PACKET CALCULATOR
         ***********************************************************************/
        let falconSecurityBits = 512;

        function updateTtpCalculator() {
            const inp = document.getElementById('ttp-float-input');
            if (!inp) return;
            const fOrig = parseFloat(inp.value) || 0;
            // Simulate 8-bit coarse quantization step (1/64th step)
            const fCoarse = Math.round(fOrig * 64) / 64;
            const fDelta = fOrig - fCoarse;
            const fRecon = fCoarse + fDelta;

            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('ttp-coarse-val', fCoarse.toFixed(7));
            setTxt('ttp-delta-val', (fDelta >= 0 ? '+' : '') + fDelta.toFixed(7));
            setTxt('ttp-recon-val', `${fRecon.toFixed(7)} (illustrative sum)`);
        }

        function setFalconMode(bits) {
            falconSecurityBits = bits;
            const b512 = document.getElementById('falcon-btn-512');
            const b1024 = document.getElementById('falcon-btn-1024');
            if (b512 && b1024) {
                b512.className = bits === 512
                    ? 'px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 cursor-pointer'
                    : 'px-2.5 py-1 rounded bg-slate-800 text-slate-400 border border-slate-700 cursor-pointer';
                b1024.className = bits === 1024
                    ? 'px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 cursor-pointer'
                    : 'px-2.5 py-1 rounded bg-slate-800 text-slate-400 border border-slate-700 cursor-pointer';
            }
            updateFalconCalculator();
        }

        function updateFalconCalculator() {
            const bwSelect = document.getElementById('falcon-bw-select');
            const mbps = bwSelect ? parseFloat(bwSelect.value) : 1000;
            const bps = mbps * 1e6;

            const genBytes = falconSecurityBits === 512 ? 1579 : 3089;
            const chainBytes = falconSecurityBits === 512 ? 1348 : 2576;

            const genUs = ((genBytes * 8) / bps) * 1e6;
            const chainUs = ((chainBytes * 8) / bps) * 1e6;
            const pps = Math.floor(bps / (chainBytes * 8));

            const fmtTime = us => us >= 1000 ? (us / 1000).toFixed(2) + ' ms' : us.toFixed(2) + ' μs';

            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('falcon-gen-size', `${genBytes.toLocaleString()} Bytes`);
            setTxt('falcon-gen-lat', `Serialization: ${fmtTime(genUs)}`);
            setTxt('falcon-chain-size', `${chainBytes.toLocaleString()} Bytes`);
            setTxt('falcon-chain-lat', `Serialization: ${fmtTime(chainUs)}`);
            setTxt('falcon-pps', `${pps.toLocaleString()} packets/sec`);
        }

        /***********************************************************************
         * 10. MODULE 07: INTERACTIVE F.A.Q. HUB
         ***********************************************************************/
        const FAQ_ITEMS = [
            {
                q: '1. Are you saying the raw ASCII binary of "cat" and "dog" has hidden geometry?',
                a: 'No—the exact opposite! Raw ASCII is an arbitrary 1960s lookup table for teletypes. In ASCII, "cat" and "dog" differ by 9 bits while "cat" and "car" differ by only 2 bits. That is why teaching a standard neural network in raw ASCII binary makes emergence brutally expensive: the network has to burn massive parameter capacity just to unlearn the alphabetical phonebook. SHD-CCP replaces arbitrary ASCII with a 64-bit geometric register where bit positions correspond directly to a $4 \\times 4 \\times 4$ voxel cube and toroidal phase coordinates.'
            },
            {
                q: '2. Does that imply integers themselves possess an inherent geometry?',
                a: 'Yes, rigorously so—when a 64-bit integer is treated as an operator on a modular manifold rather than a scalar quantity on a 1D number line. Because $4 \\times 4 \\times 4 = 64$, any 64-bit integer is bijectively a 3D cubic lattice over $\\mathbb{Z}_4^3$. Through Chinese Remainder Theorem (CRT) prime residue decompositions, Hamming hypercube symmetries, and quaternionic rotations, integers naturally form closed cyclical orbits on a torus.'
            },
            {
                q: '3. How do "cat" and "dog" actually relate inside the 64-bit SHD-CCP register?',
                a: 'Both are III Meaning words (default layout 5, Form 8). "cat" (0x8000_6A01_8520_0012) and "dog" (0x8000_6A01_8520_0018) share the same upper 48 bits: the Form, the context (0x6A01) and the signified (0x8520, drawn at $\\Theta = 42^\\circ$). They differ by only 2 bits in the signifier ($\\Delta\\Phi = 6^\\circ$). These example values are picked by hand. Hardware checks their semantic kinship in a single $O(1)$ XOR clock cycle.'
            },
            {
                q: '4. How can a 64-bit register act as a "Pseudo-FPGA" without breaking compatibility?',
                a: 'Every word uses one of twelve default layouts, and all twelve keep the Form ID at bits 60–63. The Kind in the envelope header says which layout a run of words uses, and the Form says how that layout reads the word. In the five default kernels the Form is enough: 0–3 is a Signal, 4–7 an Address, 8–11 a Meaning, 12–14 a Memory and 15 a Carrier. New data takes one of the twelve and a new Kind number, not a new layout.'
            },
            {
                q: '5. How does the Cymatic Subsumption Cascade verify data without sequential CPU logic gates?',
                a: 'Instead of sequential Von Neumann if/and/or branching, SHD-CCP wraps the 64-bit seed into three $120^\\circ$-offset phase waves (Agent A Master Clock at $0^\\circ$, Agent B at $+120^\\circ$, Agent C at $-120^\\circ$). GPU Vertex Shaders evaluate the Meso Triple Quad Formula (TQF) sieve and bounce the streams orthogonally via qTri() inside the $4 \\times 4 \\times 4$ Macro Manhattan $L_1$ matrix. At the $(3,7)$ Torus Knot center, 9 Forward ($+\\omega$) and 9 Inverse ($-\\omega$) streams phase-cancel to $\\Delta T = 0$ if valid.'
            }
        ];

        function renderFaqAccordion() {
            const container = document.getElementById('faq-accordion-container');
            if (!container) return;
            container.innerHTML = FAQ_ITEMS.map((item, idx) => `
                <div class="glass-sub rounded-2xl border border-slate-800 overflow-hidden">
                    <button type="button" onclick="toggleFaqItem(${idx})" aria-expanded="${idx === 0}" aria-controls="faq-body-${idx}" class="w-full p-4 text-left flex items-center justify-between gap-4 hover:bg-slate-900/50 transition cursor-pointer">
                        <span class="text-sm sm:text-base font-bold text-white">${item.q}</span>
                        <span id="faq-icon-${idx}" class="font-mono text-cyan-400 text-lg">${idx === 0 ? '−' : '+'}</span>
                    </button>
                    <div id="faq-body-${idx}" class="${idx === 0 ? '' : 'hidden'} px-4 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/70 pt-3">
                        ${item.a}
                    </div>
                </div>
            `).join('');
            typesetMath(container);
        }

        function toggleFaqItem(idx) {
            const body = document.getElementById('faq-body-' + idx);
            const icon = document.getElementById('faq-icon-' + idx);
            if (!body || !icon) return;
            const isHidden = body.classList.contains('hidden');
            body.classList.toggle('hidden', !isHidden);
            icon.textContent = isHidden ? '−' : '+';
            icon.closest('button').setAttribute('aria-expanded', String(isHidden));
        }

        async function copyFaqSummary() {
            const summary = FAQ_ITEMS.map(item => item.q + '\n' + item.a).join('\n\n');
            await copyExplainerText(summary, document.getElementById('copy-faq-btn'));
        }

        async function copyExplainerText(value, button) {
            if (!button) return;
            const originalLabel = button.textContent;
            let copied = false;
            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(value);
                    copied = true;
                }
            } catch (_) { /* Fall back to the browser's copy command. */ }
            if (!copied) {
                const previousFocus = document.activeElement;
                const textarea = document.createElement('textarea');
                textarea.value = value;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                try { copied = document.execCommand('copy'); } catch (_) { copied = false; }
                textarea.remove();
                if (previousFocus && previousFocus.focus) previousFocus.focus({ preventScroll: true });
            }
            button.textContent = copied ? 'Copied!' : 'Copy unavailable — select and copy the text';
            setTimeout(() => { button.textContent = originalLabel; }, 2500);
        }

        /***********************************************************************
         * 11. MODULE 08: MINIMIZED-BY-DEFAULT LLM SYSTEM PROMPT & GITHUB LOADER
         ***********************************************************************/
        // The prompts live in prompts/ in this repository. The guide lists them through the GitHub
        // Contents API and falls back to prompts/index.json on this site when the API is unavailable
        // (for example, after the unauthenticated limit of 60 requests an hour).
        const PROMPTS_FOLDER_API = 'https://api.github.com/repos/BioChainAI/SHD-CCP/contents/prompts';
        const PROMPTS_FOLDER_WEB = 'https://github.com/BioChainAI/SHD-CCP/tree/main/prompts';
        const PROMPTS_LOCAL_MANIFEST = 'prompts/index.json';
        let promptsRequested = false;

        function togglePromptModule() {
            const body = document.getElementById('prompt-module-body');
            const chev = document.getElementById('prompt-chevron');
            const badge = document.getElementById('prompt-collapse-badge');
            if (!body || !chev) return;
            const isHidden = body.classList.contains('hidden');
            body.classList.toggle('hidden', !isHidden);
            chev.textContent = isHidden ? '[−]' : '[+]';
            chev.closest('button').setAttribute('aria-expanded', String(isHidden));
            if (badge) {
                badge.textContent = isHidden ? 'Expanded • Ready to Copy' : 'Minimized by Default • Click to Expand';
            }
            if (isHidden && !promptsRequested) {
                promptsRequested = true;
                scanGithubPromptsFolder();
            }
        }

        let promptSelectionRequest = 0;
        let promptScanRequest = 0;

        function explainerPromptUrl(value, base = document.baseURI) {
            const url = new URL(value, base);
            if (url.protocol !== 'https:' && url.origin !== window.location.origin) {
                throw new Error('Use an HTTPS URL or a local same-origin path.');
            }
            if (url.username || url.password || !['http:', 'https:'].includes(url.protocol)) {
                throw new Error('Unsupported prompt URL.');
            }
            return url.href;
        }

        async function listPromptFolder(folderUrl) {
            const response = await fetch(explainerPromptUrl(folderUrl));
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (!Array.isArray(data)) throw new Error('expected a folder listing');
            const entries = data
                .filter(item => item && typeof item.name === 'string' && /\.md$/i.test(item.name)
                    && item.type !== 'dir' && item.name.toLowerCase() !== 'readme.md')
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(item => {
                    const url = explainerPromptUrl(item.download_url || item.url || item.name, response.url);
                    let htmlUrl = url;
                    try { if (item.html_url) htmlUrl = explainerPromptUrl(item.html_url, response.url); } catch (_) { /* Keep the raw URL. */ }
                    return { name: item.name, url, htmlUrl };
                });
            if (!entries.length) throw new Error('no Markdown files found');
            return entries;
        }

        function setActivePromptLink(href) {
            const link = document.getElementById('view-prompt-github');
            if (link) link.href = href || PROMPTS_FOLDER_WEB;
        }

        async function scanGithubPromptsFolder() {
            const input = document.getElementById('github-folder-url');
            const status = document.getElementById('github-scan-status');
            const select = document.getElementById('prompt-select');
            const viewer = document.getElementById('prompt-markdown-viewer');
            if (!input || !status || !select || !viewer) return;
            const request = ++promptScanRequest;
            if (!input.value.trim()) input.value = PROMPTS_FOLDER_API;
            const folderUrl = input.value.trim();
            status.textContent = 'Listing Markdown prompts…';
            select.disabled = true;
            let entries;
            let note;
            try {
                entries = await listPromptFolder(folderUrl);
                note = `Found ${entries.length} prompts at ${new URL(folderUrl, document.baseURI).host}.`;
            } catch (error) {
                try {
                    entries = await listPromptFolder(PROMPTS_LOCAL_MANIFEST);
                    note = `Could not list that folder (${error.message}). Showing this site's copy of prompts/ (${entries.length} files).`;
                } catch (_) {
                    if (request !== promptScanRequest) return;
                    select.replaceChildren(new Option('No prompts loaded', ''));
                    viewer.value = '';
                    setActivePromptLink(PROMPTS_FOLDER_WEB);
                    status.textContent = `Could not load prompts (${error.message}). Use View on GitHub to browse them.`;
                    return;
                }
            }
            if (request !== promptScanRequest) return;
            select.replaceChildren(...entries.map(entry => {
                const option = new Option(entry.name, entry.url);
                option.dataset.filename = entry.name;
                option.dataset.htmlUrl = entry.htmlUrl;
                return option;
            }));
            select.disabled = false;
            status.textContent = note;
            await selectPrompt();
        }

        async function selectPrompt() {
            const sel = document.getElementById('prompt-select');
            const viewer = document.getElementById('prompt-markdown-viewer');
            const fname = document.getElementById('active-prompt-filename');
            const status = document.getElementById('github-scan-status');
            const option = sel && sel.selectedOptions[0];
            if (!option || !option.value || !viewer) return;
            const request = ++promptSelectionRequest;
            if (fname) fname.textContent = option.dataset.filename || option.textContent;
            setActivePromptLink(option.dataset.htmlUrl);
            viewer.value = '';
            viewer.setAttribute('aria-busy', 'true');
            try {
                const response = await fetch(explainerPromptUrl(option.value));
                if (!response.ok) throw new Error('HTTP ' + response.status);
                let content;
                if ((response.headers.get('content-type') || '').includes('json')) {
                    const metadata = await response.json();
                    if (metadata.encoding === 'base64' && typeof metadata.content === 'string') {
                        const bytes = Uint8Array.from(atob(metadata.content.replace(/\s/g, '')), character => character.charCodeAt(0));
                        content = new TextDecoder().decode(bytes);
                    } else if (metadata.download_url) {
                        const download = await fetch(explainerPromptUrl(metadata.download_url, response.url));
                        if (!download.ok) throw new Error('HTTP ' + download.status);
                        content = await download.text();
                    } else throw new Error('No markdown content returned.');
                } else content = await response.text();
                if (request !== promptSelectionRequest) return;
                viewer.value = content;
            } catch (error) {
                if (request !== promptSelectionRequest) return;
                viewer.value = '';
                if (status) status.textContent = `Could not load ${option.dataset.filename || 'this prompt'}: ${error.message}`;
            } finally {
                if (request === promptSelectionRequest) viewer.removeAttribute('aria-busy');
            }
        }

        async function copyActivePrompt() {
            const viewer = document.getElementById('prompt-markdown-viewer');
            if (!viewer || !viewer.value || viewer.hasAttribute('aria-busy')) return;
            await copyExplainerText(viewer.value, document.getElementById('copy-prompt-btn'));
        }

        /***********************************************************************
         * 12. MASTER ANIMATION LOOP & WINDOW INITIALIZATION
         ***********************************************************************/
        function animateLoop() {
            explainerFrame = null;
            if (!isExplainerVisible() || document.hidden) return;
            explainerFrame = requestAnimationFrame(animateLoop);

            if (cubeGroup && cubeAutoRotate) {
                cubeGroup.rotation.y += 0.0045;
            }
            if (cubeRenderer && cubeScene && cubeCamera) {
                cubeRenderer.render(cubeScene, cubeCamera);
            }

            if (torusGroup && markovPumpRunning) {
                pumpPhase += 0.015;
                torusGroup.rotation.y += 0.0025;
                if (probeMesh) {
                    const tauEl = document.getElementById('torus-tau-slider');
                    const tau = tauEl ? parseInt(tauEl.value, 10) : 7;
                    const pos = torusCoords(pumpPhase, pumpPhase * (tau / 3), 0.08);
                    probeMesh.position.copy(pos);
                }
            }
            if (torusRenderer && torusScene && torusCamera) {
                torusRenderer.render(torusScene, torusCamera);
            }
        }

        // Match each renderer to its container whenever the container changes size: window resizes,
        // phone rotation, or the guide being shown after it was hidden. A hidden (0px) container keeps
        // the last good size, so the canvas is never resized to nothing.
        function fitRenderer(container, renderer, camera) {
            const w = container.clientWidth;
            const h = container.clientHeight;
            if (!w || !h) return;
            const size = renderer.getSize(new THREE.Vector2());
            if (size.x === w && size.y === h) return;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        }

        function keepRendererSized(container, renderer, camera) {
            fitRenderer(container, renderer, camera);
            if ('ResizeObserver' in window) {
                new ResizeObserver(() => fitRenderer(container, renderer, camera)).observe(container);
            } else {
                window.addEventListener('resize', () => fitRenderer(container, renderer, camera));
            }
        }

        let explainerInitialized = false;
        let explainerFrame = null;

        function isExplainerVisible() {
            const content = document.getElementById('main-content');
            const root = document.getElementById('interactive-explainer');
            return Boolean(root && content && !content.hidden && !content.classList.contains('hidden') && root.getClientRects().length);
        }

        function bindExplainerOrbit(canvas, group, description) {
            canvas.setAttribute('role', 'img');
            canvas.setAttribute('aria-label', description);
            // Horizontal drags rotate; vertical touch scrolling stays available.
            canvas.style.touchAction = 'pan-y';
            let pointer = null, lastX = 0, lastY = 0;
            canvas.addEventListener('pointerdown', event => {
                pointer = event.pointerId;
                lastX = event.clientX;
                lastY = event.clientY;
                canvas.setPointerCapture(event.pointerId);
            });
            canvas.addEventListener('pointermove', event => {
                if (pointer !== event.pointerId) return;
                group.rotation.y += (event.clientX - lastX) * 0.008;
                if (event.pointerType === 'mouse') group.rotation.x += (event.clientY - lastY) * 0.008;
                lastX = event.clientX;
                lastY = event.clientY;
            });
            const endDrag = () => { pointer = null; };
            canvas.addEventListener('pointerup', endDrag);
            canvas.addEventListener('pointercancel', endDrag);
            canvas.addEventListener('lostpointercapture', endDrag);
        }

        function initializeExplainer() {
            if (!isExplainerVisible()) return;
            if (!explainerInitialized) {
                renderLayoutButtons();
                renderPipelineStage();
                selectAsciiPair('cat_dog');
                refreshAllRegisterViews();
                runAluComparison();
                updateCymaticSimulator();
                updateTtpCalculator();
                updateFalconCalculator();
                renderFaqAccordion();
                explainerInitialized = true;
            }
            // These can be retried if Three.js was not available on initial load.
            if (!cubeRenderer) init3DCubeScene();
            if (!torusRenderer) init3DTorusScene();
            updateTorusSliders();
            const pumpButton = document.getElementById('torus-pump-btn');
            if (pumpButton) {
                pumpButton.textContent = markovPumpRunning ? '⏸ Torsional Markov Pump: RUNNING' : '▶ Torsional Markov Pump: PAUSED';
                pumpButton.setAttribute('aria-pressed', String(markovPumpRunning));
            }
            if (explainerFrame === null) animateLoop();
        }

        // Static formulas need no layout, so they are typeset once even while the guide is hidden.
        typesetMath(document.getElementById('interactive-explainer'));

        document.addEventListener('shd-content-ready', initializeExplainer);
        window.addEventListener('shd-content-ready', initializeExplainer);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) initializeExplainer();
        });
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeExplainer);
        else initializeExplainer();
