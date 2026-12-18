/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';
/* eslint-disable react/display-name */

import type {
  CellClassParams,
  CellClassRules,
  CellEditorSelectorResult,
  ColDef,
  EditableCallbackParams,
  ICellEditorParams,
  ICellRendererParams,
  IHeaderParams,
  PostSortRowsParams,
  ITooltipParams,
} from 'ag-grid-enterprise';
import { AgGridReact } from 'ag-grid-react';
import * as React from 'react';
import { DialogBottomInfo } from '@/shared/components/common/DialogBottomInfo';
import { createExpiryCellRenderer } from '@/shared/components/grid/CellRenderers';
import { useTabs } from '@/shared/hooks/useTabs';
import { AgGridEmptyComponent, DatePickerCellEditor, useDynamicColumnWidths } from '@aggrid';
import { Gcol, Grow, Typo, Grid } from '@atoms';
import { BulletItem } from '@common/BulletList';
import { DatePickerInput } from '@common/DatePicker';
import { FormCell, FormRow, FormTable } from '@common/FormTable';
import { TabPager } from '@common/TabPager';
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

import '@/shared/lib/agGridPub';

/**
 * ============================================================================
 * [LTPZ063 유사계약현황 팝업 - 개발 반영 가이드]
 * ============================================================================
 * 1. 행 규칙은 하단 `ROW_CONFIGS` 표 1곳에서 모두 관리합니다.
 *    (각 행의 정렬, 편집 가능 탭, 단위, 2분할/체크박스/에디터 타입을 한눈에 확인)
 * 2. 탭 3개(승환계약정보 / 정상계약정보 / 추가계약정보)는 동일한 그리드 구조이며,
 *    `<AgGridReact key={activeTab} />` 1개로 전환하므로 별도 `colId`가 필요 없습니다.
 * 3. 주요 커스텀 CSS 클래스 (`src/shared/styles/agGridRe.css`, `globals.css`)
 *    - `editable-cell`   : 편집 가능 셀 연하늘 배경 (`--color-information-5`)
 *    - `split-dual-cell` : 2분할 셀(해약환급률/예정이자율) 패딩 0 + flex 100% 채움
 *    - `truncate-no`     : 말줄임(`...`) 없이 영역 초과 시 깔끔하게 자름 (툴팁과 조합)
 *    - `ag-border-t`     : 상단 탭과 맞닿는 그리드 상단선 중복 제거
 *    - `ag-border-r`     : 마지막 컬럼 우측 세로선 강제 표시
 *    - `inner-scroll`    : `data-row`와 조합해 헤더 sticky + 내부 세로 스크롤 적용
 * ============================================================================
 */

type TabKey = 'value1' | 'value2' | 'value3';
type LTPZ051Tab = { name: string; value: TabKey; label: string };

const DATA_TABS: LTPZ051Tab[] = [
  { name: '승환계약정보 (0건)', value: 'value1', label: '승환계약정보 (0건)' },
  { name: '정상계약정보 (0건)', value: 'value2', label: '정상계약정보 (0건)' },
  { name: '추가계약정보 (0건)', value: 'value3', label: '추가계약정보 (0건)' },
];

export type SwitchContractItem = {
  id: string;
  name: string;
  isOur: boolean;
  company: string;
  productName: string;
  status: string;
  insured: string;
  period: string;
  premium: string;
  payPeriod: string;
  coverage: string;
  amount: string;
  refund: string;
  refundYm: string;
  rate: string;
  rateYm: string;
  purpose: string;
  exemption: string;
  isSwitch: boolean;
};

export type ExternalContractItem = {
  id: string;
  company: string;
  productName: string;
  status: string;
  insured: string;
  period: string;
  premium: string;
  payPeriod: string;
  coverage: string;
  amount: string;
  refund: string;
  refundYm: string;
  rate: string;
  rateYm: string;
  purpose: string;
  exemption: string;
  isSwitch: boolean;
};

type ContractItem = ExternalContractItem & {
  name?: string;
  isOur?: boolean;
};

type RowFieldKey = keyof Omit<ExternalContractItem, 'id' | 'amount' | 'refundYm' | 'rateYm'>;
type GridCellValue = string | number | boolean | null | undefined;

type GridRow = {
  id: number;
  rowKey: RowFieldKey;
  type: string;
  ourInsurance1: string;
  baseYm?: string;
  [contractField: string]: GridCellValue;
};

type RowAlign = 'text' | 'numeric' | 'center';
type RowCellType = 'normal' | 'dual' | 'checkbox';
type Tab3EditorType = 'text' | 'select' | 'dateRange' | 'won' | 'payPeriod';

type RowConfig = {
  id: number;
  key: RowFieldKey;
  /** 기본 구분 라벨 (탭별로 다르면 tabLabels에서 덮어씀) */
  label: string;
  tabLabels?: Partial<Record<TabKey, string>>;
  /** 당사신규(좌측 고정) 컬럼 표시값 */
  ourVal: string;
  /**
   * 셀 정렬 규칙:
   * - `text`    : 표시는 중앙, 인라인 입력은 좌측 (`[&_.ag-input-field-input]:text-left`)
   * - `numeric` : 숫자 형태면 우측(`text-right`), 문구('적용이율 없음' 등)면 중앙(`text-center`)
   * - `center`  : 항상 중앙(`text-center`)
   */
  align: RowAlign;
  /** 편집/스타일(`editable-cell text-[#006ff2]`) 허용 범위: 전 탭('all') vs 탭3 전용('value3') */
  editableScope: 'all' | 'value3';
  /** 셀 렌더링 방식: 일반('normal') | 2분할('dual') | 체크박스('checkbox') */
  cellType: RowCellType;
  /** 표시/저장 시 자동 단위 보정 */
  unit?: 'won' | 'percent';
  /** 탭3(추가계약정보) 전용 인라인 에디터 종류 */
  tab3Editor?: Tab3EditorType;
  /** 탭3 `select` 에디터 옵션 목록 (지정 시 드롭다운 화살표 아이콘도 함께 노출) */
  selectOptions?: string[];
};

