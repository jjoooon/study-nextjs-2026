/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/shared/lib/shadcn/utils';
import { ErrorMsg } from '@common/ErrorMsg';

type RadioErrorMsgPosition = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br';

/**
 * 개별 라디오 아이템에 매핑할 에러 설정 타입
 * - 문자열/JSX를 직접 전달하거나 `{ message, position, portal }` 객체로 세부 위치 지정 가능
 */
export type RadioItemErrorConfig =
  | React.ReactNode
  | {
      message: React.ReactNode;
      position?: RadioErrorMsgPosition;
      portal?: boolean;
    };

type ResolvedRadioItemError = {
  message: React.ReactNode;
  position?: RadioErrorMsgPosition;
  portal?: boolean;
};

function resolveRadioItemError(entry: RadioItemErrorConfig | undefined): ResolvedRadioItemError | null {
  if (entry === undefined || entry === null || entry === false) {
    return null;
  }
  if (typeof entry === 'object' && !React.isValidElement(entry) && 'message' in entry) {
    return {
      message: entry.message,
      position: entry.position,
      portal: entry.portal,
    };
  }
  return { message: entry };
}

/**
 * RadioGroup 내부 아이템들에 에러 및 필수 상태를 전파하기 위한 컨텍스트입니다.
 */
const RadioGroupContext = React.createContext<{
  /** 그룹 전체 에러 상태 여부 (특정 아이템 타겟팅 시 false) */
  error?: boolean;
  /** 원본 그룹 에러 플래그 */
  rawError?: boolean;
  /** 그룹 레벨 에러 메시지 */
  errorMsg?: React.ReactNode;
  /** 그룹 레벨 에러 메시지 위치 */
  errorPs?: RadioErrorMsgPosition;
  /** 그룹 레벨 에러 포탈 여부 */
  errorPortal?: boolean;
  /** 그룹 에러를 특정 아이템 value 위치에 표시할 대상 value */
  errorValue?: string;
  /** 아이템 value별 개별 에러 매핑 */
  itemErrors?: Record<string, RadioItemErrorConfig>;
  /** 필수 선택 여부 */
  required?: boolean;
  /** 비활성화 여부 */
  disabled?: boolean;
  /** 현재 선택된 값 */
  selectedValue?: string;
  /** 선택 해제 허용 여부 */
  allowDeselect?: boolean;
  /** 값 변경 핸들러 */
  handleValueChange?: (value: string) => void;
  /** 라디오 그룹 변형 */
  variant?: 'default' | 'button' | 'noCheckButton' | 'chipBox' | 'tab' | 'folderTab' | 'tabBadge' | 'none';
  /** 아이템 크기 */
  size?: 'xl' | 'lg' | 'md' | 'sm';
  /** 아이템 색상 */
  color?: 'primary' | 'info';
  /** 라벨 커스텀 클래스 */
  labelClassName?: string;
}>({
  error: false,
  rawError: false,
  errorMsg: undefined,
  errorPs: 'bl',
  errorPortal: undefined,
  errorValue: undefined,
  itemErrors: undefined,
  required: false,
  disabled: false,
  selectedValue: undefined,
  allowDeselect: true,
  handleValueChange: undefined,
  variant: undefined,
  size: undefined,
  color: undefined,
  labelClassName: undefined,
});

