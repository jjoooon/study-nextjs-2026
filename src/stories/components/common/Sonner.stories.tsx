/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
import { Title, Primary, Controls, Markdown } from '@storybook/addon-docs/blocks';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import * as React from 'react';
import { Button } from '@uiux/Button';
import { Toaster, toast } from '@uiux/Sonner';

type ToasterProps = React.ComponentProps<typeof Toaster>;

const meta: Meta<ToasterProps> = {
  title: 'Components/Common/Sonner',
  component: Toaster,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      page: () => (
        <>
          <Title />
          <br />
          <h2>Overview</h2>
          <div>
            <p>
              Sonner는 전역 Toast 알림을 위한 UI 컴포넌트입니다.
              <br />
              문자열뿐만 아니라 JSX 태그(`React.ReactNode`), `description`, 위치, 표시 시간 등 다양한 옵션을
              지원합니다.
            </p>
            <ul>
              <li>`position`, `duration`, `visibleToasts`, `expand`, `closeButton` 등으로 전역 동작을 제어합니다.</li>
              <li>`toast.info()` 호출 시 개별 옵션(`position`, `duration`, `description`, `id` 등)을 덮어쓸 수 있습니다.</li>
            </ul>
          </div>
          <Primary />
          <Controls />
          <h2>Usage</h2>
          <Markdown>
            {`
\`\`\`tsx
import { Toaster, toast } from '@uiux/Sonner';

<>
  <Toaster position="top-center" duration={3000} visibleToasts={3} closeButton />

  {/* 1. ToastTypes 별 호출 */}
  <button onClick={() => toast('기본 알림입니다.')}>Default</button>
  <button onClick={() => toast.info('안내 메시지입니다.')}>Info</button>
  <button onClick={() => toast.success('저장이 완료되었습니다.')}>Success</button>
  <button onClick={() => toast.warning('필수 항목을 확인해 주세요.')}>Warning</button>
  <button onClick={() => toast.error('처리 중 오류가 발생했습니다.')}>Error</button>
  <button onClick={() => toast.loading('데이터를 불러오는 중입니다...')}>Loading</button>
  <button
    onClick={() =>
      toast('항목이 삭제되었습니다.', {
        action: { label: '되돌리기', onClick: () => toast.info('복구되었습니다.') },
      })
    }
  >
    Action
  </button>

  {/* 2. JSX 태그 및 description 사용 */}
  <button
    onClick={() =>
      toast.info(
        <div>
          <strong>저장 완료</strong>
          <p className="text-[1.2rem]">설계 정보가 정상적으로 저장되었습니다.</p>
        </div>,
        { duration: 5000 }
      )
    }
  >
    JSX 태그 알림
  </button>

  {/* 3. 닫기 전까지 유지 (duration: Infinity) 및 전체 닫기 */}
  <button onClick={() => toast.info('닫기 버튼을 누르기 전까지 유지됩니다.', { duration: Infinity })}>
    유지 알림
  </button>
  <button onClick={() => toast.dismiss()}>모두 닫기</button>
</>
\`\`\`
            `}
          </Markdown>
          <h2>API Reference</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>prop</th>
                <th>타입/옵션</th>
                <th>기본값</th>
                <th>설명</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>position</td>
                <td>
                  &apos;top-left&apos; | &apos;top-center&apos; | &apos;top-right&apos; | &apos;bottom-left&apos; |
                  &apos;bottom-center&apos; | &apos;bottom-right&apos;
                </td>
                <td>&apos;top-center&apos;</td>
                <td>토스트가 표시되는 화면 위치</td>
              </tr>
              <tr>
                <td>duration</td>
                <td>number</td>
                <td>3000</td>
                <td>토스트 자동 닫힘 시간(ms). `Infinity` 지정 시 수동으로 닫을 때까지 유지</td>
              </tr>
              <tr>
                <td>closeButton</td>
                <td>boolean</td>
                <td>true</td>
                <td>우측 닫기(X) 버튼 표시 여부</td>
              </tr>
              <tr>
                <td>visibleToasts</td>
                <td>number</td>
                <td>3</td>
                <td>화면에 동시에 표시할 최대 토스트 개수</td>
              </tr>
              <tr>
                <td>expand</td>
                <td>boolean</td>
                <td>false</td>
                <td>여러 토스트가 쌓였을 때 호버 없이 기본으로 펼쳐서 표시할지 여부</td>
              </tr>
              <tr>
                <td>gap</td>
                <td>number</td>
                <td>14</td>
                <td>펼쳐진 토스트 간 간격(px)</td>
              </tr>
              <tr>
                <td>offset</td>
                <td>string | number</td>
                <td>&apos;16px&apos;</td>
                <td>화면 가장자리와의 여백</td>
              </tr>
              <tr>
                <td>richColors</td>
                <td>boolean</td>
                <td>false</td>
                <td>성공/경고/에러 등 상태별 강조 색상 적용 여부</td>
              </tr>
              <tr>
                <td>invert</td>
                <td>boolean</td>
                <td>false</td>
                <td>배경/텍스트 색상 반전 여부</td>
              </tr>
              <tr>
                <td>theme</td>
                <td>&apos;light&apos; | &apos;dark&apos; | &apos;system&apos;</td>
                <td>&apos;light&apos;</td>
                <td>테마 모드 (light: 연한 배경, dark: 진한 배경 + 흰색 텍스트)</td>
              </tr>
              <tr>
                <td>toastOptions</td>
                <td>object</td>
                <td>{'{}'}</td>
                <td>Toast 스타일/동작 전역 커스터마이즈</td>
              </tr>
            </tbody>
          </table>
        </>
      ),
    },
  },
  argTypes: {
    position: {
      control: 'select',
      options: ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'],
      description: '토스트 표시 위치',
      table: { category: 'Layout', defaultValue: { summary: 'top-center' } },
    },
    duration: {
      control: { type: 'number', min: 1000, max: 20000, step: 500 },
      description: '토스트 표시 시간(ms)',
      table: { category: 'Behavior', defaultValue: { summary: '3000' } },
    },
    closeButton: {
      control: 'boolean',
      description: '닫기(X) 버튼 표시 여부',
      table: { category: 'Behavior', defaultValue: { summary: 'true' } },
    },
    visibleToasts: {
      control: { type: 'number', min: 1, max: 10, step: 1 },
      description: '동시에 표시할 최대 토스트 개수',
      table: { category: 'Layout', defaultValue: { summary: '3' } },
    },
    expand: {
      control: 'boolean',
      description: '다중 토스트 기본 펼침 여부',
      table: { category: 'Layout', defaultValue: { summary: 'false' } },
    },
    gap: {
      control: { type: 'number', min: 0, max: 40, step: 2 },
      description: '토스트 사이 간격(px)',
      table: { category: 'Layout', defaultValue: { summary: '14' } },
    },
    offset: {
      control: 'text',
      description: '화면 가장자리 여백 (예: 16px, 2rem)',
      table: { category: 'Layout', defaultValue: { summary: '16px' } },
    },
    richColors: {
      control: 'boolean',
      description: '상태별 강조 색상 적용 여부',
      table: { category: 'Appearance', defaultValue: { summary: 'false' } },
    },
    invert: {
      control: 'boolean',
      description: '배경/텍스트 색상 반전 여부',
      table: { category: 'Appearance', defaultValue: { summary: 'false' } },
    },
    theme: {
      control: 'select',
      options: ['light', 'dark', 'system'],
      description: '테마 모드 (light: 연한 배경, dark: 진한 배경 + 흰색 텍스트)',
      table: { category: 'Appearance', defaultValue: { summary: 'light' } },
    },
    toastOptions: {
      control: 'object',
      description: 'Toast 스타일/동작 커스터마이즈',
      table: { category: 'Behavior' },
    },
  },
  args: {
    position: 'top-center',
    duration: 3000,
    closeButton: true,
    visibleToasts: 3,
    expand: false,
    gap: 14,
    offset: '16px',
    richColors: false,
    invert: false,
    theme: 'light',
    toastOptions: {},
  },
};