/**
 * ============================================================================
 * [행별 스타일 / 편집 / 에디터 통합 설정표]
 * - 기존 10여 개의 한글 문자열 Set/판별 함수를 이 설정표 1곳으로 통합했습니다.
 * - 행 스타일·편집 조건·에디터 수정 시 이 배열만 변경하면 전 탭에 일괄 반영됩니다.
 * ============================================================================
 */
const ROW_CONFIGS: RowConfig[] = [
  {
    id: 1,
    key: 'company',
    label: '보험회사명',
    ourVal: '한화손보',
    align: 'text',
    editableScope: 'value3',
    cellType: 'normal',
    tab3Editor: 'select',
    selectOptions: ['선택', '한화손보', '메리츠화재', '삼성화재', 'KB손보', 'DB손보'],
  },
  {
    id: 2,
    key: 'productName',
    label: '상품명',
    ourVal: '한화 여성간편건강보험 4.0',
    align: 'text',
    editableScope: 'value3',
    cellType: 'normal',
    tab3Editor: 'text',
  },
  {
    id: 3,
    key: 'status',
    label: '계약상태',
    tabLabels: { value1: '계약상태(발생일)' },
    ourVal: '청약중',
    align: 'center',
    editableScope: 'value3',
    cellType: 'normal',
    tab3Editor: 'select',
    selectOptions: ['선택', '계약상태', '정상', '실효', '해지', '철회', '피보험자'],
  },
  {
    id: 4,
    key: 'insured',
    label: '피보험자',
    ourVal: '홍길순',
    align: 'text',
    editableScope: 'value3',
    cellType: 'normal',
    tab3Editor: 'select',
    selectOptions: ['선택', '홍길동', '홍길순'],
  },
  {
    id: 5,
    key: 'period',
    label: '보험기간',
    ourVal: '2024-03-01 ~ 2026-03-31',
    align: 'center',
    editableScope: 'value3',
    cellType: 'normal',
    tab3Editor: 'dateRange',
  },
  {
    id: 6,
    key: 'premium',
    label: '보험료',
    ourVal: '165,000원',
    align: 'numeric',
    editableScope: 'value3',
    cellType: 'normal',
    unit: 'won',
    tab3Editor: 'won',
  },
  {
    id: 7,
    key: 'payPeriod',
    label: '납입주기/기간',
    ourVal: '월납/10년납',
    align: 'text',
    editableScope: 'value3',
    cellType: 'normal',
    tab3Editor: 'payPeriod',
  },
  {
    id: 8,
    key: 'coverage',
    label: '주요보장내용/보험가입금액',
    tabLabels: { value2: '주요보장내용/ 보험가입금액' },
    ourVal: '질병후유장해 3,000만원 등',
    align: 'text',
    editableScope: 'value3',
    cellType: 'normal',
    tab3Editor: 'text',
  },
  {
    id: 9,
    key: 'refund',
    label: '해약환급률/기준연월',
    ourVal: '신계약 해당사항 없음',
    align: 'numeric',
    editableScope: 'all',
    cellType: 'dual',
    unit: 'percent',
  },
  {
    id: 10,
    key: 'rate',
    label: '예정이자율 중 공시이율/기준연월',
    ourVal: '5.99%',
    align: 'numeric',
    editableScope: 'all',
    cellType: 'dual',
    unit: 'percent',
  },
  {
    id: 11,
    key: 'purpose',
    label: '보험목적',
    ourVal: '장기상해',
    align: 'text',
    editableScope: 'all',
    cellType: 'normal',
    tab3Editor: 'text',
  },
  {
    id: 12,
    key: 'exemption',
    label: '면책사유 및 면책사항',
    ourVal: '계약자,피보험자,수익자의 고의사고 등',
    align: 'text',
    editableScope: 'all',
    cellType: 'normal',
    tab3Editor: 'text',
  },
  {
    id: 13,
    key: 'isSwitch',
    label: '승환',
    tabLabels: { value2: '승환예정', value3: '승환(예정)' },
    ourVal: '',
    align: 'center',
    editableScope: 'all',
    cellType: 'checkbox',
  },
];

const ROW_CONFIG_MAP: Record<RowFieldKey, RowConfig> = Object.fromEntries(
  ROW_CONFIGS.map((config) => [config.key, config])
) as Record<RowFieldKey, RowConfig>;

const getRowConfig = (row: GridRow | undefined): RowConfig | undefined =>
  row ? ROW_CONFIG_MAP[row.rowKey] : undefined;

// ============================================================================
// [퍼블리싱 목업 데이터]
// ============================================================================
const INITIAL_SWITCH_CONTRACTS: SwitchContractItem[] = [
  {
    id: 'our_1',
    name: '당사기존',
    isOur: true,
    company: '111한화손보한화손보한화손보한화손보한화손보한화손보한화손보한화손보한화손보',
    productName:
      '11ㅇㅇ 간편보험 260ㅇㅇ 간편보험 260ㅇㅇ 간편보험 260ㅇㅇ 간편보험 260ㅇㅇ 간편보험 260ㅇㅇ 간편보험 260ㅇㅇ 간편보험 260ㅇㅇ 간편보험 2601',
    status: '해지(2024-03-01)',
    insured: '홍길순',
    period: '2024-03-01 ~ 2026-03-31',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '질병후유장해 3,000만원 질병후유장해 3,000만원 질병후유장해 3,000만원등',
    amount: '3,000만원',
    refund: '55.94',
    refundYm: '2024-03',
    rate: '15.99%',
    rateYm: '2024-06',
    purpose: '장기상해',
    exemption: '계약자,피보험자,수익자의 고의사고 계약자,피보험자,수익자의 고의사고 등',
    isSwitch: true,
  },
  {
    id: 'ext_1',
    name: '타사기존',
    isOur: false,
    company: '메리츠화재',
    productName: '(무)메리츠간편한355건강보험',
    status: '실효(2024-03-01)',
    insured: '홍길순',
    period: '2024-03-01 ~ 2026-03-31',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '유병자상해사망 3,000만원 등',
    amount: '3,000만원',
    refund: '55.94',
    refundYm: '2024-03',
    rate: '13%',
    rateYm: '2024-06',
    purpose: '',
    exemption: '',
    isSwitch: true,
  },
  {
    id: 'ext_2',
    name: '타사기존',
    isOur: false,
    company: '삼성화재',
    productName: '삼성간편건강보험',
    status: '철회(2024-03-01)',
    insured: '홍길순',
    period: '2025-12-15 ~ 2026-03-15',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '유병자상해사망 3,000만원 등',
    amount: '3,000만원',
    refund: '55.94',
    refundYm: '2024-03',
    rate: '',
    rateYm: '2024-06',
    purpose: '',
    exemption: '',
    isSwitch: false,
  },
];