const radioGroupItemVariants = cva(
  `peer transition-[color,background-color,border-color] 
  outline-none
  focus-visible:outline-[0.1rem]
  focus-visible:outline-dashed
  focus-visible:outline-offset-[-0.1rem]
  focus-visible:z-20
  focus-visible:underline
  focus-visible:underline-offset-3
  disabled:cursor-not-allowed 
  disabled:opacity-100 
  disabled:border-[var(--color-gray-15)] 
  disabled:bg-[var(--color-gray-10)] 
  disabled:data-[required=true]:border-[var(--color-gray-15)] 
  disabled:data-[required=true]:bg-[var(--color-gray-10)] 
  disabled:data-[state=checked]:border-[var(--color-gray-15)]`,
  {
    variants: {
      variant: {
        default:
          'rounded-full border bg-[var(--color-element-inverse)] data-[state=checked]:border-[var(--color-border-gray-light)] data-[required=true]:bg-[var(--color-input-surface-highlight)] data-[required=true]:border-[var(--color-input-border-highlight)] data-[invalid]:bg-[var(--color-input-surface-error)] data-[invalid]:border-[var(--color-input-border-error)]',
        button:
          'rounded-[0.4rem] border border-[var(--color-border-gray-light)] bg-white font-normal leading-normal text-black data-[required=true]:bg-[var(--color-input-surface-highlight)] data-[required=true]:border-[var(--color-input-border-highlight)] data-[invalid]:text-[var(--color-text-danger)] data-[invalid]:bg-[var(--color-input-surface-error)] data-[invalid]:border-[var(--color-input-border-error)] disabled:data-[state=checked]:text-[var(--color-gray-30)] disabled:data-[state=checked]:shadow-none',
        noCheckButton:
          'rounded-[0.4rem] border border-[var(--color-border-gray-light)] bg-white font-normal leading-normal text-black data-[required=true]:bg-[var(--color-input-surface-highlight)] data-[required=true]:border-[var(--color-input-border-highlight)] data-[invalid]:text-[var(--color-text-danger)] data-[invalid]:bg-[var(--color-input-surface-error)] data-[invalid]:border-[var(--color-input-border-error)] disabled:data-[state=checked]:text-[var(--color-gray-30)] disabled:data-[state=checked]:shadow-none',
        chipBox:
          'rounded-full border border-[var(--color-gray-20)] bg-[var(--color-gray-0)] font-normal leading-normal text-[var(--color-gray-100)] whitespace-nowrap px-1 text-[1.3rem] tracking-[-0.042rem] w-auto data-[state=checked]:bg-[var(--color-primary-50)] data-[state=checked]:text-[#FFF] data-[state=checked]:border-[#ff6135] ',
        folderTab: `h-[3.2rem] px-[1.6rem] text-[1.3rem] font-bold leading-normal tracking-[-0.04rem] inline-flex items-center justify-center select-none
        rounded-t-[0.4rem] rounded-b-none -mr-px relative z-0
        bg-white text-[var(--color-gray-90,#222)]
        border-t border-l border-r border-[var(--color-border-gray-light,#d8d8d8)]
        border-b-[0.1rem] border-b-[var(--color-primary-50,#ff5c2e)]
        hover:text-[var(--color-primary-50,#ff5c2e)] hover:bg-[var(--color-gray-5,#f9f9f9)]
        data-[state=checked]:bg-white! data-[state=checked]:text-black!
        data-[state=checked]:border-t-[0.3rem]! data-[state=checked]:border-t-[var(--color-primary-50,#ff5c2e)]!
        data-[state=checked]:border-l-[0.1rem]! data-[state=checked]:border-l-[var(--color-primary-50,#ff5c2e)]!
        data-[state=checked]:border-r-[0.1rem]! data-[state=checked]:border-r-[var(--color-primary-50,#ff5c2e)]!
        data-[state=checked]:border-b-[0.1rem]! data-[state=checked]:border-b-white!
        data-[state=checked]:-mb-[0.1rem]! data-[state=checked]:z-10!`,
        tab: `h-[3.2rem] px-[1.6rem] text-[1.3rem] font-bold leading-normal tracking-[-0.04rem] inline-flex items-center justify-center select-none
        rounded-t-[0.4rem] rounded-b-none -mr-px relative z-0
        bg-white text-[var(--color-gray-90,#222)]
        border-t border-l border-r border-[var(--color-border-gray-light,#d8d8d8)]
        border-b-[0.1rem] border-b-[var(--color-primary-50,#ff5c2e)]
        hover:text-[var(--color-primary-50,#ff5c2e)] hover:bg-[var(--color-gray-5,#f9f9f9)]
        data-[state=checked]:bg-white! data-[state=checked]:text-black!
        data-[state=checked]:border-t-[0.3rem]! data-[state=checked]:border-t-[var(--color-primary-50,#ff5c2e)]!
        data-[state=checked]:border-l-[0.1rem]! data-[state=checked]:border-l-[var(--color-primary-50,#ff5c2e)]!
        data-[state=checked]:border-r-[0.1rem]! data-[state=checked]:border-r-[var(--color-primary-50,#ff5c2e)]!
        data-[state=checked]:border-b-[0.1rem]! data-[state=checked]:border-b-white!
        data-[state=checked]:-mb-[0.1rem]! data-[state=checked]:z-10!`,
        tabBadge: `h-[2.6rem] rounded-full border-transparent bg-[var(--color-gray-10)] px-[1rem] py-[0.4rem] text-[1.2rem] font-bold leading-normal tracking-[-0.05rem] text-[#000] inline-flex items-center gap-1 select-none
        data-[state=checked]:border-transparent! data-[state=checked]:bg-[#1f2429]! data-[state=checked]:text-white!`,
        none: '',
      },
      size: {
        xl: '',
        lg: '',
        md: '',
        sm: '',
      },
      width: {
        full: 'w-full',
        auto: 'w-auto',
      },
      color: {
        primary:
          'border-[var(--color-border-gray-light)] hover:border-[var(--color-element-primary)] focus-visible:outline-[var(--color-element-primary)]',
        info: 'border-[var(--color-border-gray-light)] hover:border-[#006ff2] focus-visible:outline-[#006ff2]',
      },
    },
    compoundVariants: [
      {
        variant: ['button', 'noCheckButton', 'chipBox', 'tab', 'folderTab', 'tabBadge'],
        className: 'data-[state=checked]:focus-visible:outline-white',
      },
      {
        variant: 'default',
        size: 'lg',
        className: 'h-[2rem] w-[2rem]',
      },
      {
        variant: 'default',
        size: 'md',
        className: 'h-[1.4rem] w-[1.4rem]',
      },
      {
        variant: 'button',
        size: 'xl',
        className:
          'min-h-[4.4rem] h-auto p-[1.2rem] pl-[3.6rem] text-[1.3rem] tracking-[-0.05rem] w-auto inline-flex items-center text-left whitespace-normal',
      },
      {
        variant: 'button',
        size: 'lg',
        className: 'h-[2.8rem] px-[1rem] text-[1.3rem] tracking-[-0.05rem] w-auto',
      },
      {
        variant: 'button',
        size: 'md',
        className: 'h-[2.5rem] px-[1rem] text-[1.3rem] tracking-[-0.05rem] w-auto',
      },
      {
        variant: 'button',
        size: 'sm',
        className: 'h-[2.2rem] px-[1rem] text-[1.3rem] tracking-[-0.05rem] w-auto',
      },
      {
        variant: 'button',
        color: 'primary',
        className:
          'data-[state=checked]:bg-[#fff7f4] data-[state=checked]:text-[#ff3800] data-[state=checked]:border-[#ff6135] data-[state=checked]:shadow-[0rem_0.1rem_0.1rem_0rem_rgba(255,92,46,0.19)]',
      },
      {
        variant: 'button',
        color: 'info',
        className:
          'data-[state=checked]:bg-[#f0f7ff] data-[state=checked]:text-[#006ff2] data-[state=checked]:border-[#006ff2] data-[state=checked]:shadow-[0rem_0.1rem_0.1rem_0rem_rgba(0,111,242,0.19)]',
      },
      {
        variant: 'noCheckButton',
        size: 'xl',
        className:
          'h-auto pr-[1.6rem] pl-[4.2rem] py-[1.2rem] text-[1.3rem] tracking-[-0.05rem] w-auto justify-center items-center flex whitespace-normal leading-[1.2]',
      },
      {
        variant: 'noCheckButton',
        size: 'lg',
        className: 'h-[2.8rem] px-[1rem] text-[1.3rem] tracking-[-0.05rem] w-auto justify-center items-center flex',
      },
      {
        variant: 'noCheckButton',
        size: 'md',
        className: 'h-[2.5rem] px-[1rem] text-[1.3rem] tracking-[-0.05rem] w-auto justify-center items-center flex',
      },
      {
        variant: 'noCheckButton',
        size: 'sm',
        className: 'h-[2.2rem] px-[1rem] text-[1.3rem] tracking-[-0.05rem] w-auto justify-center items-center flex',
      },
      {
        variant: 'noCheckButton',
        color: 'primary',
        className:
          'data-[state=checked]:bg-[#fff7f4] data-[state=checked]:text-[#ff3800] data-[state=checked]:border-[#ff6135] data-[state=checked]:shadow-[0rem_0.1rem_0.1rem_0rem_rgba(255,92,46,0.19)]',
      },
      {
        variant: 'noCheckButton',
        color: 'info',
        className:
          'data-[state=checked]:bg-[#f0f7ff] data-[state=checked]:text-[#006ff2] data-[state=checked]:border-[#006ff2] data-[state=checked]:shadow-[0rem_0.1rem_0.1rem_0rem_rgba(0,111,242,0.19)]',
      },
      {
        variant: 'chipBox',
        size: 'lg',
        className: 'h-[2.8rem] px-[1rem]',
      },
      {
        variant: 'chipBox',
        size: 'md',
        className: 'h-[2.6rem] px-[0.8rem]',
      },
      {
        variant: 'chipBox',
        color: 'info',
        className:
          'data-[state=checked]:bg-[#006ff2] data-[state=checked]:text-[#FFF] data-[state=checked]:border-[#006ff2] data-[state=checked]:shadow-none',
      },
      {
        variant: 'tab',
        size: 'lg',
        className: 'h-[3.2rem] px-[1.6rem] text-[1.3rem]',
      },
      {
        variant: 'tab',
        size: 'md',
        className: 'h-[2.8rem] px-[1.2rem] text-[1.2rem]',
      },
      {
        variant: 'tab',
        size: 'sm',
        className: 'h-[2.4rem] px-[0.9rem] text-[1.1rem]',
      },
      {
        variant: 'tab',
        color: 'info',
        className:
          'border-b-[#006ff2] hover:text-[#006ff2] data-[state=checked]:border-t-[#006ff2]! data-[state=checked]:border-l-[#006ff2]! data-[state=checked]:border-r-[#006ff2]!',
      },
      {
        variant: 'folderTab',
        size: 'lg',
        className: 'h-[3.2rem] px-[1.6rem] text-[1.3rem]',
      },
      {
        variant: 'folderTab',
        size: 'md',
        className: 'h-[2.8rem] px-[1.2rem] text-[1.2rem]',
      },
      {
        variant: 'folderTab',
        size: 'sm',
        className: 'h-[2.4rem] px-[0.9rem] text-[1.1rem]',
      },
      {
        variant: 'folderTab',
        color: 'info',
        className:
          'border-b-[#006ff2] hover:text-[#006ff2] data-[state=checked]:border-t-[#006ff2]! data-[state=checked]:border-l-[#006ff2]! data-[state=checked]:border-r-[#006ff2]!',
      },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'lg',
      color: 'primary',
      width: 'full',
    },
  }
);

