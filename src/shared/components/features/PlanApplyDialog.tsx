/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import React from 'react';
import { Gcol, Grow, Typo } from '@atoms';
import {
  type PlanApplyItemKey,
  type PlanApplyStep,
  type PlanApplyStepStatus,
  usePlanApplyDialog,
} from '@hooks/usePlanApplyDialog';
import { CircleCheckIcon, InfoBoxWarningIcon, SpinnerBIcon, TimeRecordIcon } from '@icons';
import { Button } from '@uiux/Button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogFooterArea,
  DialogHeader,
  DialogSection,
  DialogTitle,
} from '@uiux/Dialog';

export type { PlanApplyItemKey, PlanApplyStep, PlanApplyStepStatus };

export interface PlanApplyActionContext {
  /** 현재 다이얼로그 단계 ('confirm' | 'progress') */
  step: PlanApplyStep;
  /** 오류가 발생한 항목 키 ('notice' | 'reduction' | undefined) */
  errorTarget?: PlanApplyItemKey;
  /** 오류 발생 여부 */
  hasError: boolean;
  /** 모든 항목 반영 완료 여부 */
  isAllSuccess: boolean;
  /** 반영 진행 중 여부 */
  isProcessing: boolean;
}

export interface PlanApplyDialogProps {
  /** 다이얼로그 열림 여부 */
  open: boolean;
  /** 다이얼로그 열림 상태 변경 콜백 */
  onOpenChange: (open: boolean) => void;
  /** 알릴사항 진행 상태 (값이 전달되면 안내/진행 화면에 알릴사항 항목 자동 표시) */
  noticeStatus?: PlanApplyStepStatus;
  /** 담보감액 진행 상태 (값이 전달되면 안내/진행 화면에 담보감액 항목 자동 표시) */
  reductionStatus?: PlanApplyStepStatus;
  /** 1단계 [진행] 클릭 시 호출되는 콜백 (실시간 처리 시작 시점) */
  onStart?: () => void;
  /** 알릴사항 오류 시 [화면이동] 클릭 콜백 */
  onNoticeNavigate?: () => void;
  /** 담보감액 오류 시 [화면이동] 클릭 콜백 */
  onReductionNavigate?: () => void;
  /** 오류 발생 시 [화면이동] 공통 클릭 콜백 (개별 콜백 미지정 시 fallback) */
  onNavigate?: (target: PlanApplyItemKey) => void;
  /** 알릴사항 오류 시 화면이동 버튼 텍스트 (기본값: '화면이동') */
  noticeNavigateLabel?: string;
  /** 담보감액 오류 시 화면이동 버튼 텍스트 (기본값: '화면이동') */
  reductionNavigateLabel?: string;
  /** 반영 완료 시 [확인] 클릭 시 호출되는 콜백 */
  onConfirm?: () => void;
  /** 반영 완료 시 확인 버튼 텍스트 (기본값: '확인') */
  confirmLabel?: string;
  /** [닫기] 클릭 시 호출되는 콜백 */
  onClose?: () => void;
  /** 오류 발생 시 기본 안내 문구 하단에 추가로 표시할 상세 사유 (선택) */
  errorMessage?: string;
  /** 하단 주요 액션 버튼([진행]/[화면이동]/[확인])을 외부에서 직접 렌더링할 때 사용 (선택) */
  renderAction?: (context: PlanApplyActionContext) => React.ReactNode;
  /** 초기 단계 ('confirm': 확인 안내, 'progress': 진행상태 안내) */
  initialStep?: PlanApplyStep;
}

const STATUS_CARD_STYLES: Record<PlanApplyStepStatus, string> = {
  idle: 'bg-[var(--color-gray-10)] border-[var(--color-gray-20)] text-[var(--color-gray-50)]',
  processing: 'bg-[var(--color-information-5)] border-[var(--color-information-50)] text-[var(--color-information-50)]',
  error: 'bg-[var(--color-danger-10)] border-[var(--color-danger-50)] text-[var(--color-danger-50)]',
  success: 'bg-[var(--color-success-10)] border-[var(--color-success-60)] text-[var(--color-success-60)]',
};