const INITIAL_NORMAL_CONTRACTS: SwitchContractItem[] = [
  {
    id: 'our_1',
    name: '당사기존',
    isOur: true,
    company: '한화손보',
    productName: 'ㅇㅇ 간편보험 2601',
    status: '정상',
    insured: '홍길순',
    period: '2024-03-01 ~ 2026-03-31',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '질병후유장해 3,000만원 등',
    amount: '3,000만원',
    refund: '22.45',
    refundYm: '2024-03',
    rate: '5.99%',
    rateYm: '2024-03',
    purpose: '장기상해',
    exemption: '계약자,피보험자,수익자의 고의사고 등',
    isSwitch: true,
  },
  {
    id: 'ext_1',
    name: '타사기존',
    isOur: false,
    company: '메리츠화재',
    productName: '(무)메리츠간편한355건강보험',
    status: '정상',
    insured: '홍길순',
    period: '2024-03-01 ~ 2026-03-31',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '유병자상해사망 3,000만원 등',
    amount: '3,000만원',
    refund: '',
    refundYm: '2024-03',
    rate: '',
    rateYm: '2024-03',
    purpose: '',
    exemption: '',
    isSwitch: true,
  },
  {
    id: 'ext_2',
    name: '타사기존',
    isOur: false,
    company: '삼성화재',
    productName: '삼성간편건강보험',
    status: '정상',
    insured: '홍길순',
    period: '2025-12-15 ~ 2026-03-15',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '유병자상해사망 3,000만원 등',
    amount: '3,000만원',
    refund: '',
    refundYm: '2024-03',
    rate: '',
    rateYm: '2024-03',
    purpose: '',
    exemption: '',
    isSwitch: false,
  },
];

const INITIAL_EXTERNAL_CONTRACTS: ExternalContractItem[] = [
  {
    id: 'ext_1',
    company: '한화손보',
    productName: 'ㅇㅇ 간편보험 2601',
    status: '계약상태',
    insured: '홍길순',
    period: '2024-03-01 ~ 2026-03-31',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '유병자상해사망 3,000만원 등',
    amount: '3,000만원',
    refund: '55.99',
    refundYm: '2026-06',
    rate: '5.99%',
    rateYm: '2026-06',
    purpose: '장기상해',
    exemption: '계약자,피보험자,수익자의 고의사고 등',
    isSwitch: true,
  },
  {
    id: 'ext_2',
    company: '메리츠화재',
    productName: '(무)메리츠간편한355건강보험',
    status: '계약상태',
    insured: '홍길순',
    period: '2025-12-15 ~ 2026-03-15',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '유병자상해사망 3,000만원 등',
    amount: '3,000만원',
    refund: '55.99',
    refundYm: '2026-06',
    rate: '5.99%',
    rateYm: '2026-06',
    purpose: '장기상해',
    exemption: '계약자,피보험자,수익자의 고의사고 등',
    isSwitch: false,
  },
  {
    id: 'ext_3',
    company: '삼성화재',
    productName: '삼성간편건강보험',
    status: '계약상태',
    insured: '홍길동',
    period: '2025-12-15 ~ 2026-03-15',
    premium: '165,000원',
    payPeriod: '월납/10년납',
    coverage: '유병자상해사망 3,000만원 등',
    amount: '3,000만원',
    refund: '55.99',
    refundYm: '2026-06',
    rate: '5.99%',
    rateYm: '2026-06',
    purpose: '장기상해',
    exemption: '계약자,피보험자,수익자의 고의사고 등',
    isSwitch: false,
  },
];

// ============================================================================
// [공통 포맷 / 스타일 / 툴팁 유틸]
// ============================================================================

/** 천단위 콤마(,) 포맷 */
const formatNumberWithComma = (str: string): string => {
  const rawNum = str.replace(/[^0-9.-]/g, '');
  if (!rawNum || Number.isNaN(Number(rawNum))) return str;
  const parts = rawNum.split('.');
  parts[0] = Number(parts[0]).toLocaleString();
  return parts.join('.');
};

/** 숫자(콤마/소수점/부호) 또는 숫자+단위(%, 원) 형태인지 판별 -> 우측 정렬 및 `%` 부착 기준 */
const isNumericDisplayValue = (value: GridCellValue): boolean => {
  if (typeof value === 'number') return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /^-?[\d,]+(\.\d+)?\s*(%|원)?$/.test(trimmed);
};

/** 표시/저장 시 단위 문자열(`%`, `원`) 및 콤마 보정 (숫자가 아닌 문구에는 `%`를 붙이지 않음) */
const formatValueWithUnit = (row: GridRow | undefined, value: GridCellValue): GridCellValue => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return value;

  const unit = getRowConfig(row)?.unit;
  if (unit === 'percent') {
    if (!isNumericDisplayValue(trimmed)) return trimmed;
    return trimmed.endsWith('%') ? trimmed : `${trimmed}%`;
  }
  if (unit === 'won') {
    return `${formatNumberWithComma(trimmed.replace(/원/g, '').trim())}원`;
  }
  return value;
};

/** 현재 탭에서 편집/파란강조 대상 행인지 확인 */
const isEditableInTab = (row: GridRow | undefined, tab: TabKey): boolean => {
  const config = getRowConfig(row);
  if (!config) return false;
  return config.editableScope === 'all' || tab === 'value3';
};

/** 2분할 셀 우측 기준연월(YYYY-MM) 저장 필드명 (`ext_1` -> `ext_1BaseYm`) */
const getBaseYmField = (field: string | undefined): string => (field ? `${field}BaseYm` : 'baseYm');

