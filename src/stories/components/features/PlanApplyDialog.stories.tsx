/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';
import { PlanApplyDialog, type PlanApplyStepStatus } from '@features/PlanApplyDialog';
import { Button } from '@uiux/Button';

const USAGE_GUIDE_DOCS = `
### 개요
\`PlanApplyDialog\`는 **알릴사항(\`noticeStatus\`)** 과 **담보감액(\`reductionStatus\`)** 두 가지 상태 prop만으로
1단계 **설계반영 확인 안내**와 2단계 **설계반영 진행상태 안내**를 자동으로 구성하는 다이얼로그 컴포넌트입니다.

- **텍스트 내부 고정**: 안내 설명, 주의 박스, 진행/오류 문구가 모두 컴포넌트 내부에 준비되어 있어 별도 문구를 넘길 필요가 없습니다.
- **전달 여부로 항목 구성**: \`noticeStatus\` / \`reductionStatus\`에 값이 전달된 항목만 안내 페이지와 진행 페이지에 표시됩니다. (\`undefined\`면 제외)
- **실시간 상태 반영**: \`[진행]\` 클릭 후 각 상태값을 업데이트하면 진행 카드, 안내 문구, 하단 버튼(\`[화면이동]\` / \`[확인]\`)이 자동 전환됩니다.
- **진행 중 닫기 방지**: 항목이 \`'processing'\` 상태인 동안에는 우측 상단 \`X\` 버튼, 하단 \`[닫기]\` 버튼, \`ESC\` 키가 자동으로 차단되어 실수로 중간에 닫히는 사고를 방지합니다.
- **외부 버튼 컨트롤**: 알릴사항 오류(\`onNoticeNavigate\` / \`noticeNavigateLabel\`), 담보감액 오류(\`onReductionNavigate\` / \`reductionNavigateLabel\`), 완료(\`onConfirm\` / \`confirmLabel\`)를 각각 제어할 수 있으며, 특수한 버튼 구성이 필요하면 \`renderAction\`으로 직접 교체할 수 있습니다.
- **선택적 에러 상세 문구**: 오류 시 기본 고정 문구 외에 서버 사유를 함께 안내해야 할 때 \`errorMessage\` prop을 추가로 전달할 수 있습니다.

---

### 상태값(\`PlanApplyStepStatus\`)별 동작

| 상태값 | 카드 표시 | 하단 안내 문구 / 버튼 동작 |
| :--- | :--- | :--- |
| \`undefined\` | 항목 미표시 | 1단계 안내 및 2단계 진행 화면에서 해당 항목 제외 |
| \`'idle'\` | 대기중 | 순차 진행 대기 상태 |
| \`'processing'\` | 반영중 (스피너) | \`"{항목명}을 반영하고 있습니다."\` / \`[화면이동]\` 비활성화 |
| \`'success'\` | 완료 | 모든 항목 완료 시 \`"설계반영이 완료되었습니다."\` / \`[확인]\` 버튼 노출 |
| \`'error'\` | \`확인 필요\`(알릴사항) / \`처리 불가\`(담보감액) | 항목별 오류 안내 문구 노출 / \`[화면이동]\` 버튼 활성화 |

---

### 1. 기본 사용법 (알릴사항 + 담보감액 실전 API 연동 패턴)

\`\`\`tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlanApplyDialog, type PlanApplyItemKey, type PlanApplyStepStatus } from '@features/PlanApplyDialog';
import { Button } from '@uiux/Button';

export function MyPlanApplySection() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [noticeStatus, setNoticeStatus] = useState<PlanApplyStepStatus>('idle');
  const [reductionStatus, setReductionStatus] = useState<PlanApplyStepStatus>('idle');

  // 1) 팝업 열기: 이전 진행 상태를 반드시 'idle'로 초기화 후 오픈
  const handleOpenDialog = () => {
    setNoticeStatus('idle');
    setReductionStatus('idle');
    setOpen(true);
  };

  // 2) [진행] 버튼 클릭 시 실시간 비동기 처리
  const handleStart = async () => {
    // ① 알릴사항 반영 API 호출
    setNoticeStatus('processing');
    try {
      await applyNoticeApi();
      setNoticeStatus('success');
    } catch {
      setNoticeStatus('error');
      return; // 오류 발생 시 중단 (화면이동 버튼 활성화)
    }

    // ② 담보감액 반영 API 호출
    setReductionStatus('processing');
    try {
      await applyReductionApi();
      setReductionStatus('success');
    } catch {
      setReductionStatus('error');
    }
  };

  // 3) 오류 발생 시 [화면이동] 클릭 처리
  const handleNavigate = (target: PlanApplyItemKey) => {
    setOpen(false);
    if (target === 'notice') {
      router.push('/notice-input');
    } else {
      router.push('/reduction-adjust');
    }
  };

  // 4) 전체 완료 후 [확인] 클릭 처리
  const handleConfirm = () => {
    setOpen(false);
    // 완료 후 후속 로직 (예: 설계 화면 재조회)
  };

  return (
    <>
      <Button variant="contained" size="xl" onClick={handleOpenDialog}>
        설계반영
      </Button>

      <PlanApplyDialog
        open={open}
        onOpenChange={setOpen}
        noticeStatus={noticeStatus}
        reductionStatus={reductionStatus}
        onStart={handleStart}
        onNoticeNavigate={() => {
          setOpen(false);
          router.push('/notice-input');
        }}
        onReductionNavigate={() => {
          setOpen(false);
          router.push('/reduction-adjust');
        }}
        onConfirm={handleConfirm}
      />
    </>
  );
}
\`\`\`

---

### 2. 조건부 항목 구성 (대상에 따라 알릴사항/담보감액 동적 분기)

대상 여부에 따라 \`undefined\`를 넘기면 1단계 확인 안내 문구와 번호(\`1.\`, \`2.\`), 2단계 카드 개수가 자동으로 맞춰집니다.

\`\`\`tsx
interface Props {
  hasNoticeTarget: boolean;    // 알릴사항 반영 대상 여부
  hasReductionTarget: boolean; // 담보감액 반영 대상 여부
}

<PlanApplyDialog
  open={open}
  onOpenChange={setOpen}
  noticeStatus={hasNoticeTarget ? noticeStatus : undefined}
  reductionStatus={hasReductionTarget ? reductionStatus : undefined}
  onStart={handleStart}
  onNavigate={handleNavigate}
  onConfirm={handleConfirm}
/>
\`\`\`

---

### 3. 단일 항목만 사용하는 경우

\`\`\`tsx
// 알릴사항만 반영할 때 (reductionStatus 생략)
<PlanApplyDialog
  open={open}
  onOpenChange={setOpen}
  noticeStatus={noticeStatus}
  onStart={handleStartNoticeOnly}
  onConfirm={() => setOpen(false)}
/>

// 담보감액만 반영할 때 (noticeStatus 생략)
<PlanApplyDialog
  open={open}
  onOpenChange={setOpen}
  reductionStatus={reductionStatus}
  onStart={handleStartReductionOnly}
  onConfirm={() => setOpen(false)}
/>
\`\`\`
`;

