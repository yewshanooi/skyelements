'use client';

import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useState,
  useEffect,
  useMemo,
  useRef,
  Suspense,
} from 'react';
import { AlertTriangle, RefreshCw, LoaderCircle, Trash2 } from 'lucide-react';
import {
  type SaleItem,
  isViewMode,
  type ViewMode,
  type SortField,
  type SortOrder,
  type SalesOption,
  type OptionType,
  type SalesSettings,
  type SalesInsightCache,
  type SalesInsightCacheEntry,
} from './types';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { type User } from '@supabase/supabase-js';
import {
  AuthProvider,
  useAuth,
  OptionsProvider,
  useOptionsStore,
  SettingsProvider,
  useFormulaSetting,
} from './providers';
import { Header } from './header';
import { SaleModal } from '@/app/sales/modals/sale';
import { AuthDialog } from '@/components/auth/dialog';
import { InvoiceViewerModal } from '@/app/sales/modals/invoice-viewer';
import { UnauthenticatedLanding } from './landing';
import {
  fetchSalesAction,
  createSaleAction,
  updateSaleAction,
  deleteSaleAction,
  batchDeleteSalesAction,
} from './actions';
import { normalizeCoordinates } from '@/app/sales/lib/location';
import { applySalesFormula, DEFAULT_FORMULA, evaluateSalesFormula } from '@/app/sales/lib/formula';
import {
  filterSales,
  parseFiltersFromSearchParams,
  buildSearchParamsFromFilters,
  type FilterState,
} from '@/app/sales/lib/filters';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in component tree:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50/90 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl text-neutral-800 dark:text-neutral-200 my-4 text-xs space-y-3">
          <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>{this.props.fallbackTitle || 'Something went wrong displaying this section'}</span>
          </div>
          <p className="text-neutral-600 dark:text-neutral-400">
            {this.state.error?.message || 'An unexpected rendering error occurred.'}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