/** 행 정렬(`align`) + 값(숫자/문구)에 따른 가로 정렬 클래스 (`text-right` | `text-center`) */
const getTextAlignClass = (row: GridRow | undefined, value: GridCellValue): string =>
  getRowConfig(row)?.align === 'numeric' && isNumericDisplayValue(value) ? 'text-right' : 'text-center';

/** 행 정렬(`align`) + 값(숫자/문구)에 따른 셀 클래스 (배경색 + 인라인 편집 인풋 정렬 담당) */
const getAlignmentClass = (row: GridRow | undefined, value: GridCellValue, isOurNew: boolean): string => {
  const align = getRowConfig(row)?.align ?? 'center';
  const bgClass = isOurNew ? ' bg-[var(--color-warning-5)]!' : '';

  if (align === 'text') {
    return `text-center [&_.ag-input-field-input]:text-left${bgClass} truncate-no`;
  }
  if (align === 'numeric' && isNumericDisplayValue(value)) {
    return `text-right [&_.ag-input-field-input]:text-right${bgClass} truncate-no`;
  }
  return `text-center [&_.ag-input-field-input]:text-center${bgClass} truncate-no`;
};

/** [당사신규 컬럼 전용] 좌측 고정 강조(연노랑 배경) 셀 클래스 */
const getOurNewCellClass = (params: CellClassParams<GridRow>): string =>
  getAlignmentClass(params.data, params.value as GridCellValue, true);

/** [당사기존 / 타사기존 컬럼 전용] 탭별 편집 가능 스타일(`editable-cell text-[#006ff2]`) + 2분할(`split-dual-cell`) 분기 */
const getCompareCellClass =
  (tab: TabKey) =>
  (params: CellClassParams<GridRow>): string => {
    const row = params.data;
    if (!row) return '';

    const config = getRowConfig(row);
    const editable = isEditableInTab(row, tab);

    if (config?.cellType === 'dual') {
      return editable ? 'split-dual-cell editable-cell text-[#006ff2]' : 'split-dual-cell';
    }

    const baseClass = getAlignmentClass(row, params.value as GridCellValue, false);
    return editable ? `${baseClass} editable-cell text-[#006ff2]` : baseClass;
  };

/** 2분할 행(해약환급률/예정이자율) 추가 클래스 규칙 */
const DUAL_CELL_CLASS_RULES: CellClassRules<GridRow> = {
  'px-2 text-left': ({ data }) => getRowConfig(data)?.cellType === 'dual',
};

/** 구분 컬럼 공통 스타일 (연회색 배경 + 굵은 좌측 정렬 + 긴 항목명 줄바꿈) */
const TYPE_COLUMN_CLASS = 'text-left font-bold bg-[var(--color-gray-5)]! leading-[1.1]! py-1 break-keep pl-[1.2rem]!';

