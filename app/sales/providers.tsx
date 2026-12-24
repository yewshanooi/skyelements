'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  type FC,
} from 'react';
import { useRouter } from 'next/navigation';
import { type User, type Session } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import {
  DEFAULT_OPTION_COLOR,
  isOptionType,
  isValidOptionColor,
  type OptionType,
  type SalesOption,
  type SalesSettingKey,
  type SalesSettings,
} from './types';
import {
  createOptionAction,
  deleteOptionAction,
  fetchOptionsAction,
  renameOptionAction,
  updateOptionColorAction,
  patchSettingsAction,
} from './actions';
import { normalizeFormula } from '@/app/sales/lib/formula';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithOtp: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children, initialUser }: { children: ReactNode; initialUser?: User | null }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(initialUser ?? null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialUser);
  const supabase = createClient();

  useEffect(() => {
    let ignore = false;
    async function getSession() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!ignore) {
          setSession(data.session);
          setUser(data.session?.user ?? initialUser ?? null);
          setIsLoading(false);
        }
      } catch {
        if (!ignore) setIsLoading(false);
      }
    }
    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      setIsLoading(false);
      if (event === 'SIGNED_OUT') {
        router.replace('/sales');
        router.refresh();
      }
    });

    return () => {
      ignore = true;
      authListener?.subscription?.unsubscribe();
    };
  }, [supabase, initialUser, router]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error ? error.message : null };
  };

  const signInWithOtp = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({ email });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    router.replace('/sales');
    router.refresh();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isConfigured: true,
        signIn,
        signUp,
        signInWithOtp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

type RenameListener = (type: OptionType, oldName: string, newName: string) => void;

interface OptionsContextValue {
  /** Option names for a type, in creation order. */
  getOptionNames: (type: OptionType) => string[];
  /** Full option objects (name + color) for a type. */
  getOptionList: (type: OptionType) => SalesOption[];
  /** Tag class for a value. Values that are not (or no longer) options render with the default color. */
  getOptionColor: (type: OptionType | string | undefined, name: string) => string;
  /** Each mutator resolves to an error message, or null on success. */
  addOption: (type: OptionType, name: string, color?: string) => Promise<string | null>;
  renameOption: (type: OptionType, oldName: string, newName: string) => Promise<string | null>;
  setOptionColor: (type: OptionType, name: string, color: string) => Promise<string | null>;
  removeOption: (type: OptionType, name: string) => Promise<string | null>;
  /** Fires after a rename succeeds so views can update the sale rows they hold in memory. */
  onOptionRenamed: (listener: RenameListener) => () => void;
}

const noopAsync = async () => null;

const OptionsContext = createContext<OptionsContextValue>({
  getOptionNames: () => [],
  getOptionList: () => [],
  getOptionColor: () => DEFAULT_OPTION_COLOR,
  addOption: noopAsync,
  renameOption: noopAsync,
  setOptionColor: noopAsync,
  removeOption: noopAsync,
  onOptionRenamed: () => () => {},
});

const REFETCH_DEBOUNCE_MS = 200;
const EMPTY_OPTIONS: SalesOption[] = [];