const meta: Meta<typeof PlanApplyDialog> = {
  title: 'Components/Features/PlanApplyDialog',
  component: PlanApplyDialog,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: USAGE_GUIDE_DOCS,
      },
    },
  },
  argTypes: {
    open: {
      control: 'boolean',
      description: '다이얼로그 열림 여부',
    },
    noticeStatus: {
      control: 'select',
      options: [undefined, 'idle', 'processing', 'error', 'success'],
      description: '알릴사항 진행 상태 (미전달 시 항목 제외)',
    },
    reductionStatus: {
      control: 'select',
      options: [undefined, 'idle', 'processing', 'error', 'success'],
      description: '담보감액 진행 상태 (미전달 시 항목 제외)',
    },
    initialStep: {
      control: 'radio',
      options: ['confirm', 'progress'],
      description: '초기 단계 (확인 안내 / 진행상태 안내)',
    },
    errorMessage: {
      control: 'text',
      description: '오류 발생 시 기본 안내 문구 하단에 추가로 표시할 상세 사유 (선택)',
    },
    noticeNavigateLabel: {
      control: 'text',
      description: '알릴사항 오류 시 화면이동 버튼 텍스트',
    },
    reductionNavigateLabel: {
      control: 'text',
      description: '담보감액 오류 시 화면이동 버튼 텍스트',
    },
    confirmLabel: {
      control: 'text',
      description: '반영 완료 시 확인 버튼 텍스트',
    },
  },
};

