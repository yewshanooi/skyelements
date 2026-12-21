"use client";

import { CalendarHeader } from '@/sales/filters/CalendarHeader';
import { useCalendar } from '@/sales/hooks/useCalendar';
import { useTablePopover } from './useTablePopover';
import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { FC, ChangeEvent, KeyboardEvent } from 'react';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import {
  parseDateString,
  formatDateDisplay,
  readDateInput,
  formatIsoDate,
  skipDateSeparatorOnDelete,
} from '@/sales/lib/dateUtils';

interface TableDatePickerProps {
  currentDate?: string; // YYYY-MM-DD
  onSelectDate: (dateStr: string) => void;
  onClose: () => void;
}

export const TableDatePicker: FC<TableDatePickerProps> = ({
  currentDate = '',
  onSelectDate,
  onClose,
}) => {
  const { anchorRef, popoverRef, style } = useTablePopover('date', onClose);
  const inputRef = useRef<HTMLInputElement>(null);

  const [inputValue, setInputValue] = useState<string>(() => formatDateDisplay(currentDate));
  const [selectedDate, setSelectedDate] = useState<string>(currentDate || '');

  const calendar = useCalendar(currentDate);
  const { gridCells, navigateToDate } = calendar;

  // Sync state if currentDate prop updates
  const [prevCurrentDate, setPrevCurrentDate] = useState(currentDate);
  if (prevCurrentDate !== currentDate) {
    setPrevCurrentDate(currentDate);
    setSelectedDate(currentDate || '');
    setInputValue(formatDateDisplay(currentDate));
    if (currentDate) navigateToDate(currentDate);
  }

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const text = readDateInput(e.currentTarget);
    setInputValue(text);

    if (!text.trim()) {
      setSelectedDate('');
      return;
    }

    const parsed = parseDateString(text);
    if (parsed) {
      setSelectedDate(parsed);
      navigateToDate(parsed);
    }
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    skipDateSeparatorOnDelete(e.currentTarget, e.key);

    if (e.key === 'Enter') {
      e.preventDefault();
      if (!inputValue.trim()) {
        onSelectDate('');
        onClose();
        return;
      }
      const parsed = parseDateString(inputValue);
      if (parsed) {
        onSelectDate(parsed);
        onClose();
      }
    }
  };

  const handleInputBlur = () => {
    if (!inputValue.trim()) {
      if (selectedDate !== (currentDate || '')) {
        onSelectDate('');
      }
    } else {
      const parsed = parseDateString(inputValue);
      if (parsed) {
        setInputValue(formatDateDisplay(parsed));
        setSelectedDate(parsed);
        if (parsed !== currentDate) onSelectDate(parsed);
      } else {
        // Revert to valid selectedDate if user left invalid text
        setInputValue(formatDateDisplay(selectedDate));
      }
    }
  };

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    setInputValue(formatDateDisplay(dateStr));
    onSelectDate(dateStr);
    onClose();
  };

  return (
    <>
      <span ref={anchorRef} className="contents pointer-events-none" />
      {style &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            style={style}
            className="w-[270px] sm:w-[285px] max-w-[calc(100vw-24px)] p-3 bg-white dark:bg-[#202020] border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-xl space-y-3 animate-in fade-in-50 zoom-in-95 duration-100 text-xs select-none"
          >
            {/* Top Input displaying formatted date & manual typing */}
            <div className="relative flex items-center px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/80 dark:bg-neutral-900/80 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
              <CalendarIcon className="w-3.5 h-3.5 text-neutral-400 shrink-0 mr-2" />
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={handleInputKeyDown}
                onBlur={handleInputBlur}
                placeholder="DD/MM/YYYY"
                className="w-full text-xs bg-transparent border-none outline-hidden text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 font-sans"
              />
              {inputValue && (
                <button
                  type="button"
                  onClick={() => {
                    setInputValue('');
                    setSelectedDate('');
                    inputRef.current?.focus();
                  }}
                  className="p-0.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded cursor-pointer transition-colors"
                  onMouseDown={event => event.preventDefault()}
                  title="Clear input"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Calendar Grid */}
            <div className="space-y-1">
              <CalendarHeader
                {...calendar}
                handleJumpToday={() => handleSelectDate(formatIsoDate(new Date()))}
              />

              <div className="grid grid-cols-7 gap-y-1 gap-x-0.5 text-center text-xs">
                {gridCells.map((cell, idx) => {
                  const isSelected = cell.dateStr === selectedDate;
                  return (
                    <button
                      type="button"
                      key={`${cell.dateStr}-${idx}`}
                      // Prevent input blur from committing manual text before the calendar click.
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectDate(cell.dateStr)}
                      className={`h-7 w-7 mx-auto rounded-full flex items-center justify-center text-xs transition-all cursor-pointer relative ${
                        isSelected
                          ? 'bg-[#2383e2] text-white font-bold shadow-xs'
                          : cell.isToday
                          ? 'bg-[#ea5d50] text-white font-bold shadow-xs'
                          : cell.isCurrentMonth
                          ? 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium'
                          : 'text-neutral-300 dark:text-neutral-600 hover:bg-neutral-50 dark:hover:bg-[#2c2c2c]'
                      }`}
                    >
                      <span>{cell.dayNumber}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clear date action */}
            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={() => {
                  onSelectDate('');
                  onClose();
                }}
                className="py-1 px-1 text-[11px] text-red-500 hover:text-red-700 transition-colors cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
