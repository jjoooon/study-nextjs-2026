/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import * as React from 'react';
import { StoryDocTemplate } from '@/shared/components/storybook/StoryDocTemplate';
import { Grow, Gcol } from '@atoms';
import { DatePickerInput } from '@common/DatePicker';
import { Button } from '@uiux/Button';

type DatePickerInputStoryProps = React.ComponentProps<typeof DatePickerInput>;
type Story = StoryObj<DatePickerInputStoryProps>;

const meta: Meta<DatePickerInputStoryProps> = {
  title: 'Components/Forms/DatePickerInput',
  component: DatePickerInput,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      page: () => {
        return (
          <StoryDocTemplate
            overview={`DatePickerInput 컴포넌트는 입력 필드와 캘린더 팝오버를 결합한 날짜 입력 UI입니다.
single, range 모드를 지원하며, 에러 메시지와 크기 설정을 일관된 방식으로 제공합니다.
기간(range) 모드에서는 퀵 옵션(options) 등의 고급 설정을 활용할 수 있습니다.`}
            history={[
              '2026.06.14 - Props 한글 JSDoc 추가 및 스토리북 명세 1:1 동기화',
              '2026.07.03 - autoRangeFix, autoClose Props 삭제',
              '2026.07.03 - width Props 삭제 및 기본 너비 고정',
            ]}
            usageCode={`
import { DatePickerInput } from '@common/DatePicker';
import { useState } from 'react';

const [value, setValue] = useState('');

<DatePickerInput
  mode="single"
  size="lg"
  value={value}
  onChange={(date, formattedValue) => setValue(formattedValue)}
/>
            `}
          >
            <h2>Mode</h2>
            <p>
              single, range(독립 2달력), linked-range(연동 2달력) 모드를 지원합니다. min, max 설정을 통한 날짜 선택 범위
              제어도 가능합니다.
            </p>
            <Grow
              gap={8}
              className="p-16 border border-[var(--color-gray-10)] border-dashed bg-[var(--color-gray-0)] rounded-[1rem] w-full flex-wrap"
            >
              <DatePickerInput mode="single" value="2026-03-07" onChange={() => undefined} />

              <DatePickerInput
                mode="single"
                min="2026-03-05"
                max="2026-03-20"
                value="2026-03-07"
                onChange={() => undefined}
              />

              <DatePickerInput mode="range" onChange={() => undefined} />

              <DatePickerInput mode="linked-range" onChange={() => undefined} />

              <DatePickerInput
                mode="range"
                autoRangeDays={7}
                rangeValue={{ from: '2026-03-01', to: '2026-03-07' }}
                onChange={() => undefined}
              />

              <DatePickerInput
                mode="range"
                min="2026-06-25"
                max="2026-07-15"
                rangeValue={{ from: '2026-03-01', to: '2026-03-07' }}
                onChange={() => undefined}
              />
            </Grow>

            <h2 className="mt-8">Size</h2>
            <p>DatePickerInput 컴포넌트에서 사용할 수 있는 size 옵션은 다음과 같습니다.</p>
            <Grow
              gap={8}
              className="p-16 border border-[var(--color-gray-10)] border-dashed bg-[var(--color-gray-0)] rounded-[1rem] w-full"
            >
              <DatePickerInput mode="single" value="2026-03-07" onChange={() => undefined} />
              <DatePickerInput mode="single" size="md" value="2026-03-07" onChange={() => undefined} />
            </Grow>
            <h2 className="mt-8">State</h2>
            <p>required, readOnly, disabled 상태를 지원합니다.</p>
            <Grow
              gap={8}
              className="p-16 border border-[var(--color-gray-10)] border-dashed bg-[var(--color-gray-0)] rounded-[1rem] w-full"
            >
              <DatePickerInput mode="single" required value="2026-03-07" onChange={() => undefined} />
              <DatePickerInput mode="single" readOnly value="2026-03-07" onChange={() => undefined} />
              <DatePickerInput mode="single" disabled value="2026-03-07" onChange={() => undefined} />
            </Grow>

            <h2 className="mt-8">Error</h2>
            <p>DatePickerInput 컴포넌트에서 사용할 수 있는 에러 메시지 위치 옵션은 다음과 같습니다.</p>
            <Gcol
              gap={4}
              className="p-16 border border-[var(--color-gray-10)] border-dashed bg-[var(--color-gray-0)] rounded-[1rem] w-full"
            >
              <Grow gap={8}>
                <DatePickerInput value="2026-03-07" error errorPs="tl" errorMsg="top left" onChange={() => undefined} />
                <DatePickerInput
                  value="2026-03-07"
                  error
                  errorPs="tc"
                  errorMsg="top center"
                  onChange={() => undefined}
                />
                <DatePickerInput
                  value="2026-03-07"
                  error
                  errorPs="tr"
                  errorMsg="top right"
                  onChange={() => undefined}
                />
              </Grow>
              <Grow gap={8} className="mt-2">
                <DatePickerInput
                  value="2026-03-07"
                  error
                  errorPs="bl"
                  errorMsg="bottom left"
                  onChange={() => undefined}
                />
                <DatePickerInput
                  value="2026-03-07"
                  error
                  errorPs="bc"
                  errorMsg="bottom center"
                  onChange={() => undefined}
                />
                <DatePickerInput
                  value="2026-03-07"
                  error
                  errorPs="br"
                  errorMsg="bottom right"
                  onChange={() => undefined}
                />
              </Grow>
            </Gcol>

            <h2 className="mt-8">Focus Control (Ref)</h2>
            <p>
              버튼 클릭 시 ref.current.focus()를 호출하여 DatePickerInput에 포커스를 부여할 수 있습니다. (single, range
              모드 지원)
            </p>
            <Gcol
              gap={4}
              className="p-16 border border-[var(--color-gray-10)] border-dashed bg-[var(--color-gray-0)] rounded-[1rem] w-full"
            >
              <FocusControlDocExample />
            </Gcol>

            <h2 className="mt-8">Declarative Focus (isFocused Prop)</h2>
            <p>ref 없이 isFocused={true} 상태값을 전달하여 상위 컴포넌트에서 선언적으로 포커스를 제어할 수 있습니다.</p>
            <Gcol
              gap={4}
              className="p-16 border border-[var(--color-gray-10)] border-dashed bg-[var(--color-gray-0)] rounded-[1rem] w-full"
            >
              <DeclarativeFocusDocExample />
            </Gcol>
          </StoryDocTemplate>
        );
      },
    },
  },
  argTypes: {
    mode: {
      control: { type: 'select' },
      options: ['single', 'range', 'linked-range'],
      table: { category: '설정 props' },
    },
    size: {
      control: { type: 'select' },
      options: ['lg', 'md'],
      table: { category: '설정 props' },
    },

    required: {
      control: { type: 'boolean' },
      table: { category: '설정 props' },
    },
    readOnly: {
      control: { type: 'boolean' },
      table: { category: '설정 props' },
    },
    disabled: {
      control: { type: 'boolean' },
      table: { category: '설정 props' },
    },
    isFocused: {
      control: { type: 'boolean' },
      table: { category: '설정 props' },
      description: '외부에서 포커스 여부를 제어할 때 사용',
    },
    error: {
      control: { type: 'boolean' },
      table: { category: '에러 props' },
    },
    errorPs: {
      control: { type: 'select' },
      options: ['tl', 'tc', 'tr', 'bl', 'bc', 'br'],
      table: { category: '에러 props' },
    },
    errorMsg: {
      control: { type: 'text' },
      table: { category: '에러 props' },
    },
    monthOnly: {
      control: { type: 'boolean' },
      table: { category: '설정 props' },
      description: '월만 선택하는 모드',
    },
    onMonthSelect: {
      table: { disable: true },
    },
    options: {
      control: { type: 'boolean' },
      table: { category: '설정 props' },
      description: '퀵 기간 선택 옵션(당일, 1주일, 1개월, 3개월) 버튼 표시 여부',
    },
    autoRangeDays: {
      control: { type: 'number' },
      table: { category: '설정 props' },
      description: '시작일 선택 시 자동으로 계산할 종료일과의 간격 일수',
    },
    min: {
      control: { type: 'text' },
      table: { category: '설정 props' },
      description: '선택 가능한 최소 날짜 (포맷: YYYY-MM-DD 또는 Date 객체)',
    },
    max: {
      control: { type: 'text' },
      table: { category: '설정 props' },
      description: '선택 가능한 최대 날짜 (포맷: YYYY-MM-DD 또는 Date 객체)',
    },
    id: {
      table: { disable: true },
    },
    value: {
      table: { disable: true },
    },
    rangeValue: {
      table: { disable: true },
    },
    onChange: {
      table: { disable: true },
    },
  },
  args: {
    mode: 'single',
    size: 'lg',
    required: false,
    readOnly: false,
    disabled: false,
    isFocused: false,
    error: false,
    errorMsg: '입력은 필수입니다.',
    errorPs: 'bl',
    monthOnly: false,
    options: false,
    autoRangeDays: 7,
  },
};

