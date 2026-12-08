/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import type { CellClickedEvent, CellValueChangedEvent, ColDef, GridApi, ICellRendererParams } from 'ag-grid-enterprise';
import { AgGridReact } from 'ag-grid-react';
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as React from 'react';

import useMounted from '@/shared/hooks/useMounted';
import {
  AgGridEmptyComponent,
  calculateRichSelectWidth,
  createTooltipValueGetter,
  DatePickerCellEditor,
  editableSelectCellRenderer,
  hideCellTooltip,
  numberValueFormatter,
  showCellTooltip,
  useDynamicColumnWidths,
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
    field01: '선택',
    field02: '3대진단형3대진단형3대진단형3대진단형',
    field03: '2026-04',
    field04: 3000,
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

type GridCellError<T> = {
  rowId: number;
  field: keyof T & string;
  message: string;
};

type RequiredFieldRule<T> = {
  field: keyof T & string;
  label: string;
  isEmpty: (value: T[keyof T], row: T) => boolean;
};

export type Ltpz01602Handle = {
  validate: () => boolean;
};

type Ltpz01602Props = {
  ref?: React.Ref<Ltpz01602Handle>;
};

const ERROR_CELL_CLASS = 'border! border-[var(--color-danger-50)]! bg-[#fff5f5]!';

const Ltpz01602 = ({ ref }: Ltpz01602Props) => {
  // 1. 골프용품손해 state & handlers
  const [golfRowData, setGolfRowData] = useState<GolfItemDataType[]>(golfItemDummyData);
  const [golfError, setGolfError] = useState<GridCellError<GolfItemDataType> | null>(null);
  const golfGridApiRef = useRef<GridApi<GolfItemDataType> | null>(null);
  const golfGridWrapRef = useRef<HTMLDivElement | null>(null);

  // 2. 시설소유(관리)자배상책임 state & handlers
  const [facilityRowData, setFacilityRowData] = useState<FacilityLiabilityDataType[]>(facilityLiabilityDummyData);
  const [facilityError, setFacilityError] = useState<GridCellError<FacilityLiabilityDataType> | null>(null);
  const facilityGridApiRef = useRef<GridApi<FacilityLiabilityDataType> | null>(null);
  const facilityGridWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    golfGridApiRef.current?.refreshCells({ force: true });
  }, [golfError]);

  useEffect(() => {
    facilityGridApiRef.current?.refreshCells({ force: true });
  }, [facilityError]);

  useMounted(
    () => {},
    () => {
      hideCellTooltip();
    }
  );

  const handleDeleteRow = useCallback(() => {
    const gridApi = golfGridApiRef.current;
    if (!gridApi) return;

    const selectedIds = new Set(
      gridApi
        .getSelectedNodes()
        .map((node) => node.data?.id)
        .filter((id) => id !== undefined)
    );
    if (selectedIds.size === 0) return;

    setGolfRowData((prev) => prev.filter((row) => !selectedIds.has(row.id)));
    setGolfError((prev) => {
      if (prev && selectedIds.has(prev.rowId)) {
        hideCellTooltip();
        return null;
      }
      return prev;
    });
  }, []);

  const handleAddRow = useCallback(() => {
    const nextId = golfRowData.reduce((maxId, row) => Math.max(maxId, row.id), 0) + 1;
    const newRow: GolfItemDataType = {
      id: nextId,
      isCheck: false,
      isNew: true,
      field01: '',
      field02: '',
      field03: '',
      field04: '',
    };

    setGolfRowData((prev) => [...prev, newRow]);

    requestAnimationFrame(() => {
      const gridApi = golfGridApiRef.current;
      if (!gridApi) return;

      const rowIndex = gridApi.getDisplayedRowCount() - 1;
      gridApi.ensureIndexVisible(rowIndex, 'bottom');
    });
  }, [golfRowData]);

  const expiryCellRenderer = useCallback(
    (align: 'left' | 'center' | 'right' = 'right') =>
      (params: ICellRendererParams<GolfItemDataType>) =>
        editableSelectCellRenderer<GolfItemDataType>({ ...params, align }),
    []
  );

  const handleGolfCellValueChanged = useCallback((params: CellValueChangedEvent<GolfItemDataType>) => {
    const { data, colDef, newValue } = params;
    if (!colDef.field) return;

    setGolfError((prev) => {
      if (prev && prev.rowId === data.id && prev.field === colDef.field) {
        hideCellTooltip();
        return null;
      }
      return prev;
    });
    setGolfRowData((prev) =>
      prev.map((row) => (row.id === data.id ? { ...row, [colDef.field as string]: newValue } : row))
    );
  }, []);

  const handleFacilityCellValueChanged = useCallback((params: CellValueChangedEvent<FacilityLiabilityDataType>) => {
    const { data, colDef, newValue } = params;
    if (!colDef.field) return;

    setFacilityError((prev) => {
      if (prev && prev.rowId === data.id && prev.field === colDef.field) {
        hideCellTooltip();
        return null;
      }
      return prev;
    });
    setFacilityRowData((prev) =>
      prev.map((row) => (row.id === data.id ? { ...row, [colDef.field as string]: newValue } : row))
    );
  }, []);

  const handleGolfCellClicked = useCallback(
    (params: CellClickedEvent<GolfItemDataType>) => {
      if (!golfError || !params.data) return;
      const colId = params.column.getColId();
      if (params.data.id === golfError.rowId && colId === golfError.field) {
        hideCellTooltip();
      }
    },
    [golfError]
  );

  const handleFacilityCellClicked = useCallback(
    (params: CellClickedEvent<FacilityLiabilityDataType>) => {
      if (!facilityError || !params.data) return;
      const colId = params.column.getColId();
      if (params.data.id === facilityError.rowId && colId === facilityError.field) {
        hideCellTooltip();
      }
    },
    [facilityError]
  );

  const focusAndShowErrorTooltip = useCallback(
    <T extends { id: number }>(
      gridApi: GridApi<T>,
      wrapperEl: HTMLDivElement | null,
      rowIndex: number,
      error: GridCellError<T>
    ) => {
      gridApi.ensureIndexVisible(rowIndex, 'middle');
      gridApi.ensureColumnVisible(error.field);

      requestAnimationFrame(() => {
        gridApi.setFocusedCell(rowIndex, error.field);
        gridApi.startEditingCell({ rowIndex, colKey: error.field });

        const cellEl =
          wrapperEl?.querySelector<HTMLElement>(`.ag-row[row-id="${error.rowId}"] .ag-cell[col-id="${error.field}"]`) ??
          wrapperEl?.querySelector<HTMLElement>(`.ag-row[row-index="${rowIndex}"] .ag-cell[col-id="${error.field}"]`) ??
          null;

        showCellTooltip(error.message, {
          target: cellEl ?? 'self',
          rowId: error.rowId,
          colId: error.field,
          variant: 'danger',
          side: 'top',
          duration: 0,
        });
      });
    },
    []
  );

  const validateGridRows = useCallback(
    <T extends { id: number }>(
      gridApi: GridApi<T> | null,
      wrapperEl: HTMLDivElement | null,
      rules: RequiredFieldRule<T>[],
      setError: React.Dispatch<React.SetStateAction<GridCellError<T> | null>>
    ): boolean => {
      if (!gridApi) return true;

      gridApi.stopEditing();

      const foundErrors: Array<{ rowIndex: number; error: GridCellError<T> }> = [];

      gridApi.forEachNodeAfterFilterAndSort((node, rowIndex) => {
        if (foundErrors.length > 0 || !node.data) return;

        for (const rule of rules) {
          if (rule.isEmpty(node.data[rule.field], node.data)) {
            foundErrors.push({
              rowIndex,
              error: {
                rowId: node.data.id,
                field: rule.field,
                message: `${rowIndex + 1}번째 행의 '${rule.label}'을(를) 입력(선택)해 주세요.`,
              },
            });
            return;
          }
        }
      });

      const firstError = foundErrors[0];
      if (firstError) {
        const { rowIndex, error } = firstError;
        setError(error);
        focusAndShowErrorTooltip(gridApi, wrapperEl, rowIndex, error);
        return false;
      }

      setError(null);
      return true;
    },
    [focusAndShowErrorTooltip]
  );

  const validate = useCallback((): boolean => {
    const golfRules: RequiredFieldRule<GolfItemDataType>[] = [
      {
        field: 'field01',
        label: '어린이놀이시설 배상책임 가입여부',
        isEmpty: (v) => !v || v === '선택',
      },
      {
        field: 'field02',
        label: '브랜드명',
        isEmpty: (v) => String(v ?? '').trim() === '',
      },
      {
        field: 'field03',
        label: '구입년월',
        isEmpty: (v) => String(v ?? '').trim() === '',
      },
      {
        field: 'field04',
        label: '구입가격(만원)',
        isEmpty: (v) => v === '' || Number(v) <= 0,
      },
    ];

    const isGolfValid = validateGridRows(golfGridApiRef.current, golfGridWrapRef.current, golfRules, setGolfError);
    if (!isGolfValid) {
      setFacilityError(null);
      return false;
    }

    const facilityRules: RequiredFieldRule<FacilityLiabilityDataType>[] = [
      {
        field: 'field01',
        label: '업종구분',
        isEmpty: (v) => !v || v === '선택',
      },
      {
        field: 'field02',
        label: '규모',
        isEmpty: (v) => String(v ?? '').trim() === '',
      },
      {
        field: 'field04',
        label: '규모',
        isEmpty: (v) => String(v ?? '').trim() === '',
      },
      {
        field: 'field06',
        label: '보상한도',
        isEmpty: (v) => !v || v === '선택',
      },
      {
        field: 'field07',
        label: '자기부담금',
        isEmpty: (v) => !v || v === '선택',
      },
      {
        field: 'field09',
        label: '트램플린 (에어바운스)',
        isEmpty: (v) => !v || v === '선택',
      },
      {
        field: 'field10',
        label: '요양병원여부',
        isEmpty: (v, row) => {
          const isSelect = row.field10 !== '-' && row.field10 !== '해당없음';
          return isSelect && (!v || v === '선택');
        },
      },
    ];

    const isFacilityValid = validateGridRows(
      facilityGridApiRef.current,
      facilityGridWrapRef.current,
      facilityRules,
      setFacilityError
    );
    if (isFacilityValid) {
      hideCellTooltip();
    }
    return isFacilityValid;
  }, [validateGridRows]);

  useImperativeHandle(
    ref,
    () => ({
      validate,
    }),
    [validate]
  );

  const { attributeColumnWidth } = useDynamicColumnWidths();

  const golfColumnDefs: ColDef<GolfItemDataType>[] = [
    {
      headerName: '순번',
      field: 'id',
      width: attributeColumnWidth(50),
      cellClass: 'text-center',
    },
    {
      headerName: '어린이놀이시설 배상책임 가입여부',
      field: 'field01',
      flex: 1,
      minWidth: attributeColumnWidth(120),
      cellClass: 'text-center editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => golfError?.rowId === params.data?.id && golfError?.field === 'field01',
      },
      editable: true,
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: {
        values: ['선택', '선택1', '선택2'],
        valueListMaxWidth: calculateRichSelectWidth(['선택', '선택1', '선택2']),
      },
      cellRenderer: expiryCellRenderer('center'),
    },
    {
      headerName: '브랜드명',
      field: 'field02',
      flex: 10,
      cellClass: 'text-left editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => golfError?.rowId === params.data?.id && golfError?.field === 'field02',
      },
      editable: true,
      tooltipValueGetter: createTooltipValueGetter<GolfItemDataType>({ field: 'field02' }),
    },
    {
      headerName: '구입년월',
      field: 'field03',
      flex: 1,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => golfError?.rowId === params.data?.id && golfError?.field === 'field03',
      },
      cellEditor: DatePickerCellEditor,
      cellEditorParams: {
        monthOnly: true,
      },
      editable: true,
    },
    {
      headerName: '구입가격(만원)',
      field: 'field04',
      flex: 1,
      minWidth: attributeColumnWidth(130),
      cellClass: 'text-right editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => golfError?.rowId === params.data?.id && golfError?.field === 'field04',
      },
      valueParser: (params) => Number(params.newValue) || 0,
      valueFormatter: numberValueFormatter,
      editable: true,
    },
  ];

  // 2. 시설소유(관리)자배상책임 ag-grid renderer & defs
  const facilityColumnDefs: ColDef<FacilityLiabilityDataType>[] = [
    {
      headerName: '업종구분',
      field: 'field01',
      flex: 10,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => facilityError?.rowId === params.data?.id && facilityError?.field === 'field01',
      },
      editable: true,
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: {
        values: ['선택', '선택1', '선택2'],
        valueListMaxWidth: calculateRichSelectWidth(['선택', '선택1', '선택2']),
      },
      cellRenderer: expiryCellRenderer('center'),
    },
    // 규모 4개 컬럼 1단 헤더 가로 병합 표시
    {
      headerName: '',
      headerClass: 'header-merge-left',
      field: 'field02',
      flex: 1,
      minWidth: attributeColumnWidth(90),
      cellClass: 'text-right editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => facilityError?.rowId === params.data?.id && facilityError?.field === 'field02',
      },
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
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => facilityError?.rowId === params.data?.id && facilityError?.field === 'field04',
      },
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
    {
      headerName: '보상한도',
      field: 'field06',
      flex: 1,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => facilityError?.rowId === params.data?.id && facilityError?.field === 'field06',
      },
      editable: true,
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: {
        values: ['선택', '선택1', '선택2'],
        valueListMaxWidth: calculateRichSelectWidth(['선택', '선택1', '선택2']),
      },
      cellRenderer: expiryCellRenderer('center'),
    },
    {
      headerName: '자기부담금',
      field: 'field07',
      flex: 1,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => facilityError?.rowId === params.data?.id && facilityError?.field === 'field07',
      },
      editable: true,
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: {
        values: ['선택', '선택1', '선택2'],
        valueListMaxWidth: calculateRichSelectWidth(['선택', '선택1', '선택2']),
      },
      cellRenderer: expiryCellRenderer('center'),
    },
    {
      headerName: '보험료',
      field: 'field08',
      flex: 1,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center',
      valueParser: (params) => Number(params.newValue) || 0,
      valueFormatter: numberValueFormatter,
    },
    {
      headerName: '트램플린 (에어바운스)',
      field: 'field09',
      flex: 1,
      minWidth: attributeColumnWidth(100),
      cellClass: 'text-center editable-cell',
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => facilityError?.rowId === params.data?.id && facilityError?.field === 'field09',
      },
      editable: true,
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: {
        values: ['선택', '선택1', '선택2'],
        valueListMaxWidth: calculateRichSelectWidth(['선택', '선택1', '선택2']),
      },
      cellRenderer: expiryCellRenderer('center'),
    },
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
      cellClassRules: {
        [ERROR_CELL_CLASS]: (params) => facilityError?.rowId === params.data?.id && facilityError?.field === 'field10',
      },
      editable: (params) => {
        const isSelect = params.data?.field10 !== '-' && params.data?.field10 !== '해당없음';
        return Boolean(isSelect);
      },
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: {
        values: ['선택', '여', '부'],
        valueListMaxWidth: calculateRichSelectWidth(['선택', '여', '부']),
      },
      cellRenderer: (params: ICellRendererParams<FacilityLiabilityDataType>) => {
        const isSelect = params.data?.field10 !== '-' && params.data?.field10 !== '해당없음';
        if (isSelect) {
          return editableSelectCellRenderer<FacilityLiabilityDataType>({
            ...params,
            align: 'center',
          });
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
            <Button color="gray" variant="outlined" onClick={handleAddRow}>
              행추가
              <ZoomInIcon size={14} color={'var(--color-gray-60)'} />
            </Button>
            <Button color="gray" variant="outlined" onClick={handleDeleteRow}>
              행삭제
              <ZoomOutIcon size={14} color={'var(--color-gray-60)'} />
            </Button>
          </Grow>
        </TableFoldHead>
        <TableFoldBody>
          <div ref={golfGridWrapRef} className="ag-theme-alpine inner-scroll" data-row={golfRowData.length}>
            <AgGridReact<GolfItemDataType>
              getRowId={(params) => String(params.data.id)}
              rowData={golfRowData}
              columnDefs={golfColumnDefs}
              onCellClicked={handleGolfCellClicked}
              onCellValueChanged={handleGolfCellValueChanged}
              enableCellSpan={true}
              singleClickEdit={true}
              popupParent={typeof window !== 'undefined' ? document.body : undefined}
              noRowsOverlayComponent={AgGridEmptyComponent}
              rowSelection={{
                mode: 'multiRow',
                headerCheckbox: false,
                checkboxes: true,
                enableClickSelection: false,
              }}
              selectionColumnDef={{
                headerName: '선택',
                width: 30,
                cellClass: 'editable-cell',
              }}
              getRowClass={(params) => (params.data?.isNew ? 'ag-row-new' : '')}
              onGridReady={(params) => {
                golfGridApiRef.current = params.api;
              }}
              tooltipShowMode="whenTruncated"
              tooltipShowDelay={0}
            />
          </div>
        </TableFoldBody>
      </TableFold>

      <TableFold>
        <TableFoldHead title="시설소유(관리)자배상책임" />
        <TableFoldBody className="gap-2">
          <div ref={facilityGridWrapRef} className="ag-theme-alpine inner-scroll" data-row={facilityRowData.length}>
            <AgGridReact<FacilityLiabilityDataType>
              getRowId={(params) => String(params.data.id)}
              noRowsOverlayComponent={AgGridEmptyComponent}
              rowData={facilityRowData}
              columnDefs={facilityColumnDefs}
              onCellClicked={handleFacilityCellClicked}
              onCellValueChanged={handleFacilityCellValueChanged}
              defaultColDef={{ sortable: false, suppressMovable: true }}
              suppressMovableColumns={true}
              enableCellSpan={true}
              tooltipShowMode="whenTruncated"
              tooltipShowDelay={0}
              singleClickEdit={true}
              popupParent={typeof window !== 'undefined' ? document.body : undefined}
              rowSelection={{
                mode: 'multiRow',
                headerCheckbox: false,
                checkboxes: true,
                enableClickSelection: false,
              }}
              selectionColumnDef={{
                headerName: '선택',
                width: 30,
                cellClass: 'editable-cell',
              }}
              onGridReady={(params) => {
                facilityGridApiRef.current = params.api;
              }}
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
