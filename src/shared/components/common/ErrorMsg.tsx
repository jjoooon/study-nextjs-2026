/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import useMounted from '@/shared/hooks/useMounted';
import { cn } from '@/shared/lib/shadcn/utils';
import log from '@/shared/utils/logger';
import { Typo } from '@atoms';
import { useDialogPortalContainer } from '@uiux/DialogContainerContext';

/**
 * 에러 메시지 말풍선(anchor) 위치 토큰.
 *
 * 네이밍 규칙:
 * - t/b: 트리거 요소의 위(top) / 아래(bottom)
 * - l/c/r: 좌(left) / 중앙(center) / 우(right)
 *
 * 예)
 * - `tl`: 트리거 위-좌측
 * - `bc`: 트리거 아래-중앙
 */
type ErrorMsgPosition = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br';

/**
 * 기본(인라인) 모드 위치 토큰 -> Tailwind class 매핑.
 * 부모 relative 컨테이너 기준으로 배치되어 스크롤/이동 시 부모와 함께 자연스럽게 움직입니다.
 */
const positionStyles: Record<ErrorMsgPosition, string> = {
  tl: 'bottom-[calc(100%+0.6rem)] left-0',
  tc: 'bottom-[calc(100%+0.6rem)] left-1/2 -translate-x-1/2',
  tr: 'bottom-[calc(100%+0.6rem)] right-0',
  bl: 'top-[calc(100%+0.6rem)] left-0',
  bc: 'top-[calc(100%+0.6rem)] left-1/2 -translate-x-1/2',
  br: 'top-[calc(100%+0.6rem)] right-0',
};

/**
 * 위치 토큰 -> 말풍선 꼬리(after pseudo element) Tailwind class 매핑.
 */
const arrowStyles: Record<ErrorMsgPosition, string> = {
  tl: 'top-full left-[0.4rem] rotate-[45deg] translate-y-[-0.4rem]',
  tc: 'top-full left-1/2 -translate-x-1/2 rotate-[45deg] translate-y-[-0.4rem]',
  tr: 'top-full right-[0.4rem] rotate-[45deg] translate-y-[-0.4rem]',
  bl: 'bottom-full left-[0.4rem] rotate-[225deg] translate-y-[0.4rem]',
  bc: 'bottom-full left-1/2 -translate-x-1/2 rotate-[225deg] translate-y-[0.4rem] w-auto text-center',
  br: 'bottom-full right-[0.4rem] rotate-[225deg] translate-y-[0.4rem]',
};

/**
 * 포탈 모드용 위치 토큰 -> absolute 포지션 transform Tailwind class 매핑.
 */
const transformStyles: Record<ErrorMsgPosition, string> = {
  tl: 'translate-y-[-100%]',
  tc: 'translate-x-[-50%] translate-y-[-100%]',
  tr: 'translate-x-[-100%] translate-y-[-100%]',
  bl: '',
  bc: 'translate-x-[-50%]',
  br: 'translate-x-[-100%]',
};

/**
 * ErrorMsg props.
 *
 * 사용 시나리오:
 * - 폼 필드/버튼 등 트리거 요소에 `aria-describedby={id}` 연결
 * - 검증 실패 시 `show=true`로 에러 노출
 * - 외부 클릭/포커스 이탈 시 `onClose`로 닫힘 처리
 */
type ErrorMsgProps = React.HTMLAttributes<HTMLSpanElement> & {
  /** 접근성 연결 id (`aria-describedby`와 동일값 권장) */
  id?: string;
  children: React.ReactNode;
  /** 표시 여부 */
  show?: boolean;
  /** 말풍선 위치 */
  position?: ErrorMsgPosition;
  /**
   * 화면 및 부모 컨테이너 좌/우 여백 중 넓은 쪽을 기준으로 방향(좌/우)을 자동 조정할지 여부 (기본값: true)
   */
  autoPosition?: boolean;
  /** 닫힘 이벤트 핸들러 */
  onClose?: () => void;
  /** 외부 클릭/터치 시 자동 닫기 여부 */
  closeOnOutsideClick?: boolean;
  /**
   * 포탈(Portal) 렌더링 여부.
   * - 모달 내부(`role="dialog"`)에 위치한 경우: 자동으로 `role="dialog"` 직속 컨테이너로 포탈되어 모달 내부의 overflow(hidden/auto)에 잘리지 않고 온전하게 노출됩니다.
   * - 일반 페이지(모달 외부)인 경우:
   *   - `false`(기본값): 해당 입력 필드 영역에 absolute로 렌더링되어 스크롤 시 자연스럽게 함께 이동합니다.
   *   - `true`: overflow: hidden이나 z-index 간섭을 피하기 위해 document.body로 포탈 렌더링합니다.
   */
  usePortal?: boolean;
  /** usePortal의 축약형 prop (호환성) */
  portal?: boolean;
  /** 포탈을 마운트할 특정 DOM 컨테이너 (미지정 시 자동 감지) */
  portalContainer?: HTMLElement | null;
};

