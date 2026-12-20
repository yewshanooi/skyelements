import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DAYS_OF_WEEK, MONTH_NAMES_SHORT } from '@/sales/lib/dateUtils';
import type { useCalendar } from '@/sales/hooks/useCalendar';

type CalendarHeaderProps = Pick<ReturnType<typeof useCalendar>,
  'navMonth' | 'navYear' | 'handlePrevMonth' | 'handleNextMonth' | 'handleJumpToday'
>;

export function CalendarHeader({
  navMonth, navYear, handlePrevMonth, handleNextMonth, handleJumpToday,
}: CalendarHeaderProps) {
  return (
    <>
      <div className="flex items-center justify-between pt-0.5 px-0.5">
        <span aria-live="polite" className="font-bold text-xs text-neutral-900 dark:text-neutral-100">
          {MONTH_NAMES_SHORT[navMonth]} {navYear}
        </span>
        <div
          className="flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400"
          onMouseDown={event => event.preventDefault()}
        >
          <button
            type="button"
            onClick={handleJumpToday}
            className="text-[11px] font-medium hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer px-1 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            Today
          </button>
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            title="Previous month"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            title="Next month"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-medium text-neutral-400 dark:text-neutral-500">
        {DAYS_OF_WEEK.map(day => (
          <span key={day} className="py-0.5">{day}</span>
        ))}
      </div>
    </>
  );
}
