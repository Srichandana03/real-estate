import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../lib/store';
import { useI18n, useT } from '../i18n';
import { CallButton, Counter, MapEmbed, PageHero, Reveal, SectionHead, Tick, useSeo, WhatsAppButton } from '../components/ui';
import { LeadForm } from '../components/LeadForm';
import HowItWorks from '../components/HowItWorks';

export function About() {
  const { settings, config } = useApp();
  const t = useT();
  useSeo(t('About us'), t('Who we are and how we verify the properties, land and plantation projects listed here.'));
  const c = config?.counts || {};
  return (
    <>
      <PageHero title={t('About {name}', { name: settings.siteName })} text={t('One platform that connects property owners with buyers and tenants, landowners with lessees, and plantation operators with participants.')} image="/img/p06.webp" crumbs={[{ name: t('nav.about') }]} />
      <section className="wrap grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
        <Reveal>
          <h2 className="h-sec">{t('Buy, rent, lease, plant — handled in one place')}</h2>
          <p className="lead mt-5">{t('Most property sites stop at homes. Land leasing and farm projects are usually arranged by word of mouth, with terms nobody writes down. We built this marketplace to bring all four together and to put the terms on the page.')}</p>
          <ul className="mt-7 space-y-3 text-lg text-ink/80">
            <Tick>{t('Property owners ↔ buyers')}</Tick><Tick>{t('Property owners ↔ tenants')}</Tick><Tick>{t('Landowners ↔ lessees')}</Tick><Tick>{t('Land and plantation operators ↔ participants and investors')}</Tick>
          </ul>
        </Reveal>
        <Reveal delay={0.15} className="relative">
          <img src="/img/p54.webp" alt={t('A house on open land at sunset')} loading="lazy" className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-lift" />
          <div className="absolute -bottom-6 -left-3 rounded-3xl bg-marigold px-6 py-4 text-forest-950 shadow-lift sm:-left-6"><div className="font-display text-4xl font-extrabold"><Counter to={(c.buy || 0) + (c.rent || 0) + (c.lease || 0)} /></div><div className="text-sm font-semibold">{t('verified listings live')}</div></div>
        </Reveal>
      </section>
      <section className="bg-paper-dark py-16 sm:py-24">
        <div className="wrap">
          <SectionHead title={t('How a listing gets verified')} text={t('Nothing is published automatically.')} />
          <div className="grid gap-6 md:grid-cols-3">
            {[['Owner submits', 'The owner or developer sends property details, photographs and ownership documents through the listing form.'], ['We check', 'Our team reviews the documents, speaks to the owner, and where possible visits the site. The document status is recorded.'], ['Administrator approves', 'Only then is the listing made public — with its ID, document status and availability shown.']].map(([head, d], i) => (
              <Reveal key={head} delay={i * 0.1} className="card p-7"><span className="font-display text-5xl font-extrabold text-marigold">{i + 1}</span><h3 className="mt-3 text-xl font-bold text-forest-950">{t(head)}</h3><p className="mt-2 leading-relaxed text-ink/70">{t(d)}</p></Reveal>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-sm text-ink/55">{t('Verification reduces risk but does not replace your own due diligence. Please see the')} <Link to="/disclaimer" className="underline">{t('property verification disclaimer')}</Link>.</p>
        </div>
      </section>
      <section className="bg-forest-950 py-16 sm:py-24"><div className="wrap"><SectionHead light title={t('How it works')} /><HowItWorks /></div></section>
    </>
  );
}

export function Contact() {
  const { settings } = useApp();
  const t = useT();
  useSeo(t('Contact us'), t('Call, WhatsApp or write to our team for property, rental, lease and plantation enquiries.'));
  const rows = [[Phone, 'Call', settings.phone, `tel:${String(settings.phone).replace(/[^\d+]/g, '')}`], [Mail, 'Email', settings.email, `mailto:${settings.email}`], [MapPin, 'Office', settings.address], [Clock, 'Hours', settings.hours]];
  return (
    <>
      <PageHero title={t('Contact us')} text={t('Questions about a listing, a lease or a plantation project? Reach us whichever way suits you.')} image="/img/p13.webp" crumbs={[{ name: t('nav.contact') }]} />
      <section className="wrap grid gap-10 py-14 lg:grid-cols-2 lg:py-20">
        <div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {rows.map(([I, k, v, href], i) => (
              <Reveal as="li" key={k} delay={i * 0.06} className="card p-6"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-900 text-marigold"><I size={22} /></span><div className="mt-4 text-sm text-ink/50">{t(k)}</div>{href ? <a href={href} className="font-display text-lg font-bold hover:text-forest-600">{v}</a> : <div className="font-semibold leading-snug">{v}</div>}</Reveal>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-3"><WhatsAppButton label={t('Chat on WhatsApp')} /><CallButton /></div>
          <div className="mt-8"><MapEmbed title={settings.siteName} address={settings.address} /></div>
        </div>
        <Reveal delay={0.1} className="card self-start p-6 sm:p-10"><h2 className="text-3xl font-extrabold text-forest-950">{t('Send us a message')}</h2><p className="mb-6 mt-2 text-ink/60">{t('We reply during working hours, usually the same day.')}</p><LeadForm kind="general" submitLabel="Send message" /></Reveal>
      </section>
    </>
  );
}

const LEGAL = {
  privacy: {
    title: 'Privacy policy', seo: 'How we collect, use and protect your information.',
    body: (s) => (<>
      <p>This policy explains what {s.siteName} collects when you use this website and how it is used. This is sample text supplied with the website; have it reviewed by your legal adviser before going live.</p>
      <h2>What we collect</h2>
      <ul><li>Details you give us in forms: name, mobile number, email, your requirement, preferred visit date and any message.</li><li>For owners: property details, photographs and ownership documents you upload.</li><li>If you create an account: your email and an encrypted (hashed) password.</li><li>Technical data such as pages visited and the campaign or website that referred you.</li></ul>
      <h2>How we use it</h2>
      <ul><li>To respond to your enquiry and arrange site visits.</li><li>To verify and publish property listings.</li><li>To send confirmations, reminders and follow-ups related to your enquiry.</li><li>To understand which pages and campaigns are useful.</li></ul>
      <h2 id="consent">Communication consent</h2>
      <p>By ticking the consent box on a form you agree that we may contact you by phone call, WhatsApp, SMS or email about that enquiry, even if your number is on a do-not-disturb registry. You can withdraw consent at any time by writing to {s.email}.</p>
      <h2>Sharing</h2>
      <p>We share your enquiry with the relevant owner, developer or project operator only as needed to respond to you. We do not sell personal data. Ownership documents are stored privately and are accessible only to authorised staff.</p>
      <h2 id="cookies">Cookie policy</h2>
      <p>Essential storage keeps you signed in and remembers your saved and compared properties. With your permission, analytics and advertising cookies (Google Analytics, Google Tag Manager, Meta Pixel) measure visits and conversions. You can choose “Only essential” on the cookie banner, or clear site data in your browser to be asked again.</p>
      <h2>Retention and your rights</h2>
      <p>We keep enquiry records for as long as needed to serve you and meet legal requirements. You may ask for a copy, correction or deletion of your data by emailing {s.email}.</p>
    </>),
  },
  terms: {
    title: 'Terms and conditions', seo: 'The terms that apply when you use this website.',
    body: (s) => (<>
      <p>These terms apply to your use of the {s.siteName} website. This is sample text; have it reviewed by your legal adviser before going live.</p>
      <h2>The service</h2>
      <p>{s.siteName} is a marketplace and lead platform. We display listings and connect interested people with owners, developers and operators. We are not a party to the sale, rental, lease or project agreement unless a signed document says so.</p>
      <h2>Listings and owners</h2>
      <ul><li>Owners must be legally entitled to list the property and must give accurate information.</li><li>Submitted listings remain pending until approved by an administrator. We may reject, edit or remove a listing.</li><li>Prices, availability and specifications can change without notice.</li></ul>
      <h2 id="lease">Lease terms</h2>
      <p>Lease period, lease amount, advance, permitted use and renewal are agreed directly between landowner and lessee and must be recorded in a written, stamped and (where required) registered lease deed. Figures on this site are indicative until that deed is signed. Use of land must comply with local land-use rules.</p>
      <h2 id="plantation">Plantation project terms</h2>
      <p>Each plantation project is governed by its own project agreement, which states who owns the land, who funds and manages the project, the eligible expenses, how revenue and net profit are calculated, the profit-sharing ratio, loss sharing, payment frequency, duration and exit conditions.</p>
      <h2 id="profit">Profit-sharing agreement terms</h2>
      <ul><li>Profit sharing applies only to net profit — actual revenue less eligible expenses — as certified in the project statement.</li><li>The ratio (for example 50:50) is set per project and may differ between projects.</li><li>No minimum, fixed or assured return is offered. Where there is no net profit, no share is payable.</li><li>In case of any difference between this website and the signed agreement, the agreement prevails.</li></ul>
      <h2>Acceptable use</h2>
      <p>Do not submit false information, upload unlawful content, attempt to access accounts or data that are not yours, or copy listings in bulk.</p>
      <h2>Liability</h2>
      <p>The website is provided as is. To the extent permitted by law, we are not liable for losses arising from reliance on listing information or from dealings between users.</p>
      <h2>Contact</h2>
      <p>Questions about these terms: {s.email}.</p>
    </>),
  },
  disclaimer: {
    title: 'Disclaimer and risk disclosure', seo: 'Property verification disclaimer and plantation investment risk disclosure.',
    body: (s) => (<>
      <p>Please read this page before relying on anything on the website. This is sample text; have it reviewed by your legal and compliance advisers before going live.</p>
      <h2 id="verification">Property verification disclaimer</h2>
      <p>Listings are based on information and documents supplied by owners, developers and operators. “Verified” means our team has reviewed the documents made available to us; it is not a legal opinion on title and not a warranty. Before paying any amount you should independently verify title, encumbrances, approvals (including RERA registration where applicable), land-use classification, measurements, dues and the identity of the seller or lessor.</p>
      <h2>Images and plans</h2>
      <p>Photographs, floor plans, maps and brochures are indicative. Some images on sample listings are stock photographs.</p>
      <h2 id="risk">Investment risk disclosure</h2>
      <ul>
        <li>Plantation and agricultural projects are business ventures. They are not bank deposits, insurance or securities guaranteed by any authority.</li>
        <li>Returns are not guaranteed. A 50:50 or any other profit-sharing ratio describes how net profit is divided if there is a profit; it is not a promised yield.</li>
        <li>Farm revenue depends on weather, water, pests, disease, yields and market prices, and may be nil or negative in some periods.</li>
        <li>Money committed to a project is generally locked in for the project duration and may not be withdrawable on demand.</li>
        <li>Some crops and timbers are regulated; harvest and sale may need government permits and can be delayed.</li>
        <li>Past performance of this or any other project does not indicate future results.</li>
        <li>Tax treatment depends on your circumstances. Take independent advice.</li>
      </ul>
      <h2>Regulatory note</h2>
      <p>Depending on how a project is structured, laws on collective investment, deposits or land ownership may apply. Every land, plantation and financial offering should be reviewed by qualified legal and compliance advisers before publication, and by your own advisers before you participate.</p>
      <h2>No advice</h2>
      <p>Nothing on this website is legal, tax or investment advice or an offer to the public. Contact {s.email} with questions.</p>
    </>),
  },
};

// Supplied translations (Admin → Settings → Legal page translations) are plain text: a line starting
// with "## " is a heading, blank lines separate paragraphs. Without one, the English page is shown
// with a notice in the visitor's language.
function SuppliedLegal({ text }) {
  return text.split(/\n{2,}/).map((block, i) => (block.startsWith('## ') ? <h2 key={i}>{block.slice(3)}</h2> : <p key={i} className="whitespace-pre-line">{block}</p>));
}
export function Legal({ page }) {
  const { settings } = useApp();
  const { t, lang } = useI18n();
  const L = LEGAL[page];
  const supplied = lang !== 'en' ? settings.legalI18n?.[lang]?.[page] : '';
  const { hash } = useLocation();
  useSeo(L.title, L.seo);
  useEffect(() => { if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }), 300); }, [hash, page]);
  return (
    <>
      <PageHero title={t(L.title)} image="/img/p35.webp" crumbs={[{ name: t(L.title) }]} />
      <section className="wrap py-14 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[16rem_1fr]">
          <nav className="flex gap-2 overflow-x-auto lg:sticky lg:top-24 lg:flex-col lg:self-start" aria-label="Legal pages">
            {[['privacy', '/privacy-policy'], ['terms', '/terms'], ['disclaimer', '/disclaimer']].map(([k, to]) => <Link key={k} to={to} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition ${k === page ? 'bg-forest-900 text-white' : 'bg-white text-ink/70 hover:text-ink'}`}>{t(LEGAL[k].title)}</Link>)}
          </nav>
          <article className="prose-legal card max-w-3xl p-6 sm:p-10 [&_h2]:scroll-mt-28 [&_h2:first-of-type]:mt-6" lang={supplied ? lang : 'en'} data-testid="legal-body" data-translated={supplied ? 'yes' : 'no'}>
            {lang !== 'en' && !supplied && <p className="!mt-0 rounded-xl bg-marigold-soft px-4 py-3 text-sm" lang={lang} data-testid="english-only">{t('This page is available in English only. A translation has not been supplied yet.')}</p>}
            {supplied ? <SuppliedLegal text={supplied} /> : L.body(settings)}
          </article>
        </div>
      </section>
    </>
  );
}

export function NotFound() {
  const t = useT();
  useSeo(t('Page not found'), '');
  return (
    <section className="grid min-h-screen place-items-center bg-forest-950 px-4 text-center text-white">
      <div><div className="font-display text-[9rem] font-extrabold leading-none text-marigold sm:text-[14rem]">404</div><h1 className="text-3xl font-bold">{t('This address does not exist')}</h1><p className="mt-2 text-white/60">{t('The page may have moved, or the listing may have been removed.')}</p><div className="mt-8 flex justify-center gap-3"><Link to="/" className="btn-gold">{t('Go to home')}</Link><Link to="/buy" className="btn-ghost">{t('Browse properties')}</Link></div></div>
    </section>
  );
}
