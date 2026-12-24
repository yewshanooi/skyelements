

/**
 * Category, Store (marketplace), Payment Method, Order Status and Payment Status are
 * user-defined options stored per account (see `sales_options`), so sales rows hold
 * them as plain text. An empty string means "not set".
 */
export interface SaleItem {
  id: string;
  user_id?: string;
  quantity: number;
  item: string;
  category: string;
  marketplace: string;
  payment_method: string;
  customer: string;
  date: string; // YYYY-MM-DD
  subtotal: number;
  cost: number;
  sales: number; // Subtotal - Cost
  order_status: string;
  payment_status: string;
  invoice_url?: string | null;
  invoice_name?: string | null;
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
  created_at?: string;
}

export const VIEW_MODES = ['table', 'chart', 'timeline', 'map', 'board'] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

export function isViewMode(value: string): value is ViewMode {
  return (VIEW_MODES as readonly string[]).includes(value);
}

export type SortField = 'date' | 'item' | 'quantity' | 'subtotal' | 'cost' | 'sales' | 'customer' | 'category' | 'marketplace';
export type SortOrder = 'asc' | 'desc';

export interface DateFilterConfig {
  startDate?: string;
  endDate?: string;
}

export type SalesMetric =
  | 'revenue'
  | 'cost'
  | 'profit'
  | 'units_sold'
  | 'order_count'
  | 'aov';

export type SalesDimension =
  | 'category'
  | 'marketplace'
  | 'order_status'
  | 'payment_status'
  | 'customer'
  | 'item'
  | 'date'
  | 'month';

export type ChartType = 'table';

export type MetricSortOrder =
  | 'metric_desc'
  | 'metric_asc'
  | 'dimension_asc'
  | 'dimension_desc';

export interface SalesFilterParams {
  start_date?: string;
  end_date?: string;
  category?: string;
  categories?: string[];
  marketplace?: string;
  marketplaces?: string[];
  order_status?: string;
  order_statuses?: string[];
  payment_status?: string;
  payment_statuses?: string[];
  customer?: string;
  customers?: string[];
  item?: string;
  items?: string[];
}

export interface QuerySalesMetricsArgs {
  metrics?: SalesMetric[];
  dimensions?: SalesDimension[];
  filters?: SalesFilterParams;
  order_by?: MetricSortOrder;
  limit?: number;
  chart_title?: string;
  include_chart?: boolean;
}

export interface ChartSpec {
  type: ChartType;
  title: string;
  data: Array<Record<string, unknown>>;
  xAxisKey: string;
  dataKeys: string[];
}

export interface QueryMetricsResult {
  data: Array<Record<string, unknown>>;
  rowCount: number;
  chartSpec: ChartSpec;
  source: 'postgres_rpc' | 'snapshot_fallback';
}

export interface SalesInsightCacheEntry {
  key: string;
  text: string;
}

export type SalesInsightCache = Record<string, string>;

export interface SalesInsightData {
  totalOrders: number;
  revenue: number;
  cost: number;
  profit: number;
  profitMargin: number;
  averageOrderValue: number;
  topCategories: Array<{
    name: string;
    revenue: number;
    profit: number;
    margin: number;
    orders: number;
  }>;
  topStores: Array<{
    name: string;
    revenue: number;
    profit: number;
    margin: number;
    orders: number;
  }>;
  recentPeriods: Array<{
    period: string;
    revenue: number;
    cost: number;
    profit: number;
    orders: number;
  }>;
}

/**
 * Shared (server + client safe) definitions for the Sales Dashboard option columns.
 * Do NOT add "use client" / "use server" here.
 */

export const OPTION_TYPES = [
  'category',
  'marketplace',
  'order_status',
  'payment_status',
  'payment_method',
] as const;

export type OptionType = (typeof OPTION_TYPES)[number];

export const OPTION_TYPE_LABELS: Record<OptionType, string> = {
  category: 'Category',
  marketplace: 'Store',
  order_status: 'Order Status',
  payment_status: 'Payment Status',
  payment_method: 'Payment Method',
};

export const MAX_OPTION_NAME_LENGTH = 100;