const radioIndicatorVariants = cva('absolute rounded-full', {
  variants: {
    size: {
      lg: 'h-[1rem] w-[1rem]',
      md: 'h-[0.6rem] w-[0.6rem]',
    },
    color: {
      primary: 'bg-[var(--color-element-primary)]',
      info: 'bg-[#006ff2]',
    },
    disabled: {
      true: 'bg-[var(--color-gray-30)]',
      false: '',
    },
  },
  defaultVariants: {
    size: 'lg',
    color: 'primary',
    disabled: false,
  },
});

/**
 * RadioGroup 컴포넌트의 추가 Props 정의
 */
interface RadioGroupExtraProps {
  /** 에러 상태(아무것도 선택되지 않았거나 유효하지 않은 입력 등) 표시 여부 */
  error?: boolean;
  /** 에러 발생 시 노출될 안내 메시지 내용 */
  errorMsg?: React.ReactNode;
  /**
   * 에러 메시지가 노출될 위치
   * - `tl`: Top Left (상단 좌측)
   * - `tc`: Top Center (상단 중앙)
   * - `tr`: Top Right (상단 우측)
   * - `bl`: Bottom Left (하단 좌측)
   * - `bc`: Bottom Center (하단 중앙)
   * - `br`: Bottom Right (하단 우측)
   * @default 'bl'
   */
  errorPs?: RadioErrorMsgPosition;
  /**
   * 에러 메시지 포탈 렌더링 여부 (부모의 overflow: hidden을 벗어나 렌더링)
   * @default false
   */
  errorPortal?: boolean;
  /**
   * 그룹 에러(`error={true}`)를 특정 아이템 위치에만 표시할 대상 `value`
   * - 지정 시 해당 `value`의 `RadioGroupItem`에만 에러 스타일 및 `errorMsg`가 표시됩니다.
   */
  errorValue?: string;
  /**
   * 아이템 `value`별로 개별 에러 메시지를 매핑하는 객체
   * - 예: `{ opt2: '선택 불가한 옵션입니다.' }` 또는 `{ opt2: { message: '오류', position: 'tr' } }`
   */
  itemErrors?: Record<string, RadioItemErrorConfig>;
  /**
   * 라디오 그룹의 기본 변형 스타일
   */
  variant?: 'default' | 'button' | 'noCheckButton' | 'chipBox' | 'tab' | 'folderTab' | 'tabBadge' | 'none';
  /**
   * 라디오 그룹 아이템의 기본 크기
   * @default 'lg'
   */
  size?: 'xl' | 'lg' | 'md' | 'sm';
  /**
   * 라디오 그룹 아이템의 기본 색상
   * @default 'primary'
   */
  color?: 'primary' | 'info';
  /**
   * 라디오 그룹 컨테이너의 너비
   * - `full`: 100% 너비 적용
   * - `auto`: 콘텐츠 크기에 맞춤
   * @default 'auto'
   */
  width?: 'full' | 'auto';
  /**
   * 이미 선택된 아이템 다시 클릭 시 선택 해제 허용 여부
   * @default false
   */
  allowDeselect?: boolean;
  /**
   * allowDeselect의 별칭 (선택 해제 허용 여부)
   * @default false
   */
  clearable?: boolean;
  /**
   * 그룹 내 모든 아이템의 `<label>` 요소에 공통 적용할 추가 클래스명
   */
  labelClassName?: string;
}

