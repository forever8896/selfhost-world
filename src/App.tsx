import { Suspense, lazy, useEffect, useState } from 'react';
import { MODALITIES, type Modality } from './types/model';
import { getModelBySlug } from './data/models';
import { getGuideBySlug } from './data/guides';
import { getPlaybookBySlug } from './data/playbooks';
import { WikiProvider } from './context/WikiContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HardwareModal } from './components/HardwareModal';
import { SearchModal } from './components/SearchModal';
import { StackCartDrawer } from './components/StackCartDrawer';
import { ConciergeWidget } from './components/ConciergeWidget';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ToastBanner } from './components/ToastBanner';

const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })));
const ModelArticlePage = lazy(() => import('./pages/ModelArticlePage').then((m) => ({ default: m.ModelArticlePage })));
const PlaybookPage = lazy(() => import('./pages/PlaybookPage').then((m) => ({ default: m.PlaybookPage })));
const HardwarePage = lazy(() => import('./pages/HardwarePage').then((m) => ({ default: m.HardwarePage })));
const ComparePage = lazy(() => import('./pages/ComparePage').then((m) => ({ default: m.ComparePage })));
const GuidesPage = lazy(() => import('./pages/GuidesPage').then((m) => ({ default: m.GuidesPage })));
const GuideArticlePage = lazy(() => import('./pages/GuideArticlePage').then((m) => ({ default: m.GuideArticlePage })));
const GlossaryPage = lazy(() => import('./pages/GlossaryPage').then((m) => ({ default: m.GlossaryPage })));
const InterfaceBuilderPage = lazy(() => import('./pages/InterfaceBuilderPage').then((m) => ({ default: m.InterfaceBuilderPage })));

interface ParsedRoute {
  path: string;
  query: URLSearchParams;
}

function parseHashRoute(rawHash: string): ParsedRoute {
  const trimmed = rawHash.replace(/^#/, '');
  if (!trimmed || trimmed === '/') {
    return { path: '/', query: new URLSearchParams() };
  }
  const [rawPath, rawQuery = ''] = trimmed.split('?');
  const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const cleanPath =
    normalizedPath.length > 1 ? normalizedPath.replace(/\/+$/, '') : normalizedPath;
  return {
    path: cleanPath,
    query: new URLSearchParams(rawQuery),
  };
}

const VALID_MODALITIES = new Set<string>(MODALITIES.map((m) => m.id));

function RouterView() {
  const [route, setRoute] = useState<ParsedRoute>(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '')
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Resolve route content + page title
  let pageTitle = 'OpenWeights — The Open-Source AI Atlas';
  let pageContent: React.ReactNode;

  if (route.path === '/') {
    const tag = route.query.get('tag') ?? '';
    const modParam = route.query.get('modality') ?? 'all';
    const initialModality: Modality | 'all' = VALID_MODALITIES.has(modParam)
      ? (modParam as Modality)
      : 'all';
    pageContent = <HomePage initialTag={tag} initialModality={initialModality} />;
  } else if (route.path === '/library') {
    const tag = route.query.get('tag') ?? '';
    const modParam = route.query.get('modality') ?? 'all';
    const initialModality: Modality | 'all' = VALID_MODALITIES.has(modParam)
      ? (modParam as Modality)
      : 'all';
    pageTitle = 'Model Library — OpenWeights';
    pageContent = <LibraryPage initialTag={tag} initialModality={initialModality} />;
  } else if (route.path.startsWith('/playbook/')) {
    const slug = decodeURIComponent(route.path.slice('/playbook/'.length));
    const playbook = getPlaybookBySlug(slug);
    if (playbook) {
      pageTitle = `${playbook.title} — OpenWeights`;
      pageContent = <PlaybookPage slug={slug} />;
    } else {
      pageTitle = 'Playbook Not Found — OpenWeights';
      pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
    }
  } else if (route.path.startsWith('/model/')) {
    const slug = decodeURIComponent(route.path.slice('/model/'.length));
    const model = getModelBySlug(slug);
    if (model) {
      pageTitle = `${model.name} — OpenWeights`;
      pageContent = <ModelArticlePage model={model} />;
    } else {
      pageTitle = 'Article Not Found — OpenWeights';
      pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
    }
  } else if (route.path === '/hardware') {
    pageTitle = 'Hardware — OpenWeights';
    pageContent = <HardwarePage />;
  } else if (route.path === '/compare') {
    pageTitle = 'Compare Models — OpenWeights';
    pageContent = <ComparePage />;
  } else if (route.path === '/guides') {
    pageTitle = 'Blueprints — OpenWeights';
    pageContent = <GuidesPage />;
  } else if (route.path === '/interface') {
    pageTitle = 'Interface Studio — OpenWeights';
    pageContent = <InterfaceBuilderPage />;
  } else if (route.path === '/glossary') {
    pageTitle = 'Glossary — OpenWeights';
    pageContent = <GlossaryPage />;
  } else if (route.path.startsWith('/guide/')) {
    const slug = decodeURIComponent(route.path.slice('/guide/'.length));
    const guide = getGuideBySlug(slug);
    if (guide) {
      pageTitle = `${guide.title} — OpenWeights`;
      pageContent = <GuideArticlePage guide={guide} />;
    } else {
      pageTitle = 'Article Not Found — OpenWeights';
      pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
    }
  } else {
    pageTitle = 'Article Not Found — OpenWeights';
    pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
  }

  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          const el = document.getElementById('main-content');
          el?.focus();
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--signal)] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <Header currentPath={route.path} />
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 text-xs font-mono text-[var(--text-muted)]">
              Loading…
            </div>
          }
        >
          {pageContent}
        </Suspense>
      </main>
      <Footer />
      <HardwareModal />
      <SearchModal />
      <StackCartDrawer />
      <ToastBanner />
      {route.path !== '/' ? <ConciergeWidget variant="floating" /> : null}
    </div>
  );
}

export default function App() {
  return (
    <WikiProvider>
      <RouterView />
    </WikiProvider>
  );
}
