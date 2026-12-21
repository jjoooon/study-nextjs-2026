/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import { Gcol, Grid, Grow, Typo } from '@atoms';
import { Button } from '@uiux/Button';
import { Dialog, DialogContent, DialogSection } from '@uiux/Dialog';

/**
 * 대기 화면 상태 유형
 * - 'waiting': 대기중 (프로그레스 바, 대기자 수, 예상대기시간, 돌아가기 버튼 노출)
 * - 'ipBlocked': 아이피 접속불가
 * - 'overloaded': 접속량 불가
 */
export type WaitDefaultStatus = 'waiting' | 'ipBlocked' | 'overloaded';

export interface WaitDefaultProps {
  /**
   * 대기 화면 다이얼로그 열림 여부
   * @default true
   */
  open?: boolean;
  /**
   * 대기 화면 상태 유형
   * @default 'waiting'
   */
  status?: WaitDefaultStatus;
  /**
   * 다이얼로그 열림 상태 변경 콜백
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * 진행률 (0 ~ 100)
   * @default 0
   */
  percent?: number;
  /**
   * 대기자 수 (천 단위 콤마로 자동 변환)
   * @default 0
   */
  waitSum?: number;
  /**
   * 예상 대기 시간 (초 단위, hh:mm:ss 형식으로 자동 변환)
   * @default 0
   */
  waitTime?: number;
  /**
   * 돌아가기 버튼 클릭 핸들러
   */
  onBack?: () => void;
}

/**
 * 진행률 값을 0 ~ 100 범위의 정수로 보정합니다.
 */
const normalizePercent = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
};

/**
 * 대기자 수 숫자를 3자리 콤마 형식으로 변환합니다.
 */
const formatWaitSum = (value: number): string => {
  if (!Number.isFinite(value)) return '0';
  return Math.max(0, Math.floor(value)).toLocaleString('ko-KR');
};

/**
 * 초 단위 시간을 hh:mm:ss 형식으로 변환합니다.
 */
const formatSecondsToHms = (totalSeconds: number): string => {
  if (!Number.isFinite(totalSeconds)) return '00:00:00';
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  return [hours, minutes, seconds].map((unit) => String(unit).padStart(2, '0')).join(':');
};

const WAIT_STATUS_CONTENT: Record<WaitDefaultStatus, { title: string; description?: string }> = {
  waiting: {
    title: '현재 사용량이 많아 요청 대기 중입니다.',
    description: '잠시만 기다리시면 자동으로 실행됩니다.',
  },
  ipBlocked: {
    title: '현재 접속하신 아이피에서는 접속이 불가능합니다.',
  },
  overloaded: {
    title: '접속량이 많아 접속이 불가능합니다.',
    description: '잠시 후 다시 접속해주세요.',
  },
};

export function WaitDefault({
  open = true,
  status = 'waiting',
  onOpenChange,
  percent = 0,
  waitSum = 0,
  waitTime = 0,
  onBack,
}: WaitDefaultProps) {
  const isWaiting = status === 'waiting';
  const statusContent = WAIT_STATUS_CONTENT[status];
  const safePercent = normalizePercent(percent);
  const formattedWaitSum = formatWaitSum(waitSum);
  const formattedWaitTime = formatSecondsToHms(waitTime);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        resizable={false}
        size={'screen'}
        dim="transparent"
        className="bg-white/80 backdrop-blur-[0.6rem] grid-rows-1"
      >
        <DialogSection className="flex flex-col items-center justify-center h-full gap-[6rem]">
          <Gcol placement="cc" gap={1}>
            <img src="/images/wait.png" alt="" style={{ width: '9.6rem', marginBottom: '2rem' }} />

            <Typo tag="b" variant={'heading-lg'}>
              {statusContent.title}
            </Typo>
            {statusContent.description && <Typo>{statusContent.description}</Typo>}
          </Gcol>

          <Gcol placement="sc" gap={4} className="max-w-[49rem]">
            {isWaiting && (
              <>
                <div className="relative h-[0.8rem] w-full bg-[var(--color-gray-5)] rounded-[0.4rem] shadow-[0px_0.2rem_0.4rem_0px_rgba(0,0,0,0.10)]">
                  <b className="flex absolute right-[0] top-[-3rem] text-[var(--color-primary-50)] text-[1.6rem]">
                    {safePercent} %
                  </b>
                  <div
                    className="h-full rounded-[0.4rem] transition-[width] duration-300 ease-linear bg-linear-222 from-orange-500 to-amber-500"
                    style={{ width: `${safePercent}%` }}
                  ></div>
                </div>

                <Grid className="grid-cols-[1fr_1fr] w-full" gap={3}>
                  <Grow variant={'box-line'} placement="bwc" className="p-4">
                    <Typo tag="b" variant={'body-md'}>
                      대기자 수
                    </Typo>
                    <Typo tag="b" variant={'body-md'}>
                      <b className="text-[1.6rem] text-[var(--color-primary-50)]">{formattedWaitSum}</b>명
                    </Typo>
                  </Grow>
                  <Grow variant={'box-line'} placement="bwc" className="p-4">
                    <Typo tag="b" variant={'body-md'}>
                      예상대기시간
                    </Typo>
                    <b className="text-[1.6rem] text-[var(--color-primary-50)]">{formattedWaitTime}</b>
                  </Grow>
                </Grid>

                <Typo icon="ref" variant="body-sm">
                  재요청시 순번이 뒤로 밀려나게 되니 주의해주시길 바랍니다.
                </Typo>
              </>
            )}

            <Button color={'secondary'} size={'lg'} className="mt-[0.8rem]" onClick={onBack}>
              돌아가기
            </Button>
          </Gcol>
        </DialogSection>
      </DialogContent>
    </Dialog>
  );
}