/**
 * RadioGroup 컴포넌트는 여러 옵션 중 하나만 선택할 수 있는 폼 컨트롤들의 그룹 역할을 합니다.
 * Radix UI RadioGroup Primitive를 래핑하여 에러 상태 관리 및 에러 메시지 렌더링 기능을 제공합니다.
 */
const RadioGroup = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root> & RadioGroupExtraProps
>(
  (
    {
      className,
      error,
      errorMsg,
      variant,
      size,
      color,
      width = 'auto',
      errorPs = 'bl',
      errorPortal,
      errorValue,
      itemErrors,
      value,
      defaultValue,
      onValueChange,
      required,
      disabled,
      allowDeselect = false,
      clearable,
      labelClassName,
      ...props
    },
    ref
  ) => {
    const errorId = React.useId();
    const groupRequired = Boolean(required);
    const groupDisabled = Boolean(disabled);
    const canDeselect = clearable ?? allowDeselect;
    const isTabGroup = variant === 'tab' || variant === 'folderTab';

    const [internalValue, setInternalValue] = React.useState<string | undefined>(defaultValue);
    const isControlled = value !== undefined;
    const selectedValue = isControlled ? value : internalValue;
    const rawGroupError = Boolean(error);
    const isTargetedGroupError = Boolean(rawGroupError && errorValue !== undefined && errorValue !== '');
    const groupWideError = rawGroupError && !isTargetedGroupError;

    const handleValueChange = React.useCallback(
      (nextValue: string) => {
        if (!isControlled) {
          setInternalValue(nextValue);
        }
        onValueChange?.(nextValue);
      },
      [isControlled, onValueChange]
    );

    return (
      <RadioGroupContext.Provider
        value={{
          error: groupWideError,
          rawError: rawGroupError,
          errorMsg,
          errorPs,
          errorPortal,
          errorValue,
          itemErrors,
          required: groupRequired,
          disabled: groupDisabled,
          selectedValue: selectedValue ?? undefined,
          allowDeselect: canDeselect,
          handleValueChange,
          variant,
          size,
          color,
          labelClassName,
        }}
      >
        <div className={cn('relative', width === 'full' ? 'w-full' : 'w-auto')}>
          <RadioGroupPrimitive.Root
            className={cn(
              isTabGroup
                ? 'cp-radio-tabs flex items-end justify-start relative w-full border-b-[0.1rem] border-b-[var(--color-primary-50,#ff5c2e)]'
                : 'cp-radio flex items-center justify-start flex-wrap gap-x-2 gap-y-1',
              className
            )}
            value={selectedValue ?? undefined}
            defaultValue={defaultValue}
            onValueChange={handleValueChange}
            required={required}
            disabled={disabled}
            aria-invalid={groupWideError ? true : undefined}
            aria-describedby={groupWideError ? errorId : undefined}
            {...props}
            ref={ref}
          />
          {groupWideError && (
            <ErrorMsg aria-live="polite" show={true} position={errorPs} portal={errorPortal} id={errorId}>
              {errorMsg}
            </ErrorMsg>
          )}
        </div>
      </RadioGroupContext.Provider>
    );
  }
);
RadioGroup.displayName = RadioGroupPrimitive.Root.displayName;