export function OptionsProvider({
  userId,
  initialOptions,
  children,
}: {
  userId?: string | null;
  initialOptions: SalesOption[];
  children: ReactNode;
}) {
  const [options, setOptions] = useState<SalesOption[]>(initialOptions);
  const optionsRef = useRef<SalesOption[]>(initialOptions);
  useLayoutEffect(() => { optionsRef.current = options; }, [options]);
  const renameListenersRef = useRef<Set<RenameListener>>(new Set());
  // Counts in-flight local mutations so a refetch never overwrites an optimistic state mid-write.
  const pendingMutationsRef = useRef(0);
  const refetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetch = useCallback(async () => {
    if (pendingMutationsRef.current > 0) return;
    try {
      const fresh = await fetchOptionsAction();
      if (pendingMutationsRef.current === 0) setOptions(fresh);
    } catch (err) {
      console.error('Failed to refresh options:', err);
    }
  }, []);

  const scheduleRefetch = useCallback(() => {
    if (refetchTimerRef.current) clearTimeout(refetchTimerRef.current);
    refetchTimerRef.current = setTimeout(refetch, REFETCH_DEBOUNCE_MS);
  }, [refetch]);

  // Cross-device sync: realtime changes + refresh when the tab becomes visible/online again.
  useEffect(() => {
    if (!userId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`sales_options:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sales_options', filter: `user_id=eq.${userId}` },
        () => scheduleRefetch()
      )
      // Realtime can't filter DELETE events by user_id; only refresh when the deleted id
      // belongs to an option currently loaded for this user.
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'sales_options' },
        (payload) => {
          const deletedId = (payload.old as { id?: string } | null)?.id;
          if (deletedId && optionsRef.current.some((option) => option.id === deletedId)) {
            scheduleRefetch();
          }
        }
      )
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') scheduleRefetch();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', scheduleRefetch);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', scheduleRefetch);
      if (refetchTimerRef.current) clearTimeout(refetchTimerRef.current);
      supabase.removeChannel(channel);
    };
  }, [userId, scheduleRefetch]);

  const byType = useMemo(() => {
    const map = new Map<OptionType, SalesOption[]>();
    for (const opt of options) {
      const list = map.get(opt.type);
      if (list) list.push(opt);
      else map.set(opt.type, [opt]);
    }
    return map;
  }, [options]);

  const colorLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of options) map.set(`${opt.type}:${opt.name}`, opt.color);
    return map;
  }, [options]);

  const getOptionList = useCallback(
    (type: OptionType) => byType.get(type) ?? EMPTY_OPTIONS,
    [byType]
  );

  const getOptionNames = useCallback(
    (type: OptionType) => (byType.get(type) ?? EMPTY_OPTIONS).map((o) => o.name),
    [byType]
  );

  const getOptionColor = useCallback(
    (type: OptionType | string | undefined, name: string) => {
      if (!type || !isOptionType(type)) return DEFAULT_OPTION_COLOR;
      return colorLookup.get(`${type}:${name}`) ?? DEFAULT_OPTION_COLOR;
    },
    [colorLookup]
  );

  /** Runs an optimistic mutation; on failure the server state is restored. */
  const mutate = useCallback(
    async (
      optimistic: (prev: SalesOption[]) => SalesOption[],
      request: () => Promise<{ ok: true } | { ok: false; error: string }>
    ): Promise<string | null> => {
      pendingMutationsRef.current += 1;
      setOptions(optimistic);
      let error: string | null = null;
      try {
        const result = await request();
        if (!result.ok) error = result.error;
      } catch (err) {
        console.error('Option mutation failed:', err);
        error = 'Something went wrong. Please try again.';
      } finally {
        pendingMutationsRef.current -= 1;
      }
      // Reconcile with the database either way (picks up server-assigned ids, or reverts on failure).
      await refetch();
      return error;
    },
    [refetch]
  );

  const addOption = useCallback(
    async (type: OptionType, name: string, color: string = DEFAULT_OPTION_COLOR) => {
      const trimmed = name.trim();
      if (!trimmed) return 'Name is required.';
      if ((byType.get(type) ?? []).some((o) => o.name.toLowerCase() === trimmed.toLowerCase())) {
        return 'An option with this name already exists.';
      }
      const safeColor = isValidOptionColor(color) ? color : DEFAULT_OPTION_COLOR;
      return mutate(
        (prev) => [
          ...prev,
          { id: `temp-${type}-${trimmed}`, type, name: trimmed, color: safeColor },
        ],
        () => createOptionAction(type, trimmed, safeColor)
      );
    },
    [byType, mutate]
  );

  const renameOption = useCallback(
    async (type: OptionType, oldName: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed || trimmed === oldName) return null;
      const clash = (byType.get(type) ?? []).some(
        (o) => o.name !== oldName && o.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (clash) return 'An option with this name already exists.';

      const error = await mutate(
        (prev) =>
          prev.map((o) => (o.type === type && o.name === oldName ? { ...o, name: trimmed } : o)),
        () => renameOptionAction(type, oldName, trimmed)
      );
      if (!error) {
        renameListenersRef.current.forEach((listener) => listener(type, oldName, trimmed));
      }
      return error;
    },
    [byType, mutate]
  );

  const setOptionColor = useCallback(
    (type: OptionType, name: string, color: string) =>
      mutate(
        (prev) => prev.map((o) => (o.type === type && o.name === name ? { ...o, color } : o)),
        () => updateOptionColorAction(type, name, color)
      ),
    [mutate]
  );

  const removeOption = useCallback(
    (type: OptionType, name: string) =>
      mutate(
        (prev) => prev.filter((o) => !(o.type === type && o.name === name)),
        () => deleteOptionAction(type, name)
      ),
    [mutate]
  );

  const onOptionRenamed = useCallback((listener: RenameListener) => {
    renameListenersRef.current.add(listener);
    return () => {
      renameListenersRef.current.delete(listener);
    };
  }, []);

  const value = useMemo<OptionsContextValue>(
    () => ({
      getOptionNames,
      getOptionList,
      getOptionColor,
      addOption,
      renameOption,
      setOptionColor,
      removeOption,
      onOptionRenamed,
    }),
    [
      getOptionNames,
      getOptionList,
      getOptionColor,
      addOption,
      renameOption,
      setOptionColor,
      removeOption,
      onOptionRenamed,
    ]
  );

  return <OptionsContext.Provider value={value}>{children}</OptionsContext.Provider>;
}

export function useOptions(type: OptionType) {
  const ctx = useContext(OptionsContext);
  const { getOptionList, addOption, renameOption, setOptionColor, removeOption } = ctx;

  const options = getOptionList(type);

  return {
    options,
    addOption: useCallback((name: string, color?: string) => addOption(type, name, color), [addOption, type]),
    renameOption: useCallback((oldName: string, newName: string) => renameOption(type, oldName, newName), [renameOption, type]),
    setOptionColor: useCallback((name: string, color: string) => setOptionColor(type, name, color), [setOptionColor, type]),
    removeOption: useCallback((name: string) => removeOption(type, name), [removeOption, type]),
  };
}

/** Access to the whole options store (lists for any type, colors, rename events). */
export function useOptionsStore() {
  return useContext(OptionsContext);
}

const SAVE_DEBOUNCE_MS = 800;

interface SettingsContextValue {
  /** Reactive snapshot (formula updates immediately; layout-type settings update when saved). */
  settings: SalesSettings;
  /** Always the latest values, including unsaved edits. Use for initializing local state on mount. */
  getSettings: () => SalesSettings;
  /** Updates a setting immediately in memory and saves it to the database (debounced). */
  updateSetting: <K extends SalesSettingKey>(key: K, value: SalesSettings[K]) => void;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: {},
  getSettings: () => ({}),
  updateSetting: () => {},
});

export function SettingsProvider({
  initialSettings,
  children,
}: {
  initialSettings: SalesSettings;
  children: ReactNode;
}) {
  const [settings, setSettings] = useState<SalesSettings>(initialSettings);
  const settingsRef = useRef<SalesSettings>(initialSettings);
  const pendingRef = useRef<SalesSettings>({});
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const patch = pendingRef.current;
    if (Object.keys(patch).length === 0) return;
    pendingRef.current = {};
    // Publish the latest values to React state (batched here to avoid re-rendering every consumer
    // on each frame of a drag/resize).
    setSettings(settingsRef.current);
    try {
      const result = await patchSettingsAction(patch);
      if (!result.ok) console.error('Failed to save settings:', result.error);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  }, []);

  const updateSetting = useCallback(
    <K extends SalesSettingKey>(key: K, value: SalesSettings[K]) => {
      if (JSON.stringify(settingsRef.current[key]) === JSON.stringify(value)) return;
      settingsRef.current = { ...settingsRef.current, [key]: value };
      // The formula is shared live between the table, sale modal and dashboard, so publish it now.
      if (key === 'formula') setSettings(settingsRef.current);
      pendingRef.current = { ...pendingRef.current, [key]: value };
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
    },
    [flush]
  );

  // Best-effort flush when the tab is hidden/closed or the provider unmounts.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', flush);
      void flush();
    };
  }, [flush]);

  const getSettings = useCallback(() => settingsRef.current, []);

  const value = useMemo(
    () => ({ settings, getSettings, updateSetting }),
    [settings, getSettings, updateSetting]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSalesSettings() {
  return useContext(SettingsContext);
}

/**
 * Persists a locally-owned piece of state to the user's settings whenever it changes.
 * The first render is skipped so untouched defaults are never written.
 * Pass `undefined` to pause saving temporarily.
 */
export function useSyncSetting<K extends SalesSettingKey>(key: K, value: SalesSettings[K]) {
  const { updateSetting } = useSalesSettings();
  const isFirstRunRef = useRef(true);

  useEffect(() => {
    if (isFirstRunRef.current) {
      isFirstRunRef.current = false;
      return;
    }
    // `undefined` means "hold off" (e.g. while a drag is still in progress).
    if (value === undefined) return;
    updateSetting(key, value);
  }, [key, value, updateSetting]);
}

/** The shared "Sales" formula, synced across views and devices. */
export function useFormulaSetting() {
  const { settings, updateSetting } = useSalesSettings();
  const formula = useMemo(() => normalizeFormula(settings.formula), [settings.formula]);
  const setFormula = useCallback(
    (next: string) => updateSetting('formula', next),
    [updateSetting]
  );
  return [formula, setFormula] as const;
}

interface TagPillProps {
  text: string;
  type?: 'category' | 'marketplace' | 'payment_method' | 'order_status' | 'payment_status' | 'custom';
  color?: string;
  className?: string;
}

export const TagPill: FC<TagPillProps> = ({ text = '', type, color, className = '' }) => {
  const { getOptionColor } = useOptionsStore();
  const safeText = typeof text === 'string' ? text : String(text || '');

  if (!safeText.trim()) {
    return null;
  }

  // Color comes from the user's saved option. Values that aren't saved options use the default color.
  const resolvedClass = color || getOptionColor(type, safeText);

  return (
    <span
      className={`inline-flex items-center max-w-full min-w-0 px-2 py-0.5 rounded text-xs font-medium tracking-tight transition-colors select-none ${resolvedClass} ${className}`}
      title={safeText}
    >
      <span className="truncate">{safeText}</span>
    </span>
  );
};
