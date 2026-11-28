// One place decides where every "Teklif İste" button goes. With the on-site form switched
// off the site behaves exactly as before: all quote links open the Microsoft Forms page.
import { isQuoteFormEnabled } from './release-flags';

export const LEGACY_QUOTE_FORM_URL = 'https://forms.office.com/r/hXhnKAG912';
export const QUOTE_FORM_PATH = '/teklif';

const isEnabled = isQuoteFormEnabled();

/** `slug` is a product line or product id from quote-catalog; the form opens with it selected. */
export function quoteHref(slug?: string): string {
  if (!isEnabled) return LEGACY_QUOTE_FORM_URL;
  return slug ? `${QUOTE_FORM_PATH}?urun=${encodeURIComponent(slug)}` : QUOTE_FORM_PATH;
}

/** The external form opens in a new tab; the on-site form is a normal in-site link. */
export const QUOTE_LINK_PROPS: { target?: '_blank'; rel?: string } = isEnabled
  ? {}
  : { target: '_blank', rel: 'noopener noreferrer' };

// First matching prefix wins, so the more specific path must come first.
const PAGE_PRODUCTS: ReadonlyArray<readonly [prefix: string, slug: string]> = [
  ['/products/allplan-basic', 'allplan-basic'],
  ['/2027/allplan-basic', 'allplan-basic'],
  ['/products/allplan-concept', 'allplan-concept'],
  ['/2027/allplan-concept', 'allplan-concept'],
  ['/products/allplan-professional', 'allplan-professional'],
  ['/2027/allplan-professional', 'allplan-professional'],
  ['/products/allplan-ultimate', 'allplan-ultimate'],
  ['/2027/allplan-ultimate', 'allplan-ultimate'],
  ['/products/allplan-bimplus', 'bimplus'],
  ['/products/allplan-max', 'allplan-max'],
  ['/products/civil', 'allplan-civil'],
  ['/2027/civil', 'allplan-civil'],
  ['/products/precast', 'allplan-precast'],
  ['/solutions/precast', 'allplan-precast'],
  ['/products/frilo', 'frilo-scia'],
  ['/products/scia', 'frilo-scia'],
  ['/products/ax3000', 'ax3000'],
  ['/solutions/ax3000', 'ax3000'],
  ['/solutions/bimflex', 'bimflex'],
  ['/solutions/bimx5', 'bimx5'],
  ['/solutions/cds-addon', 'cds-addon'],
  ['/solutions/pythonpart', 'pythonpart'],
  ['/solutions/scalypso', 'scalypso'],
  ['/solutions/steel', 'sds2'],
];

/** Product to preselect for a page, or undefined when the page is not about one product. */
export function productSlugForPage(pathname: string): string | undefined {
  return PAGE_PRODUCTS.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1];
}

export function quoteHrefForPage(pathname: string): string {
  return quoteHref(productSlugForPage(pathname));
}

/**
 * Returns a copy of generated page data whose quote links follow the switch. Only values that
 * are exactly the legacy address change, so prose that merely mentions it stays as written.
 */
export function withQuoteLinks<T>(value: T, pathname: string): T {
  if (!isEnabled) return value;
  const target = quoteHrefForPage(pathname);
  const map = (node: unknown): unknown => {
    if (node === LEGACY_QUOTE_FORM_URL) return target;
    if (Array.isArray(node)) return node.map(map);
    if (node !== null && typeof node === 'object') {
      const record = node as Record<string, unknown>;
      const mapped = Object.fromEntries(Object.entries(record).map(([key, child]) => [key, map(child)]));
      // A link that now stays on the site must not keep its "opens elsewhere" marker.
      return record.href === LEGACY_QUOTE_FORM_URL && 'external' in record ? { ...mapped, external: false } : mapped;
    }
    return node;
  };
  return map(value) as T;
}
