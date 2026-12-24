/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
import { Loader2 as SpinnerIcon } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/shared/lib/shadcn/utils';
import { UIUXsize } from '@/shared/types/uiTypes';
import { Typo } from '@atoms';
import { ErrorMsg } from '@common/ErrorMsg';
import { MaskingOff, MaskingOn, SelectDropIcon } from '@icons';
import { Tooltip, TooltipContent, TooltipTrigger } from '@uiux/Tooltip';

/**
 * NativeSelect 컴포넌트의 Props 인터페이스입니다.
 */
interface UINativeSelectProps extends Omit<React.ComponentProps<'select'>, 'size'> {
  /**
   * 셀렉트 스타일 변형
   * - `default`: 기본 드롭다운 스타일
   * - `text`: 읽기 전용 텍스트처럼 표시하는 스타일
   * @default 'default'
   */
  variant?: 'default' | 'text';
  /**
   * 셀렉트 상자의 크기 (높이)
   * - `lg`: 2.8rem (기본)
   * - `md`: 2.5rem
   * @default 'lg'
   */
  size?: UIUXsize;
  /**
   * 셀렉트 상자의 너비
   * - `full`: 100% 너비
   * - `auto`: 콘텐츠 크기에 맞춤
   * - 그 외 숫자(rem 단위 계산용) 또는 CSS 크기 문자열
   * @default 'full'
   */
  width?: number | string;
  /** 필수 선택 여부 (활성화 시 연한 노란색 배경 스타일 적용) */
  required?: boolean;
  /** 읽기 전용 상태 여부 (활성화 시 select에 disabled가 적용되어 선택/조작이 비활성화됨) */
  readOnly?: boolean;
  /** 에러 상태(선택하지 않음 등) 표시 여부 */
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
  /** 읽기 전용(readOnly) 상태일 때 텍스트 말줄임 시 툴팁 노출 여부 @default true */
  showTooltipOnReadOnly?: boolean;
  /** 비활성화(disabled) 상태일 때 텍스트 말줄임 시 툴팁 노출 여부 @default true */
  showTooltipOnDisabled?: boolean;
  /** 마스킹 토글 버튼(눈 아이콘) 표시 여부 */
  masking?: boolean;
  /** 외부에서 마스킹 상태를 직접 제어할 때 사용 (true: 마스킹/숨김 상태, false: 마스킹 해제/표시 상태) */
  isMasked?: boolean;
  /** 비제어 마스킹 상태의 초기 마스킹(숨김) 여부 @default true */
  defaultMasked?: boolean;
  /** 마스킹 토글 버튼 클릭 시 호출되는 콜백. 다음 마스킹 상태(nextMasked)를 전달 */
  onMaskToggle?: (nextMasked: boolean, e: React.MouseEvent<HTMLButtonElement>) => void;
  /** 마스킹 데이터 조회/갱신 중 로딩 인디케이터 표시 여부 @default false */
  isMaskLoading?: boolean;
}

let measureCanvasContext: CanvasRenderingContext2D | null = null;

function getTextWidth(text: string, font: string, letterSpacing = 0): number {
  if (typeof window === 'undefined') return 0;
  try {
    if (!measureCanvasContext) {
      const canvas = document.createElement('canvas');
      measureCanvasContext = canvas.getContext('2d');
    }
    if (!measureCanvasContext) return 0;
    measureCanvasContext.font = font;
    const metrics = measureCanvasContext.measureText(text);
    const extra = letterSpacing * Math.max(0, text.length - 1);
    return metrics.width + extra;
  } catch {
    return 0;
  }
}

type NativeSelectOptGroupProps = React.HTMLAttributes<HTMLOptGroupElement> & {
  disabled?: boolean;
  label?: string;
};

/**
 * NativeSelect 컴포넌트는 브라우저의 기본 <select> 요소를 디자인 시스템에 맞게 스타일링한 폼 선택 UI입니다.
 * 일관된 크기/너비/상태 표현과 에러 메시지 위치 제어를 지원합니다.
 */
