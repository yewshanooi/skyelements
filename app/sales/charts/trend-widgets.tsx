'use client';

import { type FC } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  type PieLabelRenderProps,
} from 'recharts';
import { type WidgetWidth, CHART_PALETTE } from './types';
import { type TrendDataPoint, type DayOfWeekPoint, type DonutDataPoint } from './utils';
import { SegmentedControl, ChartTooltipCard, ChartTooltipRow } from './controls';

interface RevenueTrendWidgetProps {
  data: TrendDataPoint[];
  granularity: 'daily' | 'weekly' | 'monthly';
  onGranularityChange: (g: 'daily' | 'weekly' | 'monthly') => void;
  chartType: 'area' | 'bar' | 'line';
  onChartTypeChange: (c: 'area' | 'bar' | 'line') => void;
  metric: 'all' | 'profit' | 'revenue' | 'cumulative';
  onMetricChange: (m: 'all' | 'profit' | 'revenue' | 'cumulative') => void;
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  fill?: string;
  stroke?: string;
}

const TrendTooltipContent = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) => {
  if (active && payload && payload.length) {
    return (
      <ChartTooltipCard title={label} minWidthClass="min-w-[210px]">
        {payload.map((entry, i) => {
          const color = entry.color || entry.fill || entry.stroke || '#888888';
          const numVal = typeof entry.value === 'number' ? entry.value : Number(entry.value) || 0;
          return (
            <ChartTooltipRow
              key={i}
              label={entry.name || ''}
              colorDot={color}
              value={`RM ${numVal.toFixed(2)}`}
              valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
            />
          );
        })}
      </ChartTooltipCard>
    );
  }
  return null;
};

