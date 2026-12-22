/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

/**
 * ConfirmDialog Component
 *
 * @description
 * 사용자 확인이 필요한 작업 전에 표시하는 모달 다이얼로그 컴포넌트
 * 삭제, 저장 등 중요한 액션 전 사용자의 명시적 동의를 받을 때 사용
 *
 * @features
 * - 2가지 톤(tone) 옵션: danger(위험), info(일반)
 * - Alert 모드: 취소 버튼 없이 확인만 가능
 * - Confirm 모드: 확인/취소 버튼 제공
 * - 비동기 작업 지원: onConfirm에서 Promise 반환 가능
 * - DialogRenderer와 연동하여 선언적 API 제공
 *
 * @example
 * // 기본 사용 (Confirm 모드)
 * <ConfirmDialog
 *   title="삭제 확인"
 *   description="정말 삭제하시겠습니까?"
 *   confirmLabel="삭제"
 *   cancelLabel="취소"
 *   tone="danger"
 *   onConfirm={() => console.log('삭제됨')}
 * />
 *
 * // Alert 모드 (취소 버튼 없음)
 * <ConfirmDialog
 *   alertMode
 *   title="알림"
 *   description="저장되었습니다."
 *   confirmLabel="확인"
 * />
 *
 * // DialogRenderer를 통한 명령형 API
 * const result = await confirm({
 *   title: '삭제 확인',
 *   description: '정말 삭제하시겠습니까?',
 *   tone: 'danger'
 * });
 *
 * @version 1.0.0
 * @since 2026-03-05
 * @lastModified 2026-03-05
 */

import * as React from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@uiux/AlertDialog';

/**
 * Dialog 톤 타입 (실제 시각적 상태)
 *
 * @description
 * - danger: 적색 파괴적 버튼 (삭제 등 위험 작업)
 * - info: 기본 파란색 버튼 (일반 확인)
 */
export type DialogTone = 'danger' | 'info';

type ConfirmDialogProps = {
  /**
   * 다이얼로그의 열림 상태 (Controlled)
   */
  open?: boolean;
  /**
   * 다이얼로그의 초기 열림 상태 (Uncontrolled)
   * @default true
   */
  defaultOpen?: boolean;
  /**
   * 다이얼로그 열림 상태가 바뀔 때 호출되는 콜백 함수
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * 다이얼로그 상단 제목
   * @default '알림'
   */
  title?: string;
  /**
   * 다이얼로그 본문 메시지 (문자열 또는 리액트 노드)
   */
  description?: string | React.ReactNode;
  /**
   * 확인 버튼 라벨 텍스트
   * @default '확인'
   */
  confirmLabel?: string;
  /**
   * 취소 버튼 라벨 텍스트 (빈 값일 경우 취소 버튼을 숨김)
   * @default ''
   */
  cancelLabel?: string;
  /**
   * 다이얼로그의 시각적 톤/테마
   * - danger: 삭제 등 경고성 작업 (적색 테마 적용)
   * - info: 일반적인 확인/안내 (청색 테마 적용)
   * @default 'info'
   */
  tone?: DialogTone;
  /**
   * 확인 버튼을 눌렀을 때 실행되는 함수.
   * Promise를 반환할 수 있어 로딩 상태(비동기 처리)를 지원합니다.
   */
  onConfirm?: () => void | Promise<void>;
  /**
   * 취소 버튼을 눌렀을 때 실행되는 콜백 함수
   */
  onCancel?: () => void;
  /**
   * 다이얼로그를 트리거(열기)하는 리액트 노드 요소
   */
  trigger?: React.ReactNode;
  /**
   * 얼럿 모드 여부. true일 경우 취소 버튼을 원천적으로 비활성화/숨김 처리
   * @default false
   */
  alertMode?: boolean;
  /**
   * ESC 키 입력으로 다이얼로그를 닫을 수 있는지 여부
   * - true: ESC 키를 누르면 다이얼로그가 닫힘
   * - false: ESC 키로 닫히지 않음
   * @default true
   */
  closeOnEscape?: boolean;
  /**
   * Promise 기반 호출을 지원하기 위한 resolve 함수 (DialogRenderer 연동용)
   */
  resolve?: (result?: unknown) => void;
};