const escapeSelectorAttr = (value: string): string =>
  typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(value) : value.replace(/["\\]/g, '\\$&');

/** 셀 텍스트가 실제 너비를 초과(`scrollWidth > clientWidth`)해 잘린 경우에만 툴팁 반환 */
const getTruncatedTooltipValue =
  (field: string) =>
  (params: ITooltipParams<GridRow>): string => {
    const rawValue = params.data?.[field] ?? params.valueFormatted ?? params.value ?? '';
    const text = String(rawValue).trim();
    if (!text) return '';

    if (typeof document !== 'undefined') {
      const rowId = params.node?.id;
      const rowIndex = params.node?.rowIndex;
      const colId = params.column && 'getColId' in params.column ? params.column.getColId() : field;

      let cellEl: HTMLElement | null = null;
      if (rowId) {
        cellEl = document.querySelector<HTMLElement>(
          `.ag-row[row-id="${escapeSelectorAttr(String(rowId))}"] .ag-cell[col-id="${escapeSelectorAttr(String(colId))}"]`
        );
      }
      if (!cellEl && rowIndex !== undefined && rowIndex !== null) {
        cellEl = document.querySelector<HTMLElement>(
          `.ag-row[row-index="${escapeSelectorAttr(String(rowIndex))}"] .ag-cell[col-id="${escapeSelectorAttr(String(colId))}"]`
        );
      }

      if (cellEl) {
        // 2겹 래퍼(renderCenteredTextCell)를 쓰는 셀은 안쪽 [data-cell-text]의 실제 넘침 여부로 잘림 판별
        const targetEl =
          cellEl.querySelector<HTMLElement>('[data-cell-text]') ??
          cellEl.querySelector<HTMLElement>('.ag-cell-value') ??
          cellEl;
        if (targetEl.scrollWidth <= targetEl.clientWidth + 1) {
          return '';
        }
      }
    }

    return text;
  };

/** 정렬 시에도 최하단 승환 체크박스 행(`isSwitch`) 위치 고정 */
const keepSwitchoverRowAtBottom = (params: PostSortRowsParams<GridRow>): void => {
  const switchRowIndex = params.nodes.findIndex((node) => node.data?.rowKey === 'isSwitch');
  if (switchRowIndex > -1) {
    const [switchRow] = params.nodes.splice(switchRowIndex, 1);
    params.nodes.push(switchRow);
  }
};

/** 탭별 계약 배열 -> 전치(행=항목, 열=계약) 그리드 rowData 생성 */
const buildRowData = (tab: TabKey, contracts: ContractItem[]): GridRow[] =>
  ROW_CONFIGS.map((config) => {
    const row: GridRow = {
      id: config.id,
      rowKey: config.key,
      type: config.tabLabels?.[tab] ?? config.label,
      ourInsurance1: config.ourVal,
    };

    contracts.forEach((contract) => {
      row[contract.id] = contract[config.key];
      if (config.key === 'refund') {
        row[getBaseYmField(contract.id)] = contract.refundYm;
      } else if (config.key === 'rate') {
        row[getBaseYmField(contract.id)] = contract.rateYm;
      }
    });

    return row;
  });

// ============================================================================
// [커스텀 셀 에디터 & 렌더러]
// ============================================================================

type SimpleCellEditorProps = {
  value?: GridCellValue;
  onValueChange?: (value: string) => void;
  stopEditing?: () => void;
};

/** [탭3 보험료 행 전용] '원' 단위 고정 + 천단위 콤마 입력 에디터 */
const WonUnitCellEditor = (props: SimpleCellEditorProps) => {
  const editorValue = props.value == null ? '' : formatNumberWithComma(String(props.value).replace(/원/g, '').trim());

  return (
    <div className="flex h-full w-full items-center gap-1 px-1 bg-white">
      <input
        className="ag-input-field-input ag-text-field-input w-full text-right outline-none focus:border-primary-500 border border-gray-300 rounded px-1 text-xs"
        value={editorValue}
        onChange={(event) => {
          const val = formatNumberWithComma(event.target.value.replace(/원/g, '').trim());
          props.onValueChange?.(val);
        }}
        onBlur={() => props.stopEditing?.()}
        autoFocus
      />
      <span className="shrink-0 text-xs">원</span>
    </div>
  );
};

/** [탭3 납입주기/기간 행 전용] '/' 구분자 기본 포함 입력 에디터 */
const PayPeriodCellEditor = (props: SimpleCellEditorProps) => {
  const initialVal = React.useMemo(() => {
    const raw = props.value == null ? '' : String(props.value).trim();
    if (!raw) return ' / ';
    return raw.includes('/') ? raw : `${raw} / `;
  }, [props.value]);

  const [editorValue, setEditorValue] = React.useState(initialVal);

  return (
    <div className="flex h-full w-full items-center px-1 bg-white">
      <input
        className="ag-input-field-input ag-text-field-input w-full text-center outline-none focus:border-primary-500 border border-gray-300 rounded px-1 text-xs"
        value={editorValue}
        onChange={(event) => {
          const val = event.target.value;
          setEditorValue(val);
          props.onValueChange?.(val);
        }}
        onBlur={() => props.stopEditing?.()}
        autoFocus
      />
    </div>
  );
};

/** [탭3 보험기간 행 전용] 가운데 정렬 기간 선택(range) DatePicker 에디터 */
const RangeDatePickerCellEditor = (props: ICellEditorParams<GridRow> & { mode?: 'single' | 'range' }) => {
  const isRange = props.mode === 'range' || props.colDef?.cellEditorParams?.mode === 'range';
  const mergedProps: ICellEditorParams<GridRow> = {
    ...props,
    colDef: {
      ...props.colDef,
      cellEditorParams: {
        ...props.colDef?.cellEditorParams,
        mode: isRange ? 'range' : 'single',
      },
    },
  };

  return (
    <div className="flex w-full h-full items-center justify-center mx-auto [&_.cp-datepicker]:mx-auto [&_.cp-datepicker]:justify-center">
      <DatePickerCellEditor {...mergedProps} />
    </div>
  );
};

/** [탭3 전용] `ROW_CONFIGS` 기반 행별 에디터 분기 (`cellEditorSelector`) */
const getTab3CellEditorSelector = (params: EditableCallbackParams<GridRow>): CellEditorSelectorResult | undefined => {
  const config = getRowConfig(params.data);
  if (!config?.tab3Editor) return undefined;

  switch (config.tab3Editor) {
    case 'select':
      return { component: 'agSelectCellEditor', params: { values: config.selectOptions ?? [] } };
    case 'dateRange':
      return { component: RangeDatePickerCellEditor, params: { mode: 'range' } };
    case 'won':
      return { component: WonUnitCellEditor };
    case 'payPeriod':
      return { component: PayPeriodCellEditor };
    default:
      return undefined;
  }
};

const POPOVER_SELECTORS =
  '.rdp, .cp-datepicker, [data-radix-popper-content-wrapper], [data-radix-portal], option, select, [data-slot="popover-content"]';

/**
 * [전 탭 해약환급률 / 예정이자율 행 전용] 2분할 셀 렌더러
 * - 좌측(1fr): 비율(%) — 숫자면 우측정렬 + `%` 표시, 문구('적용이율 없음' 등)면 중앙정렬 + `%` 숨김
 * - 중앙(auto): 1px 세로 구분선 (`--color-gray-10`)
 * - 우측(1fr): 기준연월(`YYYY-MM`) — 클릭 시 `monthOnly` DatePicker 표시
 */
const DualSplitCellRenderer = (params: ICellRendererParams<GridRow>) => {
  const fieldKey = params.colDef?.field;
  const cellId = `${params.node?.id ?? ''}_${fieldKey ?? ''}`;
  const baseYmKey = getBaseYmField(fieldKey);

  const isPercentRow = getRowConfig(params.data)?.unit === 'percent';
  const unitSymbol = isPercentRow ? '%' : '';

  const rawValue = params.value == null ? '' : String(params.value);
  const leftContent = formatValueWithUnit(params.data, params.value as GridCellValue);
  const isLeftNumeric = isNumericDisplayValue(leftContent);
  const dateValue = String(params.data?.[baseYmKey] ?? params.data?.baseYm ?? '');

  const [isEditingLeft, setIsEditingLeft] = React.useState(false);
  const [isEditingRight, setIsEditingRight] = React.useState(false);
  const [editorValue, setEditorValue] = React.useState('');
  const containerRef = React.useRef<HTMLDivElement>(null);

  const handleSaveLeft = React.useCallback(
    (val: string) => {
      setIsEditingLeft(false);
      let finalVal = val.trim();
      if (finalVal.length > 0 && isPercentRow && isNumericDisplayValue(finalVal)) {
        finalVal = finalVal.endsWith('%') ? finalVal : `${finalVal}%`;
      }
      if (params.node && params.data && fieldKey) {
        params.node.setData({ ...params.data, [fieldKey]: finalVal });
      }
    },
    [fieldKey, isPercentRow, params.data, params.node]
  );

  // 다른 2분할 셀 클릭 시 현재 열린 입력/달력 닫기
  React.useEffect(() => {
    const handleCloseAll = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== cellId) {
        setIsEditingLeft(false);
        setIsEditingRight(false);
      }
    };
    window.addEventListener('close-all-split-cells', handleCloseAll);
    return () => window.removeEventListener('close-all-split-cells', handleCloseAll);
  }, [cellId]);

  // 셀 외부 클릭 시 자동 저장/닫기 (DatePicker 팝오버 내부 클릭은 제외)
  React.useEffect(() => {
    if (!isEditingLeft && !isEditingRight) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!containerRef.current || containerRef.current.contains(target)) return;
      if (target instanceof Element && target.closest(POPOVER_SELECTORS)) return;

      if (isEditingLeft) handleSaveLeft(editorValue);
      if (isEditingRight) setIsEditingRight(false);
    };

    document.addEventListener('pointerdown', handleClickOutside, true);
    return () => document.removeEventListener('pointerdown', handleClickOutside, true);
  }, [editorValue, handleSaveLeft, isEditingLeft, isEditingRight]);

  const handleStartLeftEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent('close-all-split-cells', { detail: cellId }));
    setEditorValue(isPercentRow ? rawValue.replace(/%/g, '').trim() : rawValue);
    setIsEditingLeft(true);
  };

  const handleDateChange = (val1: string | number | Date | undefined, val2?: string) => {
    let raw = '';
    if (typeof val1 === 'string') {
      raw = val1;
    } else if (typeof val2 === 'string') {
      raw = val2;
    } else if (typeof val1 === 'number') {
      const year = dateValue ? dateValue.slice(0, 4) : String(new Date().getFullYear());
      raw = `${year}-${String(val1).padStart(2, '0')}`;
    } else if (val1 instanceof Date) {
      raw = `${val1.getFullYear()}-${String(val1.getMonth() + 1).padStart(2, '0')}`;
    }

    if (params.node && params.data && raw) {
      const ymOnly = raw.replace(/[^0-9-]/g, '').slice(0, 7);
      params.node.setData({ ...params.data, baseYm: ymOnly, [baseYmKey]: ymOnly });
      params.api?.refreshCells({ rowNodes: [params.node], force: true });
    }
    setIsEditingRight(false);
  };

  const isEditorNumeric = editorValue.trim().length === 0 || isNumericDisplayValue(editorValue);

  return (
    <div ref={containerRef} className="w-full flex h-full items-center">
      <Grid className="w-full grid-cols-[1fr_auto_1fr] h-full">
        {/* 좌측: 비율(%) 영역 */}
        {isEditingLeft ? (
          <Grow placement={isEditorNumeric ? 'ec' : 'cc'} className={isEditorNumeric ? 'w-full pr-1' : 'w-full px-1'}>
            <input
              className={`ag-input-field-input ag-text-field-input min-w-0 flex-1 ${isEditorNumeric ? 'text-right!' : 'text-center!'} outline-none focus:border-primary-500 border border-gray-300 rounded px-1 text-xs`}
              value={editorValue}
              onChange={(event) => setEditorValue(event.target.value.replace(/%/g, ''))}
              onBlur={() => handleSaveLeft(editorValue)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveLeft(editorValue);
              }}
              autoFocus
            />
            {unitSymbol && isEditorNumeric && <span className="shrink-0 text-xs">{unitSymbol}</span>}
          </Grow>
        ) : (
          <Grow
            placement={isLeftNumeric ? 'ec' : 'cc'}
            className={isLeftNumeric ? 'w-full justify-end text-right pr-2' : 'w-full justify-center text-center'}
            onClick={handleStartLeftEdit}
          >
            {leftContent || '\u00A0'}
          </Grow>
        )}
        {/* 중앙 1px 세로 구분선 */}
        <div className="w-[1px] h-full bg-[var(--color-gray-10)]" />
        {/* 우측: 기준연월(YYYY-MM) 영역 */}
        {isEditingRight ? (
          <Grow className="">
            <div className="">
              <DatePickerInput
                value={dateValue}
                onChange={(date, formatted) => handleDateChange(formatted || date)}
                onMonthSelect={(month) => handleDateChange(month)}
                monthOnly={true}
                width="full"
              />
            </div>
          </Grow>
        ) : (
          <Grow
            className=""
            onClick={(e) => {
              e.stopPropagation();
              window.dispatchEvent(new CustomEvent('close-all-split-cells', { detail: cellId }));
              setIsEditingRight(true);
            }}
          >
            {dateValue || '\u00A0'}
          </Grow>
        )}
      </Grid>
    </div>
  );
};

