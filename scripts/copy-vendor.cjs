const fs = require('node:fs');
const path = require('node:path');

const source = path.dirname(require.resolve('three/package.json'));
fs.mkdirSync('assets/vendor', { recursive: true });
fs.copyFileSync(path.join(source, 'build/three.min.js'), 'assets/vendor/three.min.js');
fs.copyFileSync(path.join(source, 'examples/js/controls/OrbitControls.js'), 'assets/vendor/OrbitControls.js');
fs.copyFileSync(path.join(source, 'LICENSE'), 'assets/vendor/three.LICENSE');

// KaTeX typesets the guide's formulas. Only the WOFF2 fonts are copied: every browser that
// runs the guide's WebGL scenes supports WOFF2, so the WOFF and TTF fallbacks are never fetched.
const katex = path.dirname(require.resolve('katex/package.json'));
const katexOut = 'assets/vendor/katex';
fs.rmSync(katexOut, { recursive: true, force: true });
fs.mkdirSync(path.join(katexOut, 'fonts'), { recursive: true });
for (const file of ['katex.min.css', 'katex.min.js', 'contrib/auto-render.min.js']) {
  fs.copyFileSync(path.join(katex, 'dist', file), path.join(katexOut, path.basename(file)));
}
for (const font of fs.readdirSync(path.join(katex, 'dist/fonts')).filter(name => name.endsWith('.woff2'))) {
  fs.copyFileSync(path.join(katex, 'dist/fonts', font), path.join(katexOut, 'fonts', font));
}
fs.copyFileSync(path.join(katex, 'LICENSE'), path.join(katexOut, 'LICENSE'));
