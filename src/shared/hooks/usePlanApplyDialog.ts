/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
import { useEffect, useMemo, useState } from 'react';

export type PlanApplyStep = 'confirm' | 'progress';
export type PlanApplyItemKey = 'notice' | 'reduction';
export type PlanApplyStepStatus = 'idle' | 'processing' | 'error' | 'success';

export interface PlanApplyItemConfig {
  /** 항목 고유 키 */
  key: PlanApplyItemKey;
  /** 항목 명칭 */
  title: string;
  /** 1단계 확인 안내 설명 문구 */
  description: string;
  /** 1단계 항목별 추가 경고 안내 문구 */
  warningNotice?: string;
  /** 2단계 오류 상태 배지 텍스트 */
  errorBadgeText: string;
}

export interface ResolvedPlanApplyItem extends PlanApplyItemConfig {
  /** 2단계 실시간 진행 상태 */
  status: PlanApplyStepStatus;
}

export const PLAN_APPLY_ITEM_CONFIG: Record<PlanApplyItemKey, PlanApplyItemConfig> = {
  notice: {
    key: 'notice',
    title: '알릴사항',
    description: '보험금 지급을 기준으로 일부 항목을 자동으로 반영합니다.',
    warningNotice:
      '조회정보를 기준으로 추정입력되며 (예: 완치여부) 실제 사실관계와 다를 수 있으므로 반드시 고객에게 확인바랍니다.',
    errorBadgeText: '확인 필요',
  },
  reduction: {
    key: 'reduction',
    title: '담보감액',
    description: '심사결과 가입불가한 담보를 조정하며, 동시가입조건의 담보도 함께 조정합니다.',
    errorBadgeText: '처리 불가',
  },
};

export interface UsePlanApplyDialogParams {
  /** 다이얼로그 열림 여부 */
  open: boolean;
  /** 다이얼로그 열림 상태 변경 콜백 */
  onOpenChange: (open: boolean) => void;
  /** 알릴사항 진행 상태 (전달 시 안내/진행 항목에 자동 포함) */
  noticeStatus?: PlanApplyStepStatus;
  /** 담보감액 진행 상태 (전달 시 안내/진행 항목에 자동 포함) */
  reductionStatus?: PlanApplyStepStatus;
  /** 1단계 [진행] 클릭 시 호출되는 콜백 */
  onStart?: () => void;
  /** 알릴사항 오류 시 [화면이동] 클릭 콜백 */
  onNoticeNavigate?: () => void;
  /** 담보감액 오류 시 [화면이동] 클릭 콜백 */
  onReductionNavigate?: () => void;
  /** 오류 발생 시 [화면이동] 공통 클릭 콜백 (개별 콜백 미지정 시 fallback) */
  onNavigate?: (target: PlanApplyItemKey) => void;
  /** 반영 완료 시 [확인] 클릭 시 호출되는 콜백 */
  onConfirm?: () => void;
  /** [닫기] 클릭 시 호출되는 콜백 */
  onClose?: () => void;
  /** 초기 단계 ('confirm': 확인 안내, 'progress': 진행상태 안내) */
  initialStep?: PlanApplyStep;
}

export interface UsePlanApplyDialogReturn {
  /** 현재 다이얼로그 단계 */
  currentStep: PlanApplyStep;
  /** 전달된 prop 기준으로 구성된 반영 대상 항목 목록 */
  items: ResolvedPlanApplyItem[];
  /** 반영 대상 항목이 1개 이상 존재하는지 여부 */
  hasItems: boolean;
  /** 현재 API 반영 진행 중 여부 (진행 중에는 닫기 방지) */
  isProcessing: boolean;
  /** 오류 발생 여부 */
  hasError: boolean;
  /** 모든 항목 반영 완료 여부 */
  isAllSuccess: boolean;
  /** 현재 진행 중(또는 대기 중)인 항목 */
  activeProcessingItem: ResolvedPlanApplyItem | undefined;
  /** 오류가 발생한 항목 */
  errorItem: ResolvedPlanApplyItem | undefined;
  /** 다이얼로그 열림 상태 변경 핸들러 (진행 중 닫힘 방지 포함) */
  handleOpenChange: (nextOpen: boolean) => void;
  /** 1단계 [진행] 버튼 핸들러 */
  handleStart: () => void;
  /** 2단계 [화면이동] 버튼 핸들러 */
  handleNavigate: () => void;
  /** 2단계 [확인] 버튼 핸들러 */
  handleConfirm: () => void;
  /** [닫기] 버튼 핸들러 */
  handleClose: () => void;
}

/**
 * 설계반영 다이얼로그의 단계 전환, 항목 구성, 진행 상태 계산을 담당하는 커스텀 훅
 */
export function usePlanApplyDialog({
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
}: UsePlanApplyDialogParams): UsePlanApplyDialogReturn {
  const [currentStep, setCurrentStep] = useState<PlanApplyStep>(initialStep ?? 'confirm');

  // 외부 initialStep 변경 시 동기화
  useEffect(() => {
    if (initialStep) {
      setCurrentStep(initialStep);
    }
  }, [initialStep]);

  // 다이얼로그가 닫히면 초기 단계로 리셋
  useEffect(() => {
    if (!open) {
      setCurrentStep(initialStep ?? 'confirm');
    }
  }, [open, initialStep]);

  // noticeStatus / reductionStatus 전달 여부에 따라 고정 텍스트 기반 항목 목록 자동 구성
  const items = useMemo<ResolvedPlanApplyItem[]>(() => {
    const resolved: ResolvedPlanApplyItem[] = [];

    if (noticeStatus !== undefined) {
      resolved.push({
        ...PLAN_APPLY_ITEM_CONFIG.notice,
        status: noticeStatus,
      });
    }

    if (reductionStatus !== undefined) {
      resolved.push({
        ...PLAN_APPLY_ITEM_CONFIG.reduction,
        status: reductionStatus,
      });
    }

    return resolved;
  }, [noticeStatus, reductionStatus]);

  const hasItems = items.length > 0;
  const hasError = useMemo(() => items.some((item) => item.status === 'error'), [items]);
  const isAllSuccess = useMemo(() => items.length > 0 && items.every((item) => item.status === 'success'), [items]);
  const isProcessing = useMemo(
    () =>
      currentStep === 'progress' && !hasError && !isAllSuccess && items.some((item) => item.status === 'processing'),
    [currentStep, hasError, isAllSuccess, items]
  );
  const activeProcessingItem = useMemo(
    () => items.find((item) => item.status === 'processing') ?? items.find((item) => item.status === 'idle'),
    [items]
  );
  const errorItem = useMemo(() => items.find((item) => item.status === 'error'), [items]);

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen && isProcessing) {
      return;
    }
    onOpenChange(nextOpen);
  };

  const handleStart = (): void => {
    if (!hasItems) {
      return;
    }
    setCurrentStep('progress');
    onStart?.();
  };

  const handleNavigate = (): void => {
    if (!errorItem) {
      return;
    }

    if (errorItem.key === 'notice' && onNoticeNavigate) {
      onNoticeNavigate();
      return;
    }

    if (errorItem.key === 'reduction' && onReductionNavigate) {
      onReductionNavigate();
      return;
    }

    onNavigate?.(errorItem.key);
  };

  const handleConfirm = (): void => {
    onConfirm?.();
  };

  const handleClose = (): void => {
    if (isProcessing) {
      return;
    }
    onClose?.();
    onOpenChange(false);
  };

  return {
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
  };
}