/**
 * RadioGroupItem 컴포넌트의 Props 정의
 */
interface RadioGroupItemExtraProps extends VariantProps<typeof radioGroupItemVariants> {
  /**
   * 라디오 아이템 색상 테마
   * - `primary`: 기본 테마색상 적용
   * - `info`: 파란색 계열 테마색상 적용
   * @default 'primary'
   */
  color?: 'primary' | 'info';
  /** 아이템 텍스트 또는 콘텐츠 */
  children?: React.ReactNode;
  /** 에러 상태(유효하지 않음) 표시 여부 */
  error?: boolean;
  /** 에러 메시지 내용 */
  errorMsg?: React.ReactNode;
  /**
   * 에러 메시지 표시 위치
   * @default 'bl'
   */
  errorPs?: RadioErrorMsgPosition;
  /**
   * 에러 메시지 포탈 렌더링 여부
   * @default false
   */
  errorPortal?: boolean;
  /**
   * 개별 에러 메시지 노출 여부
   * @default true
   */
  showErrorMsg?: boolean;
  /**
   * `<label>` 요소에 적용할 추가 클래스명
   */
  labelClassName?: string;
}

/**
 * RadioGroupItem 컴포넌트는 RadioGroup 내부의 단일 선택 옵션 요소입니다.
 * 원형 스타일(default), 버튼 스타일(button), 칩 스타일(chipBox) 등의 다양한 변형을 지원합니다.
 */
