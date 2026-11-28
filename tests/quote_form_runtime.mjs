import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function transpile(relativePath) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: relativePath,
  }).outputText;
}

function evaluate(relativePath, requireModule) {
  const module = { exports: {} };
  new Function('require', 'module', 'exports', transpile(relativePath))(requireModule, module, module.exports);
  return module.exports;
}

const catalog = evaluate('src/lib/quote-catalog.ts', () => {
  throw new Error('quote-catalog must not import modules');
});
const validation = evaluate('src/lib/quote-validation.ts', (request) => {
  if (request === './quote-catalog' || request === '@/lib/quote-catalog') return catalog;
  throw new Error(`Unsupported quote-validation import: ${request}`);
});

const contact = {
  fullName: 'Deneme Kullanıcı',
  email: 'deneme@example.com',
  phone: '0532 000 00 00',
  company: 'Örnek Mimarlık',
  city: 'İstanbul',
  workArea: 'ozel',
  heardFrom: ['google'],
  notes: '',
  consent: true,
  website: '',
};

const cases = {
  validAllplan: { ...contact, lines: ['allplan'], products: ['allplan-max', 'allplan-civil'], requestTypes: ['fiyat-teklifi'] },
  emptySubmission: {},
  multiFamily: {
    ...contact,
    lines: ['allplan', 'sds2', 'ax3000', 'allplan'],
    products: ['allplan-max', 'ax3000-elektrik', 'ax3000-isitma'],
    requestTypes: ['fiyat-teklifi'],
    jobTitle: 'steel-detailer',
  },
  multiMissingProducts: { ...contact, lines: ['allplan', 'ax3000'], products: ['allplan-max'], requestTypes: ['fiyat-teklifi'] },
  multiWithAddons: {
    ...contact,
    lines: ['bimflex', 'scalypso', 'aluplan-bim-eklentisi'],
    products: [],
    requestTypes: ['teknik-bilgi'],
    scalypsoMode: 'teklif',
    customerNumber: 'C300 000 000 0',
  },
  multiAddonsIncomplete: { ...contact, lines: ['bimflex', 'scalypso', 'aluplan-bim-eklentisi'], products: [], requestTypes: ['teknik-bilgi'] },
  addonWithOtherProducts: { ...contact, lines: ['allplan', 'aluplan-bim-eklentisi'], products: ['allplan-max'], requestTypes: ['fiyat-teklifi'] },
  addonWithOthersLongNumber: { ...contact, lines: ['allplan', 'aluplan-bim-eklentisi'], products: ['allplan-max'], requestTypes: ['fiyat-teklifi'], customerNumber: 'C'.repeat(200) },
  studentWithOthers: { ...contact, lines: ['ogrenci', 'allplan'], products: ['allplan-max'], requestTypes: ['fiyat-teklifi'], department: 'mimarlik', documentAck: true },
  noRequestTypeNeeded: { ...contact, lines: ['scalypso', 'aluplan-bim-eklentisi'], products: [], scalypsoMode: 'deneme', customerNumber: 'C1' },
  unknownLine: { ...contact, lines: ['does-not-exist'], products: [], requestTypes: ['fiyat-teklifi'] },
  foreignProduct: { ...contact, lines: ['allplan'], products: ['bimflex'], requestTypes: ['fiyat-teklifi'] },
  noProducts: { ...contact, lines: ['ax3000'], products: [], requestTypes: ['teknik-bilgi'] },
  noRequestType: { ...contact, lines: ['allplan'], products: ['allplan-basic'], requestTypes: [] },
  singleProductLine: { ...contact, lines: ['bimflex'], products: [], requestTypes: ['fiyat-teklifi'] },
  sds2WithJobTitle: { ...contact, lines: ['sds2'], products: [], requestTypes: ['teknik-bilgi'], jobTitle: 'steel-detailer' },
  sds2BadJobTitle: { ...contact, lines: ['sds2'], products: [], requestTypes: ['teknik-bilgi'], jobTitle: 'astronaut' },
  scalypsoNoMode: { ...contact, lines: ['scalypso'], products: [] },
  scalypsoTrial: { ...contact, lines: ['scalypso'], products: [], scalypsoMode: 'deneme' },
  bimAddonNoCustomerNumber: { ...contact, lines: ['aluplan-bim-eklentisi'], products: [] },
  bimAddonValid: { ...contact, lines: ['aluplan-bim-eklentisi'], products: [], customerNumber: 'C300 000 000 0' },
  studentMissingAck: { ...contact, lines: ['ogrenci'], products: [], department: 'mimarlik', workArea: 'ozel' },
  studentValid: { ...contact, lines: ['ogrenci'], products: [], department: 'mimarlik', documentAck: true, workArea: 'ozel' },
  badEmail: { ...contact, email: 'deneme@', lines: ['bimflex'], products: [], requestTypes: ['fiyat-teklifi'] },
  badPhone: { ...contact, phone: '12ab', lines: ['bimflex'], products: [], requestTypes: ['fiyat-teklifi'] },
  noConsent: { ...contact, consent: false, lines: ['bimflex'], products: [], requestTypes: ['fiyat-teklifi'] },
  honeypotFilled: { ...contact, website: 'http://spam.example', lines: ['bimflex'], products: [], requestTypes: ['fiyat-teklifi'] },
  noHeardFrom: { ...contact, heardFrom: [], lines: ['bimflex'], products: [], requestTypes: ['fiyat-teklifi'] },
};

const results = Object.fromEntries(
  Object.entries(cases).map(([name, input]) => [name, validation.validateQuoteRequest(input)]),
);

const lineIds = catalog.QUOTE_LINES.map((line) => line.id);
const productIds = catalog.QUOTE_LINES.flatMap((line) => line.products.map((product) => product.id));

console.log(
  JSON.stringify({
    results,
    lineIds,
    productIds,
    groupIds: catalog.QUOTE_GROUPS.map((group) => group.id),
    preselect: {
      line: catalog.resolvePreselection('sds2'),
      product: catalog.resolvePreselection('allplan-max'),
      unknown: catalog.resolvePreselection('nope'),
      empty: catalog.resolvePreselection(undefined),
    },
    studentDownloadUrl: catalog.STUDENT_DOWNLOAD_URL,
  }),
);
