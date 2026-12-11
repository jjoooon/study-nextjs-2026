/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import type { ColDef } from 'ag-grid-enterprise';
import { AgGridReact } from 'ag-grid-react';
import { useMemo, useState } from 'react';
import { useTabs } from '@/shared/hooks/useTabs';
import { createTooltipValueGetter, useDynamicColumnWidths } from '@aggrid';
import { Grow, Gcol, Grid, ConTit, ConTitName } from '@atoms';
import { BulletList, BulletListItem } from '@common/BulletList';
import { FormCell, FormRow, FormTable } from '@common/FormTable';
import { LayoutScrollItem, LayoutScrollWrap } from '@common/LayoutScroll';
import { TabPager } from '@common/TabPager';
import { ChatResult } from '@features/ChatResult';
import { MainBottom, MainBottomItem } from '@features/MainFoot';
import { BtnPlusIcon } from '@icons';
import { LayoutMain, LayoutMainBody, LayoutMainFoot } from '@layout/BaseLayout';
import { LayoutTemplateLTPA350MainBody } from '@layout/LayoutTemplate';
import { Button } from '@uiux/Button';
import { Checkbox } from '@uiux/Checkbox';
import { Input } from '@uiux/Input';
import { NativeSelect, NativeSelectOption } from '@uiux/NativeSelect';
import { Popover, PopoverContent, PopoverTrigger } from '@uiux/Popover';
import { RadioGroup, RadioGroupItem } from '@uiux/RadioGroup';
import { Table, TableBody, TableRow, TableCell } from '@uiux/Table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@uiux/Tooltip';

import '@/shared/lib/agGridPub';

