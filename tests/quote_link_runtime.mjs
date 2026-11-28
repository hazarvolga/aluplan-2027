import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function evaluate(relativePath, requireModule) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: relativePath,
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(requireModule, module, module.exports);
  return module.exports;
}

// The link target is decided when the module loads, so each state gets a fresh evaluation.
function load(flag) {
  process.env.NODE_ENV = 'production';
  if (flag === undefined) delete process.env.ALUPLAN_SHOW_TEKLIF_FORM;
  else process.env.ALUPLAN_SHOW_TEKLIF_FORM = flag;
  const flags = evaluate('src/lib/release-flags.ts', () => {
    throw new Error('release-flags must not import modules');
  });
  return evaluate('src/lib/quote-link.ts', (request) => {
    if (request === './release-flags') return flags;
    throw new Error(`Unsupported quote-link import: ${request}`);
  });
}

const LEGACY = 'https://forms.office.com/r/hXhnKAG912';
const page = {
  title: 'BIMFlex',
  contentLinks: [{ text: 'Teklif İste', href: LEGACY, external: true }, { text: 'Belge', href: '/docs/a.pdf' }, { text: 'Dış', href: 'https://example.com', external: true }],
  sections: [{ actions: [{ label: 'Teklif', href: LEGACY }], note: `Form: ${LEGACY}` }],
};

function snapshot(flag) {
  const link = load(flag);
  return {
    plain: link.quoteHref(),
    product: link.quoteHref('sds2'),
    linkProps: link.QUOTE_LINK_PROPS,
    pages: Object.fromEntries(
      ['/solutions/bimflex', '/products/allplan-basic', '/2027/civil', '/solutions/ax3000/isitma', '/solutions/scalypso/mobile', '/products/frilo', '/solutions/steel', '/about', '/']
        .map((pathname) => [pathname, link.quoteHrefForPage(pathname)]),
    ),
    mapped: link.withQuoteLinks(page, '/solutions/bimflex'),
    slugs: [link.productSlugForPage('/solutions/bimflex'), link.productSlugForPage('/about') ?? null],
    sourceUntouched: page.contentLinks[0].href === LEGACY,
  };
}

console.log(JSON.stringify({ off: snapshot(undefined), on: snapshot('1'), legacy: load('1').LEGACY_QUOTE_FORM_URL }));