const selectIconCellRenderer = createExpiryCellRenderer<GridRow>('center');

/**
 * [공통 텍스트 셀 렌더러] 2줄(`autoHeight`) 행에서도 세로 정중앙 + 뒤쪽 말줄임(`truncate-no`) 보장
 * - AG Grid 기본 `.ag-cell`(`display: inline-block` + 1줄 고정 `line-height`)을 건드리지 않고,
 *   바깥 `div(flex w-full h-full items-center)`가 세로 정중앙을,
 *   안쪽 `span(block flex-1 min-w-0 truncate-no)`이 가로 정렬(`text-center`/`text-right`)과 뒤쪽 잘림을 담당합니다.
 */
const renderCenteredTextCell = (row: GridRow | undefined, value: GridCellValue) => {
  const displayValue = formatValueWithUnit(row, value);
  const textAlignClass = getTextAlignClass(row, displayValue);

  return (
    <div className="flex w-full h-full items-center">
      <span data-cell-text className={`block flex-1 min-w-0 leading-normal truncate-no ${textAlignClass}`}>
        {displayValue}
      </span>
    </div>
  );
};

/** [당사신규 컬럼 전용] 2줄 행 세로 중앙 정렬 + 말줄임 지원 셀 렌더러 */
const ourNewCellRenderer = (params: ICellRendererParams<GridRow>) =>
  renderCenteredTextCell(params.data, params.value as GridCellValue);

/**
 * [전 탭 비교 컬럼 통합 셀 렌더러]
 * - `dual` 행       -> `DualSplitCellRenderer` (좌: 비율% | 우: 기준연월)
 * - `checkbox` 행   -> `Checkbox` (승환/승환예정/승환(예정))
 * - 탭3 `select` 행 -> 드롭다운 화살표 아이콘(`createExpiryCellRenderer`)
 * - 그 외 일반 행   -> 세로 중앙 + 단위 보정 텍스트(`renderCenteredTextCell`)
 */