interface TabDataType {
  id: string | number;
  name?: string;
  age?: string | number;
  gender?: string;
  value: string;
  error?: boolean;
  info?: string[];
}
const TabData: TabDataType[] = [
  {
    id: 1,
    name: '홍길동',
    age: '1',
    gender: '여',
    value: 'tab1',
    error: true,
    info: [],
  },
  {
    id: 2,
    name: '목적물',
    age: '1',
    gender: '',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 3,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 4,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 5,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 6,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 7,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 8,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 9,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 10,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 11,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 12,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 13,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 14,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 15,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 16,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 17,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 18,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 19,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
  {
    id: 20,
    name: '반짝빛나리반짝빛나리',
    age: '2',
    gender: '남',
    value: 'tab2',
    error: true,
    info: ['추가정보1', '추가정보2', '추가정보3'],
  },
  {
    id: 21,
    name: '반짝빛나리반짝빛나리',
    age: '3',
    gender: '여',
    value: 'tab3',
    error: false,
    info: ['추가정보1', '추가정보2'],
  },
];

// 첫번째 agGrid
type AgGridRow = {
  id: number;
  field01: string | number;
  field02: string | number;
  field03: string | number;
};
const DummyData: AgGridRow[] = [
  {
    id: 1,
    field01: '1',
    field02: '특인대상',
    field03: '담보 가입한도 조정대상: 척추염좌',
  },
  {
    id: 2,
    field01: '2',
    field02: '참고사항',
    field03: '5년이내 치료내용이 확인 되었습니다.(담당: 장기 U/W파트)',
  },
  {
    id: 3,
    field01: '3',
    field02: '인수기준',
    field03: '[후유합계(80%)(2107)[전체누적][인수한도: 3000만]]',
  },
  {
    id: 4,
    field01: '4',
    field02: '인수기준',
    field03: '100',
  },
  {
    id: 5,
    field01: '5',
    field02: '인수기준',
    field03:
      '[후유합계(80%)(2107)[전체누적][인수한도: 3000만]][후유합계(80%)(2107)[전체누적][인수한도: 3000만]][후유합계(80%)(2107)[전체누적][인수한도: 3000만]]',
  },
  {
    id: 6,
    field01: '6',
    field02: '인수기준',
    field03: '100',
  },
  {
    id: 7,
    field01: '7',
    field02: '특인대상',
    field03: '담보 가입한도 조정대상: 고혈압',
  },
  {
    id: 8,
    field01: '8',
    field02: '참고사항',
    field03: '최근 3년이내 입원 이력이 확인되었습니다.(담당: 장기 U/W파트)',
  },
  {
    id: 9,
    field01: '9',
    field02: '인수기준',
    field03: '[암진단비(유사암제외)[전체누적][인수한도: 5000만]]',
  },
  {
    id: 10,
    field01: '10',
    field02: '인수기준',
    field03: '[뇌혈관질환진단비[전체누적][인수한도: 2000만]]',
  },
  {
    id: 11,
    field01: '11',
    field02: '특인대상',
    field03: '할증 또는 부담보 심사대상: 디스크(추간판탈출증)',
  },
  {
    id: 12,
    field01: '12',
    field02: '참고사항',
    field03: '기계약 합산 보험료 한도 확인 필요',
  },
  {
    id: 13,
    field01: '13',
    field02: '인수기준',
    field03: '[허혈성심장질환진단비[전체누적][인수한도: 2000만]]',
  },
  {
    id: 14,
    field01: '14',
    field02: '인수기준',
    field03: '[상해사망[전체누적][인수한도: 1억]]',
  },
  {
    id: 15,
    field01: '15',
    field02: '참고사항',
    field03: '직업급수 변경에 따른 담보별 가입금액 재산출 대상',
  },
  {
    id: 16,
    field01: '16',
    field02: '특인대상',
    field03: '담보 가입한도 조정대상: 갑상선결절',
  },
  {
    id: 17,
    field01: '17',
    field02: '인수기준',
    field03: '[질병입원일당[전체누적][인수한도: 5만]]',
  },
  {
    id: 18,
    field01: '18',
    field02: '인수기준',
    field03: '[상해입원일당[전체누적][인수한도: 5만]]',
  },
  {
    id: 19,
    field01: '19',
    field02: '참고사항',
    field03: '고지사항 추가 확인서류 제출 필요(진단서/소견서)',
  },
  {
    id: 20,
    field01: '20',
    field02: '특인대상',
    field03: '담보 가입한도 조정대상: 당뇨병',
  },
  {
    id: 21,
    field01: '21',
    field02: '인수기준',
    field03: '[질병수술비[전체누적][인수한도: 100만]]',
  },
  {
    id: 22,
    field01: '22',
    field02: '인수기준',
    field03: '[상해수술비[전체누적][인수한도: 100만]]',
  },
  {
    id: 23,
    field01: '23',
    field02: '참고사항',
    field03: '타사 누적 가입금액 조회 결과 확인 필요',
  },
  {
    id: 24,
    field01: '24',
    field02: '특인대상',
    field03: '부담보 검토대상: 위염 및 십이지장염',
  },
  {
    id: 25,
    field01: '25',
    field02: '인수기준',
    field03: '[골절진단비[전체누적][인수한도: 50만]]',
  },
  {
    id: 26,
    field01: '26',
    field02: '인수기준',
    field03: '[화상진단비[전체누적][인수한도: 50만]]',
  },
  {
    id: 27,
    field01: '27',
    field02: '참고사항',
    field03: '계약자-피보험자 관계 증빙서류 확인 대상',
  },
  {
    id: 28,
    field01: '28',
    field02: '특인대상',
    field03: '담보 가입한도 조정대상: 백내장',
  },
  {
    id: 29,
    field01: '29',
    field02: '인수기준',
    field03: '[후유장해(3%이상)[전체누적][인수한도: 5000만]]',
  },
  {
    id: 30,
    field01: '30',
    field02: '참고사항',
    field03: '심사 완료 후 설계 확정 가능(담당: 장기 U/W파트)',
  },
];

interface Ltpa35004Props {
  onClose?: () => void;
}

export function Ltpa35004({ onClose }: Ltpa35004Props = {}) {
  const { attributeColumnWidth } = useDynamicColumnWidths();
  const [isHeightExpanded] = useState(false);
  const [gridKey] = useState(0);

  // 2) Tabs/rowData 분기
  const tabListData = TabData;
  const stringifiedTabs: TabDataType[] = tabListData.map((item) => ({
    ...item,
    value: String(item.id),
  }));
  const { tabs: Tabs, active: TabActive, setActive: TabSetActive } = useTabs<TabDataType>(stringifiedTabs);

  // 3) Grid data
  const [rowData] = useState<AgGridRow[]>(DummyData);

  // 첫번째 agGrid 컬럼
  const columnDefs = useMemo<ColDef<AgGridRow>[]>(
    () => [
      {
        headerName: '순번',
        field: 'id',
        flex: 1,
        minWidth: attributeColumnWidth(40),
        cellClass: 'text-center',
        autoHeight: true,
      },
      {
        headerName: '심사구분',
        field: 'field02',
        flex: 1,
        minWidth: attributeColumnWidth(80),
        autoHeight: true,
        cellClass: 'text-center',
        cellStyle: (params) => (params.value === '인수기준' ? { color: 'var(--color-danger-50)' } : undefined),
      },
      {
        headerName: '세부내용',
        field: 'field03',
        flex: 10,
        minWidth: attributeColumnWidth(200),
        autoHeight: true,
        cellClass: 'text-left',
        tooltipValueGetter: createTooltipValueGetter<AgGridRow>({ field: 'field03' }),
      },
    ],
    [attributeColumnWidth]
  );

  // 동시설계
  const [isMultiDesign, setIsMultiDesign] = useState(false);

  return (
    <LayoutTemplateLTPA350MainBody
      mainBody={
        <LayoutMain className="grid grid-rows-[auto_minmax(0,1fr)_auto] gap-[1rem] w-full h-full">
          <TabPager
            data={Tabs}
            active={TabActive}
            setActive={TabSetActive}
            visibleCount={5}
            getValue={(tab) => String(tab.id)}
            renderTab={(tab) => {
              const tabContent = (
                <span className="flex items-center">
                  <span className="max-w-20 truncate block">{tab.name}</span>
                  <span className="block">{`${tab.age}세(${tab.gender})`}</span>
                </span>
              );

              // info 정보가 없거나 빈 배열인 경우 툴팁 및 관련 이벤트를 차단하고 콘텐츠만 반환
              if (!tab.info || tab.info.length === 0) {
                return tabContent;
              }

              return (
                <Tooltip>
                  <TooltipTrigger asChild>{tabContent}</TooltipTrigger>
                  <TooltipContent side="top" sideOffset={8}>
                    <BulletList className="gap-[0.5rem]">
                      {tab.info.map((info: string, index: number) => (
                        <BulletListItem key={index} type="dot">
                          {info}
                        </BulletListItem>
                      ))}
                    </BulletList>
                  </TooltipContent>
                </Tooltip>
              );
            }}
            renderDropdownItem={(tab, setActive, setVisibleStart, data, visibleCount) => {
              const idx = data.findIndex((t) => String(t.value) === String(tab.value));
              return (
                <Button
                  variant={'none'}
                  key={String(tab.value)}
                  onClick={() => {
                    setActive(String(tab.value));
                    if (idx !== -1) {
                      const page = Math.floor(idx / visibleCount);
                      setVisibleStart(page * visibleCount);
                    }
                  }}
                  className="min-h-[2.8rem]! w-full rounded-none hover:bg-[var(--color-warning-10)]"
                  style={idx > 0 ? { borderTop: '1px solid var(--color-gray-15)' } : undefined}
                >
                  <span className="flex items-start gap-2 w-full">
                    <span className="block">{tab.name}</span>
                    <span className="block">{`${tab.age}세(${tab.gender})`}</span>
                  </span>
                </Button>
              );
            }}
          >
            <Gcol variant={'box-round-b'} placement={'ss'} className={`${!isHeightExpanded ? '' : 'hidden'}`}>
              <FormTable caption="취급자 정보" variant={'head'}>
                <FormRow className="w-full [&>div]:w-full">
                  <FormCell
                    title={isMultiDesign ? '동시설계' : '설계번호'}
                    className="min-w-[6.4rem]"
                    tdClassName="justify-between w-full"
                  >
                    {isMultiDesign ? (
                      <RadioGroup
                        className="gap-2"
                        width={'auto'}
                        errorMsg="하나를 선택해주세요."
                        errorPs="bl"
                        onValueChange={() => {}}
                      >
                        <RadioGroupItem color="primary" id="radio1" size="md" value="LA123456789012" variant="button">
                          LA123456789012
                        </RadioGroupItem>
                        <RadioGroupItem color="primary" id="radio2" size="md" value="LA123456789013" variant="button">
                          LA123456789012
                        </RadioGroupItem>
                      </RadioGroup>
                    ) : (
                      <Input width={200} value={'LA123456789012'} size={'md'} variant="ghost" readOnly />
                    )}

                    <Grow className="flex items-center gap-1">
                      <Button
                        variant={'outlined'}
                        color={'gray'}
                        size={'md'}
                        onClick={() => setIsMultiDesign(!isMultiDesign)}
                      >
                        진단결과
                      </Button>
                      <Button variant={'outlined'} color={'gray'} size={'md'}>
                        적부결과
                      </Button>
                      <Button variant={'outlined'} color={'gray'} size={'md'}>
                        누적위험
                      </Button>
                      <Button variant={'outlined'} color={'gray'} size={'md'}>
                        위험체크리스트
                      </Button>
                      <Button variant={'outlined'} color={'gray'} size={'md'}>
                        공장업종확인
                      </Button>
                      <Button variant={'outlined'} color={'gray'} size={'md'}>
                        재물실사보고서
                      </Button>
                    </Grow>
                  </FormCell>
                </FormRow>

                <FormRow className="grid grid-cols-[1f]">
                  <FormCell
                    title={'심사구분'}
                    className="min-w-[6.4rem]"
                    tdStyle={{ width: '100%' }}
                    tdClassName="w-full"
                  >
                    <Grid className="w-full grid-cols-[11.3rem_auto_1fr_minmax(19rem,1fr)_11rem] gap-1">
                      <Input aria-label="심사구분1" width={'full'} value={'신계약'} size={'md'} readOnly />
                      <NativeSelect aria-label="심사구분2" width={'auto'}>
                        {[
                          { label: '설계심사', value: '설계심사' },
                          { label: '설계심사2', value: '설계심사2' },
                          { label: '설계심사3', value: '설계심사3' },
                        ].map((option) => (
                          <NativeSelectOption key={option.value} value={option.value}>
                            {option.label}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      <Input aria-label="심사구분3" width={'full'} value={'심사요청불가'} readOnly />
                      <Input aria-label="심사구분4" width={'full'} value={''} readOnly />
                      <Checkbox>사후적부 대체</Checkbox>
                    </Grid>
                  </FormCell>
                </FormRow>
                <FormRow className="grid grid-cols-[1fr_auto] gap-3">
                  <FormCell title={'심사처리자'} className="min-w-[6.4rem]" tdStyle={{ flex: 1 }} tdClassName="w-full">
                    <Grid className="w-full grid-cols-[1fr_1fr_1fr] gap-1">
                      <Input aria-label="심사처리자1" width={'full'} value={''} readOnly />
                      <Input aria-label="심사처리자2" width={'full'} value={''} readOnly />
                      <Input aria-label="심사처리자3" width={'full'} value={''} readOnly />
                    </Grid>
                  </FormCell>
                  <FormCell title={'심사상태'} tdStyle={{ flex: 1 }} tdClassName="w-full">
                    <Grid className="w-full grid-cols-[minmax(15.8rem,1fr)_11rem] gap-1">
                      <Input aria-label="심사상태" width={'full'} value={''} readOnly />
                      <Checkbox>심사자배정</Checkbox>
                    </Grid>
                  </FormCell>
                </FormRow>
              </FormTable>
            </Gcol>
          </TabPager>

          <LayoutMainBody>
            <LayoutScrollWrap>
              <LayoutScrollItem>
                <Grid
                  className="w-full h-full grid-cols-[1fr_30.7rem] grid-rows-[minmax(0,1fr)] overflow-x-hidden"
                  gap={3}
                >
                  <Grid className="h-full grid-rows-[minmax(0,1fr)_auto] gap-3">
                    <Gcol className="h-full">
                      <ConTit>
                        <ConTitName>지침세부내용</ConTitName>
                        <Button variant={'outlined'} color={'gray'} size={'md'}>
                          지침확인
                        </Button>
                      </ConTit>
                      <div className="ag-theme-alpine">
                        <AgGridReact<AgGridRow>
                          key={gridKey}
                          rowData={rowData}
                          columnDefs={columnDefs}
                          getRowId={(params) => String(params.data.id)}
                          singleClickEdit={true}
                          rowSelection={{
                            mode: 'multiRow' as const,
                            checkboxes: false,
                            headerCheckbox: false,
                            enableClickSelection: false,
                            enableSelectionWithoutKeys: true,
                          }}
                          suppressRowHoverHighlight={false}
                          tooltipShowMode="whenTruncated"
                          tooltipShowDelay={0}
                          domLayout="normal"
                        />
                      </div>
                    </Gcol>

                    <Gcol className="h-full">
                      <ConTit>
                        <ConTitName>조건부 특약 가입</ConTitName>
                        <Grow>
                          <Button variant={'outlined'} color={'gray'} size={'md'}>
                            상세
                          </Button>
                          <Button variant={'outlined'} color={'gray'} size={'md'}>
                            무담보이력
                          </Button>
                        </Grow>
                      </ConTit>

                      <Table>
                        <TableBody>
                          <TableRow>
                            <TableCell className="w-[3rem] text-center">
                              <Checkbox size="md" disabled />
                            </TableCell>
                            <TableCell>특정 신체부위 질병 보장제한부 인수 특별약관</TableCell>
                          </TableRow>
                          <TableRow className="bg-[var(--color-gray-5)]">
                            <TableCell className="w-[3rem] text-center">
                              <Checkbox size="md" disabled checked />
                            </TableCell>
                            <TableCell>특정조건부(표준하체보험표할증) 특별약관</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Gcol>
                  </Grid>

                  {/* 심사결과안내 */}
                  <ChatResult
                    chatData={[
                      {
                        name: '심부산GA지점 박하늘별(6012345)',
                        title: '심사완료',
                        content: '고지보완 중 당뇨는 정상수치로 돌아와 이상없습니다',
                        date: '2024-06-28 14:30',
                        uw_name: 'UW심사팀 이한화(6020236)',
                        uw_title: '결제완료 / 특별인수조건부인수',
                        uw_content:
                          '고지유형:1형(일반고지형)<br /> ▶조건부인수<br /> ○부담보심사[갑상선 (11개월) 유방(유선 포함)(11개월)]<br /> ○표준하체(할증)',
                        uw_info: '계약자에게 보장제한 설정범위 및 사유(피보험자의 과거병력)을 설명해주시기 바랍니다.',
                        uw_state: ['감역', '할증'],
                        uw_date: '2024-06-28 14:30',
                        uw_detail: '상세보기 경로주소',
                      },
                      {
                        name: '2심부산GA지점 박하늘별(6012345)',
                        title: '심사완료',
                        content: '고지보완 중 당뇨는 정상수치로 돌아와 이상없습니다',
                        date: '2024-06-28 14:30',
                        uw_name: 'UW심사팀 이한화(6020236)',
                        uw_title: '결제완료 / 특별인수조건부인수',
                        uw_content:
                          '고지유형:1형(일반고지형)<br /> ▶조건부인수<br /> ○부담보심사[갑상선 (11개월) 유방(유선 포함)(11개월)]<br /> ○표준하체(할증)',
                        uw_info: '계약자에게 보장제한 설정범위 및 사유(피보험자의 과거병력)을 설명해주시기 바랍니다.',
                        uw_state: ['감역', '할증'],
                        uw_date: '2024-06-28 14:30',
                        uw_detail: '상세보기 경로주소',
                      },
                      {
                        name: '3심부산GA지점 박하늘별(6012345)',
                        title: '심사완료',
                        content: '고지보완 중 당뇨는 정상수치로 돌아와 이상없습니다',
                        date: '2024-06-28 14:30',
                        uw_name: 'UW심사팀 이한화(6020236)',
                        uw_title: '결제완료 / 특별인수조건부인수',
                        uw_content:
                          '고지유형:1형(일반고지형)<br /> ▶조건부인수<br /> ○부담보심사[갑상선 (11개월) 유방(유선 포함)(11개월)]<br /> ○표준하체(할증)',
                        uw_info: '계약자에게 보장제한 설정범위 및 사유(피보험자의 과거병력)을 설명해주시기 바랍니다.',
                        uw_state: ['감역', '할증'],
                        uw_date: '2024-06-28 14:30',
                        uw_detail: '상세보기 경로주소',
                      },
                    ]}
                  />
                </Grid>
              </LayoutScrollItem>
            </LayoutScrollWrap>
          </LayoutMainBody>

          <LayoutMainFoot>
            <MainBottom variant="box">
              <MainBottomItem>
                <Grow className="gap-1 relative">
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    이미지스캔
                  </Button>
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    건축물대장조회스캔
                  </Button>
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    사진/서류 알림톡
                  </Button>
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    체크리스트 알림톡
                  </Button>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant={'outlined'} color={'gray'} size={'xl'} only="icon">
                        <BtnPlusIcon />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent side="top" align="end" className="max-w-[42.5rem]" closeButton={true}>
                      <Grid className="w-full grid-cols-[1fr] gap-1">
                        <Button variant={'outlined'} color={'gray'} size={'xl'}>
                          진단/적부이력
                        </Button>
                        <Button variant={'outlined'} color={'gray'} size={'xl'}>
                          외부심사결과지요청
                        </Button>
                        <Button variant={'outlined'} color={'gray'} size={'xl'}>
                          진단적부예외
                        </Button>
                      </Grid>
                    </PopoverContent>
                  </Popover>
                </Grow>
                <Grow className="gap-1">
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    현장소통
                  </Button>
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    조건부수용
                  </Button>
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    긴급심사요청
                  </Button>
                  <Button variant={'outlined'} color={'gray'} size={'xl'}>
                    청약후심사요청
                  </Button>
                  <Button
                    variant={'outlined'}
                    size={'xl'}
                    color={'gray-light'}
                    className="is-dialog-view"
                    onClick={onClose}
                  >
                    닫기
                  </Button>
                </Grow>
              </MainBottomItem>
            </MainBottom>
          </LayoutMainFoot>
        </LayoutMain>
      }
    />
  );
}
