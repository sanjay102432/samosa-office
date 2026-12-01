import { lazy, Suspense, useEffect } from 'react';
import { AppProvider } from './app/store';
import { useRoute } from './app/router';
import SiteLayout from './site/SiteLayout';
import Landing from './site/Landing';
import CommandPalette from './components/CommandPalette';
import Toasts from './components/Toasts';

const Workspace = lazy(() => import('./workspace/Workspace'));
const Guide = lazy(() => import('./site/Guide'));
const Faq = lazy(() => import('./site/Faq'));
const Contact = lazy(() => import('./site/Contact'));

const TITLES: Record<string, string> = {
  '/': 'SamosaOffice: private documents & spreadsheets in your browser',
  '/guide': 'User guide · SamosaOffice',
  '/faq': 'FAQ · SamosaOffice',
  '/contact': 'Contact · SamosaOffice',
  '/app': 'My files · SamosaOffice',
  '/app/viewer': 'Document viewer · SamosaOffice',
  '/app/settings': 'Settings · SamosaOffice',
};

function PageLoading() {
  return <div className="loading" role="status"><span className="loader" /><span>Loading…</span></div>;
}

function NotFound() {
  return (
    <div className="not-found">
      <h2>Page not found</h2>
      <p>The page you’re looking for doesn’t exist.</p>
      <a className="btn btn-accent" href="#/">Go home</a>
    </div>
  );
}

function Routes() {
  const path = useRoute();
  const isApp = path === '/app' || path.startsWith('/app/');
  useEffect(() => {
    if (TITLES[path]) document.title = TITLES[path];
    else if (isApp) document.title = 'SamosaOffice';
    window.scrollTo({ top: 0 });
  }, [path, isApp]);

  if (isApp) return <Suspense fallback={<PageLoading />}><Workspace path={path} /></Suspense>;
  const page = path === '/' ? <Landing /> : path === '/guide' ? <Guide /> : path === '/faq' ? <Faq /> : path === '/contact' ? <Contact /> : <NotFound />;
  return <SiteLayout path={path}><Suspense fallback={<PageLoading />}>{page}</Suspense></SiteLayout>;
}

export default function App() {
  return (
    <AppProvider>
      <Routes />
      <CommandPalette />
      <Toasts />
    </AppProvider>
  );
}