export const RevenueTrendWidget: FC<RevenueTrendWidgetProps> = ({
  data,
  granularity,
  onGranularityChange,
  chartType,
  onChartTypeChange,
  metric,
  onMetricChange,
  currentWidth = '2/4',
  isModal = false,
}) => {
  const heightClass = isModal ? 'h-[250px] sm:h-[380px]' : currentWidth === '1/4' ? 'h-[200px]' : 'h-[250px]';
  const yAxisWidth = currentWidth === '1/4' ? 32 : 36;
  const leftMargin = currentWidth === '1/4' ? -10 : 0;

  const showRevenue = metric === 'all' || metric === 'revenue';
  const showProfit = metric === 'all' || metric === 'profit';
  const showCost = metric === 'all';
  const showCumulative = metric === 'cumulative';

  const metricOptions = [
    { value: 'all' as const, label: currentWidth === '1/4' ? 'All' : 'All Metrics' },
    { value: 'profit' as const },
    { value: 'revenue' as const },
    { value: 'cumulative' as const },
  ];

  return (
    <div className="space-y-3.5 min-w-0">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-neutral-400 font-medium text-[11px] shrink-0">Granularity:</span>
          <SegmentedControl
            options={['daily', 'weekly', 'monthly'] as const}
            value={granularity}
            onChange={onGranularityChange}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <SegmentedControl
            options={metricOptions}
            value={metric}
            onChange={onMetricChange}
            accent
          />
          <SegmentedControl
            options={['area', 'bar', 'line'] as const}
            value={chartType}
            onChange={onChartTypeChange}
          />
        </div>
      </div>

      {/* Chart Container */}
      <div className={`w-full ${heightClass}`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          {chartType === 'area' ? (
            <AreaChart data={data} margin={{ top: 10, right: 15, left: leftMargin, bottom: 0 }}>
              <defs>
                <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
              <XAxis dataKey="label" stroke="#888888" fontSize={10} tickLine={false} minTickGap={10} />
              <YAxis stroke="#888888" fontSize={10} tickLine={false} width={yAxisWidth} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`} />
              <Tooltip
                cursor={{ stroke: '#888888', strokeWidth: 1, opacity: 0.4 }}
                isAnimationActive={false}
                animationDuration={0}
                wrapperStyle={{ transition: 'none', pointerEvents: 'none' }}
                content={<TrendTooltipContent />}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
              {showRevenue && <Area type="monotone" dataKey="subtotal" name="Gross Revenue" stroke="#3b82f6" fill="url(#colorRevenue)" strokeWidth={2} />}
              {showProfit && <Area type="monotone" dataKey="profit" name="Net Profit" stroke="#10b981" fill="url(#colorProfit)" strokeWidth={2} />}
              {showCost && <Area type="monotone" dataKey="cost" name="Total Cost" stroke="#f43f5e" fill="transparent" strokeWidth={1.5} strokeDasharray="4 4" />}
              {showCumulative && <Area type="monotone" dataKey="cumulativeProfit" name="Cumulative Profit" stroke="#8b5cf6" fill="url(#colorProfit)" strokeWidth={2.5} />}
            </AreaChart>
          ) : chartType === 'bar' ? (
            <BarChart data={data} margin={{ top: 10, right: 15, left: leftMargin, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
              <XAxis dataKey="label" stroke="#888888" fontSize={10} tickLine={false} minTickGap={10} />
              <YAxis stroke="#888888" fontSize={10} tickLine={false} width={yAxisWidth} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`} />
              <Tooltip
                cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
                isAnimationActive={false}
                animationDuration={0}
                wrapperStyle={{ transition: 'none', pointerEvents: 'none' }}
                content={<TrendTooltipContent />}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
              {showRevenue && <Bar dataKey="subtotal" name="Gross Revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />}
              {showProfit && <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[4, 4, 0, 0]} />}
              {showCost && <Bar dataKey="cost" name="Total Cost" fill="#f43f5e" radius={[4, 4, 0, 0]} />}
              {showCumulative && <Bar dataKey="cumulativeProfit" name="Cumulative Profit" fill="#8b5cf6" radius={[4, 4, 0, 0]} />}
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 10, right: 15, left: leftMargin, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
              <XAxis dataKey="label" stroke="#888888" fontSize={10} tickLine={false} minTickGap={10} />
              <YAxis stroke="#888888" fontSize={10} tickLine={false} width={yAxisWidth} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`} />
              <Tooltip
                cursor={{ stroke: '#888888', strokeWidth: 1, opacity: 0.4 }}
                isAnimationActive={false}
                animationDuration={0}
                wrapperStyle={{ transition: 'none', pointerEvents: 'none' }}
                content={<TrendTooltipContent />}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
              {showRevenue && <Line type="monotone" dataKey="subtotal" name="Gross Revenue" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />}
              {showProfit && <Line type="monotone" dataKey="profit" name="Net Profit" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />}
              {showCost && <Line type="monotone" dataKey="cost" name="Total Cost" stroke="#f43f5e" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={{ r: 4.5 }} />}
              {showCumulative && <Line type="monotone" dataKey="cumulativeProfit" name="Cumulative Profit" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface DayOfWeekWidgetProps {
  data: DayOfWeekPoint[];
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

export const DayOfWeekWidget: FC<DayOfWeekWidgetProps> = ({
  data,
  currentWidth = '2/4',
  isModal = false,
}) => {
  const dayHeight = isModal ? 'h-[280px] sm:h-[340px]' : currentWidth === '1/4' ? 'h-[180px]' : 'h-[220px]';

  return (
    <div className="w-full min-w-0">

      <div className={`w-full ${dayHeight}`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
            <XAxis dataKey="day" stroke="#888888" fontSize={9} tickLine={false} tickFormatter={(v) => v.slice(0, 3)} />
            <YAxis
              stroke="#888888"
              fontSize={9}
              tickLine={false}
              width={34}
              tickFormatter={(v) => (v >= 1000 ? `RM ${(v / 1000).toFixed(0)}k` : `RM ${v}`)}
            />
            <Tooltip
              cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
              isAnimationActive={false}
              animationDuration={0}
              wrapperStyle={{ transition: 'none', pointerEvents: 'none' }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const d = payload[0].payload as DayOfWeekPoint;
                  return (
                    <ChartTooltipCard title={d.fullDay} minWidthClass="min-w-[200px]">
                      <ChartTooltipRow
                        label="Net Profit"
                        colorDot="#10b981"
                        value={`RM ${d.profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
                      />
                      <ChartTooltipRow
                        label="Orders"
                        value={d.orders}
                        valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
                      />
                      <ChartTooltipRow
                        label="Avg / Order"
                        value={`RM ${d.orders > 0 ? (d.profit / d.orders).toFixed(2) : '0.00'}`}
                        valueClass="font-mono font-medium text-neutral-700 dark:text-neutral-300"
                      />
                    </ChartTooltipCard>
                  );
                }
                return null;
              }}
            />
            <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface SalesDonutWidgetProps {
  data: DonutDataPoint[];
  totalSales: number;
  breakdown: 'items' | 'categories' | 'marketplace' | 'payment';
  onBreakdownChange: (b: 'items' | 'categories' | 'marketplace' | 'payment') => void;
  currentWidth?: WidgetWidth;
  isModal?: boolean;
}

const renderCustomDonutLabel = (props: PieLabelRenderProps) => {
  const { cx = 0, cy = 0, midAngle = 0, outerRadius = 0, percent = 0, name = '', value = 0 } = props;
  const RADIAN = Math.PI / 180;
  const radius = Number(outerRadius) + 26;
  const x = Number(cx) + radius * Math.cos(-Number(midAngle) * RADIAN);
  const y = Number(cy) + radius * Math.sin(-Number(midAngle) * RADIAN);
  const isRight = x > Number(cx);

  if (Number(percent) < 0.022) return null;

  const displayName = String(name).length > 22 ? `${String(name).substring(0, 20)}...` : String(name);

  return (
    <text
      x={x}
      y={y}
      fill="currentColor"
      textAnchor={isRight ? 'start' : 'end'}
      dominantBaseline="central"
      pointerEvents="none"
      className="text-[11px] font-sans fill-neutral-600 dark:fill-neutral-300 pointer-events-none select-none"
    >
      {`${displayName} RM ${value} (${(Number(percent) * 100).toFixed(1)}%)`}
    </text>
  );
};

const BREAKDOWN_OPTIONS = [
  { value: 'items' as const, label: 'Orders' },
  { value: 'categories' as const, label: 'Categories' },
  { value: 'marketplace' as const, label: 'Store' },
  { value: 'payment' as const, label: 'Payment' },
];

export const SalesDonutWidget: FC<SalesDonutWidgetProps> = ({
  data,
  totalSales,
  breakdown,
  onBreakdownChange,
  currentWidth = '2/4',
  isModal = false,
}) => {
  const isMobileScreen = typeof window !== 'undefined' ? window.innerWidth < 640 : false;
  const innerRadius = isModal ? (isMobileScreen ? 60 : 100) : currentWidth === '1/4' ? 48 : currentWidth === '2/4' ? 62 : 78;
  const outerRadius = isModal ? (isMobileScreen ? 88 : 140) : currentWidth === '1/4' ? 70 : currentWidth === '2/4' ? 90 : 110;
  const heightClass = isModal ? 'h-[250px] sm:h-[380px]' : currentWidth === '1/4' ? 'h-[180px]' : 'h-[220px]';

  const centerTextClass = isModal
    ? 'text-base sm:text-2xl font-extrabold'
    : currentWidth === '1/4'
    ? 'text-xs sm:text-sm font-bold'
    : currentWidth === '2/4'
    ? 'text-sm sm:text-base font-bold'
    : 'text-lg font-extrabold';

  const legendItems = isModal ? data : data.slice(0, 6);

  return (
    <div className={`min-w-0 ${isModal ? 'space-y-1 sm:space-y-1' : 'space-y-3'}`}>
      {/* Category Toggles */}
      <div className={`flex flex-wrap items-center justify-between gap-1.5 text-xs ${isModal ? '-mt-1 sm:-mt-2' : ''}`}>
        <span className="text-neutral-400 text-[11px]">Dimension:</span>
        <SegmentedControl
          options={BREAKDOWN_OPTIONS}
          value={breakdown}
          onChange={onBreakdownChange}
        />
      </div>

      {/* Donut Chart with Center Display */}
      <div className="relative flex flex-col items-center justify-center">
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-0 px-2 text-center">
          <span
            className={`${centerTextClass} font-mono tracking-tight text-neutral-900 dark:text-neutral-100 truncate max-w-[100px] sm:max-w-[160px] leading-tight`}
            title={`RM ${totalSales.toFixed(2)}`}
          >
            RM {totalSales.toFixed(2)}
          </span>
          <span className="text-[9px] sm:text-[10px] font-medium text-neutral-500 dark:text-neutral-400 mt-0.5">
            Total Sales Profit
          </span>
        </div>

        <div className={`relative z-10 w-full ${heightClass}`}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <PieChart>
              <Tooltip
                isAnimationActive={false}
                animationDuration={0}
                wrapperStyle={{ transition: 'none', pointerEvents: 'none' }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const d = payload[0];
                    const pct = totalSales > 0 ? ((Number(d.value) / totalSales) * 100).toFixed(1) : '0';
                    const color = d.payload?.color;
                    return (
                      <ChartTooltipCard title={d.name} minWidthClass="min-w-[190px]">
                        <ChartTooltipRow
                          label="Net Profit"
                          colorDot={color}
                          value={`RM ${Number(d.value).toFixed(2)}`}
                          valueClass="font-mono font-bold text-neutral-800 dark:text-neutral-200"
                        />
                        <ChartTooltipRow
                          label="Share"
                          value={`${pct}%`}
                          valueClass="font-mono font-medium text-neutral-700 dark:text-neutral-300"
                        />
                      </ChartTooltipCard>
                    );
                  }
                  return null;
                }}
              />
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={innerRadius}
                outerRadius={outerRadius}
                paddingAngle={2}
                dataKey="value"
                label={isModal && !isMobileScreen ? renderCustomDonutLabel : false}
                animationDuration={800}
              >
                {data.map((_entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={CHART_PALETTE[index % CHART_PALETTE.length]}
                    stroke="transparent"
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick legend pills */}
      <div className="flex flex-wrap gap-1.5 justify-center pt-1">
        {legendItems.map((entry, idx) => (
          <div
            key={entry.name}
            className="px-2 py-0.5 rounded-md text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5 min-w-0"
            title={entry.name}
          >
            <div
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
            />
            <span className="truncate max-w-[100px] sm:max-w-[140px]">{entry.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
