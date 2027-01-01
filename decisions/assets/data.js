/* Decision paths: the data the page shows. The Markdown in each decisions/<path>/ folder is the record;
   this file mirrors its options, recommendations and log so the page works offline. Form claims and layouts
   are not copied here: the page reads them from 00_Ontology_Core/form_claims.json. */
(function (root) {
    'use strict';

    // Words with a known home position and intended Form (D1 method, step 5).
    const REFERENCE_WORDS = [
        { family: 'Blackwell / shdccp/2 packets', home: '60-63', form: 9, source: 'golden check word, pinned by Owl Academy, BioChain-AI and Ebayednoob', hex: '9841D88D8B003CEA' },
        { family: 'Blackwell / shdccp/2 packets', home: '60-63', form: 9, source: 'interop test, Blackwell segment', hex: '986E843168000514' },
        { family: 'Blackwell / shdccp/2 packets', home: '60-63', form: 9, source: 'interop test, Blackwell segment', hex: '98BE82D670000100' },
        { family: 'Blackwell / shdccp/2 packets', home: '60-63', form: 9, source: 'interop test, Blackwell segment', hex: '90BE83983D0001FF' },
        { family: 'Blackwell / shdccp/2 packets', home: '60-63', form: 9, source: 'interop test, Blackwell segment', hex: '9036B17BB9000B06' },
        { family: 'Five-modes kernel vectors', home: '60-63', form: 0x1, source: 'Tetrahedral Signal test vector', hex: '10003FFFC0008001' },
        { family: 'Five-modes kernel vectors', home: '60-63', form: 0x4, source: 'Octree Cube Address test vector', hex: '4080000400030000' },
        { family: 'Five-modes kernel vectors', home: '60-63', form: 0x8, source: 'Holographic Triplet test vector', hex: '8ABC002BBEEF1234' },
        { family: 'Five-modes kernel vectors', home: '60-63', form: 0xC, source: 'Dodecahedral Engine State test vector', hex: 'C62D4941CC520C41' },
        { family: 'Five-modes kernel vectors', home: '60-63', form: 0xF, source: 'Octahedral Carrier test vector', hex: 'F0040007DEADBEEF' },
        { family: 'Carrier envelope headers', home: '60-63', form: 0xF, source: 'sealed reference mix, segment 1', hex: 'F401000000000008' },
        { family: 'Carrier envelope headers', home: '60-63', form: 0xF, source: 'sealed reference mix, segment 2', hex: 'F402000100000012' },
        { family: 'Carrier envelope headers', home: '60-63', form: 0xF, source: 'sealed reference mix, segment 3', hex: 'F403000200000020' },
        { family: 'Carrier envelope headers', home: '60-63', form: 0xF, source: 'sealed reference mix, segment 4', hex: 'F40400030000004E' },
        { family: 'SHDCCP-EINSTEIN-1 golden', home: '40-43', form: 0x1, source: 'SHD-CCP-core spec/golden_vectors_v1.json, form1_sample', hex: '69A5412304112233' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'Gen 1:1, MT, Leningrad', hex: '00C0521000C1397A' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'Gen 1:1 token 1', hex: '00A0521000D13D7B' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'John 1:1, GNT critical', hex: '00C802501756A23A' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'Jer 10:11, Aramaic', hex: '00C452102DEC85F0' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'John 7:53, disputed', hex: '00C90260118B12DD' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'Mal 3:19, MT numbering', hex: '00C2521018F9053D' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'Mal 4:1, KJV numbering', hex: '00CE02B01E3934B9' },
        { family: 'BIBLE-VERSE-1 examples', home: '40-43', form: 0x2, source: 'Gen 1:14 overlay', hex: '61C052103520753D' },
    ];

    const POSITIONS = [
        { id: '60-63', lo: 60, label: 'Bits 60–63', short: 'A' },
        { id: '40-43', lo: 40, label: 'Bits 40–43', short: 'B' },
        { id: '36-39', lo: 36, label: 'Bits 36–39', short: 'C' },
    ];

    const DECISIONS = [
        {
            id: 'D1', slug: 'form-id-position', title: 'Where the Form ID nibble sits', status: '[DECIDED]', blocks: false, decided: { option: 'A', date: '2026-12-12', by: 'Hermes' },
            path: 'decisions/D1-form-id-position/',
            question: 'Every reader must find the 4-bit Form ID before it knows the layout. Four specs put it in three places. Which one becomes canonical?',
            phase: 'Phase 1 onward', dependsOn: [], reversible: 'Costly once tiles are stored and signed', waiting: 'High: nothing can be stored',
            recommended: 'A',
            options: [
                { id: 'A', pos: '60-63', label: 'Bits 60–63', summary: 'Kernel Ontology header, the five modes, the Blackwell block of every working shdccp/2 codec, genesis.js.', consequence: 'No working codec or default kernel changes. EINSTEIN-1 and BIBLE-VERSE-1 are re-laid out; SHD-CCP-core keeps working as a named profile (Carrier Kind).' },
                { id: 'B', pos: '40-43', label: 'Bits 40–43', summary: 'SHDCCP-EINSTEIN-1 in SHD-CCP-core (five codecs), Geometric-Labs tile_codec.py, Ebayednoob orbital_core.js, BIBLE-VERSE-1 draft.', consequence: 'BIBLE-VERSE-1 is unchanged. The five default kernels and the Kernel Ontology header move; Blackwell data is read only inside envelopes.' },
                { id: 'C', pos: '36-39', label: 'Bits 36–39', summary: 'RFC 01 draft (layout not frozen) and its six bindings, Owl text_to_codex.py.', consequence: 'RFC 01 is frozen as drafted. The five default kernels, EINSTEIN-1 and BIBLE-VERSE-1 all move.' },
            ],
            criteria: ['Agrees with published data', 'Code to change (more is lower)', 'Collisions (fewer is higher)', 'Fit with the five modes'],
            scores: { A: [3, 2, 2, 3], B: [0, 1, 1, 1], C: [0, 1, 1, 1] },
            method: [
                ['Freeze the census', 'Record every layout and Form claim with its source (form_claims.json). A claim nobody can point to is not counted.', 'done'],
                ['Apply the hard constraints', 'H1 readable before the layout; H2 no signed record becomes unverifiable (the envelope carries every stream byte for byte); H3 the five default kernels fit. All three options pass.', 'done'],
                ['Measure reach', 'Count agreeing layouts, codecs and specs to change, golden vectors to regenerate; count published data separately from code.', 'done'],
                ['Measure collisions', 'List the fields of other layouts each option overlaps (computed live below from form_claims.json).', 'done'],
                ['Run the reference words', 'Read words of every family under every option. This cannot pick a winner; it shows that a wrong reader accepts a foreign word 1 time in 16.', 'done'],
                ['Prototype the two leading options', 'Superseded by the decision, and then done under option A only (2026-12-27): EINSTEIN-1 was re-laid out as SHDCCP-EINSTEIN-2 and RFC 01 amended; the verse tile was already at 60–63.', 'done'],
                ['Write the decision record', 'Done 2026-12-12: Hermes chose A, bits 60–63. Recorded in the D1 README and LOG. Migrated 2026-12-27: RFC 01 0.2.0, and the old layout is Carrier Kind 8.', 'done'],
            ],
        },
        {
            id: 'D2', slug: 'share-alike-data', title: 'Whether to use share-alike data', status: '[DECIDED]', blocks: false, decided: { option: 'A', date: '2026-12-12', by: 'Hermes' },
            path: 'decisions/D2-share-alike-data/',
            question: 'Some of the best open linguistic data is CC BY-SA, which obliges anything built from it to the same licence. How may it enter the biochains?',
            phase: 'Phase 1 (sources), Phase 3 (senses)', dependsOn: [], reversible: 'Per chain, cheaply', waiting: 'Low',
            recommended: 'A',
            options: [
                { id: 'A', label: 'Separate chains', summary: 'CC BY-SA data enters only chains of its own, marked with their licence. Everything else stays CC BY.', consequence: 'Full coverage, including SDBH for Hebrew senses; the licence gate keeps obligations visible.' },
                { id: 'B', label: 'CC BY and public domain only', summary: 'Exclude MorphGNT and SDBH; use MACULA and STEPBible.', consequence: 'Simplest licensing; Hebrew Meaning words lose their open sense inventory.' },
                { id: 'C', label: 'Share-alike everywhere', summary: 'Release the whole system under CC BY-SA.', consequence: 'Simple to reason about; every downstream user inherits the obligation.' },
            ],
            criteria: ['Data coverage', 'Licence simplicity', 'Freedom for downstream users', 'Ease of enforcement'],
            scores: { A: [3, 2, 2, 2], B: [2, 3, 3, 3], C: [3, 2, 1, 3] },
        },
        {
            id: 'D3', slug: 'pilot-scope', title: 'Pilot scope', status: '[DECIDED]', blocks: false, decided: { option: 'B', date: '2026-12-12', by: 'Hermes' },
            path: 'decisions/D3-pilot-scope/',
            question: 'Which passages should the first biochains carry, before any whole-canon run?',
            phase: 'Phase 1 size', dependsOn: ['D1'], reversible: 'Fully', waiting: 'Low',
            recommended: 'B',
            options: [
                { id: 'A', label: 'Genesis 1–11 and John 1', summary: 'The blueprint’s minimal pair.', consequence: 'Cannot run SC2 (no acrostic) or SC3 (no large MT–LXX divergence); no Aramaic verse.' },
                { id: 'B', label: 'Pair plus test cases', summary: 'A, plus Psalm 119, Lamentations 1 and Jeremiah 10.', consequence: 'Every scripture claim has pilot evidence: two acrostics, Jeremiah’s shorter LXX, the Aramaic verse Jer 10:11.' },
                { id: 'C', label: 'Genesis and John whole', summary: 'Two whole books.', consequence: 'All book-level context windows; still no acrostic or major divergence; about ten times the data.' },
                { id: 'D', label: 'Full canon', summary: 'All 85 books.', consequence: 'Everything at once; the slowest first result, and late errors are expensive.' },
            ],
            criteria: ['Claims it can test', 'Time to first result', 'Hard cases covered', 'Cost of a late error (lower cost is higher)'],
            scores: { A: [2, 3, 1, 3], B: [3, 3, 3, 3], C: [2, 2, 1, 2], D: [3, 0, 3, 0] },
        },
        {
            id: 'D4', slug: 'overlay-signing', title: 'Who may sign overlays', status: '[DECIDED]', blocks: false, decided: { option: 'A', date: '2026-12-12', by: 'Hermes' },
            path: 'decisions/D4-overlay-signing/',
            question: 'Overlays carry readings, verified only as attributed. Who may add them, and which do the project’s pages show by default?',
            phase: 'Phase 5', dependsOn: ['D2'], reversible: 'Fully (curation is a view)', waiting: 'None until Phase 5',
            recommended: 'A',
            options: [
                { id: 'A', label: 'Open forks, curated default', summary: 'Anyone signs and publishes; the project shows a curated set by default, everything else one filter away.', consequence: 'Every tradition in its own words; a readable default; visible, reversible curation.' },
                { id: 'B', label: 'Curated only', summary: 'Only accepted overlays are published.', consequence: 'Consistent, but the project becomes the judge of which readings exist.' },
                { id: 'C', label: 'Fully open, no default', summary: 'Every signed overlay is shown equally.', consequence: 'Maximum openness; the default view fills with low-quality readings.' },
            ],
            criteria: ['Openness', 'Readability of the default view', 'Diversity of traditions', 'Moderation burden (lighter is higher)'],
            scores: { A: [3, 3, 3, 2], B: [1, 3, 1, 1], C: [3, 0, 3, 3] },
        },
    ];

    // Scripture assignment per mode (decisions/forms/README.md). null = no scripture kernel.
    const FORM_PATHS = {
        signal: { mode: 1, recommended: null, why: 'Scripture has no measured quantities; token bytes travel in Carrier segments.', scripture: 'The material token: the exact characters of a word in one witness. Recorded as bytes and a hash, not as a Signal word.' },
        address: { mode: 2, recommended: 0x5, why: '0x4 is the spatial octree; 0x5 is unused by any five-modes kernel and takes the BIBLE-VERSE-1 verse key, re-laid out.', scripture: 'The index: where a sign is. Verse key, token position, the cube words w5 and w7.' },
        meaning: { mode: 3, recommended: 0x8, why: 'The default Holographic Triplet already names signifier, signified and context: Q1 lemma, Q2 sense, Q3 context ordinal.', scripture: 'Signifier, signified, context: pointers to the lemma, a cited sense and the context record. The sense choice is CITED or READING.' },
        memory: { mode: 4, recommended: null, why: 'RFC 04 state codes are still open; reception and tradition live in signed overlays for now.', scripture: 'The interpretant over time: which community read the sign how. Kept in overlays until a Memory kernel is defined.' },
        carrier: { mode: 5, recommended: 0xF, why: 'Mode V gives new kinds of data a namespace: proposed Kinds 5 SCRIPTURE_REF, 6 SCRIPTURE_OVERLAY, 7 CONTEXT_RECORD.', scripture: 'The channel and the code: stream kind, edition, licence, normalisation spec.' },
    };
    const AVOID = { 0x9: 'Every shdccp/2 packet and Owl’s SEED gate: the most heavily used value in published data.' };

    // Mirrors the LOG.md files, newest first.
    const LOG = [
        { date: '2027-01-01', path: 'D1', text: 'Kinds 11 (ORDER_LINKS), 12 (BIBLE_VERSE_ADDRESS) and 13 (OWL_CODEX_PACKETS) are registered. The top bit of the Kind now marks a sealed frame, which leaves 510 Kinds to assign.' },
        { date: '2026-12-28', path: 'D1', text: 'The twelve default layouts are fixed, all with the Form at 60–63. The old Einstein tile (Kind 8) is the legacy layout, for reference only. Kind 10 (SEMIOTIC_WORDS) is registered.' },
        { date: '2026-12-27', path: 'D1', text: 'Migration carried out: SHDCCP-EINSTEIN-1 is Carrier Kind 8 (EINSTEIN1_TILES), SHDCCP-EINSTEIN-2 is Kind 9, RFC 01 is 0.2.0 with the Form at 60–63.' },
        { date: '2026-12-12', path: 'D4', text: 'Decided: option A, open forks with a curated default, chosen by Hermes.' },
        { date: '2026-12-12', path: 'D3', text: 'Decided: option B, Genesis 1–11 and John 1 plus Psalm 119, Lamentations 1 and Jeremiah 10, chosen by Hermes.' },
        { date: '2026-12-12', path: 'D2', text: 'Decided: option A, CC BY-SA sources in separate chains, chosen by Hermes.' },
        { date: '2026-12-12', path: 'D1', text: 'Decided: option A, bits 60–63, chosen by Hermes. Status [DECIDED]. Next: the migration (EINSTEIN-1 and BIBLE-VERSE-1 re-laid out, RFC 01 amended).' },
        { date: '2026-12-11', path: 'D1', text: 'Decision path created: 7-step method, census frozen in form_claims.json, steps 1–5 recorded. Status stays [OPEN].' },
        { date: '2026-12-11', path: 'D2', text: 'Decision path created; licences of seven sources recorded as stated by the sources.' },
        { date: '2026-12-11', path: 'D3', text: 'Recommendation changed from A to B: A cannot pilot SC2, SC3 or the Aramaic language field.' },
        { date: '2026-12-11', path: 'D4', text: 'Decision path created with three options.' },
        { date: '2026-12-11', path: 'forms', text: 'Form paths created for all five modes; scripture assignments Address 0x5, Meaning 0x8, Carrier 0xF with Kinds 5–7 (assumes D1 option A).' },
        { date: '2026-12-11', path: 'D1', text: 'Progress map recommends bits 60–63, with the verse reference in Address mode.' },
        { date: '2026-12-10', path: 'D1', text: 'BIBLE-VERSE-1 draft targets EINSTEIN-1 (40–43) and records the clash as open item O1.' },
    ];

    root.DecisionData = { REFERENCE_WORDS, POSITIONS, DECISIONS, FORM_PATHS, AVOID, LOG };
})(typeof globalThis !== 'undefined' ? globalThis : this);