/**
 * 트리거 요소를 감싸고 있는 상위 부모 중 overflow: auto | hidden | scroll 컨테이너들의
 * 교집합 가시 영역과 브라우저 창 경계를 기준으로 좌/우 여백을 계산하여 최적의 위치 토큰을 결정합니다.
 */
function getTargetPlacement(targetElement: HTMLElement, currentPosition: ErrorMsgPosition) {
  const rect = targetElement.getBoundingClientRect();
  let minLeft = 0;
  let maxRight = typeof window !== 'undefined' ? window.innerWidth : 0;

  let parent = targetElement.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    const hasOverflow = /(auto|hidden|scroll)/.test(style.overflow + style.overflowX + style.overflowY);
    if (hasOverflow) {
      const parentRect = parent.getBoundingClientRect();
      minLeft = Math.max(minLeft, parentRect.left);
      maxRight = Math.min(maxRight, parentRect.right);
    }
    parent = parent.parentElement;
  }

  const leftSpace = Math.max(0, rect.left - minLeft);
  const rightSpace = Math.max(0, maxRight - rect.right);
  const hasMoreSpaceOnLeft = leftSpace > rightSpace;

  let resolvedPosition = currentPosition;
  if (hasMoreSpaceOnLeft) {
    // 화면/부모 우측에 위치: 오른쪽 공간이 부족하고 왼쪽 공간이 넓음 -> 우측 정렬(왼쪽으로 펼쳐짐)
    if (currentPosition === 'bl' || currentPosition === 'bc') resolvedPosition = 'br';
    else if (currentPosition === 'tl' || currentPosition === 'tc') resolvedPosition = 'tr';
  } else {
    // 화면/부모 좌측에 위치: 왼쪽 공간이 부족하고 오른쪽 공간이 넓음 -> 좌측 정렬(오른쪽으로 펼쳐짐)
    if (currentPosition === 'br' || currentPosition === 'bc') resolvedPosition = 'bl';
    else if (currentPosition === 'tr' || currentPosition === 'tc') resolvedPosition = 'tl';
  }

  return { resolvedPosition, hasMoreSpaceOnLeft };
}

const logger = log.getLogger('Pub');

type ErrorMsgGroupContextValue = {
  activeErrorId: string | null;
  register: (id: string, anchorEl: HTMLElement | null) => void;
  unregister: (id: string) => void;
};

const ErrorMsgGroupContext = createContext<ErrorMsgGroupContextValue | null>(null);

export type ErrorMsgGroupProps = {
  children: React.ReactNode;
};

/**
 * 전화번호·휴대폰번호·팩스번호 등 분할 입력 필드 그룹에서
 * 여러 필드에 에러가 동시에 발생하더라도 **그룹 내 첫 번째 오류에만 에러 툴팁을 표시**하도록 제어하는 래퍼.
 *
 * - 각 입력 필드의 빨간 에러 테두리(`error={true}`)는 그대로 유지됩니다.
 * - 첫 번째 오류가 해결되면 다음 남은 오류 필드로 에러 툴팁이 자동 이동합니다.
 */
export function ErrorMsgGroup({ children }: ErrorMsgGroupProps) {
  const itemsRef = useRef<Map<string, HTMLElement | null>>(new Map());
  const [activeErrorId, setActiveErrorId] = useState<string | null>(null);

  const recomputeActiveError = useCallback(() => {
    const entries = Array.from(itemsRef.current.entries());
    if (entries.length === 0) {
      setActiveErrorId((prev) => (prev === null ? prev : null));
      return;
    }

    entries.sort(([, elA], [, elB]) => {
      if (elA === elB) return 0;
      if (!elA || !elA.isConnected) return 1;
      if (!elB || !elB.isConnected) return -1;
      const pos = elA.compareDocumentPosition(elB);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });

    const nextActiveId = entries[0]?.[0] ?? null;
    setActiveErrorId((prev) => (prev === nextActiveId ? prev : nextActiveId));
  }, []);

  const register = useCallback(
    (id: string, anchorEl: HTMLElement | null) => {
      itemsRef.current.set(id, anchorEl);
      recomputeActiveError();
    },
    [recomputeActiveError]
  );

  const unregister = useCallback(
    (id: string) => {
      if (itemsRef.current.delete(id)) {
        recomputeActiveError();
      }
    },
    [recomputeActiveError]
  );

  const contextValue = useMemo<ErrorMsgGroupContextValue>(
    () => ({ activeErrorId, register, unregister }),
    [activeErrorId, register, unregister]
  );

  return <ErrorMsgGroupContext.Provider value={contextValue}>{children}</ErrorMsgGroupContext.Provider>;
}