export default meta;

export const Default: Story = {
  render: (args) => {
    const getToday = () => {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    const [value, setValue] = React.useState(args.value ?? getToday());
    const initialMultiple = React.useMemo(() => {
      if (args.value) {
        const arr = args.value
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean);
        return arr.length > 0 ? arr : [getToday()];
      }
      return [getToday()];
    }, [args.value]);
    const [multipleValue, setMultipleValue] = React.useState<string[]>(initialMultiple);
    const [rangeValue, setRangeValue] = React.useState<{ from?: string; to?: string }>({
      from: '2026-03-01',
      to: '2026-03-07',
    });

    React.useEffect(() => {
      setValue(args.value ?? getToday());
    }, [args.value]);

    React.useEffect(() => {
      if (args.mode === 'multiple') {
        if (args.value) {
          const arr = args.value
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean);
          setMultipleValue(arr.length > 0 ? arr : [getToday()]);
        } else {
          setMultipleValue([getToday()]);
        }
      }
    }, [args.value, args.mode]);

    const effectiveMode = args.monthOnly ? 'single' : args.mode;

    if (effectiveMode === 'range' || effectiveMode === 'linked-range') {
      return (
        <DatePickerInput
          {...args}
          mode={effectiveMode}
          rangeValue={rangeValue}
          onChange={(date, formattedValue) => {
            if (!formattedValue) {
              setRangeValue({ from: '', to: '' });
              args.onChange?.(date, formattedValue ?? '');
              return;
            }

            const parts = formattedValue.split('~').map((v) => v.trim());
            setRangeValue({ from: parts[0] || '', to: parts[1] || '' });
            args.onChange?.(date, formattedValue);
          }}
        />
      );
    }

    if (effectiveMode === 'multiple') {
      return (
        <DatePickerInput
          {...args}
          mode={effectiveMode}
          value={multipleValue.join(', ')}
          onChange={(_date, formattedValue) => {
            const arr = formattedValue
              ? formattedValue
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean)
              : [];
            setMultipleValue(arr);
            args.onChange?.(_date, formattedValue ?? '');
          }}
        />
      );
    }

    let displayValue = value;
    if (args.monthOnly && value) {
      const match = value.match(/^(\d{4})-(\d{2})/);
      if (match) {
        displayValue = `${match[1]}-${match[2]}`;
      }
    }
    return (
      <DatePickerInput
        {...args}
        mode={effectiveMode}
        value={displayValue}
        onChange={(date, formattedValue) => {
          setValue(formattedValue ?? '');
          args.onChange?.(date, formattedValue ?? '');
        }}
      />
    );
  },
};