const NativeSelect = React.forwardRef<HTMLSelectElement, UINativeSelectProps>(
  (
    {
      className,
      variant = 'default',
      size = 'lg',
      width = 'auto',
      required = false,
      readOnly = false,
      disabled = false,
      error = false,
      errorMsg = '입력은 필수입니다.',
      errorPs = 'bl',
      showTooltipOnReadOnly = true,
      showTooltipOnDisabled = true,
      masking = false,
      isMasked,
      defaultMasked = true,
      onMaskToggle,
      isMaskLoading = false,
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || readOnly);
    const [internalMasked, setInternalMasked] = React.useState(defaultMasked);
    const isMaskControlled = isMasked !== undefined;
    const currentMasked = isMaskControlled ? isMasked : internalMasked;
    const showMaskToggle = masking;

    const handleToggleMask = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (isMaskLoading) return;
      const nextMasked = !currentMasked;
      if (!isMaskControlled) {
        setInternalMasked(nextMasked);
      }
      onMaskToggle?.(nextMasked, e);
    };
    const localRef = React.useRef<HTMLSelectElement>(null);
    React.useImperativeHandle(ref, () => localRef.current!);

    const [selectedValue, setSelectedValue] = React.useState<string | number | readonly string[] | undefined>(
      props.value ?? props.defaultValue ?? ''
    );

    React.useEffect(() => {
      if (props.value !== undefined) {
        setSelectedValue(props.value);
      }
    }, [props.value]);

    React.useEffect(() => {
      if (localRef.current) {
        setSelectedValue(localRef.current.value);
      }
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
      if (isDisabled) return;
      setSelectedValue(e.target.value);
      if (props.onChange) {
        props.onChange(e);
      }
    };

    const isErrorActive = Boolean(error);

    const resolvedWidth =
      typeof width === 'number' ? `${width / 10}rem` : width === 'full' ? '100%' : width === 'auto' ? 'auto' : width;
    const widthStyle = resolvedWidth ? { width: resolvedWidth } : undefined;

    const errorId = React.useId();
    const isInvalid = props['aria-invalid'] === 'true' || props['aria-invalid'] === true;

    const baseStyle = cn(
      'w-full rounded-[0.4rem] px-1 pr-5 text-[1.3rem] border box-border tracking-[-0.05rem] appearance-none truncate',
      isInvalid || isErrorActive
        ? 'text-[var(--color-danger-50)] bg-[var(--color-danger-5)] border-[var(--color-danger-50)] border-[0.2rem] ring-1 ring-[var(--color-danger-5)]'
        : required
          ? 'text-[var(--color-text-basic)] bg-[var(--color-warning-10)] border-[var(--color-warning-30)]'
          : 'text-[var(--color-text-basic)] border-[var(--color-input-border)] bg-white'
    );
    const hoverStyle = isDisabled
      ? ''
      : isInvalid || isErrorActive
        ? 'hover:border-[var(--color-danger-50)]'
        : required
          ? 'hover:border-[var(--color-warning-70)]'
          : 'hover:border-[var(--color-input-border-hover)]';
    const focusStyle = isDisabled
      ? 'outline-none'
      : cn(
          'outline-none focus:outline-[0.2rem] focus:outline-solid focus:outline-offset-[-0.2rem]',
          isInvalid || isErrorActive
            ? 'focus:outline-[var(--color-danger-50)] focus-visible:outline-[0.1rem] focus-visible:outline-dashed focus-visible:outline-offset-[-0.1rem] focus-visible:outline-white'
            : required
              ? 'focus:outline-[var(--color-warning-70)]'
              : 'focus:outline-[var(--color-input-border-hover)]'
        );
    const readonlyStyle = readOnly ? 'bg-[var(--color-input-surface-disabled)] opacity-100' : '';
    const disabledStyle = isDisabled ? 'disabled:bg-[var(--color-input-surface-disabled)] disabled:opacity-100' : '';
    const disabledStyle2 = isDisabled ? 'disabled:opacity-100 !border-0 !p-0 !w-auto' : '';
    const sizeStyle = `${size === 'lg' ? 'h-[2.8rem]' : 'h-[2.5rem]'}`;

    const variantStyles = {
      default: cn(baseStyle, hoverStyle, focusStyle, readonlyStyle, disabledStyle, sizeStyle),
      text: cn(baseStyle, hoverStyle, focusStyle, readonlyStyle, disabledStyle2, sizeStyle),
    };

    const arrowStateStyle =
      isInvalid || isErrorActive
        ? 'var(--color-danger-50)'
        : required
          ? 'var(--color-gray-50)'
          : isDisabled
            ? 'var(--color-gray-30)'
            : 'var(--color-gray-50)';

    const selectedLabel = React.useMemo(() => {
      const currentVal = props.value ?? selectedValue;
      let label = '';
      const childrenArray = React.Children.toArray(props.children);

      const findLabel = (nodes: React.ReactNode[]): boolean => {
        for (const node of nodes) {
          if (
            React.isValidElement<React.OptionHTMLAttributes<HTMLOptionElement> & { children?: React.ReactNode }>(node)
          ) {
            if (node.type === 'option' || node.props?.value !== undefined) {
              if (String(node.props.value) === String(currentVal)) {
                label = String(node.props.children ?? '');
                return true;
              }
            }
            if (node.props?.children) {
              if (findLabel(React.Children.toArray(node.props.children))) return true;
            }
          }
        }
        return false;
      };

      findLabel(childrenArray);
      return label || (currentVal !== undefined && currentVal !== null ? String(currentVal) : '');
    }, [props.value, selectedValue, props.children]);

    const isTooltipEligible = (readOnly && showTooltipOnReadOnly) || (disabled && showTooltipOnDisabled);

    const [isOverflow, setIsOverflow] = React.useState(false);

    const checkOverflow = React.useCallback(() => {
      const el = localRef.current;
      const label = selectedLabel || el?.selectedOptions?.[0]?.textContent || '';
      if (!el || !label) {
        setIsOverflow(false);
        return;
      }

      // 1. 단순 비교 (일반 요소인 경우)
      if (el.scrollWidth > el.clientWidth + 1) {
        setIsOverflow(true);
        return;
      }

      // 2. select 태그는 브라우저 특성상 scrollWidth가 항상 clientWidth와 같으므로 Canvas 폰트 폭 기반 정밀 측정
      const style = window.getComputedStyle(el);
      const paddingLeft = parseFloat(style.paddingLeft) || 0;
      const paddingRight = parseFloat(style.paddingRight) || 0;
      const availableWidth = el.clientWidth - paddingLeft - paddingRight;

      if (availableWidth > 0) {
        const font = `${style.fontWeight || '400'} ${style.fontSize || '13px'} ${style.fontFamily || 'inherit'}`;
        const letterSpacing = parseFloat(style.letterSpacing) || 0;
        const textWidth = getTextWidth(label, font, letterSpacing);

        if (textWidth > availableWidth + 1) {
          setIsOverflow(true);
          return;
        }
      }

      setIsOverflow(false);
    }, [selectedLabel]);

    React.useEffect(() => {
      if (!isTooltipEligible || !selectedLabel) {
        setIsOverflow(false);
        return;
      }

      const el = localRef.current;
      if (!el) {
        setIsOverflow(false);
        return;
      }

      checkOverflow();

      const resizeObserver = new ResizeObserver(checkOverflow);
      resizeObserver.observe(el);
      window.addEventListener('resize', checkOverflow);

      if (typeof document !== 'undefined' && 'fonts' in document) {
        document.fonts.ready.then(checkOverflow).catch(() => {});
      }

      return () => {
        resizeObserver.disconnect();
        window.removeEventListener('resize', checkOverflow);
      };
    }, [isTooltipEligible, selectedLabel, width, size, checkOverflow]);

    const selectElement = (
      <select
        ref={localRef}
        data-slot="native-select"
        className={cn('cp-nativeselect', variantStyles[variant])}
        tabIndex={isDisabled ? -1 : props.tabIndex}
        aria-invalid={isErrorActive || undefined}
        aria-describedby={isErrorActive ? errorId : undefined}
        {...props}
        disabled={isDisabled}
        onMouseDown={(e) => {
          if (isDisabled) {
            e.preventDefault();
          }
          props.onMouseDown?.(e);
        }}
        onChange={handleChange}
      />
    );

    const shouldRenderTooltip = Boolean(isTooltipEligible) && Boolean(selectedLabel) && isOverflow;

    return (
      <div className={cn('relative', showMaskToggle && 'inline-flex items-center gap-1', className)} style={widthStyle}>
        <div
          className={cn('group/native-select relative tracking-[-0.05rem]', showMaskToggle && 'flex-1 min-w-0')}
          data-slot="native-select-wrapper"
        >
          {variant !== 'text' ? (
            <>
              {shouldRenderTooltip ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className={cn('block w-full', isDisabled && '[&>*]:pointer-events-none')}>
                      {selectElement}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" align="center">
                    {selectedLabel}
                  </TooltipContent>
                </Tooltip>
              ) : (
                selectElement
              )}
              <SelectDropIcon
                className={cn(
                  'pointer-events-none absolute top-1/2 right-[0.6rem] select-none text-[var(--color-icon-basic)]',
                  size === 'lg' ? 'size-[1.4rem] -translate-y-[0.6rem]' : 'size-[1.2rem] -translate-y-[0.5rem]'
                )}
                aria-hidden="true"
                color={arrowStateStyle}
              />
            </>
          ) : (
            <Typo variant="heading-sm" className="whitespace-nowrap">
              {selectedLabel}
            </Typo>
          )}
        </div>
        {showMaskToggle && (
          <button
            type="button"
            data-slot="masking-toggle"
            disabled={isMaskLoading}
            className={cn(
              'inline-flex items-center justify-center shrink-0 p-0 rounded-[0.3rem] bg-transparent border-none leading-none',
              'text-[var(--color-gray-60)] hover:text-[var(--color-gray-90)] cursor-pointer disabled:pointer-events-none disabled:opacity-20',
              'outline-none focus-visible:outline-[0.2rem] focus-visible:outline-solid focus-visible:outline-black focus-visible:outline-offset-[0.1rem] focus-visible:shadow-[0_0_0.6rem_0_rgba(0,0,0,0.28)]! focus-visible:z-20',
              size === 'lg' ? 'size-[2rem]' : 'size-[1.8rem]',
              !currentMasked && 'pointer-events-none'
            )}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleMask}
            aria-label={currentMasked ? '마스킹 해제 (정보 조회)' : '마스킹 적용 (정보 숨김)'}
            title={currentMasked ? '마스킹 해제' : '마스킹 적용'}
          >
            {isMaskLoading ? (
              <SpinnerIcon size={size === 'lg' ? 20 : 18} className="animate-spin stroke-[1.8]" />
            ) : currentMasked ? (
              <MaskingOn size={size === 'lg' ? 20 : 18} />
            ) : (
              <MaskingOff size={size === 'lg' ? 20 : 18} />
            )}
          </button>
        )}
        {isErrorActive && (
          <ErrorMsg aria-live="polite" show={true} position={errorPs} id={errorId}>
            {errorMsg}
          </ErrorMsg>
        )}
      </div>
    );
  }
);

NativeSelect.displayName = 'NativeSelect';

function NativeSelectOption({ className, ...props }: React.ComponentProps<'option'>) {
  return <option data-slot="native-select-option" className={cn('text-[1.3rem]', className)} {...props} />;
}

function NativeSelectOptGroup({ className, ...props }: NativeSelectOptGroupProps) {
  return React.createElement('optgroup', {
    'data-slot': 'native-select-optgroup',
    className: cn(className),
    ...props,
  });
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption };
