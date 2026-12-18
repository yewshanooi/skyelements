"use client";

import { useState, useMemo, useEffect, useRef } from 'react';
import type { FC, DragEvent as ReactDragEvent } from 'react';
import type { SaleItem } from '@/sales/types';
import {
  DollarSign,
  TrendingUp,
  ShoppingBag,
  Layers,
  PieChart as PieIcon,
  RotateCcw,
  Store as StoreIcon,
  CreditCard,
  Truck,
  Users,
  Calendar,
  Award,
  Layers2,
  Sliders,
  Check,
  Pencil,
  Sparkles,
} from 'lucide-react';
import { NotionFilterBar } from '@/sales/filters/NotionFilterBar';
import { filterSales, DEFAULT_EMPTY_FILTERS, type FilterState } from '@/sales/lib/filterUtils';
import { useSalesSettings, useSyncSetting } from '@/sales/context/SettingsContext';
import { useOptionsStore } from '@/sales/context/OptionsContext';
import { useDragAutoScroll } from '@/sales/hooks/useDragAutoScroll';
import type {
  WidgetConfig,
  WidgetWidth,
  WidgetLayoutState,
  OverviewKpiLayoutState,
  KpiCardId,
} from '@/sales/types/chart';
import type { SalesInsightCache, SalesInsightCacheEntry, SalesInsightData } from '@/sales/types/ai';
import {
  ALL_WIDGET_WIDTHS,
  WIDTH_COL_SPAN_CLASS,
  WIDTH_CARD_HEIGHT_CLASS,
  normalizeWidgetWidth,
  DEFAULT_OVERVIEW_KPI_LAYOUT,
  ALL_KPI_DEFINITIONS,
  DEFAULT_KPI_SIZES,
  clampLayoutToMaxRows,
} from '@/sales/types/chart';
import { WidgetHeader, CustomizeWidgetsModal, ChartModal } from './ChartControls';
import { OverviewControlCenter } from './OverviewKpiCards';
import {
  computeKpiStats,
  computeTrendData,
  computeDonutData,
  computeCategoryMatrix,
  computeStoreComparison,
  computeTopCustomers,
  computeBasketTiers,
  computePaymentMethods,
  computeFulfillmentData,
  computeDayOfWeekData,
  computeTopProducts,
} from '@/sales/lib/chartUtils';
import { RevenueTrendWidget } from './widgets/RevenueTrendWidget';
import { SalesDonutWidget } from './widgets/SalesDonutWidget';
import { CategoryProfitabilityWidget } from './widgets/CategoryProfitabilityWidget';
import { StoreComparisonWidget } from './widgets/StoreComparisonWidget';
import { TopCustomersWidget } from './widgets/TopCustomersWidget';
import { BasketTiersWidget } from './widgets/BasketTiersWidget';
import { PaymentMethodsWidget } from './widgets/PaymentMethodsWidget';
import { FulfillmentPipelineWidget } from './widgets/FulfillmentPipelineWidget';
import { DayOfWeekWidget } from './widgets/DayOfWeekWidget';
import { TopItemsWidget } from './widgets/TopItemsWidget';
import { AIInsightButton, AIInsightWidget, useAIInsight } from './widgets/AIInsightWidget';

interface ChartViewProps {
  sales: SaleItem[];
  userId?: string;
  filters: FilterState;
  initialSalesInsight?: string | null;
  salesInsightCache?: SalesInsightCache;
  onSalesInsightChange?: (entry: SalesInsightCacheEntry) => void;
  onFiltersChange: (filters: FilterState) => void;
  onResetSearch?: () => void;
}