export default meta;
type Story = StoryObj<ToasterProps>;

const STORY_TOASTER_ID = 'sonner-story-toaster';

export const Default: Story = {
  args: {},
  render: (args) => {
    const commonOptions = {
      toasterId: STORY_TOASTER_ID,
      position: args.position,
      duration: args.duration,
    };

    return (
      <div className="h-[50vh] w-[100%] flex flex-col items-center justify-center gap-3">
        <Toaster id={STORY_TOASTER_ID} {...args} />
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <Button variant={'outlined'} onClick={() => toast('기본(default) 알림 메시지입니다.', commonOptions)}>
            Default
          </Button>
          <Button
            variant={'outlined'}
            onClick={() =>
              toast.info(
                '테스트 알림! 테스트 알림!테스트 알림! 테스트 알림!테스트 알림! 테스트 알림!테스트 알림! 테스트 알림!',
                commonOptions
              )
            }
          >
            Info
          </Button>
          <Button
            variant={'outlined'}
            onClick={() => toast.success('설계 정보가 정상적으로 저장되었습니다.', commonOptions)}
          >
            Success
          </Button>
          <Button
            variant={'outlined'}
            onClick={() => toast.warning('필수 입력 항목이 누락되었습니다. 다시 확인해 주세요.', commonOptions)}
          >
            Warning
          </Button>
          <Button
            variant={'outlined'}
            onClick={() => toast.error('처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.', commonOptions)}
          >
            Error
          </Button>
          <Button
            variant={'outlined'}
            onClick={() => toast.loading('보험료를 계산하는 중입니다...', commonOptions)}
          >
            Loading
          </Button>
          <Button
            variant={'outlined'}
            onClick={() =>
              toast('선택한 행이 삭제되었습니다.', {
                ...commonOptions,
                action: {
                  label: '되돌리기',
                  onClick: () => toast.info('삭제가 취소되었습니다.', commonOptions),
                },
              })
            }
          >
            Action
          </Button>
          <Button
            variant={'outlined'}
            onClick={() =>
              toast.promise(
                new Promise<{ name: string }>((resolve) => {
                  setTimeout(() => resolve({ name: '설계서' }), 1500);
                }),
                {
                  ...commonOptions,
                  loading: '데이터를 저장하는 중입니다...',
                  success: (data) => `${data.name} 저장이 완료되었습니다.`,
                  error: '저장에 실패했습니다.',
                }
              )
            }
          >
            Promise
          </Button>
        </div>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <Button
            variant={'outlined'}
            onClick={() =>
              toast.info(
                <div>
                  <strong>저장 완료</strong>
                  <p className="text-[1.2rem]">설계 정보가 정상적으로 저장되었습니다.</p>
                </div>,
                {
                  ...commonOptions,
                  description: (
                    <span className="text-[1.2rem]">
                      <b>담보 금액</b>을 확인해 주세요.
                    </span>
                  ),
                }
              )
            }
          >
            JSX 태그 Toast
          </Button>
          <Button
            variant={'outlined'}
            onClick={() =>
              toast.info('닫기 버튼을 누르기 전까지 유지되는 알림입니다.', {
                ...commonOptions,
                duration: Infinity,
              })
            }
          >
            유지 Toast (Infinity)
          </Button>
          <Button variant={'outlined'} color={'gray'} onClick={() => toast.dismiss()}>
            모두 닫기
          </Button>
        </div>
      </div>
    );
  },
};