function FocusControlDocExample() {
  const singleRef = React.useRef<HTMLInputElement>(null);
  const rangeRef = React.useRef<HTMLInputElement>(null);

  return (
    <Gcol gap={4}>
      <Grow gap={4} className="items-center">
        <DatePickerInput ref={singleRef} mode="single" placeholder="____-__-__" />
        <Button onClick={() => singleRef.current?.focus()} color="primary" size="md">
          Single 포커스 이동
        </Button>
      </Grow>
      <Grow gap={4} className="items-center">
        <DatePickerInput ref={rangeRef} mode="range" />
        <Button onClick={() => rangeRef.current?.focus()} color="primary" size="md">
          Range 포커스 이동
        </Button>
      </Grow>
    </Gcol>
  );
}

export const FocusWithButton: Story = {
  name: '버튼 클릭 시 포커스 제어 (Ref)',
  render: () => <FocusControlDocExample />,
};

function DeclarativeFocusDocExample() {
  const [isSingleFocused, setIsSingleFocused] = React.useState(false);
  const [isRangeFocused, setIsRangeFocused] = React.useState(false);

  const triggerSingleFocus = () => {
    setIsSingleFocused(false);
    requestAnimationFrame(() => {
      setIsSingleFocused(true);
    });
  };

  const triggerRangeFocus = () => {
    setIsRangeFocused(false);
    requestAnimationFrame(() => {
      setIsRangeFocused(true);
    });
  };

  return (
    <Gcol gap={4}>
      <Grow gap={4} className="items-center">
        <DatePickerInput
          mode="single"
          isFocused={isSingleFocused}
          onBlur={() => setIsSingleFocused(false)}
          placeholder="____-__-__"
        />
        <Button onClick={triggerSingleFocus} color="coolgray" size="md">
          Single isFocused={true}
        </Button>
      </Grow>
      <Grow gap={4} className="items-center">
        <DatePickerInput mode="range" isFocused={isRangeFocused} onBlur={() => setIsRangeFocused(false)} />
        <Button onClick={triggerRangeFocus} color="coolgray" size="md">
          Range isFocused={true}
        </Button>
      </Grow>
    </Gcol>
  );
}

