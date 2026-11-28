import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CompactPageHero } from '@/components/sections/CompactPageHero';
import { headers } from 'next/headers';
import { resolvePreselection } from '@/lib/quote-catalog';
import { productSlugForPage } from '@/lib/quote-link';
import { isQuoteFormEnabled } from '@/lib/release-flags';
import { LEGACY_QUOTE_FORM_URL } from '@/lib/site-data';
import { QuoteForm } from './QuoteForm';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Teklif ve Talep Formu | Aluplan',
  description:
    'ALLPLAN, FRILO, SCIA, SDS2, AX3000, BIMX5, BIMFlex ve eklentiler için teklif veya teknik bilgi talebinizi tek formdan iletin.',
  // The form stays out of search results until it replaces the current request channel.
  robots: { index: false, follow: true },
};

interface QuotePageProps {
  searchParams: Promise<{ urun?: string | string[] }>;
}

// A visitor arriving from a product page gets that product selected, even from a button that
// carries no ?urun= of its own. Only a same-site referer is trusted; anything else is ignored.
async function slugFromReferer(): Promise<string | undefined> {
  const requestHeaders = await headers();
  const referer = requestHeaders.get('referer');
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host');
  if (!referer || !host) return undefined;
  try {
    const url = new URL(referer);
    return url.host === host ? productSlugForPage(url.pathname) : undefined;
  } catch {
    return undefined;
  }
}

export default async function QuotePage({ searchParams }: QuotePageProps) {
  if (!isQuoteFormEnabled()) notFound();
  const { urun } = await searchParams;
  const requested = Array.isArray(urun) ? urun[0] : urun;
  const preselection = resolvePreselection(requested ?? (await slugFromReferer()));

  return (
    <div className={styles.page}>
      <CompactPageHero
        kicker="TEKLİF VE TALEP"
        title="Teklif ve talep formu"
        lead="İlgilendiğiniz ürünü seçin, iletişim bilgilerinizi bırakın. Ekibimiz talebinizi inceleyip size dönüş yapar."
      />
      <div className="alu-container alu-container--md">
        <QuoteForm preselection={preselection} fallbackFormUrl={LEGACY_QUOTE_FORM_URL} />
      </div>
    </div>
  );
}