export function ErrorMsg({
  id,
  children,
  show: showProp = true,
  position = 'tl',
  autoPosition = true,
  onClose,
  closeOnOutsideClick = true,
  usePortal = false,
  portal,
  portalContainer: portalContainerProp,
  className,
  style,
  ...props
}: ErrorMsgProps) {
  const contextDialogContainer = useDialogPortalContainer();
  const errorMsgGroup = useContext(ErrorMsgGroupContext);
  const instanceId = useId();

  /** 앵커(원래 배치 위치) DOM 참조 */
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  /** 말풍선 DOM 참조 (내부 클릭 판별용) */
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    if (!errorMsgGroup) return;

    if (showProp) {
      errorMsgGroup.register(instanceId, anchorRef.current);
    } else {
      errorMsgGroup.unregister(instanceId);
    }

    return () => {
      errorMsgGroup.unregister(instanceId);
    };
  }, [errorMsgGroup, instanceId, showProp]);

  const show = errorMsgGroup ? showProp && errorMsgGroup.activeErrorId === instanceId : showProp;

  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [resolvedPosition, setResolvedPosition] = useState<ErrorMsgPosition>(position);

  const calculateAutoPosition = useCallback(() => {
    if (!autoPosition || !anchorRef.current || typeof window === 'undefined') {
      return position;
    }
    const targetElement = anchorRef.current.parentElement || anchorRef.current;
    const { resolvedPosition: nextPos } = getTargetPlacement(targetElement, position);
    return nextPos;
  }, [autoPosition, position]);

  useMounted(() => {
    setMounted(true);
  });

  // autoPosition 적용: 인라인 및 포탈 모드 모두 실시간 반영
  useLayoutEffect(() => {
    if (!show) return;

    const handleUpdatePos = () => {
      const nextPos = calculateAutoPosition();
      setResolvedPosition(nextPos);
    };

    handleUpdatePos();

    if (autoPosition) {
      window.addEventListener('resize', handleUpdatePos);
      window.addEventListener('scroll', handleUpdatePos, true);
      return () => {
        window.removeEventListener('resize', handleUpdatePos);
        window.removeEventListener('scroll', handleUpdatePos, true);
      };
    }
  }, [show, autoPosition, calculateAutoPosition]);

  // 포탈 타겟 컨테이너 결정:
  // 1) 전달받은 portalContainerProp이 있는 경우 최우선 사용
  // 2) 모달 내부(Context 또는 DOM의 role="dialog")인 경우:
  //    모달 내부의 overflow: hidden / auto에 잘리지 않도록 role="dialog" 컨테이너로 자동 지정
  // 3) 모달 외부이면서 usePortal/portal=true인 경우: document.body로 지정
  // 4) 그 외(모달 외부 기본): null (인라인 배치)
  useLayoutEffect(() => {
    if (!mounted) return;

    let target: HTMLElement | null = null;

    if (portalContainerProp) {
      target = portalContainerProp;
    } else if (contextDialogContainer && contextDialogContainer.isConnected) {
      target = contextDialogContainer;
    } else if (anchorRef.current) {
      const dialogEl = anchorRef.current.closest('[role="dialog"]') as HTMLElement | null;
      if (dialogEl) {
        target = dialogEl;
      } else {
        const dialogSlotEl = anchorRef.current.closest(
          '[data-slot="dialog-content"], .dialog-content'
        ) as HTMLElement | null;
        if (dialogSlotEl) {
          target = dialogSlotEl;
        }
      }
    }

    if (!target && (portal ?? usePortal)) {
      target = typeof document !== 'undefined' ? document.body : null;
    }

    setPortalTarget(target);
  }, [mounted, portalContainerProp, contextDialogContainer, portal, usePortal]);

  /** 포탈 대상 기준 위치 계산 */
  const updatePosition = useCallback(() => {
    if (!anchorRef.current || !portalTarget) return;

    const targetElement = anchorRef.current.parentElement || anchorRef.current;
    const rect = targetElement.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const currentPos = autoPosition ? calculateAutoPosition() : position;
    if (currentPos !== resolvedPosition) {
      setResolvedPosition(currentPos);
    }

    const gap = 6; // 0.6rem = 6px

    if (portalTarget === document.body) {
      // document.body 기준 포탈 좌표 계산 (모달 외부 포탈 모드)
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const scrollLeft = window.scrollX || document.documentElement.scrollLeft;

      let top = 0;
      let left = 0;

      switch (currentPos) {
        case 'tl':
          top = rect.top + scrollTop - gap;
          left = rect.left + scrollLeft;
          break;
        case 'tc':
          top = rect.top + scrollTop - gap;
          left = rect.left + scrollLeft + rect.width / 2;
          break;
        case 'tr':
          top = rect.top + scrollTop - gap;
          left = rect.right + scrollLeft;
          break;
        case 'bl':
          top = rect.bottom + scrollTop + gap;
          left = rect.left + scrollLeft;
          break;
        case 'bc':
          top = rect.bottom + scrollTop + gap;
          left = rect.left + scrollLeft + rect.width / 2;
          break;
        case 'br':
          top = rect.bottom + scrollTop + gap;
          left = rect.right + scrollLeft;
          break;
      }

      setCoords({ top, left });
    } else {
      // role="dialog" 또는 특정 컨테이너 내부 기준 상대 좌표 계산
      // 모달 내부의 overflow에 잘리지 않으면서 모달 컨테이너의 움직임/스크롤에 맞춰 위치 동기화
      const containerRect = portalTarget.getBoundingClientRect();
      const baseTop = rect.top - containerRect.top + portalTarget.scrollTop;
      const baseLeft = rect.left - containerRect.left + portalTarget.scrollLeft;

      let top = 0;
      let left = 0;

      switch (currentPos) {
        case 'tl':
          top = baseTop - gap;
          left = baseLeft;
          break;
        case 'tc':
          top = baseTop - gap;
          left = baseLeft + rect.width / 2;
          break;
        case 'tr':
          top = baseTop - gap;
          left = baseLeft + rect.width;
          break;
        case 'bl':
          top = baseTop + rect.height + gap;
          left = baseLeft;
          break;
        case 'bc':
          top = baseTop + rect.height + gap;
          left = baseLeft + rect.width / 2;
          break;
        case 'br':
          top = baseTop + rect.height + gap;
          left = baseLeft + rect.width;
          break;
      }

      setCoords({ top, left });
    }
  }, [portalTarget, position, autoPosition, calculateAutoPosition, resolvedPosition]);

  useLayoutEffect(() => {
    if (!show || !portalTarget) return;

    updatePosition();

    window.addEventListener('resize', updatePosition);
    // 모달 내부 스크롤을 감지하기 위해 캡처링(true)으로 등록
    window.addEventListener('scroll', updatePosition, true);

    let resizeObserver: ResizeObserver | null = null;
    if (anchorRef.current) {
      const targetElement = anchorRef.current.parentElement || anchorRef.current;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          updatePosition();
        });
        resizeObserver.observe(targetElement);
      }
    }

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [show, portalTarget, updatePosition, children]);

  useEffect(() => {
    /** 표시 중이 아니거나 외부 클릭 닫기가 비활성화면 리스너 미등록 */
    if (!show || !closeOnOutsideClick) return;

    /**
     * 외부 포인터 입력으로 닫힘 처리.
     * 닫지 않는 예외 케이스:
     * 1) ErrorMsg 내부 또는 앵커 부모 요소 클릭
     * 2) `aria-describedby`로 연결된 트리거 요소 클릭
     * 3) 현재 포커스 요소가 해당 ErrorMsg와 연결된 경우
     */
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;

      // ErrorMsg 자체 또는 앵커 부모를 클릭한 경우
      if (containerRef.current?.contains(target) || anchorRef.current?.parentElement?.contains(target)) return;

      // aria-describedby로 연결된 요소를 클릭한 경우
      if (id && target instanceof Element) {
        const describedBy = target.getAttribute('aria-describedby');

        if (describedBy?.split(' ').includes(id)) return;

        // 포커스된 요소가 aria-describedby로 연결되어 있는지 확인
        const activeElement = document.activeElement;
        if (activeElement) {
          logger.log('handlePointerDown3', activeElement);

          const activeDescribedBy = activeElement.getAttribute('aria-describedby');
          if (activeDescribedBy?.split(' ').includes(id)) return;
        }
      }

      onClose?.();
    };

    /**
     * 포커스 이동 기반 닫힘 처리.
     * - 연결된 요소에서 포커스가 벗어나면 닫기
     * - 단, 포커스가 ErrorMsg 내부로 이동하면 유지
     */
    const handleFocusOut = (event: FocusEvent) => {
      const relatedTarget = event.relatedTarget as Element | null;

      // 연결된 요소에서 포커스가 빠진 경우
      if (event.target instanceof Element) {
        const describedBy = event.target.getAttribute('aria-describedby');
        if (id && describedBy?.split(' ').includes(id)) {
          // ErrorMsg 자체로 포커스가 이동하는 경우는 닫지 않음
          if (relatedTarget && containerRef.current?.contains(relatedTarget)) return;

          onClose?.();
        }
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('focusout', handleFocusOut, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('focusout', handleFocusOut, true);
    };
  }, [show, closeOnOutsideClick, onClose, id]);

  const formattedChildren =
    typeof children === 'string'
      ? children
          .replace(/\\n/g, '\n')
          .split('\n')
          .map((line, index) => (
            <Fragment key={index}>
              {index > 0 && <br />}
              {line}
            </Fragment>
          ))
      : children;

  // 1) 포탈 대상이 결정된 경우 (모달 내부이거나 usePortal=true인 경우)
  // - 모달 내부: role="dialog" 직속 자식으로 포탈되어 내부 테이블/폼의 overflow: hidden/auto에 잘리지 않음
  // - 모달 외부: document.body로 포탈되어 전체 overflow 간섭 해소
  if (portalTarget) {
    const tooltipPortal =
      mounted && show && coords
        ? createPortal(
            <span
              id={id}
              /** 디버깅/자동화 선택자용 식별 데이터 속성 */
              data-component="error-msg"
              ref={containerRef}
              style={{
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                ...style,
              }}
              className={cn(
                // 말풍선 본체 스타일 (Portal rendering via absolute positioning)
                'w-max max-w-[min(40rem,calc(100vw-2rem))] absolute z-[9999] shadow-md border border-[var(--color-input-border-error)] rounded-DEFAULT pointer-events-auto break-keep break-words',
                // 위치 및 transform 매핑
                transformStyles[resolvedPosition],
                className
              )}
              {...props}
            >
              <Typo
                variant={'body-sm'}
                tag={'span'}
                className="block relative text-[var(--color-text-danger)] bg-[var(--color-input-surface-error)] px-2 py-[0.2rem] rounded-DEFAULT z-1 break-keep"
              >
                {formattedChildren}
              </Typo>
              <span
                className={cn(
                  'w-2 h-2 absolute border border-[var(--color-input-border-error)] bg-[var(--color-input-surface-error)] z-0 rounded-1',
                  arrowStyles[resolvedPosition]
                )}
              />
            </span>,
            portalTarget
          )
        : null;

    return (
      <>
        <span ref={anchorRef} className="hidden" aria-hidden="true" />
        {tooltipPortal}
      </>
    );
  }

  // 2) 기본 모드 (모달 외부 일반 화면): 해당 영역(부모 relative 컨테이너) 내부의 absolute 위치에 렌더링
  // 스크롤 및 부모 이동 시 자바스크립트 재계산 없이도 부모와 함께 자연스럽게 이동
  if (!show) {
    return <span ref={anchorRef} className="hidden" aria-hidden="true" />;
  }

  return (
    <span
      id={id}
      /** 디버깅/자동화 선택자용 식별 데이터 속성 */
      data-component="error-msg"
      ref={containerRef}
      style={style}
      className={cn(
        // 말풍선 본체 스타일 (부모 relative 컨테이너 기준 absolute 배치)
        'w-max max-w-[min(40rem,calc(100vw-2rem))] block absolute z-20 shadow-md border border-[var(--color-input-border-error)] rounded-DEFAULT pointer-events-auto break-keep break-words',
        // 위치 토큰 적용
        positionStyles[resolvedPosition],
        className
      )}
      {...props}
    >
      <span ref={anchorRef} className="hidden" aria-hidden="true" />
      <Typo
        variant={'body-sm'}
        tag={'span'}
        className="block relative text-[var(--color-text-danger)] bg-[var(--color-input-surface-error)] px-2 py-[0.2rem] rounded-DEFAULT z-1 break-keep"
      >
        {formattedChildren}
      </Typo>
      <span
        className={cn(
          'w-2 h-2 absolute border border-[var(--color-input-border-error)] bg-[var(--color-input-surface-error)] z-0 rounded-1',
          arrowStyles[resolvedPosition]
        )}
      />
    </span>
  );
}
