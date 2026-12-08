/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import '@/shared/lib/agGridPub';
import type { ColDef } from 'ag-grid-enterprise';
import { AgGridReact } from 'ag-grid-react';
import { useState, useCallback } from 'react';
import { useFormFields } from '@/shared/hooks/useFormFields';
import { AgGridEmptyComponent, createTooltipValueGetter, useDynamicColumnWidths } from '@aggrid';
import { Divider, Gcol, Grid, Grow, Typo } from '@atoms';
import { BulletList, BulletListItem } from '@common/BulletList';
import { ConfirmDialog } from '@common/ConfirmDialog';
import { DialogBottomInfo } from '@common/DialogBottomInfo';
import { ErrorMsgGroup } from '@common/ErrorMsg';
import { FormCell, FormRow, FormTable } from '@common/FormTable';
import { TabPager } from '@common/TabPager';
import useMounted from '@hooks/useMounted';
import { Badge } from '@uiux/Badge';
import { Button } from '@uiux/Button';
import { Checkbox } from '@uiux/Checkbox';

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
import { Input } from '@uiux/Input';
import { NativeSelect, NativeSelectOption } from '@uiux/NativeSelect';
import { RadioGroup, RadioGroupItem } from '@uiux/RadioGroup';
import { Table, TableBody, TableRow, TableHead, TableCell } from '@uiux/Table';
import { Textarea } from '@uiux/Textarea';

// 출력물 데이터 타입 정의: 트리 구조를 위한 filePath와 각종 상태 값을 포함합니다.
type DummyDataType = {
  id: number;
  filePath: string[];
  field0: string;
  field1: string;
  field2: string;
  field3: string;
  field4: string;
  field5: string;
  field6: string;
  field7: string;
  field8: string;
  isCheck: boolean;
  disabled?: boolean;
  allDisabled?: boolean;
};
const DummyData: DummyDataType[] = [
  {
    id: 1,
    filePath: ['folderA'],
    field0: 'LA123456789012',
    field1:
      '가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서가입제안서 가입제안서',
    field2: '미리보기',
    field3: '고객용',
    field4: '미출력',
    field5: '비대상',
    field6: 'Y',
    field7: 'Y',
    field8: 'Y',
    isCheck: true,
    disabled: false,
    allDisabled: false,
  },
  {
    id: 2,
    filePath: ['folderA', 'folderA-1'],
    field0: 'LA123456789012',
    field1:
      '가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa가입제안서 adddfa',
    field2: '미리보기',
    field3: '고객용',
    field4: '미출력',
    field5: '비대상',
    field6: 'Y',
    field7: 'Y',
    field8: 'Y',
    isCheck: true,
    disabled: false,
    allDisabled: false,
  },
  {
    id: 3,
    filePath: ['folderB'],
    field0: 'LA123456789012',
    field1: '장기보험 가입설계서',
    field2: '미리보기',
    field3: '고객용',
    field4: '미출력',
    field5: '비대상',
    field6: 'Y',
    field7: 'Y',
    field8: 'Y',
    isCheck: false,
    disabled: false,
    allDisabled: false,
  },
  {
    id: 4,
    filePath: ['folderB', 'folderB-1'],
    field0: 'LA123456789012',
    field1: '장기보험 가입설계서 - 234234',
    field2: '미리보기',
    field3: '고객용',
    field4: '미출력',
    field5: '비대상',
    field6: 'Y',
    field7: 'Y',
    field8: 'Y',
    isCheck: false,
    disabled: false, // 선택 불가 예시
    allDisabled: false,
  },
  {
    id: 5,
    filePath: ['folderC'],
    field0: 'LA123456789012',
    field1: '장기보험 가입설계서 - 234234',
    field2: '미리보기',
    field3: '고객용',
    field4: '미출력',
    field5: '비대상',
    field6: 'Y',
    field7: 'Y',
    field8: 'Y',
    isCheck: false,
    disabled: false,
    allDisabled: false, // 선택 불가 예시
  },
  {
    id: 6,
    filePath: ['folderD'],
    field0: 'LA123456789012',
    field1: '장기보험 가입설계서 - 234234',
    field2: '미리보기',
    field3: '고객용',
    field4: '미출력',
    field5: '비대상',
    field6: 'Y',
    field7: 'Y',
    field8: 'Y',
    isCheck: false,
    disabled: false,
    allDisabled: false,
  },
  {
    id: 7,
    filePath: ['folderD', 'folderD-1'],
    field0: 'LA123456789012',
    field1: '장기보험 가입설계서 - 234234',
    field2: '미리보기',
    field3: '고객용',
    field4: '미출력',
    field5: '비대상',
    field6: 'Y',
    field7: 'Y',
    field8: 'Y',
    isCheck: false,
    disabled: false,
    allDisabled: false,
  },
];

