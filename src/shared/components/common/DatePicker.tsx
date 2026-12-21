/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import * as React from 'react';
import { type DateRange, type Matcher } from 'react-day-picker';
import { FormItemSize } from '@/shared/types/uiTypes';
import { ErrorMsg } from '@common/ErrorMsg';
import { Button } from '@uiux/Button';
import { Calendar } from '@uiux/Calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@uiux/Popover';

type CalendarSelection = Date | Date[] | DateRange | undefined;

type DatePickerRangeValue = {
  from?: string;
  to?: string;
};

function formatDate(date: Date | undefined) {
  if (!date) {
    return '';
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function isValidDate(date: Date | undefined) {
  if (!date) {
    return false;
  }
  return !isNaN(date.getTime());
}

function normalizeDate(d: Date | undefined): Date | undefined {
  if (!d) return undefined;
  const res = new Date(d);
  res.setHours(0, 0, 0, 0);
  return res;
}

function parseLocalDate(dateStr: string | undefined): Date | undefined {
  if (!dateStr) return undefined;
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      const date = new Date(y, m - 1, d);
      if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
        date.setHours(0, 0, 0, 0);
        return date;
      }
    }
  }
  if (parts.length === 2) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) {
      const date = new Date(y, m - 1, 1);
      date.setHours(0, 0, 0, 0);
      return date;
    }
  }
  const date = new Date(dateStr);
  if (isValidDate(date)) {
    date.setHours(0, 0, 0, 0);
    return date;
  }
  return undefined;
}

function formatInputDigits(digits: string) {
  if (digits.length === 0) return '';
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

function parseDateFromDigits(digits: string) {
  if (digits.length !== 8) return undefined;
  const year = parseInt(digits.slice(0, 4), 10);
  const month = parseInt(digits.slice(4, 6), 10);
  const day = parseInt(digits.slice(6, 8), 10);

  const isValidRange = month >= 1 && month <= 12 && day >= 1 && day <= 31;
  if (!isValidRange) return undefined;

  const dateObj = new Date(year, month - 1, day);
  const isActualValid = dateObj.getFullYear() === year && dateObj.getMonth() === month - 1 && dateObj.getDate() === day;

  return isActualValid ? dateObj : undefined;
}

function isSameYearMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function getNextMonthDate(base: Date): Date {
  return new Date(base.getFullYear(), base.getMonth() + 1, 1);
}

/**
 * autoRangeDays로 계산된 최대 허용 종료일과 maxDate 중 더 이른 날짜를 반환합니다.
 * 예: autoRangeDays=7, from=10일(이론상 16일), maxDate=14일 -> 14일 반환 (15, 16일 비활성화)
 */
function getEffectiveMaxDate(from: Date, autoRangeDays: number, maxDate?: Date): Date {
  const maxAllowed = new Date(from);
  maxAllowed.setHours(0, 0, 0, 0);
  maxAllowed.setDate(maxAllowed.getDate() + autoRangeDays - 1);
  if (maxDate && maxAllowed > maxDate) {
    return new Date(maxDate);
  }
  return maxAllowed;
}

/**
 * DatePickerInput 컴포넌트의 Props 인터페이스입니다.
 */
interface UIInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange' | 'min' | 'max'> {
  /** 입력 필드 및 관련 요소의 고유 ID */
  id?: string;
  /** 단일 날짜 값 (포맷: YYYY-MM-DD) */
  value?: string;
  /** 기간 선택 모드(`range` | `linked-range`)일 때의 시작일 및 종료일 값 */
  rangeValue?: {
    /** 시작일 (포맷: YYYY-MM-DD) */
    from?: string;
    /** 종료일 (포맷: YYYY-MM-DD) */
    to?: string;
  };
  /**
   * 날짜 선택 모드
   * - `single`: 단일 날짜 선택
   * - `multiple`: 다중 날짜 선택
   * - `range`: 독립 2캘린더 기간 선택 (선택한 달력은 고정, 미선택 달력만 연/월 독립 이동)
   * - `linked-range`: 연동 2개월 기간 선택 (양쪽 달력이 연속 2개월로 함께 이동)
   * @default 'single'
   */
  mode?: 'single' | 'multiple' | 'range' | 'linked-range';
  /**
   * 날짜가 변경되었을 때 호출되는 콜백 함수
   * @param date 마지막으로 선택/입력된 Date 객체 (유효하지 않으면 undefined)
   * @param formattedValue 포맷팅된 문자열 (single: YYYY-MM-DD, range: YYYY-MM-DD ~ YYYY-MM-DD 등)
   */
  onChange?: (date: Date | undefined, formattedValue: string) => void;
  /**
   * 입력 필드의 크기 (높이)
   * - `lg`: 2.8rem (기본)
   * - `md`: 2.5rem
   * @default 'lg'
   */
  size?: FormItemSize;

  /** 필수 입력(체크) 스타일 적용 여부 */
  required?: boolean;
  /** 읽기 전용 상태 여부 */
  readOnly?: boolean;
  /** 비활성화 상태 여부 */
  disabled?: boolean;
  /** 에러 상태 표시 여부 */
  error?: boolean;
  /** 에러 상태일 때 표시할 메시지 내용 */
  errorMsg?: React.ReactNode;
  /**
   * 에러 메시지가 표시될 위치
   * - `tl`: Top Left (상단 좌측)
   * - `tc`: Top Center (상단 중앙)
   * - `tr`: Top Right (상단 우측)
   * - `bl`: Bottom Left (하단 좌측) (기본)
   * - `bc`: Bottom Center (하단 중앙)
   * - `br`: Bottom Right (하단 우측)
   * @default 'bl'
   */
  errorPs?: 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br';
  /** 월만 선택하는 모드(월 단위 그리드 캘린더) 여부 */
  monthOnly?: boolean;
  /**
   * monthOnly 모드에서 월이 선택되었을 때 호출되는 콜백 함수
   * @param month 선택된 월 (1~12)
   */
  onMonthSelect?: (month: number) => void;
  /** 퀵 기간 선택 옵션(당일, 1주일, 1개월, 3개월) 버튼 표시 여부 (mode가 range일 때만 동작) */
  options?: boolean;
  /** 시작일 선택 시 자동으로 설정될 종료일과의 간격 일수 (기본값: 7) */
  autoRangeDays?: number;

  /** 외부에서 포커스 여부를 제어할 때 사용 */
  isFocused?: boolean;
  /** 선택 가능한 최소 날짜 (포맷: YYYY-MM-DD 또는 Date 객체) */
  min?: string | Date;
  /** 선택 가능한 최대 날짜 (포맷: YYYY-MM-DD 또는 Date 객체) */
  max?: string | Date;
  /** 이전/다음 달 날짜 표시 여부 @default false */
  showOutsideDays?: boolean;
  /** 진입 시 캘린더 팝오버 자동 오픈 여부 */
  autoOpen?: boolean;
}

