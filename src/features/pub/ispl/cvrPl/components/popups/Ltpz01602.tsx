/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import type { ColDef, ICellRendererParams } from 'ag-grid-enterprise';
import { AgGridReact } from 'ag-grid-react';
import { useImperativeHandle } from 'react';
import * as React from 'react';

import {
  calculateRichSelectWidth,
  createTooltipValueGetter,
  DatePickerCellEditor,
  editableSelectCellRenderer,
  numberValueFormatter,
  useDynamicColumnWidths,
  useEditableGrid,
} from '@aggrid';
import { Gcol, Grow, Typo } from '@atoms';
import { TableFold, TableFoldBody, TableFoldHead } from '@common/TableFold';
import { ZoomInIcon, ZoomOutIcon } from '@icons';
import { Button } from '@uiux/Button';

import '@/shared/lib/agGridPub';

// --- 골프용품손해(실손) 데이터 및 타입 ---
type GolfItemDataType = {
  id: number;
  isNew: boolean;
  isCheck: boolean;
  field01: string | number;
  field02: string | number;
  field03: string | number;
  field04: string | number;
};

const golfItemDummyData: GolfItemDataType[] = [
  {
    id: 1,
    isCheck: false,
    isNew: false,
    field01: '선택1',
    field02: '',
    field03: '',
    field04: '',
  },
  {
    id: 2,
    isCheck: false,
    isNew: false,
    field01: '선택',
    field02: '3대진단형',
    field03: '2026-03',
    field04: 3000,
  },
  {
    id: 3,
    isCheck: false,
    isNew: false,
    field01: '선택',
    field02: '3대진단형',
    field03: '2026-03',
    field04: 3000,
  },
];

// --- 시설소유(관리)자배상책임 데이터 및 타입 ---
type FacilityLiabilityDataType = {
  id: number;
  field01: string | number;
  field02: string | number;
  field03: string | number;
  field04: string | number;
  field05: string | number;
  field06: string | number;
  field07: string | number;
  field08: string | number;
  field09: string | number;
  field10: string | number;
};

const facilityLiabilityDummyData: FacilityLiabilityDataType[] = [
  {
    id: 1,
    field01: '',
    field02: 'TEXT',
    field03: '',
    field04: '',
    field05: '',
    field06: '',
    field07: '',
    field08: '',
    field09: '',
    field10: '선택',
  },
  {
    id: 2,
    field01: '',
    field02: 'TEXT',
    field03: '',
    field04: '',
    field05: '',
    field06: '',
    field07: '',
    field08: '',
    field09: '',
    field10: '-',
  },
];

const DEFAULT_SELECT_VALUES = ['선택', '선택1', '선택2'];

function createSelectCol<T>(
  col: Omit<ColDef<T>, 'cellEditor' | 'cellEditorParams' | 'cellRenderer'> & { values?: string[] }
): ColDef<T> {
  const { values = DEFAULT_SELECT_VALUES, ...rest } = col;
  return {
    cellClass: 'text-center editable-cell',
    editable: true,
    cellEditor: 'agRichSelectCellEditor',
    cellEditorParams: {
      values,
      valueListMaxWidth: calculateRichSelectWidth(values),
    },
    cellRenderer: (params: ICellRendererParams<T>) => editableSelectCellRenderer<T>({ ...params, align: 'center' }),
    ...rest,
  };
}

export type Ltpz01602Handle = {
  validate: () => boolean;
};

type Ltpz01602Props = {
  ref?: React.Ref<Ltpz01602Handle>;
};