export default meta;
type Story = StoryObj<typeof PlanApplyDialog>;

/**
 * 0. [Playground] Controls 패널에서 noticeStatus, reductionStatus, initialStep, 버튼 라벨, errorMessage를 직접 변경해볼 수 있는 스토리
 */
export const Playground: Story = {
  args: {
    open: false,
    noticeStatus: 'idle',
    reductionStatus: 'idle',
    initialStep: 'confirm',
    errorMessage: '',
    noticeNavigateLabel: '화면이동',
    reductionNavigateLabel: '화면이동',
    confirmLabel: '확인',
  },
  render: (args) => {
    const [open, setOpen] = useState(args.open);

    return (
      <div className="flex flex-col gap-4 items-center justify-center p-8 bg-slate-50 rounded-xl">
        <Button variant="contained" size="xl" onClick={() => setOpen(true)}>
          Playground 팝업 열기 (Controls로 상태 변경)
        </Button>

        <PlanApplyDialog
          {...args}
          open={open}
          onOpenChange={setOpen}
          onConfirm={() => {
            setOpen(false);
            alert('설계반영이 최종 완료되었습니다.');
          }}
          onNavigate={(target) => {
            setOpen(false);
            alert(`${target === 'notice' ? '알릴사항' : '담보감액'} 화면으로 이동합니다.`);
          }}
        />
      </div>
    );
  },
};

/**
 * 1. [알릴사항 + 담보감액] 실시간 진행 완료 시뮬레이션
 * - noticeStatus, reductionStatus 두 prop만 전달하면 안내 페이지와 진행 페이지가 자동 구성됩니다.
 */
export const BothItemsSuccess: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [noticeStatus, setNoticeStatus] = useState<PlanApplyStepStatus>('idle');
    const [reductionStatus, setReductionStatus] = useState<PlanApplyStepStatus>('idle');

    const handleOpen = () => {
      setNoticeStatus('idle');
      setReductionStatus('idle');
      setOpen(true);
    };

    const handleStart = () => {
      setNoticeStatus('processing');

      setTimeout(() => {
        setNoticeStatus('success');
        setReductionStatus('processing');
      }, 1500);

      setTimeout(() => {
        setReductionStatus('success');
      }, 3000);
    };

    return (
      <div className="flex flex-col gap-4 items-center justify-center p-8 bg-slate-50 rounded-xl">
        <Button variant="contained" size="xl" onClick={handleOpen}>
          알릴사항 + 담보감액 팝업 열기 (정상 완료)
        </Button>

        <PlanApplyDialog
          open={open}
          onOpenChange={setOpen}
          noticeStatus={noticeStatus}
          reductionStatus={reductionStatus}
          onStart={handleStart}
          onConfirm={() => {
            setOpen(false);
            alert('설계반영이 최종 완료되었습니다.');
          }}
          onNavigate={(target) => alert(`${target === 'notice' ? '알릴사항' : '담보감액'} 화면으로 이동합니다.`)}
        />
      </div>
    );
  },
};

/**
 * 2. [알릴사항 + 담보감액] 진행 중 알릴사항 오류 (확인 필요)
 */