/**
 * DatePickerInput 컴포넌트는 입력 필드와 캘린더 팝오버를 결합한 날짜 입력 UI입니다.
 * single, multiple, range 모드를 지원하며, 에러 메시지와 크기/너비 설정을 일관된 방식으로 제공합니다.
 */
export const DatePickerInput = React.forwardRef<HTMLInputElement, UIInputProps>(function DatePickerInput(
  {
    id,
    value: initialValue,
    rangeValue,
    mode = 'single',
    onChange,
    size = 'lg',
    required = false,
    readOnly = false,
    disabled = false,
    error = false,
    errorMsg = '입력은 필수입니다.',
    errorPs = 'bl',
    monthOnly = false,
    onMonthSelect,
    options = false,
    autoRangeDays = 0,
    min,
    max,
    showOutsideDays,
    autoOpen = false,
    isFocused,
    onFocus: onFocusProp,
    onBlur: onBlurProp,
    ...props
  }: UIInputProps,
  ref
) {
  const autoClose = true;
  const generatedId = React.useId();
  const finalId = id || generatedId;
  const errorId = React.useId();
  const singleInputRef = React.useRef<HTMLInputElement>(null);
  const fromInputRef = React.useRef<HTMLInputElement>(null);
  const toInputRef = React.useRef<HTMLInputElement>(null);

  const isRangeMode = mode === 'range' || mode === 'linked-range';
  const activeInputRef = isRangeMode ? fromInputRef : singleInputRef;

  React.useImperativeHandle(ref, () => activeInputRef.current as HTMLInputElement, [activeInputRef]);

  // 외부에서 isFocused prop이 true로 전달될 때 내부 DOM input에 포커스 자동 동기화
  React.useEffect(() => {
    if (isFocused && activeInputRef.current) {
      activeInputRef.current.focus();
    }
  }, [isFocused, activeInputRef]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    onFocusProp?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    onBlurProp?.(e);
  };

  const [open, setOpen] = React.useState(autoOpen);
  const [isSelectingEnd, setIsSelectingEnd] = React.useState(false);
  const [lockedCalendar, setLockedCalendar] = React.useState<'left' | 'right' | null>(null);
  const [selected, setSelected] = React.useState<CalendarSelection>(() => {
    if (isRangeMode && rangeValue) {
      const from = parseLocalDate(rangeValue.from);
      const to = parseLocalDate(rangeValue.to);
      if (from && to && isValidDate(from) && isValidDate(to)) {
        return { from, to };
      }
      if (from && isValidDate(from)) {
        return { from, to: undefined };
      }
    }
    return initialValue ? parseLocalDate(initialValue) : undefined;
  });
  const [month, setMonth] = React.useState<Date | undefined>(() => {
    if (isRangeMode && rangeValue?.from) {
      const from = parseLocalDate(rangeValue.from);
      if (isValidDate(from)) return from;
    }
    return initialValue ? parseLocalDate(initialValue) : undefined;
  });
  const [leftMonth, setLeftMonth] = React.useState<Date>(() => {
    const from = rangeValue?.from ? parseLocalDate(rangeValue.from) : undefined;
    return from && isValidDate(from) ? from : new Date();
  });
  const [rightMonth, setRightMonth] = React.useState<Date>(() => {
    const from = rangeValue?.from ? parseLocalDate(rangeValue.from) : undefined;
    const to = rangeValue?.to ? parseLocalDate(rangeValue.to) : undefined;
    const baseLeft = from && isValidDate(from) ? from : new Date();
    if (to && isValidDate(to) && !isSameYearMonth(baseLeft, to)) {
      return to;
    }
    return getNextMonthDate(baseLeft);
  });

  const minDate = React.useMemo(() => {
    if (!min) return undefined;
    return min instanceof Date ? normalizeDate(min) : parseLocalDate(min);
  }, [min]);

  const maxDate = React.useMemo(() => {
    if (!max) return undefined;
    return max instanceof Date ? normalizeDate(max) : parseLocalDate(max);
  }, [max]);

  const disabledDays = React.useMemo(() => {
    let effectiveMin = minDate;
    let effectiveMax = maxDate;

    if (isRangeMode && autoRangeDays > 0 && selected && !Array.isArray(selected) && !(selected instanceof Date)) {
      const from = selected.from;
      const to = selected.to;
      if (from && (!to || isSelectingEnd)) {
        const fromCopy = normalizeDate(from);
        if (fromCopy) {
          if (!effectiveMin || fromCopy > effectiveMin) {
            effectiveMin = fromCopy;
          }

          const rangeMax = getEffectiveMaxDate(fromCopy, autoRangeDays, maxDate);
          if (!effectiveMax || rangeMax < effectiveMax) {
            effectiveMax = rangeMax;
          }
        }
      }
    }

    const rules: Matcher[] = [];
    if (effectiveMin) {
      rules.push({ before: effectiveMin });
    }
    if (effectiveMax) {
      rules.push({ after: effectiveMax });
    }

    return rules.length > 0 ? rules : undefined;
  }, [isRangeMode, minDate, maxDate, autoRangeDays, selected, isSelectingEnd]);
  const [numericValue, setNumericValue] = React.useState(initialValue?.replace(/\D/g, '') || '');
  const [rangeInput, setRangeInput] = React.useState(() => ({
    from: rangeValue?.from ?? '',
    to: rangeValue?.to ?? '',
  }));
  const [invalidRange, setInvalidRange] = React.useState({ from: false, to: false });
  const [invalidDate, setInvalidDate] = React.useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen && isRangeMode) {
      const currentRangeSelected =
        selected && !Array.isArray(selected) && !(selected instanceof Date) ? selected : undefined;
      const fromDate = currentRangeSelected?.from ? normalizeDate(currentRangeSelected.from) : undefined;
      const toDate = currentRangeSelected?.to ? normalizeDate(currentRangeSelected.to) : undefined;

      // 이미 시작일(from)만 선택되어 있고 종료일(to)이 비어있는 상태라면 종료일 선택 대기 모드로 유지
      if (fromDate && !toDate) {
        setIsSelectingEnd(true);
      } else {
        setIsSelectingEnd(false);
        setLockedCalendar(null);
        // range 다시 열 때 선택된 기간이 있으면 첫 번째 달력=앞선 날(from), 두 번째 달력=이후 날(to)로 재정렬
        if (mode === 'range' && fromDate && toDate) {
          setLeftMonth(fromDate);
          setRightMonth(isSameYearMonth(fromDate, toDate) ? getNextMonthDate(fromDate) : toDate);
        }
      }
    } else if (nextOpen) {
      setIsSelectingEnd(false);
      setLockedCalendar(null);
    }
  };

  const [prevInitialValue, setPrevInitialValue] = React.useState<string | undefined>(initialValue);
  const [prevMode, setPrevMode] = React.useState<string>(mode);
  const [prevRangeValue, setPrevRangeValue] = React.useState<DatePickerRangeValue | undefined>(undefined);

  // disabled 또는 readOnly가 활성화되면 팝업을 닫음 (렌더 단계에서 동기화)
  if ((disabled || readOnly) && open) {
    setOpen(false);
  }

  // initialValue, mode, rangeValue 변경 시 최신 상태로 동기화 (렌더 단계에서 동기화)
  if (initialValue !== prevInitialValue || mode !== prevMode || rangeValue !== prevRangeValue) {
    setPrevInitialValue(initialValue);
    setPrevMode(mode);
    setPrevRangeValue(rangeValue);

    if (isRangeMode && rangeValue) {
      const from = parseLocalDate(rangeValue.from);
      const to = parseLocalDate(rangeValue.to);

      const isFromValid = from && isValidDate(from);
      const isToValid = to && isValidDate(to);

      if (isFromValid && isToValid) {
        setSelected({ from, to });
        setMonth(from);
        setLeftMonth(from);
        setRightMonth(isSameYearMonth(from, to) ? getNextMonthDate(from) : to);
        setLockedCalendar(null);
        setRangeInput({
          from: formatDate(from),
          to: formatDate(to),
        });
        setNumericValue(`${formatDate(from).replace(/\D/g, '')}${formatDate(to).replace(/\D/g, '')}`);
      } else if (isFromValid) {
        setSelected({ from, to: undefined });
        setMonth(from);
        setLeftMonth(from);
        setRightMonth(getNextMonthDate(from));
        setRangeInput({
          from: formatDate(from),
          to: '',
        });
        setNumericValue(formatDate(from).replace(/\D/g, ''));
      } else {
        setSelected(undefined);
        setMonth(undefined);
        const now = new Date();
        setLeftMonth(now);
        setRightMonth(getNextMonthDate(now));
        setLockedCalendar(null);
        setRangeInput({ from: '', to: '' });
        setNumericValue('');
      }
    } else {
      if (initialValue) {
        const newDate = parseLocalDate(initialValue);
        if (isValidDate(newDate)) {
          setSelected(newDate);
          setMonth(newDate);
          setNumericValue(initialValue.replace(/\D/g, ''));
        }
      } else {
        setSelected(undefined);
        setMonth(undefined);
        setNumericValue('');
        setRangeInput({ from: '', to: '' });
        setInvalidRange({ from: false, to: false });
        setInvalidDate(false);
      }
    }
  }

  const handleLeftMonthChange = (nextMonth: Date) => {
    if (isSelectingEnd && lockedCalendar === 'left') return;
    setLeftMonth(nextMonth);
  };

  const handleRightMonthChange = (nextMonth: Date) => {
    if (isSelectingEnd && lockedCalendar === 'right') return;
    setRightMonth(nextMonth);
  };

  const processSelect = (selectedValue: CalendarSelection, selectedDay?: Date, sourceSide?: 'left' | 'right'): void => {
    if (isRangeMode) {
      if (selectedDay) {
        const clickedDay = new Date(selectedDay);
        clickedDay.setHours(0, 0, 0, 0);

        // min/max 범위를 벗어난 날짜는 선택 차단
        if ((minDate && clickedDay < minDate) || (maxDate && clickedDay > maxDate)) {
          return;
        }

        const currentRangeSelected =
          selected && !Array.isArray(selected) && !(selected instanceof Date) ? selected : undefined;

        const fromDate = currentRangeSelected?.from ? normalizeDate(currentRangeSelected.from) : undefined;
        const toDate = currentRangeSelected?.to ? normalizeDate(currentRangeSelected.to) : undefined;

        // 시작일(fromDate)이 지정되어 있고 종료일(toDate)이 비어있거나, isSelectingEnd 상태인 경우 종료일 선택 단계로 처리
        const shouldSelectEnd = (isSelectingEnd || !toDate) && Boolean(fromDate);

        // 1. 종료일 선택 단계 (시작일이 이미 존재하는 경우)
        if (shouldSelectEnd && fromDate) {
          // 1-1. autoRangeDays 허용 범위 검사 (maxDate가 더 이르면 maxDate로 제한)
          if (autoRangeDays > 0) {
            const maxAllowed = getEffectiveMaxDate(fromDate, autoRangeDays, maxDate);

            // 허용 범위를 초과하거나 시작일보다 이전 날짜를 클릭한 경우 -> 새로 클릭한 날짜를 '시작일 - 빈값'으로 설정
            if (clickedDay < fromDate || clickedDay > maxAllowed) {
              const nextFrom = clickedDay;
              setSelected({ from: nextFrom, to: undefined });
              setRangeInput({ from: formatDate(nextFrom), to: '' });
              setNumericValue(formatDate(nextFrom).replace(/\D/g, ''));
              setIsSelectingEnd(true);
              if (mode === 'range' && sourceSide) {
                setLockedCalendar(sourceSide);
                if (sourceSide === 'left') setLeftMonth(nextFrom);
                else setRightMonth(nextFrom);
              }
              onChange?.(nextFrom, formatDate(nextFrom));
              setInvalidDate(false);
              return;
            }
          }

          // 시작일과 종료일 결정 (클릭한 날짜가 시작일 이전이면 두 날짜 위치 자동 순서 정렬)
          let nextFrom = fromDate;
          let nextTo = clickedDay;
          if (clickedDay < fromDate) {
            nextFrom = clickedDay;
            nextTo = fromDate;
          }

          setSelected({ from: nextFrom, to: nextTo });
          setRangeInput({ from: formatDate(nextFrom), to: formatDate(nextTo) });
          setNumericValue(`${formatDate(nextFrom).replace(/\D/g, '')}${formatDate(nextTo).replace(/\D/g, '')}`);
          setIsSelectingEnd(false); // 기간 선택 완료
          setLockedCalendar(null);
          if (mode === 'range') {
            setLeftMonth(nextFrom);
            setRightMonth(isSameYearMonth(nextFrom, nextTo) ? getNextMonthDate(nextFrom) : nextTo);
          }
          onChange?.(nextTo, `${formatDate(nextFrom)} ~ ${formatDate(nextTo)}`);
          setOpen(false);
          setInvalidDate(false);
          return;
        }

        // 2. 시작일 선택 단계이거나, 이미 기간 선택이 완료되었던 상태에서 선택하는 경우
        // -> 무조건 클릭한 날짜를 '시작일 - 빈값'으로 설정 (종료일 자동설정 금지)
        const nextFrom = clickedDay;
        setSelected({ from: nextFrom, to: undefined });
        setRangeInput({ from: formatDate(nextFrom), to: '' });
        setNumericValue(formatDate(nextFrom).replace(/\D/g, ''));
        setIsSelectingEnd(true); // 종료일 선택 대기 상태로 전환
        if (mode === 'range' && sourceSide) {
          setLockedCalendar(sourceSide);
          if (sourceSide === 'left') setLeftMonth(nextFrom);
          else setRightMonth(nextFrom);
        }
        setOpen(true); // 시작일 선택 시 팝오버 닫히지 않도록 확실하게 유지
        onChange?.(nextFrom, formatDate(nextFrom));
        setInvalidDate(false);
        return;
      }
    }

    setSelected(selectedValue);

    if (selectedValue instanceof Date || selectedValue === undefined) {
      const formattedValue = formatDate(selectedValue);
      setNumericValue(formattedValue.replace(/\D/g, ''));
      setInvalidDate(false);
      onChange?.(selectedValue, formattedValue);
      setOpen(false);
      return;
    }

    if (Array.isArray(selectedValue)) {
      const last = selectedValue[selectedValue.length - 1];
      if (last) setMonth(last);

      const formattedValue = selectedValue
        .slice()
        .sort((a, b) => a.getTime() - b.getTime())
        .map((date) => formatDate(date))
        .filter(Boolean)
        .join(', ');

      setNumericValue('');
      setInvalidDate(false);
      onChange?.(last, formattedValue);
      return;
    }

    const last = selectedValue.to ?? selectedValue.from;

    if (selectedValue.from && selectedValue.to) {
      const rangeFormatted = `${formatDate(selectedValue.from)} ~ ${formatDate(selectedValue.to)}`;
      const numericOnly = `${formatDate(selectedValue.from).replace(/\D/g, '')}${formatDate(selectedValue.to).replace(/\D/g, '')}`;
      setNumericValue(numericOnly);
      setRangeInput({ from: formatDate(selectedValue.from), to: formatDate(selectedValue.to) });
      setInvalidRange({ from: false, to: false });
      onChange?.(last, rangeFormatted);
    } else if (selectedValue.from) {
      const fromFormatted = formatDate(selectedValue.from);
      setNumericValue(fromFormatted.replace(/\D/g, ''));
      setRangeInput({ from: fromFormatted, to: '' });
      setInvalidRange({ from: false, to: false });
      onChange?.(selectedValue.from, fromFormatted);
    } else {
      setNumericValue('');
      setRangeInput({ from: '', to: '' });
      setInvalidRange({ from: false, to: false });
      onChange?.(undefined, '');
    }
    setInvalidDate(false);
  };

  const handleSelect = (selectedValue: CalendarSelection, selectedDay?: Date): void => {
    processSelect(selectedValue, selectedDay);
  };

  const handleRangeInputChange = (part: 'from' | 'to') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    const formatted = formatInputDigits(digits);

    setRangeInput((prev) => ({ ...prev, [part]: formatted }));

    const parsedDate = parseDateFromDigits(digits);

    const currentRange =
      selected && !Array.isArray(selected) && !(selected instanceof Date)
        ? selected
        : { from: undefined, to: undefined };

    // min, max 범위 검사 추가
    let isWithinRange = parsedDate ? (!minDate || parsedDate >= minDate) && (!maxDate || parsedDate <= maxDate) : true;

    // autoRangeDays가 설정된 상태에서 종료일(to) 입력 시 시작일 ~ min(시작일 + autoRangeDays - 1, maxDate) 범위 검사
    if (isWithinRange && part === 'to' && parsedDate && autoRangeDays > 0) {
      const baseFrom = currentRange.from ?? parseDateFromDigits(rangeInput.from.replace(/\D/g, ''));
      const normalizedFrom = baseFrom && isValidDate(baseFrom) ? normalizeDate(baseFrom) : undefined;
      if (normalizedFrom) {
        const effectiveMax = getEffectiveMaxDate(normalizedFrom, autoRangeDays, maxDate);
        if (parsedDate < normalizedFrom || parsedDate > effectiveMax) {
          isWithinRange = false;
        }
      }
    }

    const isInvalid = digits.length === 8 && (!parsedDate || !isWithinRange);
    setInvalidRange((prev) => {
      const next = { ...prev, [part]: isInvalid };
      setInvalidDate(next.from || next.to);
      return next;
    });

    if (isInvalid) {
      return;
    }

    // 만약 시작일이 완성되었을 때의 처리
    if (part === 'from' && parsedDate && digits.length === 8 && isWithinRange) {
      const existingToDate = currentRange.to || parseDateFromDigits(rangeInput.to.replace(/\D/g, ''));
      const isExistingToWithinAutoRange =
        !existingToDate ||
        !isValidDate(existingToDate) ||
        autoRangeDays <= 0 ||
        existingToDate <= getEffectiveMaxDate(parsedDate, autoRangeDays, maxDate);

      // 1. 기존 종료일이 존재하고 시작일이 종료일보다 작거나 같으며 max/autoRangeDays 허용 범위 내인 경우: 기존 종료일 유지
      if (
        existingToDate &&
        isValidDate(existingToDate) &&
        parsedDate <= existingToDate &&
        (!maxDate || existingToDate <= maxDate) &&
        isExistingToWithinAutoRange
      ) {
        const existingToFormatted = formatDate(existingToDate);
        setRangeInput({ from: formatted, to: existingToFormatted });
        setSelected({ from: parsedDate, to: existingToDate });
        setNumericValue(`${digits}${existingToFormatted.replace(/\D/g, '')}`);
        setInvalidRange({ from: false, to: false });
        setInvalidDate(false);
        setIsSelectingEnd(false);
        onChange?.(existingToDate, `${formatted} ~ ${existingToFormatted}`);
        toInputRef.current?.focus();
        return;
      }

      // 2. 기존 종료일이 없거나, 새 시작일이 기존 종료일보다 늦거나 허용 범위를 벗어난 경우 -> 시작일만 설정하고 종료일은 비움 (시작일 - 빈값)
      setRangeInput({ from: formatted, to: '' });
      setSelected({ from: parsedDate, to: undefined });
      setNumericValue(digits);
      setInvalidRange({ from: false, to: false });
      setInvalidDate(false);
      setIsSelectingEnd(true);
      onChange?.(parsedDate, formatted);
      toInputRef.current?.focus();
      return;
    }

    const nextRange: DateRange = { ...currentRange, [part]: parsedDate };
    setSelected(nextRange);

    if (parsedDate) {
      if (part === 'from' && digits.length === 8 && !rangeInput.to) {
        toInputRef.current?.focus();
      }
    }

    if (nextRange.from && nextRange.to) {
      const rangeFormatted = `${formatDate(nextRange.from)} ~ ${formatDate(nextRange.to)}`;
      setNumericValue(`${formatDate(nextRange.from).replace(/\D/g, '')}${formatDate(nextRange.to).replace(/\D/g, '')}`);
      onChange?.(nextRange.to ?? nextRange.from, rangeFormatted);
      setInvalidDate(false);
      return;
    }

    if (parsedDate) {
      const formattedValue = formatDate(parsedDate);
      setNumericValue(formattedValue.replace(/\D/g, ''));
      onChange?.(parsedDate, formattedValue);
      return;
    }

    if (digits.length < 8) {
      setInvalidRange((prev) => {
        const next = { ...prev, [part]: false };
        setInvalidDate(next.from || next.to);
        return next;
      });
    }
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value.replace(/\D/g, '');
    const maxLen = monthOnly ? 6 : 8;
    const limitedInput = inputValue.slice(0, maxLen);
    setNumericValue(limitedInput);

    if (monthOnly) {
      if (limitedInput.length === 6) {
        const year = parseInt(limitedInput.slice(0, 4), 10);
        const monthVal = parseInt(limitedInput.slice(4, 6), 10);
        if (monthVal >= 1 && monthVal <= 12) {
          const dateObj = new Date(year, monthVal - 1, 1);
          const formatted = `${year}-${String(monthVal).padStart(2, '0')}`;
          setMonth(dateObj);
          setSelected(dateObj);
          setInvalidDate(false);
          onChange?.(dateObj, formatted);
        } else {
          setInvalidDate(true);
          onChange?.(undefined, '');
        }
      } else {
        setInvalidDate(false);
        onChange?.(undefined, '');
      }
      return;
    }

    if (limitedInput.length === 8) {
      const formatted = `${limitedInput.slice(0, 4)}-${limitedInput.slice(4, 6)}-${limitedInput.slice(6, 8)}`;
      const parts = formatted.split('-');
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);

      const isValidRange = month >= 1 && month <= 12 && day >= 1 && day <= 31;

      if (isValidRange) {
        const dateObj = new Date(year, month - 1, day);
        const isActualValid =
          dateObj.getFullYear() === year && dateObj.getMonth() === month - 1 && dateObj.getDate() === day;

        if (isActualValid) {
          // min, max 범위 검사 추가
          const isWithinMin = !minDate || dateObj >= minDate;
          const isWithinMax = !maxDate || dateObj <= maxDate;

          if (isWithinMin && isWithinMax) {
            setMonth(dateObj);
            setSelected(dateObj);
            setInvalidDate(false);
            onChange?.(dateObj, formatted);
          } else {
            setInvalidDate(true);
            onChange?.(undefined, '');
          }
        } else {
          setInvalidDate(true);
          onChange?.(undefined, '');
        }
      } else {
        setInvalidDate(true);
        onChange?.(undefined, '');
      }
    } else {
      setInvalidDate(false);
      onChange?.(undefined, '');
    }
  };

  const displayValue = (() => {
    if (mode === 'multiple') {
      if (!Array.isArray(selected) || selected.length === 0) return '';

      return selected
        .slice()
        .sort((a, b) => a.getTime() - b.getTime())
        .map((date) => formatDate(date))
        .filter(Boolean)
        .join(', ');
    }

    if (numericValue.length === 0) return '';

    if (isRangeMode) {
      if (numericValue.length <= 4) return numericValue;
      if (numericValue.length <= 6) return `${numericValue.slice(0, 4)}-${numericValue.slice(4)}`;
      if (numericValue.length <= 8)
        return `${numericValue.slice(0, 4)}-${numericValue.slice(4, 6)}-${numericValue.slice(6, 8)}`;
      if (numericValue.length <= 12)
        return `${numericValue.slice(0, 4)}-${numericValue.slice(4, 6)}-${numericValue.slice(6, 8)} ~ ${numericValue.slice(8, 12)}`;
      if (numericValue.length <= 14)
        return `${numericValue.slice(0, 4)}-${numericValue.slice(4, 6)}-${numericValue.slice(6, 8)} ~ ${numericValue.slice(8, 12)}-${numericValue.slice(12, 14)}`;
      return `${numericValue.slice(0, 4)}-${numericValue.slice(4, 6)}-${numericValue.slice(6, 8)} ~ ${numericValue.slice(8, 12)}-${numericValue.slice(12, 14)}-${numericValue.slice(14, 16)}`;
    }

    if (monthOnly) {
      if (numericValue.length <= 4) return numericValue;
      return `${numericValue.slice(0, 4)}-${numericValue.slice(4, 6)}`;
    }

    if (numericValue.length <= 4) return numericValue;
    if (numericValue.length <= 6) return `${numericValue.slice(0, 4)}-${numericValue.slice(4)}`;
    return `${numericValue.slice(0, 4)}-${numericValue.slice(4, 6)}-${numericValue.slice(6, 8)}`;
  })();

  const handleQuickSelect = (type: 'today' | 'week' | 'month' | '3months') => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const from = new Date(today);
    const to = new Date(today);

    if (type === 'week') {
      from.setDate(from.getDate() - 7);
    } else if (type === 'month') {
      from.setMonth(from.getMonth() - 1);
    } else if (type === '3months') {
      from.setMonth(from.getMonth() - 3);
    }

    const fromStr = formatDate(from);
    const toStr = formatDate(to);

    setSelected({ from, to });
    setLeftMonth(from);
    setRightMonth(isSameYearMonth(from, to) ? getNextMonthDate(from) : to);
    setRangeInput({ from: fromStr, to: toStr });
    setNumericValue(`${fromStr.replace(/\D/g, '')}${toStr.replace(/\D/g, '')}`);
    setInvalidRange({ from: false, to: false });
    setIsSelectingEnd(false);
    setLockedCalendar(null);
    onChange?.(to, `${fromStr} ~ ${toStr}`);
    if (autoClose) setOpen(false);
  };

  const sizeClass = size === 'lg' ? 'h-[2.8rem]' : 'h-[2.5rem]';
  const buttonSizeClass = size === 'lg' ? 'h-[2.8rem] w-[2.8rem]' : 'h-[2.5rem] w-[2.5rem]';
  const isCalendarButtonDisabled = disabled || readOnly;

  const baseStyle = `px-[0.4rem] py-[0.4rem] rounded-[0.4rem] border text-[1.3rem] font-normal box-border tracking-[-0.03rem] ${
    error || invalidDate
      ? 'text-[var(--color-text-danger)] bg-[var(--color-input-surface-error)] border-[var(--color-input-border-error)]'
      : required
        ? 'text-[var(--color-text-basic)] bg-[var(--color-input-surface-highlight)] border-[var(--color-input-border-highlight)]'
        : 'text-[var(--color-text-basic)] border-[var(--color-input-border)] bg-white'
  }`;
  const hoverStyle =
    error || invalidDate
      ? 'hover:border-[var(--color-input-border-error)]'
      : required
        ? 'hover:border-[var(--color-input-border-highlight-bold)]'
        : 'hover:border-[var(--color-input-border-hover)]';
  const focusClass = `${
    error || invalidDate
      ? 'focus:border-[var(--color-input-border-error)]'
      : required
        ? 'focus:border-[var(--color-input-border-highlight-bold)]'
        : 'focus:border-[var(--color-input-border-hover)]'
  } focus:ring-1 focus:ring-[var(--color-gray-5)] focus:border-[0.2rem] focus:px-[0.3rem]`;
  const disabledClass =
    disabled || readOnly
      ? 'bg-[var(--color-input-surface-disabled)] text-[var(--color-gray-40)] cursor-not-allowed pointer-events-none'
      : '';
  const rangeSelected = selected && !Array.isArray(selected) && !(selected instanceof Date) ? selected : undefined;
  const singleSelected = selected instanceof Date ? selected : undefined;
  const multiSelected = Array.isArray(selected) ? selected : undefined;

  const errorStyle = errorPs === 'br' || errorPs === 'bc' || errorPs === 'tc' || errorPs === 'tr' ? 'ml-[-2.9rem]' : '';

  return (
    <div className="cp-datepicker relative flex gap-1 items-center justify-center ag-custom-component-popup">
      {isRangeMode ? (
        <>
          <input
            id={finalId}
            type="tel"
            value={rangeInput.from}
            disabled={disabled}
            readOnly={readOnly}
            placeholder="____-__-__"
            aria-invalid={error || invalidRange.from ? true : undefined}
            aria-describedby={error || invalidDate ? errorId : undefined}
            onChange={handleRangeInputChange('from')}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (!readOnly && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                setOpen(true);
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                setOpen(false);
              }
            }}
            className={`transition-[color,box-shadow] outline-none ${monthOnly ? 'w-[5.6rem]' : 'w-[7.6rem]'} ${sizeClass} ${baseStyle} ${hoverStyle} ${focusClass} ${disabledClass}`}
            data-size={size}
            ref={fromInputRef}
            {...props}
          />
          -
          <input
            type="tel"
            value={rangeInput.to}
            disabled={disabled}
            readOnly={readOnly}
            placeholder="____-__-__"
            aria-invalid={error || invalidRange.to ? true : undefined}
            aria-describedby={error || invalidDate ? errorId : undefined}
            onChange={handleRangeInputChange('to')}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (!readOnly && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                setOpen(true);
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                setOpen(false);
              }
            }}
            className={`transition-[color,box-shadow] outline-none ${monthOnly ? 'w-[5.6rem]' : 'w-[7.6rem]'} ${sizeClass} ${baseStyle} ${hoverStyle} ${focusClass} ${disabledClass}`}
            data-size={size}
            ref={toInputRef}
          />
        </>
      ) : (
        <input
          ref={singleInputRef}
          id={finalId}
          type="tel"
          value={displayValue}
          placeholder={monthOnly ? '____-__' : '____-__-__'}
          disabled={disabled}
          readOnly={readOnly || mode === 'multiple'}
          required={required}
          aria-invalid={error || invalidDate ? true : undefined}
          aria-describedby={error || invalidDate ? errorId : undefined}
          onChange={mode === 'multiple' ? undefined : handleDateChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={(e) => {
            if (!readOnly && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              setOpen(true);
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              setOpen(false);
            }
          }}
          className={`transition-[color,box-shadow] outline-none ${monthOnly ? 'w-[5.6rem]' : 'w-[7.6rem]'} ${sizeClass} ${baseStyle} ${hoverStyle} ${focusClass} ${disabledClass}`}
          data-size={size}
          {...props}
        />
      )}
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            id={`${finalId}-button`}
            variant={'outlined'}
            only={'icon'}
            size={'lg'}
            color={'gray-light'}
            aria-label="Select date"
            className={buttonSizeClass}
            disabled={isCalendarButtonDisabled}
            onClick={() => handleOpenChange(!open)}
          >
            <span
              aria-hidden="true"
              className="cp-icon cp-icon-calendar size-[1.6rem] text-[var(--color-icon-primary)]"
            />
            <span className="sr-only">Select date</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="z-[1100] w-auto overflow-hidden p-0 border-(--color-border-gray-light) ag-custom-component-popup"
          align={'end'}
          alignOffset={-8}
          sideOffset={10}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          {monthOnly ? (
            <Calendar
              mode={'single'}
              selected={singleSelected}
              onSelect={handleSelect}
              captionLayout={'dropdown'}
              month={month}
              onMonthChange={setMonth}
              monthOnly={true}
              onMonthSelect={onMonthSelect}
              onChange={(val) => {
                if (val && val.year && val.month) {
                  const formatted = `${val.year}-${String(val.month).padStart(2, '0')}`;
                  const dateObj = new Date(val.year, val.month - 1, 1);
                  setSelected(dateObj);
                  setMonth(dateObj);
                  setNumericValue(`${val.year}${String(val.month).padStart(2, '0')}`);
                  setInvalidDate(false);
                  if (onChange) onChange(dateObj, formatted);
                }
              }}
              onClose={() => setOpen(false)}
              startMonth={minDate}
              endMonth={maxDate}
              fromDate={minDate}
              toDate={maxDate}
              disabled={disabledDays}
              className="border-none"
              onResetClick={() => {
                setSelected(undefined);
                setMonth(new Date());
                setNumericValue('');
                setInvalidDate(false);
                if (onChange) onChange(undefined, '');
              }}
            />
          ) : mode === 'range' ? (
            <div className="flex flex-col">
              <div className="relative flex flex-row items-start">
                <Calendar
                  mode={'range'}
                  selected={rangeSelected}
                  onSelect={(val, day) => processSelect(val, day, 'left')}
                  captionLayout={'dropdown'}
                  month={leftMonth}
                  onMonthChange={handleLeftMonthChange}
                  numberOfMonths={1}
                  startMonth={minDate}
                  endMonth={maxDate}
                  fromDate={minDate}
                  toDate={maxDate}
                  disabled={disabledDays}
                  showOutsideDays={showOutsideDays}
                  showFooter={false}
                  className="border-none"
                  required={true}
                />
                <div
                  aria-hidden="true"
                  className="self-stretch w-[0.1rem] mt-[4.2rem] bg-[linear-gradient(to_bottom,#fff,#ccc,#fff)] shrink-0"
                />
                <Calendar
                  mode={'range'}
                  selected={rangeSelected}
                  onSelect={(val, day) => processSelect(val, day, 'right')}
                  captionLayout={'dropdown'}
                  month={rightMonth}
                  onMonthChange={handleRightMonthChange}
                  numberOfMonths={1}
                  startMonth={minDate}
                  endMonth={maxDate}
                  fromDate={minDate}
                  toDate={maxDate}
                  disabled={disabledDays}
                  showOutsideDays={showOutsideDays}
                  showFooter={false}
                  className="border-none"
                  required={true}
                />
              </div>
              <div className="px-4">
                <div className="pt-2 border-t border-[var(--color-gray-20)] flex items-center justify-end gap-1 pb-4">
                  <Button
                    type="button"
                    variant="contained"
                    color="coolgray"
                    size="md"
                    onClick={() => {
                      const today = new Date();
                      if (isSelectingEnd && lockedCalendar === 'left') {
                        setRightMonth(today);
                      } else if (isSelectingEnd && lockedCalendar === 'right') {
                        setLeftMonth(today);
                      } else {
                        setLeftMonth(today);
                        setRightMonth(getNextMonthDate(today));
                      }
                    }}
                    className="min-w-[4.5rem]"
                  >
                    오늘
                  </Button>
                  <Button
                    type="button"
                    variant="outlined"
                    color="coolgray"
                    size="md"
                    onClick={() => {
                      const today = new Date();
                      setSelected(undefined);
                      setLeftMonth(today);
                      setRightMonth(getNextMonthDate(today));
                      setRangeInput({ from: '', to: '' });
                      setNumericValue('');
                      setInvalidRange({ from: false, to: false });
                      setInvalidDate(false);
                      setIsSelectingEnd(false);
                      setLockedCalendar(null);
                      if (onChange) onChange(undefined, '');
                    }}
                  >
                    초기화
                  </Button>
                </div>
              </div>
            </div>
          ) : mode === 'linked-range' ? (
            <Calendar
              mode={'range'}
              defaultMonth={rangeSelected?.from}
              selected={rangeSelected}
              onSelect={handleSelect}
              captionLayout={'dropdown'}
              month={month}
              onMonthChange={setMonth}
              numberOfMonths={2}
              startMonth={minDate}
              endMonth={maxDate}
              fromDate={minDate}
              toDate={maxDate}
              disabled={disabledDays}
              showOutsideDays={showOutsideDays}
              className="border-none"
              required={true}
              onResetClick={() => {
                setSelected(undefined);
                setMonth(new Date());
                setRangeInput({ from: '', to: '' });
                setNumericValue('');
                setInvalidRange({ from: false, to: false });
                setInvalidDate(false);
                setIsSelectingEnd(false);
                if (onChange) onChange(undefined, '');
              }}
            />
          ) : mode === 'multiple' ? (
            <Calendar
              mode={'multiple'}
              selected={multiSelected}
              onSelect={handleSelect}
              captionLayout={'dropdown'}
              month={month}
              onMonthChange={setMonth}
              startMonth={minDate}
              endMonth={maxDate}
              fromDate={minDate}
              toDate={maxDate}
              disabled={disabledDays}
              showOutsideDays={showOutsideDays}
              className="border-none"
              required={required}
              onResetClick={() => {
                setSelected([]);
                setMonth(new Date());
                setNumericValue('');
                setInvalidDate(false);
                if (onChange) onChange(undefined, '');
              }}
            />
          ) : (
            <Calendar
              mode={'single'}
              selected={singleSelected}
              onSelect={handleSelect}
              captionLayout={'dropdown'}
              month={month}
              onMonthChange={setMonth}
              required={true}
              startMonth={minDate}
              endMonth={maxDate}
              fromDate={minDate}
              toDate={maxDate}
              disabled={disabledDays}
              showOutsideDays={showOutsideDays}
              className="border-none"
              onResetClick={() => {
                setSelected(undefined);
                setMonth(new Date());
                setNumericValue('');
                setInvalidDate(false);
                if (onChange) onChange(undefined, '');
              }}
            />
          )}
        </PopoverContent>
      </Popover>
      {isRangeMode && options && (
        <div className="flex gap-[0.4rem] items-center shrink-0">
          <Button
            type="button"
            variant="outlined"
            color="gray-light"
            size={size}
            onClick={() => handleQuickSelect('today')}
            className="px-[0.8rem] min-w-0"
          >
            당일
          </Button>
          <Button
            type="button"
            variant="outlined"
            color="gray-light"
            size={size}
            onClick={() => handleQuickSelect('week')}
            className="px-[0.8rem] min-w-0"
          >
            1주일
          </Button>
          <Button
            type="button"
            variant="outlined"
            color="gray-light"
            size={size}
            onClick={() => handleQuickSelect('month')}
            className="px-[0.8rem] min-w-0"
          >
            1개월
          </Button>
          <Button
            type="button"
            variant="outlined"
            color="gray-light"
            size={size}
            onClick={() => handleQuickSelect('3months')}
            className="px-[0.8rem] min-w-0"
          >
            3개월
          </Button>
        </div>
      )}
      {(error || invalidDate) && (
        <ErrorMsg aria-live="polite" show={true} position={errorPs} id={errorId} className={errorStyle}>
          {invalidDate && !error ? '유효하지 않은 날짜입니다.' : errorMsg}
        </ErrorMsg>
      )}
    </div>
  );
});