export function ConfirmDialog({
  open,
  defaultOpen,
  onOpenChange,
  title = '알림',
  description,
  confirmLabel = '확인',
  cancelLabel = '',
  tone = 'info',
  onConfirm,
  onCancel,
  trigger,
  alertMode = false,
  closeOnEscape = true,
  resolve,
}: ConfirmDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const confirmButtonRef = React.useRef<HTMLButtonElement>(null);
  const cancelButtonRef = React.useRef<HTMLButtonElement>(null);
  const lastFocusedButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const isSelectingDescriptionRef = React.useRef(false);

  const restoreButtonFocus = React.useCallback(() => {
    const candidates = [lastFocusedButtonRef.current, confirmButtonRef.current, cancelButtonRef.current];
    const target = candidates.find((btn): btn is HTMLButtonElement => !!btn && btn.isConnected && !btn.disabled);
    target?.focus();
  }, []);

  const handleOpenAutoFocus = (e: Event) => {
    e.preventDefault();
    if (confirmButtonRef.current) {
      lastFocusedButtonRef.current = confirmButtonRef.current;
      confirmButtonRef.current.focus();
    } else if (cancelButtonRef.current) {
      lastFocusedButtonRef.current = cancelButtonRef.current;
      cancelButtonRef.current.focus();
    }
  };

  const initialDefaultOpen = defaultOpen !== undefined ? defaultOpen : trigger !== undefined ? false : true;

  const dialogProps = {
    ...(open !== undefined ? { open } : {}),
    defaultOpen: initialDefaultOpen,
    ...(onOpenChange ? { onOpenChange } : {}),
  };

  // alertMode인 경우 취소 버튼 숨김
  const showConfirm = !!confirmLabel.length;
  const showCancel = !alertMode && !!cancelLabel.length;

  // 다이얼로그 닫기 함수
  const closeDialog = () => {
    onOpenChange?.(false);
  };

  // 확인 버튼 핸들러
  const handleConfirm = async () => {
    setIsLoading(true);
    try {
      // onConfirm이 있으면 실행
      if (onConfirm) {
        await onConfirm();
      }
    } finally {
      setIsLoading(false);
      // alertMode: void, confirm mode: true
      resolve?.(alertMode ? undefined : true);
      closeDialog();
    }
  };

  // 취소 버튼 핸들러
  const handleCancel = () => {
    onCancel?.();
    resolve?.(false); // confirm mode에서 취소는 false
    closeDialog();
  };

  // ESC 키 입력 핸들러
  // - 버튼이 1개일 때(기본 alert 등): ESC와 Enter 모두 해당 버튼 클릭과 동일하게 동작
  // - 버튼이 2개일 때(confirm): ESC는 취소 동작과 동일하게 처리
  const handleEscapeKeyDown = (e: KeyboardEvent) => {
    if (!closeOnEscape || isLoading) {
      e.preventDefault();
      return;
    }

    // 확인 버튼만 1개 있는 경우: Enter(확인 버튼 클릭)와 동일하게 동작
    if (showConfirm && !showCancel) {
      e.preventDefault();
      if (confirmButtonRef.current) {
        confirmButtonRef.current.click();
      } else {
        void handleConfirm();
      }
      return;
    }

    // 취소 버튼만 1개 있는 경우: Enter(취소 버튼 클릭)와 동일하게 동작
    if (!showConfirm && showCancel) {
      e.preventDefault();
      if (cancelButtonRef.current) {
        cancelButtonRef.current.click();
      } else {
        handleCancel();
      }
      return;
    }

    // 버튼이 2개(확인/취소)인 경우: confirm 취소 동작과 동일
    if (showConfirm && showCancel) {
      onCancel?.();
      resolve?.(false);
      return;
    }

    // 버튼이 없는 경우: 단순 닫기
    resolve?.(alertMode ? undefined : false);
  };

  // 다이얼로그 빈 영역(헤더/여백 등) 클릭 시 버튼 포커스가 빠지지 않도록 방지
  const handleContentMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // 본문 영역 클릭 시 텍스트 드래그 선택을 방해하지 않되, 단순 클릭이면 mouseup 시 포커스 복원
    if (
      target.closest('[data-slot="alert-dialog-description"]') &&
      !target.closest('button, a, input, select, textarea, [contenteditable="true"]')
    ) {
      isSelectingDescriptionRef.current = true;
      window.addEventListener(
        'mouseup',
        () => {
          isSelectingDescriptionRef.current = false;
          const selection = window.getSelection();
          if (!selection || selection.isCollapsed || !selection.toString()) {
            restoreButtonFocus();
          }
        },
        { once: true }
      );
      return;
    }

    // 버튼이나 인터랙티브 요소 클릭은 기본 동작 유지
    if (target.closest('button, a, input, select, textarea, [contenteditable="true"]')) {
      return;
    }

    e.preventDefault();
  };

  // 취소/확인 버튼에서 포커스가 비-인터랙티브 영역으로 이탈했을 때 자동 복원
  const handleButtonBlur = (e: React.FocusEvent<HTMLButtonElement>) => {
    const currentContent = e.currentTarget.closest('[data-slot="alert-dialog-content"]');
    const nextTarget = e.relatedTarget as HTMLElement | null;

    // 취소 <-> 확인 버튼 간 이동은 정상 허용
    if (nextTarget === confirmButtonRef.current || nextTarget === cancelButtonRef.current) {
      return;
    }

    // 본문 내부 인터랙티브 요소나 다른 중첩 다이얼로그로 이동한 경우는 허용
    if (nextTarget) {
      const nextDialog = nextTarget.closest('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]');
      if (nextDialog && nextDialog !== currentContent) {
        return;
      }
      if (
        currentContent?.contains(nextTarget) &&
        nextTarget.closest('button, a, input, select, textarea, [contenteditable="true"]')
      ) {
        return;
      }
    }

    window.requestAnimationFrame(() => {
      if (!currentContent?.isConnected || !document.hasFocus() || isSelectingDescriptionRef.current) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl === confirmButtonRef.current || activeEl === cancelButtonRef.current) return;

      // 다른 중첩 다이얼로그가 활성화된 경우 포커스를 빼앗지 않음
      const activeDialog = activeEl?.closest('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]');
      if (activeDialog && activeDialog !== currentContent) return;

      // 텍스트 드래그 선택 중이면 방해하지 않음
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString()) return;

      restoreButtonFocus();
    });
  };

  return (
    <AlertDialog {...dialogProps}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent
        onOpenAutoFocus={handleOpenAutoFocus}
        onEscapeKeyDown={handleEscapeKeyDown}
        onMouseDown={handleContentMouseDown}
      >
        <AlertDialogHeader>
          {title && <AlertDialogTitle>{title}</AlertDialogTitle>}
          {description ? (
            typeof description === 'string' ? (
              <AlertDialogDescription
                className="whitespace-pre-wrap break-words"
                dangerouslySetInnerHTML={{ __html: description }}
              />
            ) : (
              <AlertDialogDescription className="whitespace-pre-wrap break-words">{description}</AlertDialogDescription>
            )
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          {showCancel && (
            <AlertDialogCancel
              ref={cancelButtonRef}
              onFocus={() => {
                lastFocusedButtonRef.current = cancelButtonRef.current;
              }}
              onBlur={handleButtonBlur}
              onClick={handleCancel}
            >
              {cancelLabel}
            </AlertDialogCancel>
          )}
          {showConfirm && (
            <AlertDialogAction
              ref={confirmButtonRef}
              disabled={isLoading}
              className={
                tone === 'danger'
                  ? 'border-(--color-danger-50) bg-(--color-gray-0) text-(--color-danger-50) hover:bg-(--color-danger-5) hover:border-dashed hover:border-(--color-danger-50)'
                  : undefined
              }
              onFocus={() => {
                lastFocusedButtonRef.current = confirmButtonRef.current;
              }}
              onBlur={handleButtonBlur}
              onClick={handleConfirm}
            >
              {isLoading ? 'Processing...' : confirmLabel}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default ConfirmDialog;