const createCompareCellRenderer =
  (tab: TabKey, onToggleSwitch: (contractId: string, checked: boolean) => void) =>
  (params: ICellRendererParams<GridRow>) => {
    const config = getRowConfig(params.data);
    if (!config) return renderCenteredTextCell(params.data, params.value as GridCellValue);

    if (config.cellType === 'dual') {
      return <DualSplitCellRenderer {...params} />;
    }

    if (config.cellType === 'checkbox') {
      const fieldKey = params.colDef?.field;
      return (
        <Grow placement={'cc'} className="w-full h-full">
          <Checkbox
            checked={Boolean(params.value)}
            onCheckedChange={(checked) => {
              if (!fieldKey || !params.data) return;
              const nextChecked = checked === true;
              params.node?.setData({ ...params.data, [fieldKey]: nextChecked });
              onToggleSwitch(fieldKey, nextChecked);
            }}
            aria-label="승환(예정) 선택"
          />
        </Grow>
      );
    }

    if (tab === 'value3' && config.tab3Editor === 'select') {
      return selectIconCellRenderer(params);
    }

    return renderCenteredTextCell(params.data, params.value as GridCellValue);
  };

// ============================================================================
// [메인 팝업 컴포넌트]
// ============================================================================
export const Ltpz063 = () => {
  const { tabs, active, setActive } = useTabs(DATA_TABS);
  const activeTab: TabKey = active === 'value2' || active === 'value3' ? active : 'value1';

  const [switchContracts, setSwitchContracts] = React.useState<SwitchContractItem[]>(INITIAL_SWITCH_CONTRACTS);
  const [normalContracts, setNormalContracts] = React.useState<SwitchContractItem[]>(INITIAL_NORMAL_CONTRACTS);
  const [externalContracts, setExternalContracts] = React.useState<ExternalContractItem[]>(INITIAL_EXTERNAL_CONTRACTS);
  const { attributeColumnWidth } = useDynamicColumnWidths();

  // 탭3 타사계약 추가/삭제 핸들러
  const handleAddExternalContract = React.useCallback(() => {
    const newContract: ExternalContractItem = {
      id: `ext_${Date.now()}`,
      company: '선택',
      productName: '',
      status: '선택',
      insured: '선택',
      period: '',
      premium: '',
      payPeriod: ' / ',
      coverage: '',
      amount: '',
      refund: '',
      refundYm: '2026-06',
      rate: '',
      rateYm: '2026-06',
      purpose: '',
      exemption: '',
      isSwitch: false,
    };
    setExternalContracts((prev) => [...prev, newContract]);
  }, []);

  const handleDeleteExternalContract = React.useCallback((targetId: string) => {
    setExternalContracts((prev) => prev.filter((item) => item.id !== targetId));
  }, []);

  // 현재 탭의 승환 체크박스 상태 동기화
  const handleToggleSwitch = React.useCallback(
    (contractId: string, checked: boolean) => {
      const update = <T extends { id: string; isSwitch: boolean }>(prev: T[]) =>
        prev.map((item) => (item.id === contractId ? { ...item, isSwitch: checked } : item));

      if (activeTab === 'value1') setSwitchContracts(update);
      else if (activeTab === 'value2') setNormalContracts(update);
      else setExternalContracts(update);
    },
    [activeTab]
  );

  // [탭3 전용] 타사기존 헤더 ('타사기존' 라벨 + 삭제 버튼, `field`에서 계약 ID 추출)
  const ThirdGridHeaderWithDelete = React.useMemo(
    () => (props: IHeaderParams<GridRow>) => {
      const contractId = props.column?.getColDef().field ?? '';
      return (
        <Grow className="w-full" gap={2} placement={'cc'}>
          <span className="ag-header-cell-text">타사기존</span>
          <Button color="gray" variant="outlined" onClick={() => handleDeleteExternalContract(contractId)}>
            삭제
          </Button>
        </Grow>
      );
    },
    [handleDeleteExternalContract]
  );

  // 현재 활성 탭의 계약 목록 / 행 데이터 / 컬럼 정의를 공통 빌더 1곳에서 생성
  const activeContracts: ContractItem[] =
    activeTab === 'value1' ? switchContracts : activeTab === 'value2' ? normalContracts : externalContracts;

  const rowData = React.useMemo(() => buildRowData(activeTab, activeContracts), [activeTab, activeContracts]);

  const compareCellRenderer = React.useMemo(
    () => createCompareCellRenderer(activeTab, handleToggleSwitch),
    [activeTab, handleToggleSwitch]
  );

  const columnDefs: ColDef<GridRow>[] = React.useMemo(() => {
    const isTab3 = activeTab === 'value3';
    const compareCellClass = getCompareCellClass(activeTab);

    return [
      // [좌측 고정 1] 구분 컬럼 (탭1/2: 144px+flex, 탭3: 147px 고정)
      {
        headerName: '구분',
        field: 'type',
        pinned: 'left',
        ...(isTab3 ? { width: attributeColumnWidth(147) } : { flex: 1, width: attributeColumnWidth(144) }),
        cellClass: TYPE_COLUMN_CLASS,
        autoHeight: true,
        wrapText: true,
        tooltipValueGetter: getTruncatedTooltipValue('type'),
      },
      // [좌측 고정 2] 당사신규 컬럼 (전 탭 공통, 연노랑 배경 + 읽기전용 + 2줄 행 세로 중앙 정렬)
      {
        headerName: '당사신규',
        field: 'ourInsurance1',
        pinned: 'left',
        flex: 1,
        minWidth: attributeColumnWidth(242),
        cellClass: getOurNewCellClass,
        cellRenderer: ourNewCellRenderer,
        tooltipValueGetter: getTruncatedTooltipValue('ourInsurance1'),
      },
      // [비교 컬럼] 당사기존 / 타사기존 (탭3은 헤더 삭제 버튼 + 242px 고정폭 + 커스텀 에디터 활성화)
      ...activeContracts.map<ColDef<GridRow>>((contract) => ({
        headerName: isTab3 ? '타사기존' : (contract.name ?? '타사기존'),
        field: contract.id,
        flex: 1,
        minWidth: attributeColumnWidth(242),
        ...(isTab3 ? { maxWidth: attributeColumnWidth(242), headerComponent: ThirdGridHeaderWithDelete } : {}),
        cellClass: compareCellClass,
        cellClassRules: DUAL_CELL_CLASS_RULES,
        cellRenderer: compareCellRenderer,
        // 2분할(dual)과 체크박스(checkbox)는 커스텀 렌더러에서 직접 편집하므로 일반(normal) 행만 AG Grid editable 활성화
        editable: ({ data }) => isEditableInTab(data, activeTab) && getRowConfig(data)?.cellType === 'normal',
        ...(isTab3 ? { cellEditorSelector: getTab3CellEditorSelector } : {}),
        tooltipValueGetter: getTruncatedTooltipValue(contract.id),
      })),
    ];
  }, [activeContracts, activeTab, attributeColumnWidth, compareCellRenderer, ThirdGridHeaderWithDelete]);

  return (
    <Dialog open>
      {/* 팝업 크기: size="2xl", 고정 높이 h-[77.1rem] */}
      <DialogContent showCloseButton resizable={true} size="2xl" className="h-[77.1rem]">
        <DialogHeader>
          <DialogTitle>
            <Typo tag={'strong'} variant={'heading-lg'}>
              유사계약현황
            </Typo>
            <Typo tag={'p'} variant={'body-xl'}>
              (LTPZ063)
            </Typo>
          </DialogTitle>
        </DialogHeader>

        {/* 본문 3단 레이아웃: [요약 테이블(auto)] [주의사항(auto)] [탭+그리드(1fr)] */}
        <DialogSection className="grid-rows-[auto_auto_1fr]">
          <Grow className="w-full" variant="box-round" placement={'bwc'}>
            <FormTable
              variant={'head'}
              lineTop={false}
              caption="정액담보점검목록 조회"
              cols={['w-[6rem]', 'w-[auto]', 'w-[8rem]', 'w-[auto]']}
            >
              <FormRow>
                <FormCell title={'설계번호'}>
                  <b>LA01234567890</b>
                  <b>한화 더 건강한 한아름좋합보험2601</b>
                </FormCell>
                <FormCell title={'승환확인여부 대상'}>
                  <b>계약자 : 홍길동</b>
                </FormCell>
              </FormRow>
            </FormTable>
          </Grow>

          <Gcol className="w-full" placement="ss" variant="box-warning">
            <Typo icon="warning" variant="body-sm">
              1. 보험회사 면책사유 및 면책사항은 &apos;상품설명서 참조&apos;등의 단순 기재가 불가 (금감원 주의사항)
              <br />
              2. 조회기준일에 따라 일부 기존계약은 계약상태가 다르게 표기될 수 있음
              <br />
              3. 해약환급률 및 예정이자율은 전전월말 기준 자료이므로 최근 2개월 내 체결계약은 데이터가 없을 수 있음
              <b className="font-bold">(공란인 경우 고객 확인 후 기재 필수)</b>
              <br />
              4. 예정이자율은 금리연동형 상품의 경우 공시이율, 금리확정형 상품의 경우 적용이율이며,{' '}
              <b>이율 미적용 계약의 경우 &quot;적용이율 없음&quot; 으로 표기됨.</b>
            </Typo>
          </Gcol>

          <TabPager
            data={tabs}
            active={active}
            setActive={setActive}
            hasTableBelow={true}
            getValue={(t) => t.value}
            renderTab={(t) => t.label ?? t.value}
            visibleCount={4}
            removable={false}
            renderAfter={
              <Grow gap={2} placement={'sc'}>
                <Typo>(2026-03-30 12:32 기준 한국신용정보원 계약정보 조회)</Typo>
                <Button color="gray" variant="outlined" onClick={() => {}}>
                  재조회
                </Button>
              </Grow>
            }
          >
            {/* key={activeTab}으로 탭 전환 시 그리드 인스턴스를 새로 마운트 -> 별도 colId 없이 깔끔하게 동작 */}
            <div className="ag-theme-alpine ag-border-t inner-scroll ag-border-r" data-row={rowData.length}>
              <AgGridReact<GridRow>
                key={activeTab}
                getRowId={(params) => `${activeTab}-${params.data.id}`}
                noRowsOverlayComponent={AgGridEmptyComponent}
                rowData={rowData}
                columnDefs={columnDefs}
                postSortRows={keepSwitchoverRowAtBottom}
                singleClickEdit={true}
                defaultColDef={{ sortable: true, resizable: true }}
                rowClassRules={{}}
                domLayout="normal"
                animateRows={false}
                // 2겹 텍스트 래퍼([data-cell-text])의 실제 잘림 여부를 getTruncatedTooltipValue가 직접 판별하므로 standard 모드 사용
                tooltipShowMode="standard"
                tooltipShowDelay={0}
                alwaysShowVerticalScroll={true}
              />
            </div>
          </TabPager>
        </DialogSection>

        <DialogFooter>
          <DialogFooterArea className="grid grid-cols-[1fr_auto]">
            {/* 좌측: 탭2/탭3 전용 안내 문구 */}
            <Grow>
              {activeTab === 'value2' && (
                <BulletItem color="warning" size="sm" type="ref">
                  해약예정인 계약은 승환예정 체크박스 선택 후 저장해주시기 바랍니다.
                </BulletItem>
              )}
              {activeTab === 'value3' && (
                <BulletItem color="warning" size="sm" type="ref">
                  06.6월 이전 비교안내할 타 보험회사 계약이 있거나, 고객님께서 추가로 안내받고 싶어하는 계약이 있는 경우
                  작성해주세요.
                </BulletItem>
              )}
            </Grow>
            {/* 우측: 탭3 전용(불러오기, 타사승환추가) + 공통(저장, 닫기) */}
            <Grow>
              {activeTab === 'value3' && (
                <>
                  <Button variant={'outlined'} size={'xl'} color={'gray'}>
                    불러오기
                  </Button>
                  <Button variant={'outlined'} size={'xl'} color={'gray'} onClick={handleAddExternalContract}>
                    타사승환추가
                  </Button>
                </>
              )}
              <Button variant={'contained'} size={'xl'}>
                저장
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
  );
};

export default Ltpz063;
