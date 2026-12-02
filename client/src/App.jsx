import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Layout, { Toasts } from './components/Layout';
import { GlobalModals } from './components/LeadForm';
import { Loading } from './components/ui';
import { leadSource } from './lib/util';
import Home from './pages/Home';

// Pages other than the home page are loaded only when visited, which keeps the first load small.
const Listings = lazy(() => import('./pages/Listings'));
const PropertyDetail = lazy(() => import('./pages/PropertyDetail'));
const ListProperty = lazy(() => import('./pages/ListProperty'));
const Admin = lazy(() => import('./admin/Admin'));
const pick = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const P = () => import('./pages/Plantation');
const J = () => import('./pages/Projects');
const S = () => import('./pages/Static');
const U = () => import('./pages/User');
const I = () => import('./pages/Investor');
const G = () => import('./pages/Agreements');
const Plantations = pick(P, 'Plantations'), PlantationDetail = pick(P, 'PlantationDetail'), Investment = pick(P, 'Investment');
const Projects = pick(J, 'Projects'), ProjectDetail = pick(J, 'ProjectDetail');
const About = pick(S, 'About'), Contact = pick(S, 'Contact'), Legal = pick(S, 'Legal'), NotFound = pick(S, 'NotFound');
const Auth = pick(U, 'Auth'), Account = pick(U, 'Account'), Saved = pick(U, 'Saved'), Compare = pick(U, 'Compare');
const MyAgreements = pick(G, 'MyAgreements'), AgreementView = pick(G, 'AgreementView'), SandboxCheckout = pick(G, 'SandboxCheckout');
const MyInvestments = pick(I, 'MyInvestments'), InvestmentDetail = pick(I, 'InvestmentDetail');
const VerifyEmail = pick(U, 'VerifyEmail'), ForgotPassword = pick(U, 'ForgotPassword'), ResetPassword = pick(U, 'ResetPassword');

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  const location = useLocation();
  useEffect(() => { leadSource(); }, []); // remember where the visitor came from
  if (location.pathname.startsWith('/admin')) {
    return <Suspense fallback={<Loading />}><Admin /><Toasts /></Suspense>;
  }
  return (
    <Layout>
      <ScrollToTop />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <Suspense fallback={<div className="min-h-screen bg-forest-950"><Loading /></div>}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/buy" element={<Listings type="buy" key="buy" />} />
              <Route path="/rent" element={<Listings type="rent" key="rent" />} />
              <Route path="/lease-land" element={<Listings type="lease" key="lease" />} />
              <Route path="/property/:slug" element={<PropertyDetail />} />
              <Route path="/plantation" element={<Plantations />} />
              <Route path="/plantation/:slug" element={<PlantationDetail />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:slug" element={<ProjectDetail />} />
              <Route path="/investment" element={<Investment />} />
              <Route path="/list-your-property" element={<ListProperty />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/privacy-policy" element={<Legal page="privacy" />} />
              <Route path="/terms" element={<Legal page="terms" />} />
              <Route path="/disclaimer" element={<Legal page="disclaimer" />} />
              <Route path="/login" element={<Auth mode="login" key="login" />} />
              <Route path="/register" element={<Auth mode="register" key="register" />} />
              <Route path="/account" element={<Account />} />
              <Route path="/account/investments" element={<MyInvestments />} />
              <Route path="/account/agreements" element={<MyAgreements />} />
              <Route path="/account/agreements/:id" element={<AgreementView />} />
              <Route path="/pay/sandbox/:sid" element={<SandboxCheckout />} />
              <Route path="/account/investments/:id" element={<InvestmentDetail />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>
      <GlobalModals />
    </Layout>
  );
}
