import { useMemo, useState } from 'react';
import { generateCalendarGrid } from '@/sales/lib/dateUtils';

function currentMonth() {
  const now = new Date();
  return now.getFullYear() * 12 + now.getMonth();
}

// Date-only values describe a calendar month independent of the user's time zone.
function monthIndex(date?: string) {
  const [year, month] = date?.split('-').map(Number) ?? [];
  return year && month >= 1 && month <= 12 ? year * 12 + month - 1 : currentMonth();
}

export function useCalendar(initialDate?: string) {
  const [index, setIndex] = useState(() => monthIndex(initialDate));
  const navYear = Math.floor(index / 12);
  const navMonth = index % 12;
  const gridCells = useMemo(() => generateCalendarGrid(navYear, navMonth), [navYear, navMonth]);

  return {
    navYear,
    navMonth,
    gridCells,
    navigateToDate: (date: string) => setIndex(monthIndex(date)),
    handlePrevMonth: () => setIndex(i => i - 1),
    handleNextMonth: () => setIndex(i => i + 1),
    handleJumpToday: () => setIndex(currentMonth()),
  };
}
