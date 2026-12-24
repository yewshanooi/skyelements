'use client';

import { type FC } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { type WidgetWidth, CHART_PALETTE } from './types';
import {
  type BasketTierPoint,
  type CategoryMatrixPoint,
  type FulfillmentPipelineData,
  type StatusBreakdownPoint,
  type PaymentMethodPoint,
  type StoreComparisonPoint,
  type TopCustomerPoint,
  type TopProductPoint,
} from './utils';
import { ChartTooltipCard, ChartTooltipRow, SegmentedControl, ChartTooltipDivider } from './controls';
import { useOptionsStore } from '@/app/sales/providers';
import { getTagColorHex, type OptionType } from '@/app/sales/types';

interface BasketTiersWidgetProps {
  data: BasketTierPoint[];
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

export const BasketTiersWidget: FC<BasketTiersWidgetProps> = ({
  data,
  currentWidth = '2/4',
  isModal = false,
}) => {
  const basketHeight = isModal ? 'h-[280px] sm:h-[340px]' : currentWidth === '1/4' ? 'h-[180px]' : 'h-[220px]';

  return (
    <div className="w-full min-w-0">
      <div className={`w-full ${basketHeight}`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
            <XAxis dataKey="key" stroke="#888888" fontSize={9} tickLine={false} interval={0} />
            <YAxis stroke="#888888" fontSize={9} tickLine={false} width={26} />
            <Tooltip
              cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
              isAnimationActive={false}
              animationDuration={0}
              wrapperStyle={{ transition: 'none', pointerEvents: 'none' }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const d = payload[0].payload as BasketTierPoint;
                  return (
                    <ChartTooltipCard title={d.key} minWidthClass="min-w-[190px]">
                      <ChartTooltipRow
                        label="Orders"
                        colorDot={d.color}
                        value={`${d.count} ${d.count === 1 ? 'order' : 'orders'}`}
                        valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
                      />
                      <ChartTooltipRow
                        label="Share"
                        value={`${d.pctOrders}%`}
                        valueClass="font-mono font-medium text-neutral-700 dark:text-neutral-300"
                      />
                    </ChartTooltipCard>
                  );
                }
                return null;
              }}
            />
            <Bar dataKey="count" name="Orders" fill="#3b82f6" radius={[4, 4, 0, 0]}>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface CategoryProfitabilityWidgetProps {
  data: CategoryMatrixPoint[];
  sortBy: 'revenue' | 'profit' | 'margin';
  onSortByChange: (s: 'revenue' | 'profit' | 'margin') => void;
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

export const CategoryProfitabilityWidget: FC<CategoryProfitabilityWidgetProps> = ({
  data,
  sortBy,
  onSortByChange,
  currentWidth = '2/4',
  isModal = false,
}) => {
  const heightClass = isModal ? 'h-[280px] sm:h-[380px]' : currentWidth === '1/4' ? 'h-[190px]' : 'h-[250px]';
  const yAxisWidth = currentWidth === '1/4' ? 65 : 80;

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
        <span className="text-neutral-400 text-[11px]">Sort by:</span>
        <SegmentedControl
          options={['revenue', 'profit', 'margin'] as const}
          value={sortBy}
          onChange={onSortByChange}
        />
      </div>

      <div className={`w-full ${heightClass}`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 5, right: 15, left: currentWidth === '1/4' ? -10 : 0, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
            <XAxis type="number" stroke="#888888" fontSize={9} tickFormatter={(v) => v >= 1000 ? `RM ${(v/1000).toFixed(0)}k` : `RM ${v}`} />
            <YAxis
              dataKey="category"
              type="category"
              stroke="#888888"
              fontSize={9}
              width={yAxisWidth}
              tickLine={false}
              tickFormatter={(v) => (currentWidth === '1/4' && v.length > 8 ? `${v.slice(0, 7)}...` : v)}
            />
            <Tooltip
              cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
              isAnimationActive={false}
              animationDuration={0}
              wrapperStyle={{ transition: 'none', pointerEvents: 'none' }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const d = payload[0].payload as CategoryMatrixPoint;
                  return (
                    <ChartTooltipCard title={d.category} minWidthClass="min-w-[210px]">
                      <ChartTooltipRow
                        label="Gross Revenue"
                        colorDot="#3b82f6"
                        value={`RM ${d.revenue.toFixed(2)}`}
                        valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
                      />
                      <ChartTooltipRow
                        label="Net Profit"
                        colorDot="#10b981"
                        value={`RM ${d.profit.toFixed(2)}`}
                        valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
                      />
                      <ChartTooltipRow
                        label="Margin"
                        value={`${d.margin}%`}
                        valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
                      />
                      <ChartTooltipDivider />
                      <ChartTooltipRow
                        label="Orders"
                        value={d.orders}
                        valueClass="font-mono font-medium text-neutral-700 dark:text-neutral-300"
                      />
                      <ChartTooltipRow
                        label="Items"
                        value={d.quantity}
                        valueClass="font-mono font-medium text-neutral-700 dark:text-neutral-300"
                      />
                    </ChartTooltipCard>
                  );
                }
                return null;
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
            <Bar dataKey="revenue" name="Gross Revenue" fill="#3b82f6" radius={[0, 4, 4, 0]} />
            <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface FulfillmentPipelineWidgetProps {
  data: FulfillmentPipelineData;
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

const StatusCards: FC<{ title: string; type: OptionType; rows: StatusBreakdownPoint[] }> = ({
  title,
  type,
  rows,
}) => {
  const { getOptionColor } = useOptionsStore();

  return (
    <section className="space-y-2.5 min-w-0">
      <h3 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block">
        {title}
      </h3>
      {rows.length === 0 ? (
        <div className="text-xs text-neutral-400 italic">
          No {title.toLowerCase()} options yet. Create them in the table.
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => {
            const color = row.isUnset ? '#cbd5e1' : getTagColorHex(getOptionColor(type, row.status));

            return (
              <div
                key={row.status}
                className="p-2.5 rounded-xl bg-neutral-50/70 dark:bg-[#252525]/60 border border-neutral-200/70 dark:border-neutral-800/80 space-y-1.5 min-w-0 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
              >
                <div className="flex items-center justify-between text-xs gap-2 min-w-0">
                  <span className="font-semibold text-neutral-900 dark:text-neutral-100 truncate flex-1 min-w-0" title={row.status}>
                    {row.status}
                  </span>
                  <span className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100 shrink-0">
                    {row.count} ({row.pct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 bg-neutral-200/70 dark:bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, row.pct)}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export const FulfillmentPipelineWidget: FC<FulfillmentPipelineWidgetProps> = ({
  data,
  currentWidth = '1/4',
  isModal = false,
}) => {
  const isTwoColumn = currentWidth === '4/4' || isModal;

  return (
    <div className={`min-w-0 ${isTwoColumn ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : 'space-y-3'}`}>
      <StatusCards title="Order" type="order_status" rows={data.orderStatuses} />
      <StatusCards title="Payment" type="payment_status" rows={data.paymentStatuses} />
    </div>
  );
};

interface PaymentMethodsWidgetProps {
  data: PaymentMethodPoint[];
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

export const PaymentMethodsWidget: FC<PaymentMethodsWidgetProps> = ({
  data,
  currentWidth = '1/4',
  isModal = false,
}) => {
  const isTwoColumn = currentWidth === '4/4' || isModal;
  const layoutClass = isTwoColumn
    ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
    : 'space-y-2';

  const itemsToDisplay = isModal ? data.slice(0, 30) : data;

  return (
    <div className="space-y-3 min-w-0">
      <div className={layoutClass}>
        {itemsToDisplay.map((item, idx) => (
          <div
            key={item.method}
            className="p-2.5 rounded-xl bg-neutral-50/70 dark:bg-[#252525]/60 border border-neutral-200/70 dark:border-neutral-800/80 space-y-1.5 min-w-0 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
          >
            <div className="flex items-center justify-between text-xs gap-2 min-w-0">
              <span
                className="font-semibold text-neutral-900 dark:text-neutral-100 truncate flex-1 min-w-0"
                title={item.method}
              >
                {item.method}
              </span>
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100 shrink-0">
                RM {item.profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="w-full h-1.5 bg-neutral-200/70 dark:bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, item.profitShare)}%`,
                  backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                }}
              />
            </div>
            <div className="text-[11px] text-neutral-400">
              {item.count} {item.count === 1 ? 'order' : 'orders'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface StoreComparisonWidgetProps {
  data: StoreComparisonPoint[];
}

export const StoreComparisonWidget: FC<StoreComparisonWidgetProps> = ({ data }) => {
  const { getOptionColor } = useOptionsStore();

  return (
    <div className="space-y-3 min-w-0">
      {data.map((store) => {
        const accentColor = getTagColorHex(getOptionColor('marketplace', store.name));

        return (
          <div
            key={store.name}
            className="p-3 sm:p-3.5 rounded-xl bg-neutral-50/80 dark:bg-[#252525]/60 border border-neutral-200/70 dark:border-neutral-800/80 space-y-2.5 min-w-0 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: accentColor }}
                />
                <span className="font-bold text-xs text-neutral-900 dark:text-neutral-100 truncate">
                  {store.name}
                </span>
                <span className="text-[11px] text-neutral-400 shrink-0">
                  ({store.orders} {store.orders === 1 ? 'order' : 'orders'})
                </span>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  RM {store.profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* Progress Bar of Profit Share */}
            <div className="space-y-1.5">
              <div className="w-full h-2 bg-neutral-200/70 dark:bg-neutral-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, store.profitShare))}%`,
                    backgroundColor: accentColor,
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-neutral-500 dark:text-neutral-400">
                  {store.profitShare}% profit share
                </span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {store.margin}% margin
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface TopCustomersWidgetProps {
  data: TopCustomerPoint[];
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

export const TopCustomersWidget: FC<TopCustomersWidgetProps> = ({
  data,
  currentWidth = '2/4',
  isModal = false,
}) => {
  const isTwoColumn = currentWidth === '4/4' || isModal;
  const layoutClass = isTwoColumn
    ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
    : 'space-y-2';

  const itemsToDisplay = data.slice(0, 10);

  return (
    <div className="space-y-3 min-w-0">
      <div className={layoutClass}>
        {itemsToDisplay.map((cust, idx) => {
        const rankBadgeClass =
          idx === 0
            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
            : idx === 1
            ? 'bg-slate-400/15 text-slate-600 dark:text-slate-300 border border-slate-400/30'
            : idx === 2
            ? 'bg-amber-700/15 text-amber-700 dark:text-amber-500 border border-amber-700/30'
            : 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400';

        return (
          <div
            key={cust.customer}
            className="p-2.5 sm:p-3 rounded-xl bg-neutral-50/70 dark:bg-[#252525]/60 border border-neutral-200/70 dark:border-neutral-800/80 flex items-center justify-between gap-2.5 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 ${rankBadgeClass}`}
              >
                {idx + 1}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="font-semibold text-xs text-neutral-900 dark:text-neutral-100 truncate"
                  title={cust.customer}
                >
                  {cust.customer}
                </div>
                <div className="text-[11px] text-neutral-400 flex items-center gap-1.5 truncate">
                  <span className="shrink-0">
                    {cust.orders} {cust.orders === 1 ? 'order' : 'orders'}
                  </span>
                  <span>•</span>
                  <span className="truncate">{cust.topCategory}</span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">
                RM {cust.totalProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                {cust.margin}% margin
              </div>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
};

interface TopItemsWidgetProps {
  data: TopProductPoint[];
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

export const TopItemsWidget: FC<TopItemsWidgetProps> = ({
  data,
  currentWidth = '4/4',
  isModal = false,
}) => {
  const isTwoColumn = currentWidth === '4/4' || isModal;
  const layoutClass = isTwoColumn
    ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
    : 'space-y-2';

  const itemsToDisplay = isModal ? data.slice(0, 30) : data.slice(0, 10);

  return (
    <div className="space-y-3 min-w-0">
      <div className={layoutClass}>
        {itemsToDisplay.map((item, idx) => {
          const rankBadgeClass =
            idx === 0
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : idx === 1
              ? 'bg-slate-400/15 text-slate-600 dark:text-slate-300 border border-slate-400/30'
              : idx === 2
              ? 'bg-amber-700/15 text-amber-700 dark:text-amber-500 border border-amber-700/30'
              : 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400';

          return (
            <div
              key={item.item}
              className="p-2.5 sm:p-3 rounded-xl bg-neutral-50/70 dark:bg-[#252525]/60 border border-neutral-200/70 dark:border-neutral-800/80 flex items-center justify-between gap-2.5 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors min-w-0"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 ${rankBadgeClass}`}
                >
                  {idx + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="font-semibold text-xs text-neutral-900 dark:text-neutral-100 truncate"
                    title={item.item}
                  >
                    {item.item}
                  </div>
                  <div className="text-[11px] text-neutral-400 flex items-center gap-1.5 truncate">
                    <span className="shrink-0">
                      {item.units} {item.units === 1 ? 'item' : 'items'}
                    </span>
                    <span>•</span>
                    <span className="truncate">{item.category}</span>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  RM {item.profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {item.margin}% margin
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