export const NoticeError: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [noticeStatus, setNoticeStatus] = useState<PlanApplyStepStatus>('idle');
    const [reductionStatus, setReductionStatus] = useState<PlanApplyStepStatus>('idle');

    const handleOpen = () => {
      setNoticeStatus('idle');
      setReductionStatus('idle');
      setOpen(true);
    };

    const handleStart = () => {
      setNoticeStatus('processing');

      setTimeout(() => {
        setNoticeStatus('error');
      }, 1500);
    };

    return (
      <div className="flex flex-col gap-4 items-center justify-center p-8 bg-slate-50 rounded-xl">
        <Button variant="contained" size="xl" onClick={handleOpen}>
          알릴사항 오류 케이스 팝업 열기
        </Button>

        <PlanApplyDialog
          open={open}
          onOpenChange={setOpen}
          noticeStatus={noticeStatus}
          reductionStatus={reductionStatus}
          onStart={handleStart}
          onNavigate={(target) => {
            setOpen(false);
            alert(`${target === 'notice' ? '알릴사항' : '담보감액'} 입력 화면으로 이동합니다.`);
          }}
        />
      </div>
    );
  },
};

/**
 * 3. [알릴사항 + 담보감액] 진행 중 담보감액 오류 (처리 불가)
 */
export const ReductionError: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [noticeStatus, setNoticeStatus] = useState<PlanApplyStepStatus>('idle');
    const [reductionStatus, setReductionStatus] = useState<PlanApplyStepStatus>('idle');

    const handleOpen = () => {
      setNoticeStatus('idle');
      setReductionStatus('idle');
      setOpen(true);
    };

    const handleStart = () => {
      setNoticeStatus('processing');

      setTimeout(() => {
        setNoticeStatus('success');
        setReductionStatus('processing');
      }, 1500);

      setTimeout(() => {
        setReductionStatus('error');
      }, 3000);
    };

    return (
      <div className="flex flex-col gap-4 items-center justify-center p-8 bg-slate-50 rounded-xl">
        <Button variant="contained" size="xl" onClick={handleOpen}>
          담보감액 처리불가 케이스 팝업 열기
        </Button>

        <PlanApplyDialog
          open={open}
          onOpenChange={setOpen}
          noticeStatus={noticeStatus}
          reductionStatus={reductionStatus}
          onStart={handleStart}
          onNavigate={(target) => {
            setOpen(false);
            alert(`${target === 'notice' ? '알릴사항' : '담보감액'} 조정 화면으로 이동합니다.`);
          }}
        />
      </div>
    );
  },
};

/**
 * 4. [단일 항목] 알릴사항만 전달할 때
 */
export const NoticeOnly: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [noticeStatus, setNoticeStatus] = useState<PlanApplyStepStatus>('idle');

    const handleOpen = () => {
      setNoticeStatus('idle');
      setOpen(true);
    };

    const handleStart = () => {
      setNoticeStatus('processing');
      setTimeout(() => {
        setNoticeStatus('success');
      }, 1500);
    };

    return (
      <div className="flex flex-col gap-4 items-center justify-center p-8 bg-slate-50 rounded-xl">
        <Button variant="outlined" size="xl" onClick={handleOpen}>
          알릴사항 단일 팝업 열기
        </Button>

        <PlanApplyDialog
          open={open}
          onOpenChange={setOpen}
          noticeStatus={noticeStatus}
          onStart={handleStart}
          onConfirm={() => {
            setOpen(false);
            alert('알릴사항 반영이 완료되었습니다.');
          }}
        />
      </div>
    );
  },
};

/**
 * 5. [단일 항목] 담보감액만 전달할 때
 */
export const ReductionOnly: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [reductionStatus, setReductionStatus] = useState<PlanApplyStepStatus>('idle');

    const handleOpen = () => {
      setReductionStatus('idle');
      setOpen(true);
    };

    const handleStart = () => {
      setReductionStatus('processing');
      setTimeout(() => {
        setReductionStatus('success');
      }, 1500);
    };

    return (
      <div className="flex flex-col gap-4 items-center justify-center p-8 bg-slate-50 rounded-xl">
        <Button variant="outlined" size="xl" onClick={handleOpen}>
          담보감액 단일 팝업 열기
        </Button>

        <PlanApplyDialog
          open={open}
          onOpenChange={setOpen}
          reductionStatus={reductionStatus}
          onStart={handleStart}
          onConfirm={() => {
            setOpen(false);
            alert('담보감액 반영이 완료되었습니다.');
          }}
        />
      </div>
    );
  },
};