const RadioGroupItem = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item> & RadioGroupItemExtraProps
>(
  (
    {
      className,
      labelClassName,
      variant,
      size,
      color,
      width,
      children,
      error = false,
      errorMsg,
      errorPs,
      errorPortal,
      showErrorMsg = true,
      ...props
    },
    ref
  ) => {
    const {
      error: groupWideError,
      rawError: rawGroupError,
      errorMsg: groupErrorMsg,
      errorPs: groupErrorPs,
      errorPortal: groupErrorPortal,
      errorValue,
      itemErrors,
      required: groupRequired,
      disabled: groupDisabled,
      selectedValue,
      allowDeselect,
      handleValueChange,
      variant: groupVariant,
      size: groupSize,
      color: groupColor,
      labelClassName: groupLabelClassName,
    } = React.useContext(RadioGroupContext);

    const resolvedVariant = variant ?? groupVariant ?? 'default';
    const resolvedSize = size ?? groupSize ?? 'lg';
    const resolvedColor = color ?? groupColor ?? 'primary';

    const isButton = resolvedVariant === 'button';
    const isNoCheckButton = resolvedVariant === 'noCheckButton';
    const isChipBox = resolvedVariant === 'chipBox';
    const isTab = resolvedVariant === 'tab' || resolvedVariant === 'folderTab';
    const isTabBadge = resolvedVariant === 'tabBadge';
    const generatedId = React.useId();
    const itemErrorId = React.useId();
    const radioId = props.id || generatedId;

    const mappedItemError = resolveRadioItemError(itemErrors?.[props.value]);
    const isTargetedByErrorValue = Boolean(
      rawGroupError && errorValue !== undefined && errorValue !== '' && errorValue === props.value
    );
    const hasItemSpecificError = Boolean(error) || Boolean(mappedItemError) || isTargetedByErrorValue;
    const isError = hasItemSpecificError || Boolean(groupWideError);
    const shouldShowItemErrorMsg = hasItemSpecificError && showErrorMsg;

    const resolvedItemErrorMsg =
      errorMsg !== undefined
        ? errorMsg
        : (mappedItemError?.message ?? (isTargetedByErrorValue ? groupErrorMsg : undefined) ?? '선택은 필수입니다.');
    const resolvedItemErrorPs = errorPs ?? mappedItemError?.position ?? groupErrorPs ?? 'bl';
    const resolvedItemErrorPortal = errorPortal ?? mappedItemError?.portal ?? groupErrorPortal;

    const isRequired = Boolean(props.required || groupRequired);
    const isDisabled = Boolean(props.disabled || groupDisabled);
    const indicatorSize = resolvedSize === 'sm' ? 'md' : resolvedSize === 'xl' ? 'lg' : resolvedSize;

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      props.onClick?.(e);
      if (e.defaultPrevented) return;

      if (allowDeselect && props.value === selectedValue && handleValueChange) {
        handleValueChange('');
      }
    };

    return (
      <div
        className={cn(
          'relative',
          !isTab && 'flex items-center gap-1',
          isTab && 'inline-flex items-end -mr-px',
          (width === 'full' || className?.includes('w-full')) && 'w-full flex-1'
        )}
      >
        <RadioGroupPrimitive.Item
          ref={ref}
          id={radioId}
          onClick={handleClick}
          className={cn(
            radioGroupItemVariants({ variant: resolvedVariant, size: resolvedSize, color: resolvedColor, width }),
            resolvedVariant === 'button' && resolvedSize === 'xl'
              ? 'relative whitespace-normal'
              : 'relative whitespace-nowrap',
            isError &&
              'bg-[var(--color-input-surface-error)]! border-[var(--color-input-border-error)]! border-[0.2rem]! focus-visible:outline-[var(--color-input-border-error)]!',
            isRequired && !isDisabled && 'data-[state=checked]:border-[var(--color-input-border-highlight)]',
            isButton && resolvedSize !== 'xl' && 'pl-[2.2rem]',
            className
          )}
          data-variant={resolvedVariant || undefined}
          data-required={isRequired}
          data-invalid={isError ? '' : undefined}
          aria-invalid={isError ? true : undefined}
          aria-describedby={shouldShowItemErrorMsg ? itemErrorId : props['aria-describedby']}
          {...props}
          {...(isChipBox || isTab || isTabBadge || resolvedVariant === 'none' ? {} : { size: undefined })}
        >
          {isButton ? (
            <div
              className={cn(
                'border border-[var(--color-gray-15)]! rounded-full flex items-center justify-center bg-white focus:!outline-none tracking-[-0.05rem] shrink-0',
                cn(
                  'absolute left-[0.6rem]',
                  resolvedSize === 'sm'
                    ? 'top-[0.35rem] h-[1.2rem] w-[1.2rem]'
                    : resolvedSize === 'md'
                      ? 'top-[0.45rem] h-[1.4rem] w-[1.4rem]'
                      : resolvedSize === 'xl'
                        ? 'top-[1.2rem] left-[1.2rem] h-[2rem] w-[2rem]'
                        : 'top-[0.55rem] h-[1.4rem] w-[1.4rem]'
                )
              )}
            >
              <RadioGroupPrimitive.Indicator className="flex items-center justify-center whitespace-nowrap focus:!outline-none">
                <div
                  className={cn(
                    radioIndicatorVariants({ size: 'lg', color: resolvedColor, disabled: isDisabled }),
                    resolvedSize === 'sm' ? 'h-[0.7rem] w-[0.7rem]' : 'h-[0.8rem] w-[0.8rem]'
                  )}
                />
              </RadioGroupPrimitive.Indicator>
            </div>
          ) : !(isNoCheckButton || isChipBox || isTab || isTabBadge) ? (
            <RadioGroupPrimitive.Indicator className="flex items-center justify-center whitespace-nowrap">
              <div
                className={cn(
                  radioIndicatorVariants({ size: indicatorSize, color: resolvedColor, disabled: isDisabled }),
                  resolvedSize === 'lg' && 'h-[1rem] w-[1rem]',
                  resolvedSize === 'md' && 'h-[0.6rem] w-[0.6rem]'
                )}
              />
            </RadioGroupPrimitive.Indicator>
          ) : null}
          {children && (isButton || isNoCheckButton || isChipBox || isTab || isTabBadge) && children}
        </RadioGroupPrimitive.Item>

        {children && !isButton && !isNoCheckButton && !isChipBox && !isTab && !isTabBadge && (
          <label
            htmlFor={radioId}
            className={cn(
              'text-[1.3rem] font-normal cursor-pointer select-none tracking-[-0.05rem] peer-focus-visible:underline peer-focus-visible:underline-offset-3',
              isError && 'text-[var(--color-text-danger)]',
              groupLabelClassName,
              labelClassName
            )}
          >
            {children}
          </label>
        )}
        {shouldShowItemErrorMsg && (
          <ErrorMsg
            aria-live="polite"
            show={true}
            position={resolvedItemErrorPs}
            portal={resolvedItemErrorPortal}
            id={itemErrorId}
          >
            {resolvedItemErrorMsg}
          </ErrorMsg>
        )}
      </div>
    );
  }
);
RadioGroupItem.displayName = RadioGroupPrimitive.Item.displayName;

export { RadioGroup, RadioGroupItem };
