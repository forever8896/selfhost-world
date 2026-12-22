import { useEffect, useState } from 'react';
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
import { LibraryPage } from './pages/LibraryPage';
import { ModelArticlePage } from './pages/ModelArticlePage';
import { PlaybookPage } from './pages/PlaybookPage';
import { HardwarePage } from './pages/HardwarePage';
import { ComparePage } from './pages/ComparePage';
import { GuidesPage } from './pages/GuidesPage';
import { GuideArticlePage } from './pages/GuideArticlePage';
import { GlossaryPage } from './pages/GlossaryPage';
import { InterfaceBuilderPage } from './pages/InterfaceBuilderPage';
import { NotFoundPage } from './pages/NotFoundPage';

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
  let pageTitle = 'OpenWeights Wiki — The Modern Encyclopedia of AI Self-Hosting';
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
    pageTitle = 'Model Library — OpenWeights Wiki';
    pageContent = <LibraryPage initialTag={tag} initialModality={initialModality} />;
  } else if (route.path.startsWith('/playbook/')) {
    const slug = decodeURIComponent(route.path.slice('/playbook/'.length));
    const playbook = getPlaybookBySlug(slug);
    if (playbook) {
      pageTitle = `${playbook.title} — OpenWeights Wiki`;
      pageContent = <PlaybookPage slug={slug} />;
    } else {
      pageTitle = 'Playbook Not Found — OpenWeights Wiki';
      pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
    }
  } else if (route.path.startsWith('/model/')) {
    const slug = decodeURIComponent(route.path.slice('/model/'.length));
    const model = getModelBySlug(slug);
    if (model) {
      pageTitle = `${model.name} — OpenWeights Wiki`;
      pageContent = <ModelArticlePage model={model} />;
    } else {
      pageTitle = 'Article Not Found — OpenWeights Wiki';
      pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
    }
  } else if (route.path === '/hardware') {
    pageTitle = 'Hardware Pairing & VRAM Calculator — OpenWeights Wiki';
    pageContent = <HardwarePage />;
  } else if (route.path === '/compare') {
    pageTitle = 'Compare Models — OpenWeights Wiki';
    pageContent = <ComparePage />;
  } else if (route.path === '/guides') {
    pageTitle = 'Self-Hosting Guides — OpenWeights Wiki';
    pageContent = <GuidesPage />;
  } else if (route.path === '/interface') {
    pageTitle = 'Interface Studio — OpenWeights Wiki';
    pageContent = <InterfaceBuilderPage />;
  } else if (route.path === '/glossary') {
    pageTitle = 'Self-Hosting Glossary — OpenWeights Wiki';
    pageContent = <GlossaryPage />;
  } else if (route.path.startsWith('/guide/')) {
    const slug = decodeURIComponent(route.path.slice('/guide/'.length));
    const guide = getGuideBySlug(slug);
    if (guide) {
      pageTitle = `${guide.title} — OpenWeights Wiki`;
      pageContent = <GuideArticlePage guide={guide} />;
    } else {
      pageTitle = 'Article Not Found — OpenWeights Wiki';
      pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
    }
  } else {
    pageTitle = 'Article Not Found — OpenWeights Wiki';
    pageContent = <NotFoundPage missingPath={`#${route.path}`} />;
  }

  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Header currentPath={route.path} />
      <main className="min-w-0 flex-1">{pageContent}</main>
      <Footer />
      <HardwareModal />
      <SearchModal />
      <StackCartDrawer />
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
