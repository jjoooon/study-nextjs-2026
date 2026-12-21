/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useRef, useState } from 'react';
import LTPA020 from '@/app/pub/pages/LTPA020';
import { Gcol, Grow, Typo } from '@atoms';
import { WaitDefault } from '@features/WaitDefault';
import { useWaitQueue } from '@hooks/useWaitQueue';
import { LayoutDoc } from '@layout/BaseLayout';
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

const meta: Meta<typeof WaitDefault> = {
  title: 'Components/Features/WaitDefault',
  component: WaitDefault,
  parameters: {
    layout: 'fullscreen',
  },
  argTypes: {
    open: {
      control: 'boolean',
      description: '대기 화면 다이얼로그 열림 여부',
    },
    status: {
      control: 'select',
      options: ['waiting', 'ipBlocked', 'overloaded'],
      description: "화면 상태 유형 ('waiting': 대기중, 'ipBlocked': 아이피 접속불가, 'overloaded': 접속량 불가)",
    },
    percent: {
      control: { type: 'range', min: 0, max: 100, step: 1 },
      description: '진행률 (0 ~ 100)',
    },
    waitSum: {
      control: { type: 'number', min: 0, step: 1 },
      description: '대기자 수 (3자리 콤마 자동 변환)',
    },
    waitTime: {
      control: { type: 'number', min: 0, step: 1 },
      description: '예상 대기 시간 (초 단위, hh:mm:ss 자동 변환)',
    },
    onBack: {
      action: 'back clicked',
      description: '돌아가기 버튼 클릭 핸들러',
    },
    onOpenChange: {
      action: 'open changed',
      description: '다이얼로그 열림 상태 변경 콜백',
    },
  },
  args: {
    open: true,
    status: 'waiting',
    percent: 35,
    waitSum: 1234477,
    waitTime: 104500,
  },
};

export default meta;
type Story = StoryObj<typeof WaitDefault>;

export const Default: Story = {
  name: '대기중 (Default)',
  render: (args) => (
    <LayoutDoc>
      <LTPA020 />
      <WaitDefault {...args} />
    </LayoutDoc>
  ),
};

export const IpBlocked: Story = {
  name: '아이피 접속불가',
  args: {
    open: true,
    status: 'ipBlocked',
  },
  render: (args) => (
    <LayoutDoc>
      <LTPA020 />
      <WaitDefault {...args} />
    </LayoutDoc>
  ),
};

export const Overloaded: Story = {
  name: '접속량 불가',
  args: {
    open: true,
    status: 'overloaded',
  },
  render: (args) => (
    <LayoutDoc>
      <LTPA020 />
      <WaitDefault {...args} />
    </LayoutDoc>
  ),
};

const TOTAL_STEPS = 10;
const INITIAL_WAIT_SUM = 1234477;
const INITIAL_WAIT_TIME = 10;

/**
 * 일반 페이지에서 팝업 열기 클릭 → WaitDefault 대기 처리 → 완료 시 대상 팝업 자동 오픈 시뮬레이션
 * - `[돌아가기]` 클릭 시 대기가 취소되고 대상 팝업은 열리지 않습니다.
 */
export const PopupGateSimulation: Story = {
  name: '대기 완료 후 팝업 전환 시뮬레이션',
  render: () => {
    const [targetPopupOpen, setTargetPopupOpen] = useState<boolean>(false);
    const [statusMessage, setStatusMessage] = useState<string>(
      '버튼을 눌러 대기열 → 대상 팝업 전환 흐름을 확인하세요.'
    );
    const stepRef = useRef<number>(0);

    const waitQueue = useWaitQueue({
      intervalMs: 1000,
      initialState: {
        percent: 0,
        waitSum: INITIAL_WAIT_SUM,
        waitTime: INITIAL_WAIT_TIME,
      },
      fetcher: async (signal) => {
        if (signal.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        const currentStep = stepRef.current;
        stepRef.current += 1;

        const percent = Math.min(100, Math.round((currentStep / TOTAL_STEPS) * 100));
        const remainingRatio = Math.max(0, 1 - currentStep / TOTAL_STEPS);
        const waitSum = Math.round(INITIAL_WAIT_SUM * remainingRatio);
        const waitTime = Math.max(0, INITIAL_WAIT_TIME - currentStep);

        return {
          percent,
          waitSum,
          waitTime,
          completed: currentStep >= TOTAL_STEPS,
        };
      },
      onComplete: () => {
        setStatusMessage('대기가 완료되어 대상 팝업을 열었습니다.');
        setTargetPopupOpen(true);
      },
      onCancel: () => {
        setStatusMessage('사용자가 [돌아가기]를 눌러 대기를 취소했습니다.');
      },
    });

    const handleOpenHeavyPopup = () => {
      stepRef.current = 0;
      setTargetPopupOpen(false);
      setStatusMessage('대기열 처리 중입니다...');
      waitQueue.start();
    };

    return (
      <LayoutDoc>
        <LTPA020 />

        {/* 시뮬레이션 제어 플로팅 패널 (LTPA020 페이지 위) */}
        <Gcol
          placement="ss"
          gap={2}
          variant="box-line"
          className="fixed bottom-6 right-6 z-40 w-auto max-w-[36rem] p-4 shadow-lg"
        >
          <Typo tag="b" variant="heading-sm">
            대기열 → 대상 팝업 전환 데모
          </Typo>
          <Typo variant="body-sm">{statusMessage}</Typo>
          <Grow gap={2}>
            <Button variant="contained" size="lg" onClick={handleOpenHeavyPopup}>
              시간이 오래 걸리는 팝업 열기 (10초)
            </Button>
          </Grow>
        </Gcol>

        {/* 1단계: 대기열 화면 (대기 완료 또는 취소 시 자동 종료) */}
        <WaitDefault {...waitQueue.waitProps} />

        {/* 2단계: 대기 완료 후 노출되는 실제 대상 팝업 */}
        <Dialog open={targetPopupOpen} onOpenChange={setTargetPopupOpen}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle title="대상 팝업 화면" scrid="LTPZ000" />
            </DialogHeader>
            <DialogSection className="py-6">
              <Gcol placement="ss" gap={2}>
                <Typo tag="b" variant="heading-md">
                  대기열 처리가 완료되었습니다.
                </Typo>
                <Typo variant="body-md">WaitDefault가 닫히고 실제 업무 팝업이 정상적으로 표시되었습니다.</Typo>
              </Gcol>
            </DialogSection>
            <DialogFooter>
              <DialogFooterArea>
                <Grow />
                <Grow>
                  <DialogClose asChild>
                    <Button variant="contained" size="xl">
                      확인
                    </Button>
                  </DialogClose>
                </Grow>
              </DialogFooterArea>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </LayoutDoc>
    );
  },
};
