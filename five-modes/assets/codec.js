/*
 * Five canonical modes and the dual-parity Carrier envelope, in the browser.
 *
 * A JavaScript port of the reference codecs in SHD-CCP_Kernel_Ontology/Agent_Tooling:
 *   modes.py    mode_number, read_form, pack, unpack, check_hurwitz, check_octree
 *   interop.py  header_word, parse_header, seal, open_envelope, shdccp2_to_bytes / _from_bytes
 * Words are BigInt. Bit 0 is the least significant bit. The Form ID header is bits 60-63.
 * tests/five-modes.spec.cjs checks this file against vectors produced by the Python reference.
 */
(function (root) {
    'use strict';

    const M64 = (1n << 64n) - 1n;

    // ---- Mode table (00_Ontology_Core/base_64bit_tile.json, five_canonical_modes.md) ----
    const MODES = [
        { n: 1, roman: 'I', name: 'Signal', solid: 'tetrahedron', vef: [4, 6, 4], schlafli: [3, 3], dual: 'tetrahedron', domain: 'Telemetry_Signals', forms: [0x0, 0x3], defaultForm: 0x1, color: '#ff7a45', element: 'fire', what: 'A measured value or quantum state' },
        { n: 2, roman: 'II', name: 'Address', solid: 'cube', vef: [8, 12, 6], schlafli: [4, 3], dual: 'octahedron', domain: 'Geometric_Pointers', forms: [0x4, 0x7], defaultForm: 0x4, color: '#d9b44a', element: 'earth', what: 'A place: a cell in a lattice or shape' },
        { n: 3, roman: 'III', name: 'Meaning', solid: 'icosahedron', vef: [12, 30, 20], schlafli: [3, 5], dual: 'dodecahedron', domain: 'Codex_Semantics', forms: [0x8, 0xB], defaultForm: 0x8, color: '#38bdf8', element: 'water', what: 'A concept: signifier, signified, context' },
        { n: 4, roman: 'IV', name: 'Memory', solid: 'dodecahedron', vef: [20, 30, 12], schlafli: [5, 3], dual: 'icosahedron', domain: 'Memory_Offload', forms: [0xC, 0xE], defaultForm: 0xC, color: '#b98cff', element: 'aether', what: 'Stored state of the twelve memory engines' },
        { n: 5, roman: 'V', name: 'Carrier', solid: 'octahedron', vef: [6, 12, 8], schlafli: [3, 4], dual: 'cube', domain: 'Carrier_Control', forms: [0xF, 0xF], defaultForm: 0xF, color: '#5eead4', element: 'air', what: 'Cargo for a namespace with no Form of its own' },
    ];

    function modeNumber(form) {
        if (!Number.isInteger(form) || form < 0 || form > 0xF) throw new RangeError('Form ID is 4 bits');
        return form === 0xF ? 5 : (form >> 2) + 1;
    }
    const modeOfForm = form => MODES[modeNumber(form) - 1];
    const readForm = word => Number((BigInt(word) >> 60n) & 0xFn);

    // ---- Default kernels (01_Incubator_Experimental, 02_Validation_Matrix) ----
    // f(name, lo, hi, type, note)
    const f = (name, lo, hi, type, note) => ({ name, lo, hi, width: hi - lo + 1, type, signed: type.startsWith('int'), note });
    const HEADER = f('Form_ID_Header', 60, 63, 'multiplexer', 'Shape Pointer: picks the mode before the layout is known');

    const KERNELS = {
        1: {
            mode: 1, form: 0x1, file: 'kernel_0x1_tetrahedral_signal.json', name: 'Tetrahedral Signal', status: '[HEURISTIC]',
            fields: [
                f('D_k', 0, 14, 'int15', 'vertex 4: 2·k component'),
                f('C_j', 15, 29, 'int15', 'vertex 3: 2·j component'),
                f('B_i', 30, 44, 'int15', 'vertex 2: 2·i component'),
                f('A_w', 45, 59, 'int15', 'vertex 1: 2·real component'),
                HEADER,
            ],
            check: 'hurwitz',
        },
        2: {
            mode: 2, form: 0x4, file: 'kernel_0x4_octree_cube_address.json', name: 'Octree Cube Address', status: '[HEURISTIC]',
            fields: [
                f('X', 0, 17, 'uint18', 'x coordinate, top L bits used'),
                f('Y', 18, 35, 'uint18', 'y coordinate, top L bits used'),
                f('Z', 36, 53, 'uint18', 'z coordinate, top L bits used'),
                f('Octree_Level', 54, 59, 'uint6', '0 = whole space, 18 = unit voxel'),
                HEADER,
            ],
            check: 'octree',
        },
        3: {
            mode: 3, form: 0x8, file: 'kernel_0x8_geodesic_icosahedron.json', name: 'Holographic Triplet Concept Vector', status: '[COMPUTED]',
            fields: [
                f('Q1_Signifier', 0, 15, 'uint16', 'Base Coordinate Frame'),
                f('Q2_Signified', 16, 31, 'uint16', 'Target Manifold Surface'),
                f('Q3_Context', 32, 47, 'uint16', 'Torsional Transform Vector'),
                f('ECC_Metric_Tensor', 48, 59, 'residual_array', 'Orthogonal Offload Squeeze (12 bits)'),
                HEADER,
            ],
        },
        4: {
            mode: 4, form: 0xC, file: 'kernel_0xC_dodecahedral_engine_state.json', name: 'Dodecahedral Engine State', status: '[HEURISTIC]',
            fields: [
                ...Array.from({ length: 12 }, (_, i) => f('Face_' + String(i + 1).padStart(2, '0') + '_State', i * 5, i * 5 + 4, 'uint5', 'RFC 04 engine ' + (i + 1) + ' (state codes still open)')),
                HEADER,
            ],
        },
        5: {
            mode: 5, form: 0xF, file: 'kernel_0xF_octahedral_carrier.json', name: 'Octahedral Carrier', status: '[HEURISTIC]',
            fields: [
                f('Carried_Payload', 0, 31, 'uint32', 'Cargo'),
                f('Sequence', 32, 47, 'uint16', 'Position along the path'),
                f('Kind', 48, 57, 'uint10', 'Namespace selector, registry above the word'),
                f('Frame', 58, 59, 'uint2', '0 single, 1 first, 2 middle, 3 last'),
                HEADER,
            ],
        },
    };

    function fieldRange(fd) {
        if (fd.signed) return [-(2 ** (fd.width - 1)), 2 ** (fd.width - 1) - 1];
        return [0, 2 ** fd.width - 1];
    }

    function pack(kernel, values) {
        let word = 0n;
        for (const fd of kernel.fields) {
            const v = fd.type === 'multiplexer' ? kernel.form : values[fd.name];
            const [lo, hi] = fieldRange(fd);
            if (!Number.isInteger(v) || v < lo || v > hi) throw new RangeError(`${fd.name}=${v} outside ${lo}..${hi}`);
            const mask = (1n << BigInt(fd.width)) - 1n;
            word |= (BigInt(v) & mask) << BigInt(fd.lo);
        }
        return word;
    }

    function unpack(kernel, word) {
        word = BigInt(word);
        if (word < 0n || word > M64) throw new RangeError('word must be uint64');
        const out = {};
        for (const fd of kernel.fields) {
            let v = (word >> BigInt(fd.lo)) & ((1n << BigInt(fd.width)) - 1n);
            if (fd.signed && (v >> BigInt(fd.width - 1))) v -= 1n << BigInt(fd.width);
            out[fd.name] = Number(v);
        }
        if (out.Form_ID_Header !== kernel.form) throw new Error(`word carries Form 0x${out.Form_ID_Header.toString(16).toUpperCase()}, kernel is 0x${kernel.form.toString(16).toUpperCase()}`);
        return out;
    }

    // Returns null when the values pass, otherwise the reason.
    function checkHurwitz(v) {
        const parities = new Set(['A_w', 'B_i', 'C_j', 'D_k'].map(k => v[k] & 1));
        return parities.size === 1 ? null : 'not a Hurwitz quaternion: doubled coordinates mix parities';
    }
    function checkOctree(v) {
        const level = v.Octree_Level;
        if (level > 18) return 'octree levels 19..63 are reserved';
        const low = 2 ** (18 - level) - 1;
        if (['X', 'Y', 'Z'].some(a => v[a] & low)) return `coordinates have bits below octree level ${level}`;
        return null;
    }
    function validate(kernel, values) {
        if (kernel.check === 'hurwitz') return checkHurwitz(values);
        if (kernel.check === 'octree') return checkOctree(values);
        return null;
    }

    // ---- Dual-parity Carrier envelope (stream_interop.md, carrier_kinds.json) ----
    const FRAME_FIRST = 1n;
    const KINDS = {
        1: { name: 'FIVE_MODES_TILES', body: 'words', rowParity: false, reader: 'five canonical modes' },
        2: { name: 'SHDCCP2_STREAM', body: 'bytes', rowParity: false, reader: 'RFC 07 shdccp/2 framed stream, carried as binary' },
        3: { name: 'BLACKWELL_WORDS', body: 'words', rowParity: true, reader: 'Blackwell words, each with even parity over 64 bits' },
        4: { name: 'LEXICON2_TEXT', body: 'bytes', rowParity: false, reader: 'Owl Academy LEXICON/2 text, UTF-8' },
        8: { name: 'EINSTEIN1_TILES', body: 'words', rowParity: false, reader: 'SHDCCP-EINSTEIN-1 tiles, Form at bits 40–43 (legacy layout, for reference only)' },
        9: { name: 'EINSTEIN2_TILES', body: 'words', rowParity: false, reader: 'SHDCCP-EINSTEIN-2 tiles, Form at bits 60–63' },
        10: { name: 'SEMIOTIC_WORDS', body: 'words', rowParity: true, reader: 'Relations in the 24 styles: style words and style links, each with even parity over 64 bits' },
        11: { name: 'ORDER_LINKS', body: 'words', rowParity: true, reader: 'Step order: style links that say one step finishes before another starts, each with even parity over 64 bits' },
        12: { name: 'BIBLE_VERSE_ADDRESS', body: 'words', rowParity: false, reader: 'Verse tiles, Form 5 at bits 60–63' },
        13: { name: 'OWL_CODEX_PACKETS', body: 'words', rowParity: false, reader: 'Owl codex packets; their own parity bit covers the quaternion only' },
    };
    const SEALED_BIT = 512;     // added to a Kind in a sealed frame, which this page does not open
    const KIND_ID = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v.name, Number(k)]));

    function popcount(w) { let n = 0; w = BigInt(w); while (w) { n += Number(w & 1n); w >>= 1n; } return n; }
    const even = w => popcount(w) % 2 === 0;
    const bitLength = w => { let n = 0; w = BigInt(w); while (w) { n++; w >>= 1n; } return n; };

    function headerWord(kind, seq, nbytes) {
        if (!KINDS[kind]) throw new RangeError(`unregistered kind ${kind}`);
        if (nbytes < 0 || nbytes >= 2 ** 32) throw new RangeError('segment too long');
        return (0xFn << 60n) | (FRAME_FIRST << 58n) | (BigInt(kind) << 48n) | ((BigInt(seq) & 0xFFFFn) << 32n) | BigInt(nbytes);
    }
    function parseHeader(word) {
        word = BigInt(word);
        if (word >> 60n !== 0xFn || ((word >> 58n) & 3n) !== FRAME_FIRST) throw new Error(`not a Carrier header word: ${hex(word)}`);
        return [Number((word >> 48n) & 0x3FFn), Number((word >> 32n) & 0xFFFFn), Number(word & 0xFFFFFFFFn)];
    }

    function toWords(bytes) {
        const pad = (8 - bytes.length % 8) % 8;
        const data = new Uint8Array(bytes.length + pad); data.set(bytes);
        const out = [];
        for (let i = 0; i < data.length; i += 8) {
            let w = 0n;
            for (let j = 0; j < 8; j++) w = (w << 8n) | BigInt(data[i + j]);
            out.push(w);
        }
        return out;
    }
    function fromWords(words, nbytes) {
        const out = new Uint8Array(words.length * 8);
        words.forEach((w, i) => { for (let j = 7; j >= 0; j--) { out[i * 8 + j] = Number(w & 0xFFn); w >>= 8n; } });
        return out.slice(0, nbytes);
    }
    const xorAll = (words, start = 0n) => words.reduce((a, b) => a ^ b, start);

    // segments: [{ kind: 'BLACKWELL_WORDS', data: Uint8Array }]. Returns BigInt words.
    function seal(segments) {
        const out = [];
        segments.forEach((s, seq) => {
            const k = KIND_ID[s.kind];
            if (!k) throw new Error(`unknown kind ${s.kind}`);
            if (KINDS[k].body === 'words' && s.data.length % 8) throw new Error(`${s.kind} body must be whole 64-bit words`);
            const body = toWords(s.data);
            if (KINDS[k].rowParity) {
                const bad = body.map((w, i) => even(w) ? -1 : i).filter(i => i >= 0);
                if (bad.length) throw new Error(`${s.kind}: words ${bad.join(', ')} break their own even parity`);
            }
            const h = headerWord(k, seq, s.data.length);
            out.push(h, ...body, xorAll(body, h));
        });
        return out;
    }

    // Like interop.open_envelope, but reports instead of throwing, so a page can show every step.
    // Each segment report: { seq, kind, start, end, syndrome, columnParity, rowParity, oddRows,
    //   status: 'ok' | 'corrected' | 'detected' | 'refused', corrected: {word, bit}, data, error }
    // `fatal` is set when the stream cannot be walked any further (bad header, truncation).
    function inspect(words) {
        words = words.map(BigInt);
        const segments = []; let i = 0; let fatal = null;
        while (i < words.length) {
            let kind, seq, nbytes;
            try { [kind, seq, nbytes] = parseHeader(words[i]); }
            catch (e) { fatal = { at: i, error: e.message }; break; }
            if (KINDS[kind ^ SEALED_BIT]) { fatal = { at: i, error: `segment ${segments.length}: kind ${kind} is a sealed frame of kind ${kind ^ SEALED_BIT}` }; break; }
            if (!KINDS[kind]) { fatal = { at: i, error: `segment ${segments.length}: unregistered kind ${kind}` }; break; }
            const n = Math.ceil(nbytes / 8);
            if (i + n + 2 > words.length) { fatal = { at: i, error: `segment ${seq}: truncated` }; break; }
            const h = words[i], body = words.slice(i + 1, i + 1 + n), t = words[i + 1 + n];
            const syndrome = xorAll(body, h) ^ t;
            const r = { seq, kind, kindName: KINDS[kind].name, start: i, end: i + n + 1, nbytes, syndrome, columnParity: syndrome === 0n, corrected: null, status: 'ok', error: null };
            if (KINDS[kind].rowParity) {
                const odd = body.map((w, j) => even(w) ? -1 : j).filter(j => j >= 0);
                r.oddRows = odd; r.rowParity = odd.length === 0;
                if (syndrome && odd.length === 1 && popcount(syndrome) === 1) {
                    body[odd[0]] ^= syndrome;
                    r.corrected = { word: odd[0], bit: bitLength(syndrome) - 1 };
                    r.status = 'corrected';
                } else if (syndrome || odd.length) {
                    r.status = 'refused';
                    r.error = `segment ${seq}: uncorrectable (rows [${odd.join(', ')}], column syndrome ${hex(syndrome)})`;
                }
            } else if (syndrome) {
                r.status = 'detected';
                r.error = `segment ${seq}: column parity failed (syndrome ${hex(syndrome)})`;
            }
            r.body = body;
            r.data = fromWords(body, nbytes);
            segments.push(r);
            i += n + 2;
        }
        return { segments, fatal };
    }

    // Strict reader with the reference's semantics: throws on any damage it cannot repair.
    function openEnvelope(words) {
        const { segments, fatal } = inspect(words);
        if (fatal) throw new Error(fatal.error);
        const bad = segments.find(s => s.status === 'detected' || s.status === 'refused');
        if (bad) throw new Error(bad.error);
        return segments;
    }

    // ---- shdccp/2 frames travel as binary, come back in RFC 07 canonical case ----
    function hexToBytes(h) {
        if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new Error('not hex');
        return Uint8Array.from(h.match(/../g) || [], b => parseInt(b, 16));
    }
    const bytesToHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    function shdccp2FromBytes(data) {
        const out = []; let p = 0;
        while (p < data.length) {
            if (p + 12 > data.length) throw new Error('malformed shdccp/2 frame');
            const len = ((data[p + 8] << 24) | (data[p + 9] << 16) | (data[p + 10] << 8) | data[p + 11]) >>> 0;
            if (p + 12 + len > data.length) throw new Error('malformed shdccp/2 frame');
            out.push(bytesToHex(data.slice(p, p + 8)).toUpperCase() + bytesToHex(data.slice(p + 8, p + 12 + len)));
            p += 12 + len;
        }
        return out.join('');
    }

    function hex(w) { return (BigInt(w) & M64).toString(16).toUpperCase().padStart(16, '0'); }
    function parseWord(text) {
        const t = String(text).trim().replace(/^0x/i, '').replace(/[\s_]/g, '');
        if (!/^[0-9a-f]{1,16}$/i.test(t)) throw new Error('enter up to 16 hex digits');
        return BigInt('0x' + t);
    }

    const api = {
        M64, MODES, KERNELS, KINDS, KIND_ID,
        modeNumber, modeOfForm, readForm, fieldRange, pack, unpack, checkHurwitz, checkOctree, validate,
        popcount, even, bitLength, headerWord, parseHeader, toWords, fromWords, seal, inspect, openEnvelope,
        hexToBytes, bytesToHex, shdccp2FromBytes, hex, parseWord,
    };
    root.FiveModes = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