/**
 * Ltpz001: 장기 보험의 각종 제안서 및 청약 서류를 조회하고, 프린트/이메일/팩스 등으로 발행하는 팝업입니다.
 */
const Ltpz001 = () => {
  // 2026-05-29 width 수정
  // 화면 배율에 따른 동적 컬럼 너비 계산 훅
  const { attributeColumnWidth } = useDynamicColumnWidths();
  const columnDefs: ColDef<DummyDataType>[] = [
    {
      headerName: '설계번호',
      field: 'field0',
      minWidth: attributeColumnWidth(110),
      flex: 2,
      lockPosition: 'left',
      valueFormatter: (params) => (params.node && params.node.level > 0 ? '' : String(params.value ?? '')),
    },
    {
      headerName: '미리보기',
      field: 'field2',
      minWidth: attributeColumnWidth(60),
      flex: 1,
      cellRenderer: () => (
        <Button variant={'text'} size={'lg'} color={'link'}>
          미리보기
        </Button>
      ),
    },
    {
      headerName: '출력방식',
      field: 'field3',
      minWidth: attributeColumnWidth(60),
      flex: 1,
    },
    {
      headerName: '출력여부',
      field: 'field4',
      minWidth: attributeColumnWidth(60),
      flex: 1,
    },
    {
      headerName: '스캔대상',
      field: 'field5',
      minWidth: attributeColumnWidth(60),
      flex: 1,
    },
    {
      headerName: '이메일',
      field: 'field6',
      minWidth: attributeColumnWidth(50),
      flex: 1,
    },
    {
      headerName: '팩스',
      field: 'field7',
      minWidth: attributeColumnWidth(30),
      flex: 1,
    },
    {
      headerName: '모바일',
      field: 'field8',
      minWidth: attributeColumnWidth(50),
      flex: 1,
    },
  ];

  const [rowData, setRowData] = useState<DummyDataType[]>(DummyData);

  // 2초 후 전체 rowData의 isCheck 값을 true로 변경 시뮬레이션 (useMounted 적용)
  useMounted(() => {
    const timer = setTimeout(() => {
      console.log('--- 2초 후 전체 체크 데이터 변경 ---');
      setRowData((prev) =>
        prev.map((item) => ({
          ...item,
          isCheck: true,
        }))
      );
    }, 2000);

    return () => clearTimeout(timer);
  });
  // 발행 방법별(이메일, 팩스 등) 입력 폼 상태 관리
  const [form, setFormField] = useFormFields({
    type01: '',
    emailId: '',
    emailDomain: 'hanhwa.com',
    faxArea: '02',
    faxMiddle: '',
    faxLast: '',
    mobileArea: '010',
    mobileMiddle: '',
    mobileLast: '',
    batchPrintOptions: ['고객용', '회사용'],
    agreementTypes: ['요약'],
    reportOptions: ['설계단계 안내', '고객 및 기계약 요약정보', '주요문의 FAQ 요약'],
  });

  const handleToggleOption = useCallback(
    (key: 'batchPrintOptions' | 'agreementTypes' | 'reportOptions', value: string, checked: boolean) => {
      const currentList = form[key];
      const nextList = checked ? [...currentList, value] : currentList.filter((item) => item !== value);
      setFormField(key, nextList);
    },
    [form, setFormField]
  );

  const [tabActive, setTabActive] = useState('tabP');
  const [confirmDialog1Open, setConfirmDialog1Open] = useState(false);
  const [confirmDialog2Open, setConfirmDialog2Open] = useState(false);
  const [confirmDialog3Open, setConfirmDialog3Open] = useState(false);
  const [confirmDialog4Open, setConfirmDialog4Open] = useState(false);

  type ScrIdcInfoData = {
    tabInfo: { value: string; label: string }[];
  };

  const [scrIdcInfoData, setScrIdcInfoData] = useState<ScrIdcInfoData>({
    tabInfo: [
      { value: 'tabP', label: '프린트' },
      { value: 'tabE', label: '이메일' },
      { value: 'tabF', label: '팩스' },
      { value: 'tabM', label: '모바일' },
      { value: 'tabPst', label: '우편' },
    ],
  });

  return (
    <>
      <Dialog open>
        <DialogContent showCloseButton resizable={true} size="2xl">
          <DialogHeader>
            <DialogTitle>
              <Typo tag={'strong'} variant={'heading-lg'}>
                장기출력물팝업
              </Typo>
              <Typo tag={'p'} variant={'body-xl'}>
                (LTPZ001)
              </Typo>
            </DialogTitle>
          </DialogHeader>

          <DialogSection className="grid-cols-[1fr_auto]">
            {/* 왼쪽 영역: 설계 정보 및 트리형 출력물 리스트 */}
            <Grid className="grid-rows-[1fr_auto] h-full gap-2">
              <div className=" w-full h-full relative min-h-[30rem] overflow-y-auto">
                <Gcol gap={2} placement={'ss'} className="absolute">
                  {/* 로그인계정: 상품지원팀 or IT팀에만 노출되는 영역 */}
                  <Grow placement="ss" className="w-full">
                    <Grow placement={'ss'} gap={2}>
                      <Typo tag={'h4'} variant={'heading-sm'}>
                        청약서발행이력
                      </Typo>
                      <RadioGroup defaultValue="실시간처리">
                        {[
                          { value: '실시간처리', label: '실시간처리' },
                          { value: '대용량처리', label: '대용량처리' },
                        ].map((option) => (
                          <RadioGroupItem key={option.value} value={option.value}>
                            {option.label}
                          </RadioGroupItem>
                        ))}
                      </RadioGroup>
                    </Grow>
                  </Grow>
                  {/* //로그인계정: 상품지원팀 or IT팀에만 노출되는 영역 */}

                  <Gcol gap={5} placement={'ss'} className="absolute">
                    {/* 설계 정보 요약 영역 (예시로 2회 반복 렌더링) */}
                    {[0, 1].map((idx) => (
                      <div className="ag-theme-alpine" key={idx}>
                        <AgGridReact<DummyDataType>
                          // 필수 props
                          noRowsOverlayComponent={AgGridEmptyComponent}
                          getRowId={(params) => String(params.data.id)}
                          rowData={rowData}
                          columnDefs={columnDefs}
                          defaultColDef={{
                            cellClass: 'text-center',
                          }}
                          domLayout="autoHeight"
                          // 트리 데이터 설정: filePath 배열을 기준으로 계층 구조 형성
                          treeData={true}
                          getDataPath={(row) => row.filePath}
                          groupDefaultExpanded={-1}
                          // 그룹 컬럼(출력물 명칭) 정의
                          autoGroupColumnDef={{
                            headerName: '출력물',
                            field: 'field1',
                            flex: 11,
                            cellClass: 'text-left',
                            valueFormatter: (params) => {
                              const value = String(params.value ?? '');
                              return params.node && params.node.level > 0 ? `└ ${value}` : value;
                            },
                            tooltipValueGetter: createTooltipValueGetter<DummyDataType>({ field: 'field1' }),
                          }}
                          // selection 설정
                          rowSelection={{
                            mode: 'multiRow',
                            groupSelects: 'descendants',
                            headerCheckbox: true,
                            checkboxes: true,
                            enableClickSelection: false,
                            isRowSelectable: (params) => !params.data?.disabled && !params.data?.allDisabled,
                          }}
                          selectionColumnDef={{
                            width: 30,
                            cellClass: 'text-center editable-cell',
                            lockPosition: false,
                          }}
                          initialState={{
                            columnOrder: {
                              orderedColIds: [
                                'field0',
                                'ag-Grid-SelectionColumn',
                                'ag-Grid-AutoColumn',
                                'field2',
                                'field3',
                                'field4',
                                'field5',
                                'field6',
                                'field7',
                                'field8',
                              ],
                            },
                          }}
                          onGridReady={(params) => {
                            params.api.forEachNode((node) => {
                              if (node.data?.isCheck) {
                                node.setSelected(true);
                              }
                            });
                          }}
                          onRowDataUpdated={(event) => {
                            // rowData 업데이트가 완료된 직후 isCheck 상태를 노드 선택 상태로 즉시 반영
                            event.api.forEachNode((node) => {
                              if (node.data?.isCheck) {
                                node.setSelected(true);
                              } else if (node.data) {
                                node.setSelected(false);
                              }
                            });
                            const selectedRows = event.api.getSelectedRows();
                            console.log('데이터 갱신 후 선택된 행:', selectedRows);
                          }}
                          tooltipShowMode="whenTruncated"
                          tooltipShowDelay={0}
                        />
                      </div>
                    ))}
                  </Gcol>
                </Gcol>
              </div>
              {/* 필수 스캔 대상 안내 문구 */}
              <Gcol variant={'box-warning'} placement={'ss'} className="w-full">
                <Typo variant={'body-sm'} icon={'warning'} weight={'bold'}>
                  기타 필수 스캔 대상 서류안내
                </Typo>
                {/* <Typo variant={'body-sm'} icon={'dot'} color={'gray'}>
                  실명증표사본, 실명증표진위여부확인서(법인), 실명증표진위여부확인서(법인대리인), 실소유자확인서류
                </Typo> */}
              </Gcol>
            </Grid>

            {/* 오른쪽 영역: 발행 방법 설정 (프린트, 이메일, 팩스, 모바일) */}
            <Grid gap={2} placement={'ss'} className="w-[26.4rem] shrink-0 grid-rows-[auto_1fr] overflow-hidden">
              <Typo tag={'h3'} variant={'heading-lg'}>
                발행방법
              </Typo>
              <TabPager
                data={scrIdcInfoData.tabInfo}
                active={tabActive}
                setActive={setTabActive}
                showPagination={false}
                visibleCount={5}
                getValue={(tab) => String(tab.value)}
                contentClass="overflow-y-auto relative bg-[var(--color-blue-gray-10)] rounded-b-[0.6rem] gray-scroll"
                renderTab={(tab) => <span>{tab.label}</span>}
              >
                <Gcol
                  className="h-full absolute px-2.5 py-3  after:[content:''] after:block after:min-h-[0.1rem] after:border after:w-full after:border-[transparent]"
                  gap={4}
                  placement={'ss'}
                >
                  {/* 1. 프린트 설정 */}
                  {tabActive === 'tabP' && (
                    <>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          인쇄타입
                        </Typo>
                        <RadioGroup defaultValue="단면">
                          {[
                            { value: '단면', label: '단면' },
                            { value: '양면', label: '양면' },
                          ].map((option) => (
                            <RadioGroupItem key={option.value} value={option.value}>
                              {option.label}
                            </RadioGroupItem>
                          ))}
                        </RadioGroup>
                      </Gcol>

                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          일괄출력
                        </Typo>
                        <Grow className="gap-3">
                          {[
                            { value: '고객용', label: '고객용' },
                            { value: '회사용', label: '회사용' },
                          ].map((option) => (
                            <Checkbox
                              key={option.value}
                              value={option.value}
                              checked={form.batchPrintOptions.includes(option.value)}
                              onCheckedChange={(checked) =>
                                handleToggleOption('batchPrintOptions', option.value, Boolean(checked))
                              }
                            >
                              {option.label}
                            </Checkbox>
                          ))}
                        </Grow>
                      </Gcol>

                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          계약체결동의서 유형
                        </Typo>
                        <Grow className="gap-3">
                          {[
                            { value: '요약', label: '요약' },
                            { value: '상세', label: '상세' },
                          ].map((option) => (
                            <Checkbox
                              key={option.value}
                              value={option.value}
                              checked={form.agreementTypes.includes(option.value)}
                              onCheckedChange={(checked) =>
                                handleToggleOption('agreementTypes', option.value, Boolean(checked))
                              }
                            >
                              {option.label}
                            </Checkbox>
                          ))}
                        </Grow>
                      </Gcol>

                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          마케팅 동의서 유형
                        </Typo>
                        <RadioGroup defaultValue="요약">
                          {[
                            { value: '요약', label: '요약' },
                            { value: '상세', label: '상세' },
                          ].map((option) => (
                            <RadioGroupItem key={option.value} value={option.value}>
                              {option.label}
                            </RadioGroupItem>
                          ))}
                        </RadioGroup>
                      </Gcol>

                      {/* 스캔 대상 서류의 출력 필요 상태 안내 */}
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          필수 스캔문서 출력일시
                        </Typo>
                        <BulletList type={'dash'} size={'sm'}>
                          <BulletListItem>
                            상품설명서: 미출력{' '}
                            <Badge color={'red'} className="ml-1">
                              출력필요
                            </Badge>
                          </BulletListItem>
                          <BulletListItem>
                            청약서류: 미출력{' '}
                            <Badge color={'red'} className="ml-1">
                              출력필요
                            </Badge>
                          </BulletListItem>
                          <BulletListItem>
                            계약체결동의서: 출력{' '}
                            <Badge color={'red'} className="ml-1">
                              출력필요
                            </Badge>
                          </BulletListItem>
                          <BulletListItem>고객확인서: 미출력</BulletListItem>
                          <BulletListItem>본인확인서(FATCA/CRS): 미출력</BulletListItem>
                        </BulletList>
                      </Gcol>
                    </>
                  )}
                  {/* 2. 이메일 설정 */}
                  {tabActive === 'tabE' && (
                    <>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          제목
                        </Typo>
                        <Textarea placeholder="제목을 입력해주세요." maxLength={100} resize={false} />
                      </Gcol>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          내용
                        </Typo>
                        <Textarea placeholder="내용을 입력해주세요." maxLength={100} resize={false} />
                      </Gcol>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          이메일
                        </Typo>
                        <Grow>
                          <Input
                            placeholder="이메일을 입력해주세요."
                            value={form.emailId}
                            onChange={(e) => setFormField('emailId', e.target.value)}
                          />
                          @
                          <NativeSelect
                            value={form.emailDomain}
                            onChange={(e) => setFormField('emailDomain', e.target.value)}
                          >
                            <NativeSelectOption value="">hanhwa.com</NativeSelectOption>
                            <NativeSelectOption value="gmail.com">gmail.com</NativeSelectOption>
                            <NativeSelectOption value="naver.com">naver.com</NativeSelectOption>
                          </NativeSelect>
                        </Grow>
                      </Gcol>
                      <Divider dir="row" className="w-full" />
                      <Gcol placement={'ss'}>
                        <Typo variant={'body-sm'} icon={'info'}>
                          <b>전송대상 출력물</b>
                        </Typo>
                        <BulletList size={'sm'}>
                          <BulletListItem>
                            LA01234567890_한화 운전자 상해 보험 무배당2601_가입제안서(상품설명요약)
                          </BulletListItem>
                        </BulletList>
                      </Gcol>
                    </>
                  )}
                  {/* 3. 팩스 설정 */}
                  {tabActive === 'tabF' && (
                    <>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          팩스번호
                        </Typo>
                        <ErrorMsgGroup>
                          <Grid className="grid-cols-[auto_auto_1fr_auto_1fr] w-full">
                            <NativeSelect
                              width={'auto'}
                              value={form.faxArea}
                              onChange={(e) => setFormField('faxArea', e.target.value)}
                            >
                              <NativeSelectOption value="">02</NativeSelectOption>
                              <NativeSelectOption value="031">031</NativeSelectOption>
                              <NativeSelectOption value="051">051</NativeSelectOption>
                            </NativeSelect>
                            -
                            <Input
                              maxLength={4}
                              value={form.faxMiddle}
                              error={true}
                              errorMsg="입력하세요"
                              onChange={(e) => setFormField('faxMiddle', e.target.value)}
                            />
                            -
                            <Input
                              maxLength={4}
                              value={form.faxLast}
                              error={true}
                              errorMsg="입력하세요"
                              onChange={(e) => setFormField('faxLast', e.target.value)}
                            />
                          </Grid>
                        </ErrorMsgGroup>
                      </Gcol>
                      <Divider dir="row" className="w-full" />
                      <Gcol placement={'ss'}>
                        <Typo variant={'body-sm'} icon={'info'}>
                          <b>전송대상 출력물</b>
                        </Typo>
                        <BulletList size={'sm'}>
                          <BulletListItem>
                            LA01234567890_한화 운전자 상해 보험 무배당2601_가입제안서(상품설명요약)
                          </BulletListItem>
                        </BulletList>
                      </Gcol>
                    </>
                  )}
                  {/* 4. 모바일 설정 (알림톡/한손愛) */}
                  {tabActive === 'tabM' && (
                    <>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          전송대상
                        </Typo>
                        <RadioGroup className="gap-[0.6rem] flex flex-col items-start" defaultValue="고객(계약자)전송">
                          {[
                            { value: '고객(계약자)전송', label: '고객(계약자)전송' },
                            { value: '고객(피보험자)전송', label: '고객(피보험자)전송' },
                            { value: '모집자 전송', label: '모집자 전송' },
                            { value: '접속자(현재 로그인 기준)전송', label: '접속자(현재 로그인 기준)전송' },
                          ].map((option) => (
                            <RadioGroupItem key={option.value} value={option.value}>
                              {option.label}
                            </RadioGroupItem>
                          ))}
                        </RadioGroup>
                      </Gcol>

                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          전송대상
                        </Typo>
                        <RadioGroup className="gap-[0.6rem] flex flex-col items-start" defaultValue="한손愛">
                          {[
                            { value: '알림톡(실패시 LMS)', label: '알림톡(실패시 LMS)' },
                            { value: '한손愛', label: '한손愛' },
                          ].map((option) => (
                            <RadioGroupItem key={option.value} value={option.value}>
                              {option.label}
                            </RadioGroupItem>
                          ))}
                        </RadioGroup>
                      </Gcol>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          수신자명
                        </Typo>
                        <Grow>
                          <Input value={'홍길동'} readOnly />
                        </Grow>
                      </Gcol>

                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          휴대폰번호
                        </Typo>
                        <Grid className="grid-cols-[auto_auto_1fr_auto_1fr] w-full">
                          <NativeSelect
                            value={form.mobileArea}
                            onChange={(e) => setFormField('mobileArea', e.target.value)}
                          >
                            <NativeSelectOption value="">010</NativeSelectOption>
                            <NativeSelectOption value="011">011</NativeSelectOption>
                            <NativeSelectOption value="016">016</NativeSelectOption>
                          </NativeSelect>
                          -
                          <Input
                            maxLength={4}
                            value={form.mobileMiddle}
                            onChange={(e) => setFormField('mobileMiddle', e.target.value)}
                          />
                          -
                          <Input
                            maxLength={4}
                            value={form.mobileLast}
                            onChange={(e) => setFormField('mobileLast', e.target.value)}
                          />
                        </Grid>
                      </Gcol>
                      <Divider dir="row" className="w-full" />
                      <Gcol placement={'ss'}>
                        <Typo variant={'body-sm'} icon={'info'}>
                          <b>전송대상 출력물</b>
                        </Typo>
                        <BulletList size={'sm'}>
                          <BulletListItem>
                            LA01234567890_한화 운전자 상해 보험 무배당2601_가입제안서(상품설명요약)
                          </BulletListItem>
                        </BulletList>
                      </Gcol>
                    </>
                  )}

                  {tabActive === 'tabPst' && (
                    <>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          전송대상
                        </Typo>
                        <Grow>
                          <Typo tag={'p'} variant={'body-sm'}>
                            계약자 전송
                          </Typo>
                        </Grow>
                      </Gcol>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          수신자명
                        </Typo>
                        <Grow>
                          <Input value={'홍길동'} readOnly />
                        </Grow>
                      </Gcol>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          주소 선택
                        </Typo>
                        <RadioGroup defaultValue="주소 선택" disabled>
                          {[
                            { value: '자택', label: '자택' },
                            { value: '직장', label: '직장' },
                          ].map((option) => (
                            <RadioGroupItem key={option.value} value={option.value}>
                              {option.label}
                            </RadioGroupItem>
                          ))}
                        </RadioGroup>
                      </Gcol>
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          주소 확인
                        </Typo>
                        <Grow>
                          <Typo tag={'p'} variant={'body-sm'}>
                            설계화면 內 계약추가사항 &gt; &gt; 고객확인정보_우편물수령처를 자택, 직장 중에 선택하셔야
                            우편발송 가능합니다.
                          </Typo>
                        </Grow>
                      </Gcol>
                      <Gcol placement={'ss'}>
                        <Typo variant={'body-sm'} icon={'info'}>
                          <b>우편신청관련 안내사항</b>
                        </Typo>
                        <BulletList size={'sm'}>
                          <BulletListItem>
                            우편으로 발송시 고객 도달시점까지 5일~7일 걸릴수 있습니다.<br></br> (실 계약체결내용과 내용
                            상이 가능성 高)
                          </BulletListItem>
                          <BulletListItem>계약자 변경시 다른 설계번호로 진행하시기 바랍니다.</BulletListItem>
                        </BulletList>
                      </Gcol>
                    </>
                  )}

                  {/* 공통: 리포트 내용 선택 옵션 */}
                  {tabActive !== 'tabPst' && (
                    <>
                      <Divider dir="row" className="w-full" />
                      <Gcol placement={'ss'} gap={2}>
                        <Typo tag={'h3'} variant={'heading-sm'}>
                          리포트내용선택
                        </Typo>
                        <Gcol className="gap-1.5" placement="ss">
                          {[
                            { value: '설계단계 안내', label: '설계단계 안내' },
                            { value: '고객 및 기계약 요약정보', label: '고객 및 기계약 요약정보' },
                            { value: '설계조건정보', label: '설계조건정보' },
                            { value: '발급서류 및 비발급서류 안내', label: '발급서류 및 비발급서류 안내' },
                            { value: '주요문의 FAQ 요약', label: '주요문의 FAQ 요약' },
                          ].map((option) => (
                            <Checkbox
                              key={option.value}
                              value={option.value}
                              checked={form.reportOptions.includes(option.value)}
                              onCheckedChange={(checked) =>
                                handleToggleOption('reportOptions', option.value, Boolean(checked))
                              }
                            >
                              {option.label}
                            </Checkbox>
                          ))}
                        </Gcol>
                      </Gcol>
                    </>
                  )}
                </Gcol>
              </TabPager>
            </Grid>
          </DialogSection>

          <DialogFooter>
            <DialogFooterArea>
              <Grow>
                <Button variant={'outlined'} size={'xl'} color={'gray'}>
                  간편출력
                </Button>
                <Button variant={'outlined'} size={'xl'} color={'gray'}>
                  PDF저장
                </Button>

                {/* test 용 */}
                <Grow className="absolute bottom-[-2.6rem] z-[10000] left-[50%]">
                  <Button
                    variant={'outlined'}
                    size={'sm'}
                    color={'gray-light'}
                    onClick={() => {
                      setConfirmDialog1Open(true);
                    }}
                  >
                    출력안하고 닫을 경우
                  </Button>
                  <Button
                    variant={'outlined'}
                    size={'sm'}
                    color={'gray-light'}
                    onClick={() => {
                      setConfirmDialog2Open(true);
                    }}
                  >
                    모바일 접수상황
                  </Button>
                  <Button
                    variant={'outlined'}
                    size={'sm'}
                    color={'gray-light'}
                    onClick={() => {
                      setConfirmDialog3Open(true);
                    }}
                  >
                    팩스 접수상황
                  </Button>
                  <Button
                    variant={'outlined'}
                    size={'sm'}
                    color={'gray-light'}
                    onClick={() => {
                      setConfirmDialog4Open(true);
                    }}
                  >
                    이메일 접수상황
                  </Button>
                </Grow>
              </Grow>
              <Grow>
                <Button variant={'outlined'} size={'xl'} color={'gray'}>
                  양식미리보기
                </Button>
                <Button variant={'contained'} size={'xl'}>
                  발행
                </Button>

                <DialogClose asChild>
                  <Button variant={'outlined'} size={'xl'} color={'gray-light'}>
                    닫기
                  </Button>
                </DialogClose>
              </Grow>
            </DialogFooterArea>
            <DialogBottomInfo />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDialog1Open}
        onOpenChange={setConfirmDialog1Open}
        description={
          <Gcol placement="ss" gap={3}>
            <Typo variant={'body-md'}>
              청약서, 상품설명서, 비교안내확인서, 고객확인서(자금세탁방지)
              <br />
              출력 이력이 저장되지 않았습니다.
            </Typo>
            <Typo variant={'body-md'}>
              <b>출력이력이 없는 경우 스캔이 불가</b>하니 <b className="text-[var(--color-primary-50)]">재발행 후</b>
              <br /> 진행하실 바립니다.
            </Typo>
          </Gcol>
        }
        confirmLabel="확인"
        tone="info"
      />

      <ConfirmDialog
        open={confirmDialog2Open}
        onOpenChange={setConfirmDialog2Open}
        description={
          <Gcol placement="ss" gap={3}>
            <Typo variant={'body-lg'}>
              <b>{'모바일'}</b> <b className="text-[var(--color-primary-50)]">{'3'}건</b>의 전송 요청이 접수되었습니다.
            </Typo>

            <Gcol placement="ss" gap={1}>
              <Grow placement="ec" className="w-full">
                <Typo variant={'body-sm'} color={'primary'}>
                  전송 성공: {'3'}
                </Typo>
              </Grow>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableHead>받는번호</TableHead>
                    <TableCell> {'010-0000-0000'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Gcol>
            <Gcol placement="ss" gap={1}>
              <Grow placement="ec" className="w-full">
                <Typo variant={'body-sm'} color={'primary'}>
                  전송 실패: {'3'}
                </Typo>
              </Grow>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableHead>받는번호</TableHead>
                    <TableCell> {'010-0000-0000'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Gcol>
          </Gcol>
        }
        confirmLabel="확인"
        tone="info"
      />

      <ConfirmDialog
        open={confirmDialog3Open}
        onOpenChange={setConfirmDialog3Open}
        description={
          <Gcol placement="ss" gap={3}>
            <Typo variant={'body-lg'}>
              <b>{'팩스'}</b> <b className="text-[var(--color-primary-50)]">{'3'}건</b>의 전송 요청이 접수되었습니다.
              <br />
              실제 전송 처리시간은 수신측 상태에 따라 달라질 수 있습니다.
            </Typo>

            <Gcol placement="ss" gap={1}>
              <Grow placement="ec" className="w-full">
                <Typo variant={'body-sm'} color={'primary'}>
                  전송 성공: {'3'}
                </Typo>
              </Grow>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableHead>받는번호</TableHead>
                    <TableCell> {'010-0000-0000'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Gcol>
            <Gcol placement="ss" gap={1}>
              <Grow placement="ec" className="w-full">
                <Typo variant={'body-sm'} color={'primary'}>
                  전송 실패: {'3'}
                </Typo>
              </Grow>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableHead>받는번호</TableHead>
                    <TableCell> {'010-0000-0000'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Gcol>
          </Gcol>
        }
        confirmLabel="확인"
        tone="info"
      />
      <ConfirmDialog
        open={confirmDialog4Open}
        onOpenChange={setConfirmDialog4Open}
        description={
          <Gcol placement="ss" gap={3}>
            <Typo variant={'body-lg'}>
              <b>{'이메일'}</b> <b className="text-[var(--color-primary-50)]">{'3'}건</b>의 전송 요청이 접수되었습니다.
              <br />
              실제 전송 처리시간은 수신측 상태에 따라 달라질 수 있습니다.
            </Typo>

            <Gcol placement="ss" gap={1}>
              <Grow placement="ec" className="w-full">
                <Typo variant={'body-sm'} color={'primary'}>
                  전송 성공: {'3'}
                </Typo>
              </Grow>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableHead>받는번호</TableHead>
                    <TableCell> {'010-0000-0000'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Gcol>
            <Gcol placement="ss" gap={1}>
              <Grow placement="ec" className="w-full">
                <Typo variant={'body-sm'} color={'primary'}>
                  전송 실패: {'3'}
                </Typo>
              </Grow>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableHead>받는번호</TableHead>
                    <TableCell> {'010-0000-0000'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead>설계번호</TableHead>
                    <TableCell> {'LA123456789012'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Gcol>
          </Gcol>
        }
        confirmLabel="확인"
        tone="info"
      />
    </>
  );
};

export default Ltpz001;