export const NOTION_COLORS = [
  { id: 'default', label: 'Default', tagClass: 'tag-default', colorHex: '#e3e2e0' },
  { id: 'gray', label: 'Gray', tagClass: 'tag-gray', colorHex: '#9b9a97' },
  { id: 'brown', label: 'Brown', tagClass: 'tag-brown', colorHex: '#d9730d' },
  { id: 'orange', label: 'Orange', tagClass: 'tag-orange', colorHex: '#ff9b57' },
  { id: 'yellow', label: 'Yellow', tagClass: 'tag-yellow', colorHex: '#e3b341' },
  { id: 'green', label: 'Green', tagClass: 'tag-green', colorHex: '#4dab75' },
  { id: 'blue', label: 'Blue', tagClass: 'tag-blue', colorHex: '#529cca' },
  { id: 'purple', label: 'Purple', tagClass: 'tag-purple', colorHex: '#9a6dd7' },
  { id: 'pink', label: 'Pink', tagClass: 'tag-pink', colorHex: '#e255a1' },
  { id: 'red', label: 'Red', tagClass: 'tag-red', colorHex: '#ff7369' },
] as const;

export const DEFAULT_OPTION_COLOR = 'tag-default';

const VALID_COLOR_CLASSES: ReadonlySet<string> = new Set(NOTION_COLORS.map((c) => c.tagClass));

export function isValidOptionColor(color: unknown): color is string {
  return typeof color === 'string' && VALID_COLOR_CLASSES.has(color);
}

/**
 * Solid hex for a tag class, for charts/PDF where the pale tag styling isn't suitable.
 * The "default" tag is near-white, so charts use neutral gray for it instead.
 */
export function getTagColorHex(tagClass: string | undefined): string {
  if (!tagClass || tagClass === DEFAULT_OPTION_COLOR) return '#9b9a97';
  return NOTION_COLORS.find((c) => c.tagClass === tagClass)?.colorHex ?? '#9b9a97';
}

export function isOptionType(value: unknown): value is OptionType {
  return typeof value === 'string' && (OPTION_TYPES as readonly string[]).includes(value);
}

/** A persisted dropdown option (row in `sales_options`). */
export interface SalesOption {
  id: string;
  type: OptionType;
  name: string;
  color: string;
}

/**
 * Shared (server + client safe) definitions for per-user Sales Dashboard settings.
 * These are persisted in `public.sales_settings` so they follow the user across devices.
 * Do NOT add "use client" / "use server" here.
 */

export interface SalesSettings {
  /** Custom "Sales" (profit) formula. */
  formula?: string;
  /** Table column widths, keyed by column id. */
  tableColumnWidths?: Record<string, number>;
  /** Chart view widget layout. */
  chartLayout?: Record<string, unknown>;
  /** Chart view overview KPI card layout. */
  overviewKpiLayout?: Record<string, unknown>;
  /** Chart view sub-control selections (granularity, chart type, ...). */
  chartSubcontrols?: Record<string, unknown>;
}

export type SalesSettingKey = keyof SalesSettings;

const MAX_FORMULA_LENGTH = 2000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Returns only the known, well-shaped keys of an untrusted settings object.
 */
export function sanitizeSettingsPatch(input: unknown): SalesSettings {
  const out: SalesSettings = {};
  if (!isPlainObject(input)) return out;

  if (typeof input.formula === 'string' && input.formula.length <= MAX_FORMULA_LENGTH) {
    out.formula = input.formula;
  }
  if (isPlainObject(input.tableColumnWidths)) {
    const widths: Record<string, number> = {};
    for (const [key, value] of Object.entries(input.tableColumnWidths)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 5000) {
        widths[key] = Math.round(value);
      }
    }
    out.tableColumnWidths = widths;
  }
  if (isPlainObject(input.chartLayout)) out.chartLayout = input.chartLayout;
  if (isPlainObject(input.overviewKpiLayout)) out.overviewKpiLayout = input.overviewKpiLayout;
  if (isPlainObject(input.chartSubcontrols)) out.chartSubcontrols = input.chartSubcontrols;

  return out;
}
