import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  HostOS,
  HardwareDetectionResult,
  HardwareProfile,
  ModelPairingResult,
  PairingPreferences,
} from '../types/hardware';
import {
  DEFAULT_HARDWARE_PRESET,
  DEFAULT_PAIRING_PREFS,
  getPresetById,
} from '../lib/hardwarePresets';
import { parseShareParams } from '../lib/shareUrl';
import { detectBrowserHardware, detectHostOS } from '../lib/detectHardware';
import { evaluateModelPairing } from '../lib/pairing';
import { ALL_MODELS, MODEL_BY_SLUG } from '../data/models';
import type { InterfaceChoiceId } from '../types/cart';
import { getRecommendedStacksForHardware } from '../lib/stackScript';

export interface ToastState {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEYS = {
  hardware: 'oww_hardware_v1',
  hardwareConfirmed: 'ow_hw_confirmed_v1',
  prefs: 'oww_prefs_v1',
  theme: 'oww_theme',
  compare: 'oww_compare_v1',
  detection: 'oww_detection_v1',
  cartModels: 'oww_cart_models_v1',
  cartInterface: 'oww_cart_interface_v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/** Synchronous OS hint so non-Mac visitors never flash a Mac profile on load. */
function detectInitialOsSync(): HostOS {
  if (typeof navigator === 'undefined') return 'macos';
  return detectHostOS(navigator.platform, navigator.userAgent);
}

function loadInitialHardware(): HardwareProfile {
  const saved = readJson<Partial<HardwareProfile> | null>(STORAGE_KEYS.hardware, null);
  if (
    saved &&
    typeof saved.id === 'string' &&
    typeof saved.name === 'string' &&
    typeof saved.systemRamGb === 'number' &&
    typeof saved.memoryBandwidthGBs === 'number'
  ) {
    return { ...DEFAULT_HARDWARE_PRESET, ...saved } as HardwareProfile;
  }
  const os = detectInitialOsSync();
  if (os === 'macos') return DEFAULT_HARDWARE_PRESET;
  const cpu = getPresetById('cpu-laptop-16gb');
  return cpu ? { ...cpu, os } : DEFAULT_HARDWARE_PRESET;
}

function loadInitialPrefs(): PairingPreferences {
  const saved = readJson<Partial<PairingPreferences> | null>(STORAGE_KEYS.prefs, null);
  if (saved && typeof saved.contextLength === 'number') {
    return {
      contextLength: saved.contextLength,
      kvCacheQuant:
        saved.kvCacheQuant === 'q8_0' || saved.kvCacheQuant === 'q4_0'
          ? saved.kvCacheQuant
          : 'fp16',
      highUnifiedLimit: Boolean(saved.highUnifiedLimit),
    };
  }
  return DEFAULT_PAIRING_PREFS;
}

function loadInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // Ignore
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function loadInitialCompare(): string[] {
  const saved = readJson<unknown>(STORAGE_KEYS.compare, []);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((s): s is string => typeof s === 'string' && Boolean(MODEL_BY_SLUG[s]))
    .slice(0, 4);
}

function loadInitialHardwareConfirmed(): boolean {
  const saved = readJson<unknown>(STORAGE_KEYS.hardwareConfirmed, false);
  return saved === true;
}

function loadInitialCartModels(hw: HardwareProfile, prefs: PairingPreferences): string[] {
  const saved = readJson<unknown>(STORAGE_KEYS.cartModels, null);
  if (Array.isArray(saved)) {
    const valid = saved.filter((s): s is string => typeof s === 'string' && Boolean(MODEL_BY_SLUG[s]));
    if (valid.length > 0) return valid.slice(0, 8);
  }
  const recs = getRecommendedStacksForHardware(hw, ALL_MODELS, prefs);
  return recs[0]?.modelSlugs ?? ['qwen3-8b', 'whisper-large-v3-turbo', 'kokoro-82m'];
}

function loadInitialCartInterface(): InterfaceChoiceId {
  const saved = readJson<unknown>(STORAGE_KEYS.cartInterface, 'lm-studio');
  if (
    saved === 'lm-studio' ||
    saved === 'anythingllm' ||
    saved === 'open-webui' ||
    saved === 'opencode' ||
    saved === 'custom-web-ui'
  ) {
    return saved;
  }
  return 'lm-studio';
}

interface WikiContextValue {
  hardware: HardwareProfile;
  setHardware: (hw: HardwareProfile) => void;
  hardwareConfirmed: boolean;
  confirmHardware: (hw: HardwareProfile) => void;
  resetHardwareConfirmation: () => void;
  sharedHardwareHint: HardwareProfile | null;
  applySharedHardwareHint: () => void;
  dismissSharedHardwareHint: () => void;
  prefs: PairingPreferences;
  setPrefs: (prefs: PairingPreferences) => void;
  updatePrefs: (patch: Partial<PairingPreferences>) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  compareSlugs: string[];
  toggleCompare: (slug: string) => void;
  addCompare: (slug: string) => void;
  removeCompare: (slug: string) => void;
  clearCompare: () => void;
  cartModelSlugs: string[];
  cartInterface: InterfaceChoiceId;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (slug: string) => void;
  removeFromCart: (slug: string) => void;
  toggleCart: (slug: string) => void;
  setCartInterface: (iface: InterfaceChoiceId) => void;
  loadStackIntoCart: (slugs: string[], iface?: InterfaceChoiceId) => void;
  clearCart: () => void;
  detectionResult: HardwareDetectionResult | null;
  isDetecting: boolean;
  runAutoDetect: () => Promise<HardwareDetectionResult>;
  pairingMap: Record<string, ModelPairingResult>;
  hardwareModalOpen: boolean;
  setHardwareModalOpen: (open: boolean) => void;
  searchModalOpen: boolean;
  setSearchModalOpen: (open: boolean) => void;
  toast: ToastState | null;
  showToast: (message: string, action?: { label: string; onClick: () => void }) => void;
  dismissToast: () => void;
}

const WikiContext = createContext<WikiContextValue | null>(null);

export function WikiProvider({ children }: { children: ReactNode }) {
  const [hardware, setHardwareState] = useState<HardwareProfile>(loadInitialHardware);
  const [hardwareConfirmed, setHardwareConfirmedState] = useState<boolean>(
    loadInitialHardwareConfirmed
  );
  const [sharedHardwareHint, setSharedHardwareHint] = useState<HardwareProfile | null>(null);
  const [prefs, setPrefsState] = useState<PairingPreferences>(loadInitialPrefs);
  const [theme, setThemeState] = useState<ThemeMode>(loadInitialTheme);
  const [compareSlugs, setCompareSlugs] = useState<string[]>(loadInitialCompare);
  const [cartModelSlugs, setCartModelSlugs] = useState<string[]>(() =>
    loadInitialCartModels(loadInitialHardware(), loadInitialPrefs())
  );
  const [cartInterface, setCartInterfaceState] = useState<InterfaceChoiceId>(loadInitialCartInterface);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [detectionResult, setDetectionResult] = useState<HardwareDetectionResult | null>(() =>
    readJson<HardwareDetectionResult | null>(STORAGE_KEYS.detection, null)
  );
  const [isDetecting, setIsDetecting] = useState(false);
  const [hardwareModalOpen, setHardwareModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastIdRef = useRef(0);
  const hasUserSavedCartRef = useRef<boolean>(
    (() => {
      const saved = readJson<unknown>(STORAGE_KEYS.cartModels, null);
      return Array.isArray(saved) && saved.length > 0;
    })()
  );
  const cartDrawerOpenRef = useRef(false);
  const sharedStackRef = useRef(false);

  const showToast = useCallback(
    (message: string, action?: { label: string; onClick: () => void }) => {
      toastIdRef.current += 1;
      setToast({
        id: toastIdRef.current,
        message,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
    },
    []
  );
  const dismissToast = useCallback(() => setToast(null), []);

  // Sync theme to <html> class & localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  const confirmHardware = useCallback((hw: HardwareProfile) => {
    setHardwareState(hw);
    writeJson(STORAGE_KEYS.hardware, hw);
    setHardwareConfirmedState(true);
    writeJson(STORAGE_KEYS.hardwareConfirmed, true);
  }, []);

  const resetHardwareConfirmation = useCallback(() => {
    setHardwareConfirmedState(false);
    writeJson(STORAGE_KEYS.hardwareConfirmed, false);
  }, []);

  const setHardware = useCallback((hw: HardwareProfile) => {
    setHardwareState(hw);
    writeJson(STORAGE_KEYS.hardware, hw);
    setHardwareConfirmedState(true);
    writeJson(STORAGE_KEYS.hardwareConfirmed, true);
  }, []);

  const applySharedHardwareHint = useCallback(() => {
    if (!sharedHardwareHint) return;
    setHardware(sharedHardwareHint);
    setSharedHardwareHint(null);
  }, [sharedHardwareHint, setHardware]);

  const dismissSharedHardwareHint = useCallback(() => {
    setSharedHardwareHint(null);
  }, []);

  const setPrefs = useCallback((next: PairingPreferences) => {
    setPrefsState(next);
    writeJson(STORAGE_KEYS.prefs, next);
  }, []);

  const updatePrefs = useCallback((patch: Partial<PairingPreferences>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      writeJson(STORAGE_KEYS.prefs, next);
      return next;
    });
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleCompare = useCallback((slug: string) => {
    if (!MODEL_BY_SLUG[slug]) return;
    setCompareSlugs((prev) => {
      let next: string[];
      if (prev.includes(slug)) {
        next = prev.filter((s) => s !== slug);
      } else if (prev.length >= 4) {
        // Replace oldest entry if already at 4
        next = [...prev.slice(1), slug];
      } else {
        next = [...prev, slug];
      }
      writeJson(STORAGE_KEYS.compare, next);
      return next;
    });
  }, []);

  const addCompare = useCallback((slug: string) => {
    if (!MODEL_BY_SLUG[slug]) return;
    setCompareSlugs((prev) => {
      if (prev.includes(slug) || prev.length >= 4) return prev;
      const next = [...prev, slug];
      writeJson(STORAGE_KEYS.compare, next);
      return next;
    });
  }, []);

  const removeCompare = useCallback((slug: string) => {
    setCompareSlugs((prev) => {
      const next = prev.filter((s) => s !== slug);
      writeJson(STORAGE_KEYS.compare, next);
      return next;
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompareSlugs([]);
    writeJson(STORAGE_KEYS.compare, []);
  }, []);

  const announceAdded = useCallback(
    (slug: string) => {
      const model = MODEL_BY_SLUG[slug];
      if (!model || cartDrawerOpenRef.current) return;
      showToast(`Added ${model.name} to Stack`, {
        label: 'Open Cart',
        onClick: () => setCartDrawerOpen(true),
      });
    },
    [showToast]
  );

  const addToCart = useCallback(
    (slug: string) => {
      if (!MODEL_BY_SLUG[slug]) return;
      hasUserSavedCartRef.current = true;
      setCartModelSlugs((prev) => {
        if (prev.includes(slug) || prev.length >= 8) return prev;
        const next = [...prev, slug];
        writeJson(STORAGE_KEYS.cartModels, next);
        return next;
      });
      announceAdded(slug);
    },
    [announceAdded]
  );

  const removeFromCart = useCallback((slug: string) => {
    hasUserSavedCartRef.current = true;
    setCartModelSlugs((prev) => {
      const next = prev.filter((s) => s !== slug);
      writeJson(STORAGE_KEYS.cartModels, next);
      return next;
    });
  }, []);

  const cartSlugsRef = useRef<string[]>([]);
  const toggleCart = useCallback(
    (slug: string) => {
    if (!MODEL_BY_SLUG[slug]) return;
    hasUserSavedCartRef.current = true;
    if (!cartSlugsRef.current.includes(slug) && cartSlugsRef.current.length < 8) {
      announceAdded(slug);
    }
    setCartModelSlugs((prev) => {
      const next = prev.includes(slug)
        ? prev.filter((s) => s !== slug)
        : prev.length >= 8
        ? prev
        : [...prev, slug];
      writeJson(STORAGE_KEYS.cartModels, next);
      return next;
    });
    },
    [announceAdded]
  );

  const setCartInterface = useCallback((iface: InterfaceChoiceId) => {
    hasUserSavedCartRef.current = true;
    setCartInterfaceState(iface);
    writeJson(STORAGE_KEYS.cartInterface, iface);
  }, []);

  const loadStackIntoCart = useCallback((slugs: string[], iface?: InterfaceChoiceId) => {
    hasUserSavedCartRef.current = true;
    const valid = Array.from(new Set(slugs.filter((s) => Boolean(MODEL_BY_SLUG[s])))).slice(0, 8);
    setCartModelSlugs(valid);
    writeJson(STORAGE_KEYS.cartModels, valid);
    if (iface) {
      setCartInterfaceState(iface);
      writeJson(STORAGE_KEYS.cartInterface, iface);
    }
  }, []);

  const clearCart = useCallback(() => {
    hasUserSavedCartRef.current = true;
    setCartModelSlugs([]);
    writeJson(STORAGE_KEYS.cartModels, []);
  }, []);

  const runAutoDetect = useCallback(async () => {
    setIsDetecting(true);
    try {
      const result = await detectBrowserHardware();
      setDetectionResult(result);
      writeJson(STORAGE_KEYS.detection, result);
      if (result.certaintyMode === 'confirmed') {
        setHardwareState(result.profile);
        writeJson(STORAGE_KEYS.hardware, result.profile);
        setHardwareConfirmedState(true);
        writeJson(STORAGE_KEYS.hardwareConfirmed, true);
      } else {
        setHardwareState(result.profile);
        writeJson(STORAGE_KEYS.hardware, result.profile);
        setHardwareConfirmedState(false);
        writeJson(STORAGE_KEYS.hardwareConfirmed, false);
      }
      return result;
    } finally {
      setIsDetecting(false);
    }
  }, []);

  // Passive first-load detection when hardware has not been confirmed yet
  useEffect(() => {
    if (hardwareConfirmed) return;
    let cancelled = false;
    setIsDetecting(true);
    void detectBrowserHardware()
      .then((result) => {
        if (cancelled) return;
        setDetectionResult(result);
        writeJson(STORAGE_KEYS.detection, result);
        if (!hasUserSavedCartRef.current && !sharedStackRef.current) {
          const top = getRecommendedStacksForHardware(result.profile, ALL_MODELS, loadInitialPrefs())[0];
          if (top) {
            setCartModelSlugs(top.modelSlugs);
            setCartInterfaceState(top.interfaceId);
          }
        }
        if (result.certaintyMode === 'confirmed') {
          setHardwareState(result.profile);
          writeJson(STORAGE_KEYS.hardware, result.profile);
          setHardwareConfirmedState(true);
          writeJson(STORAGE_KEYS.hardwareConfirmed, true);
        } else {
          // Always show the visitor's REAL detected OS/profile on first load (Linux never sees "Mac 16 GB")
          setHardwareState(result.profile);
          writeJson(STORAGE_KEYS.hardware, result.profile);
          setHardwareConfirmedState(false);
        }
      })
      .catch(() => {
        // Silent failure: DeviceWizard falls back to the 2-tap chooser
      })
      .finally(() => {
        if (!cancelled) setIsDetecting(false);
      });
    return () => {
      cancelled = true;
    };
    // Intentionally run once on initial mount when not yet confirmed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    cartDrawerOpenRef.current = cartDrawerOpen;
  }, [cartDrawerOpen]);

  useEffect(() => {
    cartSlugsRef.current = cartModelSlugs;
  }, [cartModelSlugs]);

  // Hydrate shared state once, then remove share params so navigation cannot reapply them.
  useEffect(() => {
    const hydrate = () => {
      const shared = parseShareParams(window.location.hash);
      if (shared.hardwareId) {
        const preset = getPresetById(shared.hardwareId);
        if (preset) setSharedHardwareHint(preset);
      }
      if (shared.stackSlugs && shared.stackSlugs.length > 0) {
        sharedStackRef.current = true;
        loadStackIntoCart(shared.stackSlugs, shared.interfaceId);
        setCartDrawerOpen(true);
        showToast('Loaded shared stack');
      }
      if (shared.compareSlugs && shared.compareSlugs.length > 0) {
        setCompareSlugs(shared.compareSlugs);
        writeJson(STORAGE_KEYS.compare, shared.compareSlugs);
      }
      if (shared.hardwareId || shared.stackSlugs?.length || shared.compareSlugs?.length) {
        const cleanRoute = window.location.hash.startsWith('#/compare') ? '#/compare' : '#/';
        window.history.replaceState(null, '', cleanRoute);
      }
    };
    hydrate();
    window.addEventListener('hashchange', hydrate);
    return () => window.removeEventListener('hashchange', hydrate);
  }, [loadStackIntoCart, showToast]);

  // Pre-compute pairing results for every model whenever hardware or prefs change
  const pairingMap = useMemo(() => {
    const map: Record<string, ModelPairingResult> = {};
    for (const model of ALL_MODELS) {
      map[model.slug] = evaluateModelPairing(model, hardware, prefs);
    }
    return map;
  }, [hardware, prefs]);

  // Global keyboard shortcuts: Cmd/Ctrl+K or '/' opens instant search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setHardwareModalOpen(false);
        setSearchModalOpen((open) => !open);
        return;
      }
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !searchModalOpen &&
        !hardwareModalOpen
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
        const isEditable =
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          (e.target as HTMLElement | null)?.isContentEditable;
        if (!isEditable) {
          e.preventDefault();
          setSearchModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchModalOpen, hardwareModalOpen]);

  const value = useMemo<WikiContextValue>(
    () => ({
      hardware,
      setHardware,
      hardwareConfirmed,
      confirmHardware,
      resetHardwareConfirmation,
      sharedHardwareHint,
      applySharedHardwareHint,
      dismissSharedHardwareHint,
      prefs,
      setPrefs,
      updatePrefs,
      theme,
      toggleTheme,
      setTheme,
      compareSlugs,
      toggleCompare,
      addCompare,
      removeCompare,
      clearCompare,
      cartModelSlugs,
      cartInterface,
      cartDrawerOpen,
      setCartDrawerOpen,
      addToCart,
      removeFromCart,
      toggleCart,
      setCartInterface,
      loadStackIntoCart,
      clearCart,
      detectionResult,
      isDetecting,
      runAutoDetect,
      pairingMap,
      hardwareModalOpen,
      setHardwareModalOpen,
      searchModalOpen,
      setSearchModalOpen,
      toast,
      showToast,
      dismissToast,
    }),
    [
      hardware,
      setHardware,
      hardwareConfirmed,
      confirmHardware,
      resetHardwareConfirmation,
      sharedHardwareHint,
      applySharedHardwareHint,
      dismissSharedHardwareHint,
      prefs,
      setPrefs,
      updatePrefs,
      theme,
      toggleTheme,
      setTheme,
      compareSlugs,
      toggleCompare,
      addCompare,
      removeCompare,
      clearCompare,
      cartModelSlugs,
      cartInterface,
      cartDrawerOpen,
      addToCart,
      removeFromCart,
      toggleCart,
      setCartInterface,
      loadStackIntoCart,
      clearCart,
      detectionResult,
      isDetecting,
      runAutoDetect,
      pairingMap,
      hardwareModalOpen,
      searchModalOpen,
      toast,
      showToast,
      dismissToast,
    ]
  );

  return <WikiContext.Provider value={value}>{children}</WikiContext.Provider>;
}

export function useWiki(): WikiContextValue {
  const ctx = useContext(WikiContext);
  if (!ctx) {
    throw new Error('useWiki must be used inside a WikiProvider');
  }
  return ctx;
}