const STATUS_TEXT_STYLES: Record<PlanApplyStepStatus, string> = {
  idle: 'text-gray-400',
  processing: 'text-blue-600',
  error: 'text-red-500',
  success: 'text-emerald-600',
};

const getStatusLabel = (status: PlanApplyStepStatus, errorBadgeText: string): string => {
  switch (status) {
    case 'idle':
      return '대기중';
    case 'processing':
      return '반영중';
    case 'error':
      return errorBadgeText;
    case 'success':
      return '완료';
  }
};

export function PlanApplyDialog({
  open,
  onOpenChange,
  noticeStatus,
  reductionStatus,
  onStart,
  onNoticeNavigate,
  onReductionNavigate,
  onNavigate,
  noticeNavigateLabel = '화면이동',
  reductionNavigateLabel = '화면이동',
  onConfirm,
  confirmLabel = '확인',
  onClose,
  errorMessage,
  renderAction,
  initialStep,
}: PlanApplyDialogProps): React.JSX.Element {
  const {
    currentStep,
    items,
    hasItems,
    isProcessing,
    hasError,
    isAllSuccess,
    activeProcessingItem,
    errorItem,
    handleOpenChange,
    handleStart,
    handleNavigate,
    handleConfirm,
    handleClose,
  } = usePlanApplyDialog({
    open,
    onOpenChange,
    noticeStatus,
    reductionStatus,
    onStart,
    onNoticeNavigate,
    onReductionNavigate,
    onNavigate,
    onConfirm,
    onClose,
    initialStep,
  });

  const navigateButtonLabel = errorItem?.key === 'reduction' ? reductionNavigateLabel : noticeNavigateLabel;

  const customAction = renderAction?.({
    step: currentStep,
    errorTarget: errorItem?.key,
    hasError,
    isAllSuccess,
    isProcessing,
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={!isProcessing}
        resizable={false}
        className="w-[37rem]"
        onEscapeKeyDown={(event) => {
          if (isProcessing) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            <Typo tag="strong" variant="heading-lg">
              {currentStep === 'confirm' ? '설계반영 확인 안내' : '설계반영 진행상태 안내'}
            </Typo>
          </DialogTitle>
        </DialogHeader>

        <DialogSection>
          <Gcol>
            {currentStep === 'confirm' ? (
              /* ================= 1단계: 설계반영 확인 안내 ================= */
              <Gcol gap={3} placement="ss">
                {items.map((item, idx) => (
                  <Gcol key={item.key} gap={2} placement="ss">
                    <Typo tag="h3" variant="body-md" weight="bold">
                      {items.length > 1 ? `${idx + 1}. ` : ''}
                      {item.title} 반영
                    </Typo>
                    <Typo tag="p" variant="body-sm" icon="dash" color="gray">
                      {item.description}
                    </Typo>
                    {item.warningNotice && (
                      <Gcol variant="box-warning" placement="ss" className="w-full">
                        <Typo tag="span" variant="body-sm" icon="warning">
                          {item.warningNotice}
                        </Typo>
                      </Gcol>
                    )}
                  </Gcol>
                ))}

                <Gcol variant="box-warning" placement="ss" className="w-full">
                  <Typo tag="strong" variant="body-sm" icon="warning" weight="bold" color="danger">
                    추가확인 또는 입력이 필요한 경우 해당 입력화면으로 이동합니다.
                  </Typo>
                </Gcol>

                <Gcol placement="cc">
                  <Typo tag="strong" variant="body-lg" weight="bold">
                    위 내용을 확인하였으며, 설계에 반영합니다.
                  </Typo>
                </Gcol>
              </Gcol>
            ) : (
              /* ================= 2단계: 설계반영 진행상태 안내 ================= */
              <Gcol gap={5} placement="cc">
                {/* 진행 상태 카드 영역 */}
                <Grow className="w-full" placement="cc" gap={0}>
                  {items.map((item, idx) => (
                    <React.Fragment key={item.key}>
                      {idx > 0 && (
                        <div className="w-[4rem] h-[2px] bg-[linear-gradient(to_right,#c4c4c4_4px,transparent_4px)] bg-[length:7px_2px] bg-repeat-x translate-y-[1rem]" />
                      )}

                      <Gcol placement="cc" gap={2} className="w-auto">
                        <Typo tag="b" variant="body-sm" weight="bold">
                          {item.title}
                        </Typo>

                        <Gcol
                          placement="cc"
                          className={`w-[11.8rem] p-3 rounded-[1rem] border gap-[0.2rem] transition-all ${STATUS_CARD_STYLES[item.status]}`}
                        >
                          {item.status === 'idle' && <TimeRecordIcon size={16} />}
                          {item.status === 'processing' && (
                            <SpinnerBIcon size={16} color="var(--color-information-50)" />
                          )}
                          {item.status === 'error' && <InfoBoxWarningIcon size={16} />}
                          {item.status === 'success' && <CircleCheckIcon size={16} />}

                          <Typo tag="span" variant="body-lg" className={STATUS_TEXT_STYLES[item.status]}>
                            {getStatusLabel(item.status, item.errorBadgeText)}
                          </Typo>
                        </Gcol>
                      </Gcol>
                    </React.Fragment>
                  ))}
                </Grow>

                {/* 하단 진행상태 안내 문구 */}
                <Gcol className="w-full" placement="cc" gap={2}>
                  {hasError && errorItem ? (
                    <>
                      {errorItem.key === 'reduction' ? (
                        <Gcol className="items-center gap-1">
                          <Typo tag="p" variant="body-lg">
                            {errorItem.title} 과정 중 처리불가사항이 발생하였습니다.
                          </Typo>
                          <Typo tag="p" variant="body-lg">
                            감액담보 확인 후 <b>&lsquo;직접 조정&rsquo;</b> 바랍니다.
                          </Typo>
                          <Typo
                            tag="p"
                            variant="body-lg"
                            className="[&>em]:text-[var(--color-danger-50)] [&>em]:not-italic!"
                          >
                            단, <em>필수가입담보 가입불가시, 인수불가합니다.</em>
                          </Typo>
                        </Gcol>
                      ) : (
                        <Gcol className="items-center gap-1">
                          <Typo tag="p" variant="body-lg">
                            {errorItem.title} 입력 과정 중 확인사항이 발생하였습니다.
                          </Typo>
                          <Typo tag="p" variant="body-lg" color="danger">
                            중단 후, 해당 입력화면으로 이동합니다.
                          </Typo>
                        </Gcol>
                      )}
                      {errorMessage && (
                        <Gcol variant="box-warning" placement="cc" className="w-full">
                          <Typo tag="p" variant="body-sm" color="danger">
                            {errorMessage}
                          </Typo>
                        </Gcol>
                      )}
                    </>
                  ) : isAllSuccess ? (
                    <Typo tag="p" variant="body-lg">
                      설계반영이 완료되었습니다.
                    </Typo>
                  ) : (
                    <Typo tag="p" variant="body-lg">
                      {activeProcessingItem
                        ? `${activeProcessingItem.title}을 반영하고 있습니다.`
                        : '반영을 진행하고 있습니다.'}
                    </Typo>
                  )}
                </Gcol>
              </Gcol>
            )}
          </Gcol>
        </DialogSection>

        <DialogFooter>
          <DialogFooterArea>
            <Grow className="gap-2" placement="ec">
              {renderAction ? (
                customAction
              ) : currentStep === 'confirm' ? (
                /* 1단계 버튼 */
                <Button variant="contained" size="xl" disabled={!hasItems} onClick={handleStart}>
                  진행
                </Button>
              ) : isAllSuccess ? (
                /* 2단계 완료 후 버튼 */
                <Button variant="contained" size="xl" onClick={handleConfirm}>
                  {confirmLabel}
                </Button>
              ) : (
                /* 2단계 진행/오류 시 [화면이동] 버튼 */
                <Button variant="contained" size="xl" disabled={!hasError} onClick={handleNavigate}>
                  {navigateButtonLabel}
                </Button>
              )}

              <DialogClose asChild>
                <Button variant="outlined" size="xl" color="gray-light" disabled={isProcessing} onClick={handleClose}>
                  닫기
                </Button>
              </DialogClose>
            </Grow>
          </DialogFooterArea>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