const Ltpz01602 = ({ ref }: Ltpz01602Props) => {
  const { attributeColumnWidth } = useDynamicColumnWidths();

  // 1. 골프용품손해(실손) 그리드 (행추가·행삭제·필수값 검증)
  const golfGrid = useEditableGrid<GolfItemDataType>({
    initialRows: golfItemDummyData,
    createRow: (nextId) => ({
      id: nextId,
      isCheck: false,
      isNew: true,
      field01: '',
      field02: '',
      field03: '',
      field04: '',
    }),
    requiredRules: [
      { field: 'field01', label: '어린이놀이시설 배상책임 가입여부', message: '가입여부를 선택해 주세요.' },
      { field: 'field02', label: '브랜드명', message: '가입여부를 선택해 주세요.' },
      { field: 'field03', label: '구입년월', message: '가입여부를 선택해 주세요.' },
      {
        field: 'field04',
        label: '구입가격(만원)',
        message: '가입여부를 선택해 주세요.',
        isEmpty: (v) => v === '' || Number(v) <= 0,
      },
    ],
  });

  // 2. 시설소유(관리)자배상책임 그리드 (필수값 검증)
  const facilityGrid = useEditableGrid<FacilityLiabilityDataType>({
    initialRows: facilityLiabilityDummyData,
    requiredRules: [
      { field: 'field01', label: '업종구분' },
      { field: 'field02', label: '규모' },
      { field: 'field04', label: '규모' },
      { field: 'field06', label: '보상한도' },
      { field: 'field07', label: '자기부담금' },
      { field: 'field09', label: '트램플린 (에어바운스)' },
      {
        field: 'field10',
        label: '요양병원여부',
        isEmpty: (v, row) => {
          const isSelect = row.field10 !== '-' && row.field10 !== '해당없음';
          return isSelect && (!v || v === '선택');
        },
      },
    ],
  });

  useImperativeHandle(
    ref,
    () => ({
      validate: () => golfGrid.validate() && facilityGrid.validate(),
    }),
    [golfGrid.validate, facilityGrid.validate]
  );

  // 1. 골프용품손해 컬럼 정의
  const golfColumnDefs: ColDef<GolfItemDataType>[] = [
    {
      headerName: '순번',
      field: 'id',
      width: attributeColumnWidth(50),
      cellClass: 'text-center',
    },
    createSelectCol<GolfItemDataType>({
      headerName: '어린이놀이시설 배상책임 가입여부',
      field: 'field01',
      flex: 1,
      minWidth: attributeColumnWidth(120),
    }),
    {
      headerName: '브랜드명',
      field: 'field02',
      flex: 10,
      cellClass: 'text-left editable-cell',
      editable: true,
      tooltipValueGetter: createTooltipValueGetter<GolfItemDataType>({ field: 'field02' }),
    },
    {
      headerName: '구입년월',
      field: 'field03',
      flex: 1,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center editable-cell',
      cellEditor: DatePickerCellEditor,
      cellEditorParams: { monthOnly: true },
      editable: true,
    },
    {
      headerName: '구입가격(만원)',
      field: 'field04',
      flex: 1,
      minWidth: attributeColumnWidth(130),
      cellClass: 'text-right editable-cell',
      valueParser: (params) => Number(params.newValue) || 0,
      valueFormatter: numberValueFormatter,
      editable: true,
    },
  ];

  // 2. 시설소유(관리)자배상책임 컬럼 정의
  const facilityColumnDefs: ColDef<FacilityLiabilityDataType>[] = [
    createSelectCol<FacilityLiabilityDataType>({
      headerName: '업종구분',
      field: 'field01',
      flex: 10,
      minWidth: attributeColumnWidth(100),
    }),
    // 규모 4개 컬럼 1단 헤더 가로 병합 표시
    {
      headerName: '',
      headerClass: 'header-merge-left',
      field: 'field02',
      flex: 1,
      minWidth: attributeColumnWidth(90),
      cellClass: 'text-right editable-cell',
      editable: true,
      sortable: false,
      resizable: false,
    },
    {
      headerName: '규모',
      headerClass: 'header-merge-center',
      headerComponent: () => (
        <div className="absolute inset-y-0 right-0 translate-x-1/2 flex items-center justify-center whitespace-nowrap pointer-events-none">
          <span>규모</span>
        </div>
      ),
      field: 'field03',
      flex: 1,
      minWidth: attributeColumnWidth(40),
      cellClass: 'text-center',
      sortable: false,
      resizable: false,
    },
    {
      headerName: '',
      headerClass: 'header-merge-center',
      field: 'field04',
      flex: 1,
      minWidth: attributeColumnWidth(90),
      cellClass: 'text-right editable-cell',
      editable: true,
      sortable: false,
      resizable: false,
    },
    {
      headerName: '',
      headerClass: 'header-merge-right',
      field: 'field05',
      flex: 1,
      minWidth: attributeColumnWidth(40),
      cellClass: 'text-center',
      sortable: false,
      resizable: false,
    },
    createSelectCol<FacilityLiabilityDataType>({
      headerName: '보상한도',
      field: 'field06',
      flex: 1,
      minWidth: attributeColumnWidth(100),
    }),
    createSelectCol<FacilityLiabilityDataType>({
      headerName: '자기부담금',
      field: 'field07',
      flex: 1,
      minWidth: attributeColumnWidth(100),
    }),
    {
      headerName: '보험료',
      field: 'field08',
      flex: 1,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center',
      valueParser: (params) => Number(params.newValue) || 0,
      valueFormatter: numberValueFormatter,
    },
    createSelectCol<FacilityLiabilityDataType>({
      headerName: '트램플린 (에어바운스)',
      field: 'field09',
      flex: 1,
      minWidth: attributeColumnWidth(100),
    }),
    {
      headerName: '요양병원여부',
      field: 'field10',
      flex: 1,
      minWidth: attributeColumnWidth(90),
      cellClass: (params) => {
        // 조건: 예시로 '-' 또는 '해당없음'이 아닐 경우 셀렉트 활성화
        const isSelect = params.data?.field10 !== '-' && params.data?.field10 !== '해당없음';
        return isSelect ? 'text-center editable-cell' : 'text-center';
      },
      editable: (params) => params.data?.field10 !== '-' && params.data?.field10 !== '해당없음',
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: {
        values: ['선택', '여', '부'],
        valueListMaxWidth: calculateRichSelectWidth(['선택', '여', '부']),
      },
      cellRenderer: (params: ICellRendererParams<FacilityLiabilityDataType>) => {
        const isSelect = params.data?.field10 !== '-' && params.data?.field10 !== '해당없음';
        if (isSelect) {
          return editableSelectCellRenderer<FacilityLiabilityDataType>({ ...params, align: 'center' });
        }
        return params.value ?? '-';
      },
    },
  ];

  return (
    <>
      <TableFold className="grid-rows-[auto_1fr]">
        <TableFoldHead title="골프용품손해(실손)">
          <Grow>
            <Button color="gray" variant="outlined" onClick={golfGrid.addRow}>
              행추가
              <ZoomInIcon size={14} color={'var(--color-gray-60)'} />
            </Button>
            <Button color="gray" variant="outlined" onClick={golfGrid.deleteSelectedRows}>
              행삭제
              <ZoomOutIcon size={14} color={'var(--color-gray-60)'} />
            </Button>
          </Grow>
        </TableFoldHead>
        <TableFoldBody>
          <div className="ag-theme-alpine inner-scroll" data-row={golfGrid.rowData.length}>
            <AgGridReact<GolfItemDataType>
              {...golfGrid.gridProps}
              columnDefs={golfColumnDefs}
              getRowClass={(params) => (params.data?.isNew ? 'ag-row-new' : '')}
            />
          </div>
        </TableFoldBody>
      </TableFold>

      <TableFold>
        <TableFoldHead title="시설소유(관리)자배상책임" />
        <TableFoldBody className="gap-2">
          <div className="ag-theme-alpine inner-scroll" data-row={facilityGrid.rowData.length}>
            <AgGridReact<FacilityLiabilityDataType>
              {...facilityGrid.gridProps}
              columnDefs={facilityColumnDefs}
              defaultColDef={{ sortable: false, suppressMovable: true }}
              suppressMovableColumns={true}
            />
          </div>
          <Gcol variant={'box-info'} placement={'ss'} className="w-full">
            <Typo variant={'body-sm'} icon={'info'}>
              해당업종의 면적은 ㎡단위(1평=3.3㎡)로 입력하시기 바랍니다.
            </Typo>
          </Gcol>
        </TableFoldBody>
      </TableFold>
    </>
  );
};

export default Ltpz01602;