function useSalesModals() {
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<SaleItem | null>(null);
  const [defaultStoreForNewSale, setDefaultStoreForNewSale] = useState<string | undefined>();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [invoiceSale, setInvoiceSale] = useState<SaleItem | null>(null);
  const [selectedMapSale, setSelectedMapSale] = useState<SaleItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleOpenAuth = useCallback((mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  return {
    isSaleModalOpen, setIsSaleModalOpen,
    editingSale, setEditingSale, defaultStoreForNewSale, setDefaultStoreForNewSale,
    isAuthModalOpen, setIsAuthModalOpen, authModalMode, invoiceSale, setInvoiceSale,
    selectedMapSale, setSelectedMapSale, selectedIds, setSelectedIds,
    handleOpenAuth,
  };
}

const ViewLoading = () => (
  <div className="flex flex-col items-center justify-center py-24 space-y-3">
    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    <p className="text-sm text-muted-foreground font-medium">Loading...</p>
  </div>
);

// Dynamically import heavy and browser-only components
const TableView = dynamic(
  () => import('@/app/sales/views/table').then((m) => ({ default: m.TableView })),
  { ssr: false, loading: () => <ViewLoading /> }
);
const ChartView = dynamic(
  () => import('@/app/sales/views/chart').then((m) => ({ default: m.ChartView })),
  { ssr: false, loading: () => <ViewLoading /> }
);
const TimelineView = dynamic(
  () => import('@/app/sales/views/timeline').then((m) => ({ default: m.TimelineView })),
  { ssr: false, loading: () => <ViewLoading /> }
);
const MapView = dynamic(
  () => import('@/app/sales/views/map').then((m) => ({ default: m.MapView })),
  { ssr: false, loading: () => <ViewLoading /> }
);
const KanbanBoardView = dynamic(
  () => import('@/app/sales/views/kanban').then((m) => ({ default: m.KanbanBoardView })),
  { ssr: false, loading: () => <ViewLoading /> }
);

const FILTER_KEY_BY_OPTION_TYPE = {
  category: 'categories',
  marketplace: 'stores',
  order_status: 'orderStatuses',
  payment_status: 'paymentStatuses',
  payment_method: 'paymentMethods',
} as const satisfies Record<OptionType, keyof FilterState>;

interface DashboardContentProps {
  initialSales?: SaleItem[];
  initialSalesInsight?: string | null;
  activeView: ViewMode;
}

function DashboardContent({ initialSales, initialSalesInsight, activeView }: DashboardContentProps) {
  const { user } = useAuth();
  const searchParams = useSearchParams();

  const viewSegment = usePathname().split('/')[2];
  const currentView = isViewMode(viewSegment) ? viewSegment : activeView;
  const [sales, setSales] = useState<SaleItem[]>(initialSales || []);
  const [isLoading, setIsLoading] = useState<boolean>(!initialSales && Boolean(user?.id));
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null);
  const [isDeletingOrders, setIsDeletingOrders] = useState(false);
  // ChartView unmounts during client-side view changes, so retain each generated
  // insight here and reuse it without another loading state or database read.
  const [salesInsightCaches, setSalesInsightCaches] = useState<Record<string, SalesInsightCache>>({});

  const currentSalesInsightCache = salesInsightCaches[user?.id ?? 'anonymous'] ?? {};
  const handleSalesInsightChange = useCallback((entry: SalesInsightCacheEntry) => {
    const userKey = user?.id ?? 'anonymous';
    setSalesInsightCaches((previous) => {
      const userCache = previous[userKey] ?? {};
      if (userCache[entry.key] === entry.text) return previous;

      return {
        ...previous,
        [userKey]: {
          ...userCache,
          [entry.key]: entry.text,
        },
      };
    });
  }, [user?.id]);

  const [customFormula] = useFormulaSetting();
  const { onOptionRenamed, getOptionColor } = useOptionsStore();

  const {
    isSaleModalOpen, setIsSaleModalOpen,
    editingSale, setEditingSale, defaultStoreForNewSale, setDefaultStoreForNewSale,
    isAuthModalOpen, setIsAuthModalOpen, authModalMode, invoiceSale, setInvoiceSale,
    selectedMapSale, setSelectedMapSale, selectedIds, setSelectedIds,
    handleOpenAuth,
  } = useSalesModals();

  // Initialize filter and view options from URL parameters
  const initialUrlState = useMemo(() => {
    return parseFiltersFromSearchParams(searchParams);
  }, [searchParams]);

  const [filters, setFilters] = useState<FilterState>(initialUrlState.filters);
  const [sortField, setSortField] = useState<SortField>(initialUrlState.sortField || 'date');
  const [sortOrder, setSortOrder] = useState<SortOrder>(initialUrlState.sortOrder || 'desc');
  const [timelineYear, setTimelineYear] = useState<number>(
    initialUrlState.year || new Date().getFullYear()
  );
  const [timelineMonth, setTimelineMonth] = useState<number>(
    initialUrlState.month !== undefined ? initialUrlState.month : new Date().getMonth()
  );

  // Next updates the search params for both native history changes and Back/Forward.
  const query = searchParams.toString();
  const [previousQuery, setPreviousQuery] = useState(query);
  if (query !== previousQuery) {
    setPreviousQuery(query);
    setFilters(initialUrlState.filters);
    setSortField(initialUrlState.sortField ?? 'date');
    setSortOrder(initialUrlState.sortOrder ?? 'desc');
    if (initialUrlState.year) setTimelineYear(initialUrlState.year);
    if (initialUrlState.month !== undefined) setTimelineMonth(initialUrlState.month);
  }

  const debounceSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelSearch = useCallback(() => {
    if (debounceSearchTimerRef.current) clearTimeout(debounceSearchTimerRef.current);
    debounceSearchTimerRef.current = null;
  }, []);
  useEffect(() => cancelSearch, [cancelSearch, currentView, query]);

  // Sync filter changes directly to the browser URL
  const syncFiltersToUrl = useCallback(
    (
      nextFilters: FilterState,
      extras?: { sortField?: SortField; sortOrder?: SortOrder; year?: number; month?: number; view?: ViewMode }
    ) => {
      cancelSearch();
      const view = extras?.view ?? currentView;
      const isTimeline = view === 'timeline';
      const sp = buildSearchParamsFromFilters(nextFilters, {
        sortField: extras?.sortField ?? sortField,
        sortOrder: extras?.sortOrder ?? sortOrder,
        year: isTimeline ? (extras?.year ?? timelineYear) : undefined,
        month: isTimeline ? (extras?.month ?? timelineMonth) : undefined,
      });
      const qs = sp.toString();
      const currentPath = `/sales/${view}`;
      const newUrl = `${currentPath}${qs ? `?${qs}` : ''}`;
      if (extras?.view) window.history.pushState(null, '', newUrl);
      else window.history.replaceState(null, '', newUrl);
    },
    [cancelSearch, currentView, sortField, sortOrder, timelineYear, timelineMonth]
  );

  // Filter change handlers
  const handleFiltersChange = useCallback(
    (newFilters: FilterState) => {
      setFilters(newFilters);
      syncFiltersToUrl(newFilters);
    },
    [syncFiltersToUrl]
  );

  const handleSortChange = useCallback(
    (field: SortField, order: SortOrder) => {
      setSortField(field);
      setSortOrder(order);
      syncFiltersToUrl(filters, { sortField: field, sortOrder: order });
    },
    [filters, syncFiltersToUrl]
  );

  const handleTimelineYearMonthChange = useCallback(
    (year: number, month: number) => {
      setTimelineYear(year);
      setTimelineMonth(month);
      syncFiltersToUrl(filters, { year, month });
    },
    [filters, syncFiltersToUrl]
  );

  const handleSearchChange = useCallback((search: string) => {
    const updated = { ...filters, search };
    setFilters(updated);
    cancelSearch();
    debounceSearchTimerRef.current = setTimeout(() => syncFiltersToUrl(updated), 150);
  }, [cancelSearch, filters, syncFiltersToUrl]);

  const handleSelectView = useCallback((view: ViewMode) => {
    setSelectedIds([]);
    setSelectedMapSale(null);
    syncFiltersToUrl(filters, { view });
  }, [filters, syncFiltersToUrl, setSelectedIds, setSelectedMapSale]);

  // Fetch sales on mount if not pre-populated
  useEffect(() => {
    let ignore = false;
    if (!user?.id) return;

    if (initialSales !== undefined) return;

    fetchSalesAction()
      .then((data) => {
        if (!ignore) {
          setSales(data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          console.error('Failed to load sales data:', err);
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [user?.id, initialSales]);

  // Create or update line item via Server Actions
  const handleSaveSale = useCallback(async (saleData: Omit<SaleItem, 'id'> | SaleItem) => {
    try {
      if ('id' in saleData && saleData.id) {
        const payload: Partial<SaleItem> = {
          ...saleData,
          invoice_name: saleData.invoice_name || null,
          invoice_url: saleData.invoice_url || null,
        };
        const updated = await updateSaleAction(saleData.id, payload);
        setSales((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      } else {
        const created = await createSaleAction(saleData);
        setSales((prev) => [created, ...prev]);
      }
      setIsSaleModalOpen(false);
      setEditingSale(null);
    } catch (err) {
      console.error('Save sale failed:', err);
      throw err;
    }
  }, [setEditingSale, setIsSaleModalOpen]);

  const handleDelete = useCallback((id: string) => {
    setPendingDeleteIds([id]);
  }, []);

  const handleBatchDelete = useCallback(() => {
    if (selectedIds.length > 0) {
      setPendingDeleteIds([...selectedIds]);
    }
  }, [selectedIds]);

  const confirmDeleteOrders = useCallback(async () => {
    if (!pendingDeleteIds?.length) return;

    const idsToDelete = pendingDeleteIds;
    setIsDeletingOrders(true);
    try {
      if (idsToDelete.length === 1) {
        await deleteSaleAction(idsToDelete[0]);
      } else {
        await batchDeleteSalesAction(idsToDelete);
      }
      setSales((prev) => prev.filter((sale) => !idsToDelete.includes(sale.id)));
      setSelectedIds((prev) => prev.filter((id) => !idsToDelete.includes(id)));
      setPendingDeleteIds(null);
    } catch (err) {
      console.error('Delete sale failed:', err);
    } finally {
      setIsDeletingOrders(false);
    }
  }, [pendingDeleteIds, setSelectedIds]);

  const handleUpdateStore = useCallback(async (saleId: string, newStore: string) => {
    try {
      const updated = await updateSaleAction(saleId, { marketplace: newStore });
      setSales((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      console.error('Store update failed:', err);
    }
  }, []);

  const handleUpdateLocation = useCallback(async (saleId: string, location: string, lat?: number, lng?: number) => {
    try {
      const norm = normalizeCoordinates(lat, lng);
      const updated = await updateSaleAction(
        saleId,
        { location, latitude: norm ? norm.lat : lat, longitude: norm ? norm.lng : lng }
      );
      setSales((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      console.error('Location update failed:', err);
    }
  }, []);

  const handleOpenEdit = useCallback((sale: SaleItem) => {
    setEditingSale(sale);
    setIsSaleModalOpen(true);
  }, [setEditingSale, setIsSaleModalOpen]);

  const handleOpenNew = useCallback((defaultStore?: string) => {
    setEditingSale(null);
    setDefaultStoreForNewSale(defaultStore ?? '');
    setIsSaleModalOpen(true);
  }, [setDefaultStoreForNewSale, setEditingSale, setIsSaleModalOpen]);

  const handleSelectMapPin = useCallback((sale: SaleItem) => {
    setSelectedMapSale(sale);
    setSelectedIds([]);
    syncFiltersToUrl(filters, { view: 'map' });
  }, [filters, syncFiltersToUrl, setSelectedMapSale, setSelectedIds]);

  const filteredSales = useMemo(
    () => applySalesFormula(filterSales(sales, filters), customFormula),
    [sales, filters, customFormula]
  );

  // Export Sales Dashboard as high-resolution PDF (Section 1: Line Items, Section 2: Analytics)
  const handleExportPdf = useCallback(async () => {
    if (sales.length === 0) {
      alert('No sales data available to export.');
      return;
    }

    if (filteredSales.length === 0) {
      alert('No sales match the current active filters to export.');
      return;
    }

    setIsExportingPdf(true);
    try {
      const { generateSalesPdfReport } = await import('@/app/sales/lib/export-pdf');
      await generateSalesPdfReport(filteredSales, filters, {
        getOptionTagClass: (type, name) => getOptionColor(type, name),
      });
    } catch (err) {
      console.error('Failed to generate sales PDF report:', err);
      alert('An error occurred while generating the PDF report. Please try again.');
    } finally {
      setIsExportingPdf(false);
    }
  }, [sales, filteredSales, filters, getOptionColor]);

  const handleUpdateSaleInline = useCallback(async (saleId: string, updates: Partial<SaleItem>) => {
    try {
      const existing = sales.find((s) => s.id === saleId);
      if (!existing) return;
      const updatedItem: SaleItem = { ...existing, ...updates };

      if ('subtotal' in updates || 'cost' in updates) {
        updatedItem.sales = evaluateSalesFormula(DEFAULT_FORMULA, updatedItem);
      }

      // Optimistically update React state immediately so UI responds without waiting for network
      setSales((prev) => prev.map((s) => (s.id === saleId ? updatedItem : s)));

      await handleSaveSale(updatedItem);
    } catch (err) {
      console.error('Failed to update sale inline:', err);
    }
  }, [sales, handleSaveSale]);

  // When an option is renamed, the database updates every matching sale row.
  // Mirror that in memory (sales + active filters) so the UI stays consistent.
  useEffect(() => {
    return onOptionRenamed((type: OptionType, oldName: string, newName: string) => {
      setSales((prev) =>
        prev.map((s) => (s[type] === oldName ? { ...s, [type]: newName } : s))
      );
      const key = FILTER_KEY_BY_OPTION_TYPE[type];
      if (filters[key].includes(oldName)) {
        const next = { ...filters, [key]: filters[key].map((v) => (v === oldName ? newName : v)) };
        setFilters(next);
        syncFiltersToUrl(next);
      }
    });
  }, [onOptionRenamed, filters, syncFiltersToUrl]);

  if (!user) {
    return (
      <>
        <UnauthenticatedLanding onOpenAuth={handleOpenAuth} />
        <AuthDialog
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          defaultMode={authModalMode}
          redirectTo="/sales"
        />
      </>
    );
  }

  return (
    <div className="relative flex-1 min-h-0 min-w-0 flex flex-col h-full w-full overflow-hidden">
      <Header
        activeView={currentView}
        onSelectView={handleSelectView}
        onExportPdf={handleExportPdf}
        isExportingPdf={isExportingPdf}
        onOpenNewSale={handleOpenNew}
        searchQuery={filters.search}
        onSearchChange={handleSearchChange}
        salesCount={sales.length}
        filteredCount={currentView === 'timeline' ? undefined : filteredSales.length}
        selectedIdsCount={currentView === 'table' ? selectedIds.length : 0}
        onBatchDelete={handleBatchDelete}
        onDeselectAll={() => setSelectedIds([])}
      />

      <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden px-2.5 sm:px-4 md:px-6 py-3 sm:py-4 pb-28 sm:pb-32 md:pb-6 w-full max-w-full ${currentView === 'table' ? 'flex flex-col' : ''}`}>
        {isLoading ? (
          <ViewLoading />
        ) : (
          <ErrorBoundary fallbackTitle="Dashboard View Error">
            <Suspense fallback={<ViewLoading />}>
              {currentView === 'table' && (
                <TableView
                  sales={sales}
                  filteredSales={filteredSales}
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                  sortField={sortField}
                  sortOrder={sortOrder}
                  onSortChange={handleSortChange}
                  onEditSale={handleOpenEdit}
                  onUpdateSale={handleUpdateSaleInline}
                  onDeleteSale={handleDelete}
                  onViewInvoice={(sale) => setInvoiceSale(sale)}
                  onSelectMapPin={handleSelectMapPin}
                  selectedIds={selectedIds}
                  onSelectionChange={setSelectedIds}
                  onResetSearch={() => handleSearchChange('')}
                />
              )}

              {currentView === 'chart' && (
                <ChartView
                  filteredSales={filteredSales}
                  userId={user?.id}
                  filters={filters}
                  initialSalesInsight={initialSalesInsight}
                  salesInsightCache={currentSalesInsightCache}
                  onSalesInsightChange={handleSalesInsightChange}
                  onFiltersChange={handleFiltersChange}
                  onResetSearch={() => handleSearchChange('')}
                />
              )}

              {currentView === 'timeline' && (
                <TimelineView
                  filteredSales={filteredSales}
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                  currentYear={timelineYear}
                  currentMonth={timelineMonth}
                  onChangeYearMonth={handleTimelineYearMonthChange}
                  onSelectSale={handleOpenEdit}
                />
              )}

              {currentView === 'map' && (
                <MapView
                  filteredSales={filteredSales}
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                  onSelectSale={handleOpenEdit}
                  onUpdateSaleLocation={handleUpdateLocation}
                  selectedSalePin={selectedMapSale}
                />
              )}

              {currentView === 'board' && (
                <KanbanBoardView
                  filteredSales={filteredSales}
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                  sortField={sortField}
                  sortOrder={sortOrder}
                  onSortChange={handleSortChange}
                  onSelectSale={handleOpenEdit}
                  onUpdateStore={handleUpdateStore}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        )}
      </main>

      <SaleModal
        isOpen={isSaleModalOpen}
        onClose={() => {
          setIsSaleModalOpen(false);
          setEditingSale(null);
        }}
        onSave={handleSaveSale}
        initialData={editingSale}
        defaultStore={defaultStoreForNewSale}
        onOpenFullMap={handleSelectMapPin}
      />

      <InvoiceViewerModal
        sale={invoiceSale}
        onClose={() => setInvoiceSale(null)}
      />

      <AlertDialog
        open={pendingDeleteIds !== null}
        onOpenChange={(open) => {
          if (!open && !isDeletingOrders) setPendingDeleteIds(null);
        }}
      >
        {pendingDeleteIds && (
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
                <Trash2 />
              </AlertDialogMedia>
              <AlertDialogTitle>
                Delete order{pendingDeleteIds.length > 1 ? 's' : ''}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete {pendingDeleteIds.length} order{pendingDeleteIds.length > 1 ? 's' : ''}? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeletingOrders}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={isDeletingOrders}
                onClick={(event) => {
                  event.preventDefault();
                  void confirmDeleteOrders();
                }}
              >
                {isDeletingOrders ? <LoaderCircle className="size-4 animate-spin" /> : 'Delete'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}

/**
 * Mounts the per-user, database-backed stores (dropdown options + settings).
 * Keyed by user id so nothing leaks between accounts in the same browser.
 */
function DashboardProviders({
  initialOptions,
  initialSettings,
  children,
}: {
  initialOptions: SalesOption[];
  initialSettings: SalesSettings;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  return (
    <OptionsProvider key={`options-${user?.id ?? 'anon'}`} userId={user?.id} initialOptions={initialOptions}>
      <SettingsProvider key={`settings-${user?.id ?? 'anon'}`} initialSettings={initialSettings}>
        {children}
      </SettingsProvider>
    </OptionsProvider>
  );
}

export function SalesClient({
  initialUser,
  initialSales,
  initialOptions = [],
  initialSettings = {},
  initialSalesInsight = null,
  activeView = 'table',
}: {
  initialUser?: User | null;
  initialSales?: SaleItem[];
  initialOptions?: SalesOption[];
  initialSettings?: SalesSettings;
  initialSalesInsight?: string | null;
  activeView?: ViewMode;
}) {
  return (
    <AuthProvider initialUser={initialUser}>
      <DashboardProviders initialOptions={initialOptions} initialSettings={initialSettings}>
        <DashboardContent
          initialSales={initialSales}
          initialSalesInsight={initialSalesInsight}
          activeView={activeView}
        />
      </DashboardProviders>
    </AuthProvider>
  );
}