// Widget registry definition
const ALL_WIDGET_CONFIGS: WidgetConfig[] = [
  {
    id: 'ai_insights',
    title: 'Sales Insights',
    subtitle: 'A quick read of your current sales data',
    category: 'overview',
    description: 'AI-generated summary based on the current sales data.',
    icon: Sparkles,
    defaultWidth: '4/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'kpi_metrics',
    title: 'Overview',
    subtitle: 'Key financial & operational metrics',
    category: 'overview',
    description: 'Summary of profit, revenue, margin, and order metrics.',
    icon: DollarSign,
    defaultWidth: '4/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
    isEssential: true,
  },
  {
    id: 'revenue_trend',
    title: 'Revenue & Profit Trends',
    subtitle: 'Financial performance over time',
    category: 'revenue',
    description: 'Revenue and profit performance over time.',
    icon: TrendingUp,
    defaultWidth: '2/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'sales_donut',
    title: 'Sales Distribution',
    subtitle: 'Share of revenue by dimension',
    category: 'breakdown',
    description: 'Sales share by order, category, store, or payment.',
    icon: PieIcon,
    defaultWidth: '2/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'category_profitability',
    title: 'Category Profitability',
    subtitle: 'Revenue and profit performance across categories',
    category: 'revenue',
    description: 'Revenue and net profit by category.',
    icon: Layers,
    defaultWidth: '2/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'store_comparison',
    title: 'Store Performance',
    subtitle: 'Profit and margin across your stores',
    category: 'operations',
    description: 'Performance comparison across your stores.',
    icon: StoreIcon,
    defaultWidth: '2/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'top_customers',
    title: 'Customer Leaderboard',
    subtitle: 'Top customers ranked by net profit',
    category: 'customers',
    description: 'Top buyers ranked by net profit.',
    icon: Users,
    defaultWidth: '2/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'basket_tiers',
    title: 'Order Size Distribution',
    subtitle: 'Order volume by price tier',
    category: 'breakdown',
    description: 'Order volume by price tier.',
    icon: ShoppingBag,
    defaultWidth: '2/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'payment_methods',
    title: 'Payment Methods',
    subtitle: 'Profit and order volume by payment method',
    category: 'operations',
    description: 'Net profit by payment method.',
    icon: CreditCard,
    defaultWidth: '1/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'fulfillment_pipeline',
    title: 'Fulfillment Status',
    subtitle: 'Delivery stages and pending profit',
    category: 'operations',
    description: 'Fulfillment completion and delivery stages.',
    icon: Truck,
    defaultWidth: '1/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'day_of_week',
    title: 'Sales by Day of Week',
    subtitle: 'Daily net profit velocity',
    category: 'operations',
    description: 'Daily net profit velocity.',
    icon: Calendar,
    defaultWidth: '2/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
  {
    id: 'top_items',
    title: 'Top Orders',
    subtitle: 'Top products ranked by net profit',
    category: 'breakdown',
    description: 'Top items ranked by realized profit.',
    icon: Award,
    defaultWidth: '4/4',
    allowedWidths: ALL_WIDGET_WIDTHS,
  },
];

const WIDGETS_WITHOUT_DASHBOARD_SCROLL = new Set([
  'revenue_trend',
  'sales_donut',
  'category_profitability',
  'basket_tiers',
  'day_of_week',
]);

const DEFAULT_LAYOUT: WidgetLayoutState = {
  order: [
    'ai_insights',
    'kpi_metrics',
    'revenue_trend',
    'sales_donut',
    'category_profitability',
    'store_comparison',
    'payment_methods',
    'top_customers',
    'fulfillment_pipeline',
    'day_of_week',
    'top_items',
    'basket_tiers',
  ],
  widths: {
    ai_insights: '1/4',
    kpi_metrics: '3/4',
    revenue_trend: '2/4',
    sales_donut: '2/4',
    category_profitability: '2/4',
    store_comparison: '1/4',
    payment_methods: '1/4',
    top_customers: '1/4',
    fulfillment_pipeline: '1/4',
    day_of_week: '2/4',
    top_items: '2/4',
    basket_tiers: '2/4',
  },
  hidden: {},
};

const WIDGET_CONFIG_MAP = new Map(ALL_WIDGET_CONFIGS.map((w) => [w.id, w]));


export const ChartView: FC<ChartViewProps> = ({
  sales,
  userId,
  filters,
  initialSalesInsight,
  salesInsightCache,
  onSalesInsightChange,
  onFiltersChange,
  onResetSearch,
}) => {
  // Modal & Expansion state
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [expandedWidgetId, setExpandedWidgetId] = useState<string | null>(null);

  // Drag and Drop state
  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after'>('after');

  // Interactive Resizing state & refs
  const [resizingWidgetId, setResizingWidgetId] = useState<string | null>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Overview Mini Cards Customization state
  const [isCustomizingOverviewInModal, setIsCustomizingOverviewInModal] = useState(false);
  const { getOptionNames } = useOptionsStore();
  const { getSettings } = useSalesSettings();
  const [settings] = useState(getSettings); // snapshot of saved settings used to seed local state
  const [overviewKpiLayout, setOverviewKpiLayout] = useState<OverviewKpiLayoutState>(() => {
    try {
      const parsed = settings.overviewKpiLayout as
        | { order?: KpiCardId[]; hidden?: OverviewKpiLayoutState['hidden']; sizes?: OverviewKpiLayoutState['sizes'] }
        | undefined;
      if (parsed) {
        const registered = ALL_KPI_DEFINITIONS.map((c) => c.id);
        const existing = Array.isArray(parsed.order)
          ? parsed.order.filter((id: KpiCardId) => registered.includes(id))
          : [];
        const missing = registered.filter((id) => !existing.includes(id));
        const finalOrder = [...existing, ...missing] as KpiCardId[];

        return clampLayoutToMaxRows({
          order: finalOrder,
          hidden: parsed.hidden || DEFAULT_OVERVIEW_KPI_LAYOUT.hidden,
          sizes: parsed.sizes || DEFAULT_OVERVIEW_KPI_LAYOUT.sizes || DEFAULT_KPI_SIZES,
        });
      }
    } catch {
      /* fall back to defaults if the saved layout is malformed */
    }
    return DEFAULT_OVERVIEW_KPI_LAYOUT;
  });

  // Save overview mini cards layout to the user's account
  useSyncSetting('overviewKpiLayout', overviewKpiLayout as unknown as Record<string, unknown>);

  // Widget specific subcontrols persistence
  interface ChartSubcontrolsState {
    trendGranularity: 'daily' | 'weekly' | 'monthly';
    trendChartType: 'area' | 'bar' | 'line';
    trendMetric: 'all' | 'profit' | 'revenue' | 'cumulative';
    donutBreakdown: 'items' | 'categories' | 'marketplace' | 'payment';
    categorySortBy: 'revenue' | 'profit' | 'margin';
  }

  const [subcontrols, setSubcontrols] = useState<ChartSubcontrolsState>(() => {
    const defaults: ChartSubcontrolsState = {
      trendGranularity: 'monthly',
      trendChartType: 'area',
      trendMetric: 'profit',
      donutBreakdown: 'items',
      categorySortBy: 'profit',
    };
    return { ...defaults, ...(settings.chartSubcontrols as Partial<ChartSubcontrolsState> | undefined) };
  });

  const setSubcontrol = <K extends keyof ChartSubcontrolsState>(
    key: K,
    v: ChartSubcontrolsState[K] | ((prev: ChartSubcontrolsState[K]) => ChartSubcontrolsState[K])
  ) => {
    setSubcontrols((prev) => ({
      ...prev,
      [key]: typeof v === 'function' ? (v as (p: ChartSubcontrolsState[K]) => ChartSubcontrolsState[K])(prev[key]) : v,
    }));
  };

  const trendGranularity = subcontrols.trendGranularity;
  const setTrendGranularity = (v: 'daily' | 'weekly' | 'monthly' | ((prev: 'daily' | 'weekly' | 'monthly') => 'daily' | 'weekly' | 'monthly')) => setSubcontrol('trendGranularity', v);

  const trendChartType = subcontrols.trendChartType;
  const setTrendChartType = (v: 'area' | 'bar' | 'line' | ((prev: 'area' | 'bar' | 'line') => 'area' | 'bar' | 'line')) => setSubcontrol('trendChartType', v);

  const trendMetric = subcontrols.trendMetric;
  const setTrendMetric = (v: 'all' | 'profit' | 'revenue' | 'cumulative' | ((prev: 'all' | 'profit' | 'revenue' | 'cumulative') => 'all' | 'profit' | 'revenue' | 'cumulative')) => setSubcontrol('trendMetric', v);

  const donutBreakdown = subcontrols.donutBreakdown;
  const setDonutBreakdown = (v: 'items' | 'categories' | 'marketplace' | 'payment' | ((prev: 'items' | 'categories' | 'marketplace' | 'payment') => 'items' | 'categories' | 'marketplace' | 'payment')) => setSubcontrol('donutBreakdown', v);

  const categorySortBy = subcontrols.categorySortBy;
  const setCategorySortBy = (v: 'revenue' | 'profit' | 'margin' | ((prev: 'revenue' | 'profit' | 'margin') => 'revenue' | 'profit' | 'margin')) => setSubcontrol('categorySortBy', v);

  useSyncSetting('chartSubcontrols', subcontrols as unknown as Record<string, unknown>);

  // Load the saved layout from the user's account or fall back to default
  const [layout, setLayout] = useState<WidgetLayoutState>(() => {
    try {
      const parsed = settings.chartLayout as
        | { order?: string[]; widths?: Record<string, string>; hidden?: Record<string, boolean> }
        | undefined;
      if (parsed) {
        const registeredIds = ALL_WIDGET_CONFIGS.map((w) => w.id);
        const existingOrder = Array.isArray(parsed.order)
          ? parsed.order.filter((id: string) => registeredIds.includes(id))
          : [];
        const missingIds = registeredIds.filter((id) => !existingOrder.includes(id));
        const finalOrder = [...existingOrder, ...missingIds];

        const normalizedWidths: Record<string, WidgetWidth> = { ...DEFAULT_LAYOUT.widths };
        const savedWidths = parsed.widths;
        if (savedWidths && typeof savedWidths === 'object') {
          Object.keys(savedWidths).forEach((id) => {
            normalizedWidths[id] = normalizeWidgetWidth(savedWidths[id], DEFAULT_LAYOUT.widths[id] || '4/4');
          });
        }

        return {
          order: finalOrder,
          widths: normalizedWidths,
          hidden: parsed.hidden || {},
        };
      }
    } catch {
      /* fall back to defaults if the saved layout is malformed */
    }
    return DEFAULT_LAYOUT;
  });

  // Save layout changes to the user's account
  useSyncSetting('chartLayout', layout as unknown as Record<string, unknown>);


  // Filtered dataset
  const filteredSales = useMemo(() => filterSales(sales, filters), [sales, filters]);

  // High-performance single-pass KPI calculations
  const kpiStats = useMemo(() => computeKpiStats(filteredSales), [filteredSales]);

  // Aggregated data memoizations
  const trendData = useMemo(
    () => computeTrendData(filteredSales, trendGranularity),
    [filteredSales, trendGranularity]
  );

  const activeDonutData = useMemo(
    () => computeDonutData(filteredSales, donutBreakdown),
    [filteredSales, donutBreakdown]
  );

  const categoryMatrixData = useMemo(
    () => computeCategoryMatrix(filteredSales, categorySortBy),
    [filteredSales, categorySortBy]
  );

  const storeComparisonData = useMemo(
    () => computeStoreComparison(filteredSales, kpiStats.totalSubtotal, kpiStats.totalSales),
    [filteredSales, kpiStats.totalSubtotal, kpiStats.totalSales]
  );

  const topCustomersData = useMemo(
    () => computeTopCustomers(filteredSales),
    [filteredSales]
  );

  const basketTiersData = useMemo(
    () => computeBasketTiers(filteredSales, kpiStats.totalSubtotal, kpiStats.totalSales),
    [filteredSales, kpiStats.totalSubtotal, kpiStats.totalSales]
  );

  const paymentMethodsData = useMemo(
    () => computePaymentMethods(filteredSales, kpiStats.totalSubtotal, kpiStats.totalSales),
    [filteredSales, kpiStats.totalSubtotal, kpiStats.totalSales]
  );

  const fulfillmentData = useMemo(
    () => computeFulfillmentData(filteredSales, getOptionNames('order_status'), getOptionNames('payment_status')),
    [filteredSales, getOptionNames]
  );

  const dayOfWeekData = useMemo(
    () => computeDayOfWeekData(filteredSales),
    [filteredSales]
  );

  const topProductsData = useMemo(
    () => computeTopProducts(filteredSales, kpiStats.totalSales),
    [filteredSales, kpiStats.totalSales]
  );

  const aiInsightData = useMemo<SalesInsightData>(() => ({
    totalOrders: kpiStats.totalOrders,
    revenue: kpiStats.totalSubtotal,
    cost: kpiStats.totalCost,
    profit: kpiStats.totalSales,
    profitMargin: Number(kpiStats.profitMargin),
    averageOrderValue: kpiStats.avgOrderValue,
    topCategories: [...categoryMatrixData]
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 3)
      .map(({ category, revenue, profit, margin, orders }) => ({
        name: category,
        revenue,
        profit,
        margin,
        orders,
      })),
    topStores: [...storeComparisonData]
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 3)
      .map(({ name, revenue, profit, margin, orders }) => ({
        name,
        revenue,
        profit,
        margin,
        orders,
      })),
    recentPeriods: trendData.slice(-6).map((point) => ({
      period: point.label,
      revenue: point.subtotal,
      cost: point.cost,
      profit: point.profit,
      orders: point.orders,
    })),
  }), [categoryMatrixData, kpiStats, storeComparisonData, trendData]);

  const {
    insight: aiInsight,
    error: aiInsightError,
    isLoading: isGeneratingAiInsight,
    isCheckingDailyInsight,
    handleGenerateInsight,
  } = useAIInsight(
    aiInsightData,
    true,
    initialSalesInsight,
    salesInsightCache,
    onSalesInsightChange,
    userId,
  );

  const handleResetFilters = () => {
    onFiltersChange(DEFAULT_EMPTY_FILTERS);
    onResetSearch?.();
  };

  // Drag & Drop Handlers
  const handleDragStart = (e: ReactDragEvent<HTMLDivElement>, widgetId: string) => {
    setDraggedWidgetId(widgetId);
    e.dataTransfer.setData('text/plain', widgetId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: ReactDragEvent<HTMLDivElement>, targetWidgetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    if (!draggedWidgetId || draggedWidgetId === targetWidgetId) {
      setDragOverWidgetId(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;
    setDragOverWidgetId(targetWidgetId);
    setDropPosition(e.clientX < midX ? 'before' : 'after');
  };

  const handleDragLeave = () => {
    setDragOverWidgetId(null);
  };

  const handleDrop = (e: ReactDragEvent<HTMLDivElement>, targetWidgetId: string) => {
    e.preventDefault();
    const sourceId = draggedWidgetId || e.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetWidgetId) {
      setDraggedWidgetId(null);
      setDragOverWidgetId(null);
      return;
    }

    setLayout((prev) => {
      const currentOrder = [...prev.order];
      const sourceIndex = currentOrder.indexOf(sourceId);
      const targetIndex = currentOrder.indexOf(targetWidgetId);

      if (sourceIndex === -1 || targetIndex === -1) return prev;

      currentOrder.splice(sourceIndex, 1);
      const newTargetIndex = currentOrder.indexOf(targetWidgetId);
      const insertAt = dropPosition === 'before' ? newTargetIndex : newTargetIndex + 1;
      currentOrder.splice(insertAt, 0, sourceId);

      return { ...prev, order: currentOrder };
    });

    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
  };

  const handleDragEnd = () => {
    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
  };

  // Auto-scroll the scroll container while dragging so cards can be dropped out of view.
  useDragAutoScroll(draggedWidgetId !== null, gridContainerRef);

  // Card Width & Visibility Handlers
  const handleWidthChange = (widgetId: string, width: WidgetWidth) => {
    setLayout((prev) => ({
      ...prev,
      widths: {
        ...prev.widths,
        [widgetId]: width,
      },
    }));
  };

  useEffect(() => {
    if (resizingWidgetId) {
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
      return () => {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };
    }
  }, [resizingWidgetId]);

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>, widget: WidgetConfig) => {
    e.preventDefault();
    e.stopPropagation();

    const cardEl = cardRefs.current.get(widget.id);
    const gridEl = gridContainerRef.current;
    if (!cardEl || !gridEl) return;

    setResizingWidgetId(widget.id);

    const calculateWidthFromPointer = (clientX: number): WidgetWidth => {
      const cardRect = cardEl.getBoundingClientRect();
      const gridRect = gridEl.getBoundingClientRect();
      const currentWidthPx = clientX - cardRect.left;
      const ratio = Math.max(0.05, Math.min(1.0, currentWidthPx / gridRect.width));

      if (ratio >= 0.875) return '4/4';
      if (ratio >= 0.625) return '3/4';
      if (ratio >= 0.375) return '2/4';
      return '1/4';
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const newWidth = calculateWidthFromPointer(moveEvent.clientX);
      setLayout((prev) => {
        if (prev.widths[widget.id] === newWidth) return prev;
        return {
          ...prev,
          widths: { ...prev.widths, [widget.id]: newWidth },
        };
      });
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      cleanup();
      const finalWidth = calculateWidthFromPointer(upEvent.clientX);
      handleWidthChange(widget.id, finalWidth);
      setResizingWidgetId(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  const handleToggleWidget = (widgetId: string) => {
    setLayout((prev) => ({
      ...prev,
      hidden: {
        ...prev.hidden,
        [widgetId]: !prev.hidden[widgetId],
      },
    }));
  };

  const handleResetLayout = () => {
    setLayout(DEFAULT_LAYOUT);
    setOverviewKpiLayout(DEFAULT_OVERVIEW_KPI_LAYOUT);
    setIsCustomizeModalOpen(false);
  };

  const handleApplyPreset = (presetKey: string) => {
    if (presetKey === 'all') {
      setLayout(DEFAULT_LAYOUT);
      setOverviewKpiLayout(DEFAULT_OVERVIEW_KPI_LAYOUT);
    } else if (presetKey === 'executive') {
      setLayout({
        order: ['kpi_metrics', 'revenue_trend', 'category_profitability', 'top_items'],
        widths: {
          kpi_metrics: '2/4',
          revenue_trend: '2/4',
          category_profitability: '2/4',
          top_items: '2/4',
        },
        hidden: {
          ai_insights: true,
          sales_donut: true,
          store_comparison: true,
          top_customers: true,
          basket_tiers: true,
          payment_methods: true,
          fulfillment_pipeline: true,
          day_of_week: true,
        },
      });
    } else if (presetKey === 'operations') {
      setLayout({
        order: ['kpi_metrics', 'store_comparison', 'payment_methods', 'day_of_week', 'fulfillment_pipeline'],
        widths: {
          kpi_metrics: '2/4',
          store_comparison: '2/4',
          payment_methods: '2/4',
          day_of_week: '2/4',
          fulfillment_pipeline: '4/4',
        },
        hidden: {
          ai_insights: true,
          revenue_trend: true,
          sales_donut: true,
          category_profitability: true,
          top_customers: true,
          basket_tiers: true,
          top_items: true,
        },
      });
    } else if (presetKey === 'customer_mix') {
      setLayout({
        order: ['kpi_metrics', 'top_customers', 'top_items', 'basket_tiers', 'sales_donut'],
        widths: {
          kpi_metrics: '2/4',
          top_customers: '2/4',
          top_items: '4/4',
          basket_tiers: '2/4',
          sales_donut: '2/4',
        },
        hidden: {
          ai_insights: true,
          revenue_trend: true,
          category_profitability: true,
          store_comparison: true,
          payment_methods: true,
          fulfillment_pipeline: true,
          day_of_week: true,
        },
      });
    }
    setIsCustomizeModalOpen(false);
  };

  const orderedVisibleWidgets = useMemo(() => {
    return layout.order
      .map((id) => WIDGET_CONFIG_MAP.get(id))
      .filter((w): w is WidgetConfig => Boolean(w && !layout.hidden[w.id]));
  }, [layout.order, layout.hidden]);

  // Render widget dispatcher
  const renderWidgetContent = (widgetId: string, isModal = false, currentWidth: WidgetWidth = '4/4') => {
    switch (widgetId) {
      case 'kpi_metrics':
        return (
          <OverviewControlCenter
            stats={kpiStats}
            layout={overviewKpiLayout}
            isModal={isModal}
            isEditMode={isModal && isCustomizingOverviewInModal}
            currentWidth={currentWidth}
            onChangeLayout={setOverviewKpiLayout}
            onReset={() => setOverviewKpiLayout(DEFAULT_OVERVIEW_KPI_LAYOUT)}
          />
        );

      case 'ai_insights':
        return (
          <AIInsightWidget
            insight={aiInsight}
            error={aiInsightError}
            isLoading={isGeneratingAiInsight}
            isCheckingDailyInsight={isCheckingDailyInsight}
          />
        );

      case 'revenue_trend':
        return (
          <RevenueTrendWidget
            data={trendData}
            granularity={trendGranularity}
            onGranularityChange={setTrendGranularity}
            chartType={trendChartType}
            onChartTypeChange={setTrendChartType}
            metric={trendMetric}
            onMetricChange={setTrendMetric}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'sales_donut':
        return (
          <SalesDonutWidget
            data={activeDonutData}
            totalSales={kpiStats.totalSales}
            breakdown={donutBreakdown}
            onBreakdownChange={setDonutBreakdown}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'category_profitability':
        return (
          <CategoryProfitabilityWidget
            data={categoryMatrixData}
            sortBy={categorySortBy}
            onSortByChange={setCategorySortBy}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'store_comparison':
        return <StoreComparisonWidget data={storeComparisonData} />;

      case 'top_customers':
        return (
          <TopCustomersWidget
            data={topCustomersData}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'basket_tiers':
        return (
          <BasketTiersWidget
            data={basketTiersData}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'payment_methods':
        return (
          <PaymentMethodsWidget
            data={paymentMethodsData}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'fulfillment_pipeline':
        return (
          <FulfillmentPipelineWidget
            data={fulfillmentData}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'day_of_week':
        return (
          <DayOfWeekWidget
            data={dayOfWeekData}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      case 'top_items':
        return (
          <TopItemsWidget
            data={topProductsData}
            currentWidth={currentWidth}
            isModal={isModal}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Notion Filter Bar with Integrated Card Controls */}
      <NotionFilterBar
        showSort={false}
        filters={filters}
        onFiltersChange={onFiltersChange}
        extraRightActions={
          <button
            type="button"
            onClick={() => setIsCustomizeModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-700/80 transition-colors cursor-pointer shadow-2xs"
            title="Show, hide, or choose presets for dashboard cards"
          >
            <Sliders className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
            <span>Manage Cards</span>
          </button>
        }
      />

      {/* Zero State if no active cards toggled */}
      {orderedVisibleWidgets.length === 0 ? (
        <div className="min-h-[306px] px-4 flex flex-col items-center justify-center text-center rounded-xl bg-white dark:bg-[#1f1f1f] border border-dashed border-neutral-200 dark:border-neutral-800 space-y-3">
          <PieIcon className="w-10 h-10 text-neutral-300 dark:text-neutral-600 mx-auto" />
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
            No active cards toggled
          </h3>
          <p className="text-xs text-neutral-400 max-w-sm mx-auto">
            Select cards or choose a layout preset to view your charts.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleResetLayout}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default</span>
            </button>
          </div>
        </div>
      ) : filteredSales.length === 0 ? (
        <div className="min-h-[306px] px-4 flex flex-col items-center justify-center text-center rounded-xl bg-white dark:bg-[#1f1f1f] border border-dashed border-neutral-200 dark:border-neutral-800 space-y-3">
          <Layers2 className="w-10 h-10 text-neutral-300 dark:text-neutral-600 mx-auto" />
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
            No orders match the selected filters
          </h3>
          <p className="text-xs text-neutral-400 max-w-sm mx-auto">
            Try adjusting your active filters to view metrics and charts.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        /* Re-organizable Grid */
        <div ref={gridContainerRef} className="grid grid-cols-12 items-start gap-3.5 sm:gap-5">
          {orderedVisibleWidgets.map((widget) => {
            const currentWidth = layout.widths[widget.id] || widget.defaultWidth;
            const colSpanClass = WIDTH_COL_SPAN_CLASS[currentWidth];
            const isDragging = draggedWidgetId === widget.id;
            const isTarget = dragOverWidgetId === widget.id;
            const isResizing = resizingWidgetId === widget.id;
            const isScrollableWidget = !WIDGETS_WITHOUT_DASHBOARD_SCROLL.has(widget.id);

            return (
              <div
                key={widget.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(widget.id, el);
                  else cardRefs.current.delete(widget.id);
                }}
                onDragOver={(e) => handleDragOver(e, widget.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, widget.id)}
                className={`${colSpanClass} self-start transition-all duration-200 relative group min-w-0`}
              >
                {/* Drop Indicator Bar */}
                {isTarget && (
                  <div
                    className={`absolute inset-y-0 w-1.5 bg-blue-500 rounded-full z-30 pointer-events-none shadow-md animate-pulse ${dropPosition === 'before' ? '-left-3' : '-right-3'
                      }`}
                  />
                )}

                <div
                  className={`${WIDTH_CARD_HEIGHT_CLASS[currentWidth]} p-3.5 sm:p-5 rounded-xl bg-white dark:bg-[#202020] border shadow-2xs transition-all flex flex-col justify-between relative overflow-hidden ${isDragging
                    ? 'opacity-40 border-dashed border-blue-500 scale-[0.98]'
                    : isResizing
                      ? 'border-blue-500 ring-2 ring-blue-500/25 shadow-lg'
                      : 'border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
                    }`}
                >
                  <div className="flex-1 flex flex-col min-h-0">
                    {/* Widget Header with Drag Handle and Actions */}
                    <WidgetHeader
                      widget={widget}
                      onExpand={() => setExpandedWidgetId(widget.id)}
                      onDragStart={(e) => handleDragStart(e, widget.id)}
                      onDragEnd={handleDragEnd}
                    />

                    {/* Widget Body Content with dynamic responsive width */}
                    <div className={`flex-1 flex flex-col min-h-0 ${isScrollableWidget ? 'overflow-y-auto overscroll-contain scrollbar-thin' : 'overflow-hidden'}`}>
                      {renderWidgetContent(widget.id, false, currentWidth)}
                    </div>
                  </div>

                  {/* Bottom Right Corner Resize Grip (Desktop only) */}
                  <div
                    onPointerDown={(e) => handleResizeStart(e, widget)}
                    className="hidden sm:flex absolute right-2 bottom-2 p-1 rounded-md cursor-se-resize items-center justify-center text-neutral-300 dark:text-neutral-600 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors z-20 touch-none select-none"
                    title="Click & drag to resize card width"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <line x1="21" y1="9" x2="9" y2="21" />
                      <line x1="21" y1="15" x2="15" y2="21" />
                      <line x1="21" y1="21" x2="21.01" y2="21" />
                    </svg>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customization / Widget Manager Modal */}
      <CustomizeWidgetsModal
        isOpen={isCustomizeModalOpen}
        onClose={() => setIsCustomizeModalOpen(false)}
        allWidgets={ALL_WIDGET_CONFIGS}
        hiddenWidgets={layout.hidden}
        onToggleWidget={handleToggleWidget}
        onApplyPreset={handleApplyPreset}
        onResetLayout={handleResetLayout}
      />

      {/* Fullscreen Expand Chart Modal */}
      <ChartModal
        widget={expandedWidgetId ? WIDGET_CONFIG_MAP.get(expandedWidgetId) || null : null}
        description={
          expandedWidgetId === 'ai_insights'
            ? 'AI-generated summary based on the current sales data.'
            : undefined
        }
        isOpen={Boolean(expandedWidgetId)}
        onClose={() => {
          setExpandedWidgetId(null);
          setIsCustomizingOverviewInModal(false);
        }}
        headerActions={
          expandedWidgetId === 'ai_insights' ? (
            <AIInsightButton
              isLoading={isGeneratingAiInsight}
              disabled={isCheckingDailyInsight || aiInsightData.totalOrders === 0}
              onClick={() => handleGenerateInsight(true)}
            />
          ) : expandedWidgetId === 'kpi_metrics' ? (
            <button
              type="button"
              onClick={() => setIsCustomizingOverviewInModal((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${isCustomizingOverviewInModal
                ? 'bg-[#2383e2] hover:bg-[#1a6ebd] text-white shadow-xs'
                : 'bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
                }`}
              title={isCustomizingOverviewInModal ? 'Done customizing' : 'Customize overview metrics'}
            >
              {isCustomizingOverviewInModal ? (
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : (
                <Pencil className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {isCustomizingOverviewInModal ? 'Done' : 'Customize'}
              </span>
            </button>
          ) : undefined
        }
        lockHeight={expandedWidgetId === 'kpi_metrics' && isCustomizingOverviewInModal}
      >
        {expandedWidgetId && renderWidgetContent(expandedWidgetId, true, '4/4')}
      </ChartModal>
    </div>
  );
};