export const FocusWithProp: Story = {
  name: 'isFocused Prop으로 포커스 제어 (State)',
  render: () => <DeclarativeFocusDocExample />,
};

function LinkedRangeDocExample() {
  const [rangeValue, setRangeValue] = React.useState<{ from?: string; to?: string }>({
    from: '',
    to: '',
  });

  return (
    <Gcol gap={3}>
      <DatePickerInput
        mode="linked-range"
        rangeValue={rangeValue}
        onChange={(_date, formattedValue) => {
          if (!formattedValue) {
            setRangeValue({ from: '', to: '' });
            return;
          }
          const [from = '', to = ''] = formattedValue.split('~').map((v) => v.trim());
          setRangeValue({ from, to });
        }}
      />
      <p className="text-[1.2rem] text-[var(--color-gray-60)]">
        선택값: {rangeValue.from || '-'} ~ {rangeValue.to || '-'}
      </p>
    </Gcol>
  );
}

export const LinkedRange: Story = {
  name: '연동 2달력 기간 선택 (linked-range)',
  render: () => <LinkedRangeDocExample />,
};

function AutoRangeWithMaxExample() {
  const [rangeValue, setRangeValue] = React.useState<{ from?: string; to?: string }>({
    from: '2026-07-01',
    to: '2026-07-07',
  });

  return (
    <Gcol gap={3}>
      <DatePickerInput
        mode="range"
        autoRangeDays={7}
        min="2026-01-01"
        max="2026-07-14"
        rangeValue={rangeValue}
        onChange={(_date, formattedValue) => {
          if (!formattedValue) {
            setRangeValue({ from: '', to: '' });
            return;
          }
          const [from = '', to = ''] = formattedValue.split('~').map((v) => v.trim());
          setRangeValue({ from, to });
        }}
      />
      <p className="text-[1.2rem] text-[var(--color-gray-60)]">
        autoRangeDays=7, max=2026-07-14 (10일 선택 시 10~14일만 선택 가능, 15~16일 비활성화)
      </p>
      <p className="text-[1.2rem] text-[var(--color-gray-60)]">
        선택값: {rangeValue.from || '-'} ~ {rangeValue.to || '-'}
      </p>
    </Gcol>
  );
}

export const AutoRangeWithMax: Story = {
  name: '기간 제한 + max 조합 (autoRangeDays & max)',
  render: () => <AutoRangeWithMaxExample />,
};
