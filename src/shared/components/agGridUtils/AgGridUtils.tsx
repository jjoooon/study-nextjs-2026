/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
import type {
  ICellEditorParams,
  CellClickedEvent,
  CellMouseDownEvent,
  CellMouseOutEvent,
  CellMouseOverEvent,
  SpanRowsParams,
  ValueFormatterParams,
  ICellRendererParams,
  SelectionChangedEvent,
  IDatasource,
  IGetRowsParams,
  EditableCallbackParams,
  CellClassParams,
  IHeaderParams,
  IHeaderGroupParams,
  GridApi,
  GridReadyEvent,
  GetRowIdParams,
  CellValueChangedEvent,
  IRowNode,
  PostProcessPopupParams,
  RowSelectionOptions,
  SelectionColumnDef,
} from 'ag-grid-enterprise';
import type { AgGridReact, CustomLoadingOverlayProps, CustomCellEditorProps, CustomHeaderProps } from 'ag-grid-react';
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import type { RefObject } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import useMounted from '@/shared/hooks/useMounted';
import { cn } from '@/shared/lib/shadcn/utils';
import { chatbotUtils } from '@/shared/utils/chatbotUtils';
import { SCALE_CHANGE_EVENT } from '@/shared/utils/scale';
import { Typo, Grow, Grid, Gcol } from '@atoms';
import { BulletList, BulletListItem } from '@common/BulletList';
import { DatePickerInput } from '@common/DatePicker';
import { Ltpa120 } from '@features/Ltpa120';
import { InfoBoxWarningIcon, MinusIcon, PlusIcon, SearchIcon } from '@icons';
import { Button } from '@uiux/Button';
import { Checkbox } from '@uiux/Checkbox';
import { Input } from '@uiux/Input';
import { Popover, PopoverContent, PopoverTrigger, PopoverAnchor } from '@uiux/Popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@uiux/Tooltip';

/**
 * 상단 토글 정렬에 필요한 메타 정보를 원본 행 타입 `T`에 결합한 타입.
 *
 * - `originalIndex`: 최초 rows 입력 순서(안정 정렬 기준)
 * - `toggleOrder`: 토글된 시점 순서(최근 토글 우선 정렬용)
 *   - `null`이면 현재 비토글 상태로 간주
 */
export type ToggleTopRow<T> = T & {
  originalIndex: number;
  toggleOrder: number | null;
};

/**
 * "상단 복제 행"임을 식별하기 위한 내부 메타 타입.
 *
 * - `isClonedTopRow`: 타입 가드에서 복제 행 여부를 구분하는 플래그
 * - `cloneBaseId`: 복제의 기준이 되는 원본 행 id(문자열 정규화)
 */
type CloneTopRowMeta = {
  isClonedTopRow: true;
  cloneBaseId: string;
};

/**
 * 원본 행 `T` + 복제 메타를 결합한 최종 복제 행 타입.
 *
 * `useCloneTopRows`에서 반환되는 `rowData`는
 * 원본 행(`T`)과 복제 행(`ClonedTopRow<T>`)이 함께 존재할 수 있으므로,
 * 호출부는 `hasCloneTopRowMeta()` 같은 타입 가드로 안전하게 분기한다.
 */
export type ClonedTopRow<T extends Record<string, unknown>> = T & CloneTopRowMeta;

/**
 * id로 허용하는 원시 타입 별칭.
 * - 그리드 row id 비교/문자열 정규화 기준으로 사용.
 */
type PrimitiveId = string | number;

/**
 * T에서 순서값으로 사용할 수 있는 number 키만 추출.
 *
 * 동작 방식:
 * 1) `keyof T`의 각 키 `K`를 순회
 * 2) `T[K] extends number`이면 `K`, 아니면 `never`
 * 3) 최종적으로 유니온으로 합쳐 "number 타입 필드명"만 남김
 *
 * 예)
 * type Row = { id: string; seq: number; name: string }
 * NumberKeyOf<Row> -> 'seq'
 */
type NumberKeyOf<T> = {
  [K in keyof T]-?: T[K] extends number ? K : never;
}[keyof T];

/**
 * T에서 id로 사용할 수 있는 키(string | number 값)만 추출.
 *
 * `PrimitiveId`(string | number)를 만족하는 필드만 선택하므로,
 * id 키를 잘못 지정하는 실수를 타입 레벨에서 방지한다.
 *
 * 예)
 * type Row = { id: number; uuid: string; active: boolean }
 * IdKeyOf<Row> -> 'id' | 'uuid'
 */
type IdKeyOf<T> = {
  [K in keyof T]-?: T[K] extends PrimitiveId ? K : never;
}[keyof T];

/**
 * T에서 토글 플래그로 사용할 수 있는 boolean 키만 추출.
 *
 * 체크박스/즐겨찾기/활성화 같은 토글성 필드만 허용하여
 * 토글 훅에서 숫자/문자열 필드를 실수로 전달하는 것을 예방한다.
 *
 * 예)
 * type Row = { id: number; isFavorite: boolean; name: string }
 * BooleanKeyOf<Row> -> 'isFavorite'
 */
type BooleanKeyOf<T> = {
  [K in keyof T]-?: T[K] extends boolean ? K : never;
}[keyof T];

/**
 * `useCloneTopRows` 입력 파라미터 타입.
 *
 * - `rows`: 원본 행 배열
 * - `idKey`: `rows`의 요소 타입 `T`에서 실제 id로 사용할 필드명
 *
 * 제네릭 제약(`IdKey extends IdKeyOf<T>`)으로 인해
 * `idKey`는 반드시 string/number 값 필드만 선택 가능하다.
 */
interface UseCloneTopRowsParams<T extends Record<string, unknown>, IdKey extends IdKeyOf<T>> {
  rows: T[];
  idKey: IdKey;
}

/**
 * `useToggleTopRows` 입력 파라미터 타입.
 *
 * - `rows`: 원본 행 배열
 * - `idKey`: 행 식별용 필드명 (`string | number` 값 필드만 허용)
 * - `toggleKey`: 토글 상태 필드명 (`boolean` 값 필드만 허용)
 *
 * 즉, 훅 사용 시 "식별 키"와 "토글 키"가 타입으로 강제되어
 * 런타임 전에 잘못된 설정을 최대한 차단한다.
 */
interface UseToggleTopRowsParams<T extends Record<string, unknown>> {
  rows: T[];
  idKey: IdKeyOf<T>;
  toggleKey: BooleanKeyOf<T>;
}

/**
 * 토글된 행을 상단으로 올리되, 원본 순서를 안정적으로 유지하는 정렬 유틸.
 *
 * 정렬 우선순위:
 * 1) 토글 여부: `true`가 항상 위
 * 2) 둘 다 토글된 경우: `toggleOrder`가 큰(최근 토글) 행이 위
 * 3) 그 외: 최초 입력 순서(`originalIndex`) 유지
 *
 * 운영 관점:
 * - 사용자 체감상 "방금 체크한 항목"을 즉시 상단에서 확인 가능
 * - 동일 상태 그룹 내에서 순서가 흔들리지 않아 화면 안정성이 높음
 */
function sortToggleRows<T extends Record<string, unknown>>(rows: ToggleTopRow<T>[], toggleKey: BooleanKeyOf<T>) {
  return [...rows].sort((prevRow, nextRow) => {
    const prevToggled = Boolean(prevRow[toggleKey]);
    const nextToggled = Boolean(nextRow[toggleKey]);

    if (prevToggled !== nextToggled) {
      return prevToggled ? -1 : 1;
    }

    if (prevToggled && nextToggled) {
      const prevOrder = prevRow.toggleOrder ?? 0;
      const nextOrder = nextRow.toggleOrder ?? 0;

      if (prevOrder !== nextOrder) {
        return nextOrder - prevOrder;
      }
    }

    return prevRow.originalIndex - nextRow.originalIndex;
  });
}

export function useToggleTopRows<T extends Record<string, unknown>>({
  rows,
  idKey,
  toggleKey,
}: UseToggleTopRowsParams<T>) {
  /**
   * 행의 토글 상태를 기준으로 상단 정렬을 관리하는 훅.
   *
   * 제공 기능:
   * - `rowData`: 정렬 규칙 적용 결과
   * - `toggleById(id)`: 특정 행 토글 반전 + 재정렬
   * - `setRowData`: 외부 수동 제어(필요 시)
   */
  /**
   * 최근 토글 순서를 기록하기 위한 증가 시퀀스.
   * - 더 최근에 토글된 항목이 상단에서 먼저 오도록 사용.
   */
  const sequenceRef = useRef(1);

  const [rowData, setRowData] = useState<ToggleTopRow<T>[]>(() => {
    const initialized = rows.map((row, index) => ({
      ...row,
      originalIndex: index,
      toggleOrder: row[toggleKey] ? 0 : null,
    }));

    return sortToggleRows(initialized, toggleKey);
  });

  /**
   * id 기준으로 토글 상태를 반전하고,
   * 반전 결과에 맞춰 상단 정렬 규칙을 다시 적용.
   */
  const toggleById = useCallback(
    (id: T[IdKeyOf<T>]) => {
      setRowData((prev) => {
        const nextRows = prev.map((row) => {
          if (row[idKey] !== id) {
            return row;
          }

          const nextToggled = !row[toggleKey];

          return {
            ...row,
            [toggleKey]: nextToggled,
            toggleOrder: nextToggled ? sequenceRef.current++ : null,
          } as ToggleTopRow<T>;
        });

        return sortToggleRows(nextRows, toggleKey);
      });
    },
    [idKey, toggleKey]
  );

  return {
    /** 정렬 규칙이 반영된 행 데이터 */
    rowData,
    /** 필요 시 외부에서 직접 행 데이터 갱신 */
    setRowData,
    /** 특정 id 행의 토글 상태 반전 */
    toggleById,
  };
}

function hasCloneTopRowMeta<T extends Record<string, unknown>>(row: T | ClonedTopRow<T>): row is ClonedTopRow<T> {
  /**
   * 복제 메타 존재 여부를 판별하는 타입 가드.
   *
   * 목적:
   * - 런타임 분기와 타입 분기를 일치시켜 안전한 속성 접근 보장
   * - `cloneBaseId` 같은 복제 전용 필드 접근 시 타입 오류 방지
   */
  return (row as Partial<CloneTopRowMeta>).isClonedTopRow === true;
}

export function useCloneTopRows<T extends Record<string, unknown>, IdKey extends IdKeyOf<T>>({
  rows,
  idKey,
}: UseCloneTopRowsParams<T, IdKey>) {
  /**
   * "상단 복제" 상태를 실제 행 전체가 아닌 base id 집합으로만 관리.
   *
   * 이유:
   * 1) 원본 데이터(rows)가 교체되어도 id 기준으로 복제 상태를 유지/정리하기 쉽다.
   * 2) 복제 행을 별도 배열로 들고 있지 않아 데이터 동기화 충돌을 줄인다.
   * 3) Set 기반 조회로 즐겨찾기/복제 여부 판별이 O(1)이다.
   */
  const [clonedBaseIds, setClonedBaseIds] = useState<Set<string>>(new Set());

  /**
   * 입력된 행이 원본인지 복제본인지와 상관없이
   * "원본 기준 id"(base id)를 문자열로 표준화하여 반환.
   */
  const resolveBaseId = useCallback(
    (row?: T | ClonedTopRow<T>) => {
      if (!row) {
        return null;
      }

      if (hasCloneTopRowMeta(row)) {
        return row.cloneBaseId;
      }

      return String(row[idKey] as PrimitiveId);
    },
    [idKey]
  );

  const [prevRows, setPrevRows] = useState<T[]>(rows);

  /**
   * rows 변경 시(조회 재실행/필터링/삭제 등) 더 이상 존재하지 않는 id를 복제 집합에서 즉시 제거 (렌더 단계에서 동기화).
   */
  if (rows !== prevRows) {
    setPrevRows(rows);
    const validIds = new Set(rows.map((row) => String(row[idKey] as PrimitiveId)));
    const next = new Set<string>();
    let hasChanged = false;

    clonedBaseIds.forEach((id) => {
      if (validIds.has(id)) {
        next.add(id);
      } else {
        hasChanged = true;
      }
    });

    if (hasChanged) {
      setClonedBaseIds(next);
    }
  }

  const toggleCloneByRow = useCallback(
    (row: T | ClonedTopRow<T> | undefined, checked: boolean) => {
      /**
       * 행 단위 체크 상태를 받아 복제 대상 집합을 증감.
       * - checked=true  -> 상단 복제 대상에 추가
       * - checked=false -> 상단 복제 대상에서 제거
       */
      const baseId = resolveBaseId(row);
      if (!baseId) {
        return;
      }

      setClonedBaseIds((prev) => {
        const next = new Set(prev);

        if (checked) {
          next.add(baseId);
        } else {
          next.delete(baseId);
        }

        return next;
      });
    },
    [resolveBaseId]
  );

  /**
   * 현재 행이 "상단 복제 대상"인지 판별.
   * - 원본 행/복제 행 어디서 호출해도 동일한 base id 기준으로 동작.
   */
  const isFavoriteRow = useCallback(
    (row?: T | ClonedTopRow<T>) => {
      const baseId = resolveBaseId(row);
      return baseId ? clonedBaseIds.has(baseId) : false;
    },
    [clonedBaseIds, resolveBaseId]
  );

  /**
   * 최종 rowData 구성 규칙:
   * 1) 복제 대상 id에 해당하는 행을 먼저 "복제 행"으로 생성
   * 2) 복제 행 배열 + 원본 rows 배열을 결합
   *
   * 결과적으로 그리드 상단에 복제 행이 먼저 렌더링된다.
   */
  const rowData = useMemo<Array<T | ClonedTopRow<T>>>(() => {
    const clonedRows = rows
      .filter((row) => clonedBaseIds.has(String(row[idKey] as PrimitiveId)))
      .map((row) => ({
        ...row,
        isClonedTopRow: true,
        cloneBaseId: String(row[idKey] as PrimitiveId),
      }));

    return [...clonedRows, ...rows];
  }, [clonedBaseIds, idKey, rows]);

  /**
   * ag-Grid row id 생성 규칙.
   * - 복제 행: `cloned-{baseId}`
   * - 원본 행: `{id}`
   *
   * 복제/원본이 같은 base id를 공유하더라도 row id 충돌이 나지 않게 보장한다.
   */
  const getRowId = useCallback(
    (row?: T | ClonedTopRow<T>) => {
      if (!row) {
        return '';
      }

      if (hasCloneTopRowMeta(row)) {
        return `cloned-${row.cloneBaseId}`;
      }

      return String(row[idKey] as PrimitiveId);
    },
    [idKey]
  );

  const getCloneRowClass = useCallback((row?: T | ClonedTopRow<T>, className = 'row-cloning') => {
    /**
     * 복제 행에만 강조 class를 부여하기 위한 헬퍼.
     * 운영 화면에서 "원본/복제" 시각 구분에 사용.
     */
    if (!row) {
      return '';
    }

    return hasCloneTopRowMeta(row) ? className : '';
  }, []);

  return {
    clonedBaseIds,
    rowData,
    toggleCloneByRow,
    isFavoriteRow,
    getRowId,
    getCloneRowClass,
  };
}

/**
 * AG Grid 셀 편집 가능 여부 콜백 팩토리 (공용)
 *
 * @param mode
 *   - `'always'`       : 항상 편집 허용
 *   - `'whenSelected'` : 행이 선택(체크)된 경우에만 편집 허용
 *   - 커스텀 콜백      : `(params) => boolean` 직접 전달
 *
 * @example
 *   editable: createEditableCallback('whenSelected') // 선택 시에만
 *   editable: createEditableCallback('always')       // 항상
 *   editable: createEditableCallback((p) => !!p.data?.locked) // 커스텀
 */
export function createEditableCallback<T>(
  mode: 'always' | 'whenSelected' | ((params: EditableCallbackParams<T>) => boolean)
): (params: EditableCallbackParams<T>) => boolean {
  if (mode === 'always') return () => true;
  if (mode === 'whenSelected') return (params) => params.node?.isSelected?.() ?? false;
  return mode;
}

/**
 * AG Grid spanRows 콜백 생성기 (공용)
 * - 지정한 필드값이 연속 행에서 동일할 때만 병합
 */
export function createSpanRowsByField<T extends Record<string, unknown>, K extends keyof T>(field: K) {
  return (params: SpanRowsParams<T>): boolean => {
    const valueA = params.nodeA?.data?.[field];
    const valueB = params.nodeB?.data?.[field];

    return valueA !== undefined && valueA === valueB;
  };
}

/**
 * AG Grid 에러 셀 클래스 규칙 생성기 (공용)
 * - 사용자 정의 조건(predicate)을 받아 `ag-cell-error-border` 클래스를 적용
 */
export function createCellErrorClassRules<RowType>(predicate: (params: CellClassParams<RowType>) => boolean): {
  [className: string]: (params: CellClassParams<RowType>) => boolean;
} {
  return {
    'ag-cell-error-border': predicate,
  };
}

/**
 * 원본값과 달라진 셀에 클래스 룰을 적용하는 생성기 (공용)
 */
export function createModifiedCellClassRules<
  RowType extends Record<string, unknown>,
  ValueKey extends keyof RowType,
>(options: {
  rows: RowType[];
  idKey: IdKeyOf<RowType>;
  valueKey: ValueKey;
  className?: string;
  serialize?: (value: unknown) => string;
}): {
  [className: string]: (params: CellClassParams<RowType>) => boolean;
} {
  const { rows, idKey, valueKey, className = 'modify-cell', serialize = (value) => String(value ?? '') } = options;

  const initialValueMap = new Map(rows.map((row) => [row[idKey], serialize(row[valueKey])]));

  return {
    [className]: (params) => {
      if (!params.data) {
        return false;
      }

      return serialize(params.value) !== initialValueMap.get(params.data[idKey]);
    },
  };
}

/**
 * 선택 행 정보 전달 핸들러 생성기 (공용)
 * @param idKey 행 데이터의 id 필드명 (string)
 * @param callback id 전달 콜백 (id: IDType) => void
 */
export function createSelectionChangedHandler<RowType, IDType = unknown>(
  idKey: keyof RowType,
  callback?: (id: IDType) => void
) {
  return (event: SelectionChangedEvent<RowType>) => {
    const selectedNodes = event.api.getSelectedNodes();
    if (selectedNodes.length > 0) {
      const selectedData = selectedNodes[0].data;
      if (selectedData && typeof callback === 'function') {
        const id = selectedData[idKey] as IDType;
        callback(id);
      }
    }
  };
}

/**
 * 셀 클릭 시 행 선택 토글 핸들러 생성기 (공용)
 * - 미선택 행 클릭: 즉시 선택
 * - 선택 행 클릭: 입력/버튼/에디터 영역 클릭은 유지, 일반 영역 클릭만 해제
 */
export function createCellClickSelectionToggleHandler<RowType>() {
  return (params: CellClickedEvent<RowType>) => {
    const { event, node, api, data, column, colDef } = params;
    const eventTarget = event && 'target' in event ? (event.target as HTMLElement | null) : null;
    const cellEl = (eventTarget?.closest?.('.ag-cell') as HTMLElement | null) ?? null;

    setActiveCellTooltipContext({
      api: api as unknown as GridApi<InsuredAmountRowData>,
      data: data as unknown as InsuredAmountRowData | undefined,
      node: node as unknown as IRowNode<InsuredAmountRowData>,
      colId: column?.getColId?.() ?? colDef?.field,
      cellEl,
    });

    if (!eventTarget) return;

    const target = eventTarget;
    const isSelected = node.isSelected();

    if (!isSelected) {
      node.setSelected(true);
      return;
    }

    if (api.getEditingCells().length > 0) return;

    const tagName = target.tagName;
    const isInputComponent =
      ['INPUT', 'SELECT', 'OPTION', 'BUTTON'].includes(tagName) ||
      target.closest('a') ||
      target.closest('button') ||
      target.closest('[role="button"]') ||
      target.closest('.editor-select');
    if (isInputComponent) return;

    node.setSelected(false);
  };
}

export type TreeNameCellRendererOptions = {
  /** 텍스트 span에 적용할 커스텀 class */
  className?: string;
  /** 그룹 토글 버튼에 적용할 커스텀 class */
  buttonClassName?: string;
  /** 자식 행 값 앞에 붙일 prefix (기본값: '- ') */
  childPrefix?: string;
  /** 그룹 행 클릭 시 expand/collapse 토글 여부 */
  toggleOnGroupClick?: boolean;
};

/**
 * TreeName 렌더러가 받는 전체 파라미터 타입.
 * - ag-Grid 기본 `ICellRendererParams` + 옵션 확장
 */
export type TreeNameCellRendererParams<RowType> = ICellRendererParams<RowType> & TreeNameCellRendererOptions;

/**
 * Tree Data용 텍스트 셀 렌더러 팩토리
 * - 그룹 노드: 버튼 클릭으로 expand/collapse
 * - 자식 노드: 선택적 prefix(기본 '- ') 표시
 * - 컬럼별 스타일: cellRendererParams.className / buttonClassName
 */
export function createTreeNameCellRenderer<RowType>() {
  const renderer = (params: TreeNameCellRendererParams<RowType>) => {
    const hasChildren = params.node.group;
    const isChild = params.node.level > 0;
    const textClassName = params.className ?? '';
    const buttonClassName = params.buttonClassName ?? '';
    const childPrefix = params.childPrefix ?? '- ';
    const toggleOnGroupClick = params.toggleOnGroupClick ?? true;
    const valueText = String(params.value ?? '');

    const handleToggle = () => {
      if (!hasChildren) {
        return;
      }

      params.node.setExpanded(!params.node.expanded);
    };

    if (hasChildren && toggleOnGroupClick) {
      return (
        <button
          type={'button'}
          className={`flex w-full items-center gap-1 text-left ${buttonClassName}`}
          onClick={handleToggle}
        >
          {valueText}
        </button>
      );
    }

    return hasChildren ? (
      <span className={`truncate-no ${textClassName}`}>{valueText}</span>
    ) : (
      <span className={`truncate-no ${textClassName}`}>
        {isChild && valueText ? childPrefix : ''}
        {valueText}
      </span>
    );
  };

  return Object.assign(renderer, { displayName: 'AgGridTreeNameCellRenderer' });
}

/**
 * [Ag-Grid Helper] 셀 값 변경 이벤트 공용 핸들러 생성기
 *
 * - 셀 값 수정 시 상태(state) 동기화 및 유효성(Validation) 체크 결과(에러 행 ID 관리) 자동 갱신
 * @param fields 변경할 필드명 (단일 또는 배열)
 * @param setRowData 행 데이터 setState
 * @param setErrorRows 에러 행 id setState
 * @param idKey id 필드명 (기본값: 'id')
 */
export function createCellValueChangedHandler<RowType extends Record<string, unknown>, IDType = number>(
  fields: keyof RowType | Array<keyof RowType>,
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  setErrorRows: React.Dispatch<React.SetStateAction<IDType[]>>,
  idKey: keyof RowType = 'id' as keyof RowType
) {
  const fieldArr = Array.isArray(fields) ? fields : [fields];
  return (params: { colDef: { field?: string }; data: RowType; newValue: unknown }) => {
    if (params.colDef.field && fieldArr.includes(params.colDef.field as keyof RowType)) {
      setRowData((prev) =>
        prev.map((row) =>
          row[idKey] === params.data[idKey] ? { ...row, [params.colDef.field as keyof RowType]: params.newValue } : row
        )
      );
      setErrorRows((prev) => {
        const isInvalid = params.newValue === '' || params.newValue === undefined || Number(params.newValue) === 0;
        const rowId = params.data[idKey] as IDType;
        if (isInvalid && !prev.includes(rowId)) {
          return [...prev, rowId];
        } else if (!isInvalid && prev.includes(rowId)) {
          return prev.filter((id) => id !== rowId);
        }
        return prev;
      });
    }
  };
}

/**
 * 순서 컬럼 편집 시 행 위치를 재배치하고 순서를 1부터 다시 매기는 핸들러 생성기.
 * - 예: 5번 행의 순서를 1로 변경하면, 해당 행이 맨 앞으로 이동하고 나머지는 2, 3, 4, 5로 재정렬.
 * - 선택적으로 이동된 행이 보이도록 스크롤 위치를 맞춤.
 */
export function createSequentialRowReorderHandler<
  RowType extends Record<string, unknown>,
  IDType extends string | number,
>(
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  options: {
    idKey: keyof RowType;
    orderKey: NumberKeyOf<RowType>;
    gridApiRef?: React.RefObject<GridApi<RowType> | null>;
  }
) {
  const { idKey, orderKey, gridApiRef } = options;

  return (params: CellValueChangedEvent<RowType>) => {
    if (params.colDef.field !== String(orderKey)) {
      return;
    }

    const requestedOrder = Number(params.newValue);
    if (!Number.isFinite(requestedOrder)) {
      return;
    }

    const targetRowId = params.data[idKey] as IDType;

    setRowData((previous) => {
      const sourceIndex = previous.findIndex((row) => row[idKey] === targetRowId);
      if (sourceIndex < 0) {
        return previous;
      }

      const sourceRow = previous[sourceIndex];
      const rowsWithoutSource = previous.filter((_, index) => index !== sourceIndex);
      const boundedIndex = Math.max(0, Math.min(Math.trunc(requestedOrder) - 1, rowsWithoutSource.length));

      const reorderedRows = [...rowsWithoutSource];
      reorderedRows.splice(boundedIndex, 0, sourceRow);

      return reorderedRows.map((row, index) => ({
        ...row,
        [orderKey]: index + 1,
      })) as RowType[];
    });

    if (gridApiRef?.current) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const rowNode = gridApiRef.current?.getRowNode(String(targetRowId));
          if (rowNode) {
            gridApiRef.current?.ensureNodeVisible(rowNode, 'middle');
          }
        });
      });
    }
  };
}

/**
 * 행 추가 핸들러 생성기 (공용)
 * @param setRowData 행 데이터 setState
 * @param options.idKey 고유 id 필드명
 * @param options.getNextId 다음 id 생성 함수
 * @param options.createRow 신규 행 생성 함수
 * @param options.insertAt 삽입 위치 (기본값: 'end')
 * @param options.getInsertIndex 커스텀 삽입 인덱스 계산 함수
 * @param options.gridApiRef 추가된 행으로 스크롤하기 위한 ag-Grid API ref
 * @param options.transformRows 생성 및 삽입 완료 후 행 전체 재정렬/변환 함수
 */
export function createAddRowHandler<RowType extends Record<string, unknown>, IDType extends string | number>(
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  options: {
    idKey: keyof RowType;
    getNextId: (rows: RowType[]) => IDType;
    createRow: (nextId: IDType, rows: RowType[], focusedRow?: RowType) => RowType;
    insertAt?: 'start' | 'end' | 'focused';
    getInsertIndex?: (rows: RowType[]) => number;
    gridApiRef?: React.RefObject<GridApi<RowType> | null>;
    transformRows?: (rows: RowType[]) => RowType[];
  }
) {
  const { idKey, getNextId, createRow, insertAt = 'end', getInsertIndex, gridApiRef, transformRows } = options;

  return () => {
    setRowData((prev) => {
      const nextId = getNextId(prev);

      let focusedRow: RowType | undefined = undefined;
      const nextRows = [...prev];

      let defaultIndex = insertAt === 'start' ? 0 : nextRows.length;

      // focused 인 경우 포커스된 행 바로 아래 또는 선택된/마지막 행 바로 아래에 인덱위치 설정
      if (insertAt === 'focused' && gridApiRef?.current) {
        const focusedCell = gridApiRef.current.getFocusedCell();
        const selectedNodes = gridApiRef.current.getSelectedNodes();

        if (focusedCell && focusedCell.rowIndex >= 0) {
          defaultIndex = focusedCell.rowIndex + 1;
          const displayedRow = gridApiRef.current.getDisplayedRowAtIndex(focusedCell.rowIndex);
          focusedRow = displayedRow?.data ?? prev[focusedCell.rowIndex];
        } else if (selectedNodes.length > 0) {
          const selectedNode = selectedNodes[0];
          focusedRow = selectedNode.data;
          const selectedIndex = selectedNode.rowIndex;
          defaultIndex =
            selectedIndex !== null && selectedIndex !== undefined && selectedIndex >= 0
              ? selectedIndex + 1
              : nextRows.length;
        } else if (prev.length > 0) {
          defaultIndex = nextRows.length;
          focusedRow = prev[prev.length - 1];
        } else {
          defaultIndex = nextRows.length;
        }
      } else if (prev.length > 0) {
        focusedRow = prev[prev.length - 1];
      }

      const newRow = {
        ...createRow(nextId, prev, focusedRow),
        [idKey]: nextId,
      } as RowType;

      const customIndex = getInsertIndex ? getInsertIndex(nextRows) : defaultIndex;
      const boundedIndex = Math.max(0, Math.min(customIndex, nextRows.length));

      nextRows.splice(boundedIndex, 0, newRow);

      const finalRows = transformRows ? transformRows(nextRows) : nextRows;

      if (gridApiRef?.current) {
        const api = gridApiRef.current;
        // AG Grid 내부 Row Model에 즉시 새 데이터 세팅
        api.setGridOption?.('rowData', finalRows);
        api.refreshClientSideRowModel?.('everything');

        // requestAnimationFrame 2중첩으로 브라우저 paint 사이클 완료 후 높이 재계산.
        // setRowData 콜백 내에서 즉시 resetRowHeights()를 호출하면 React/AG Grid 내부
        // 업데이트가 DOM에 반영되기 전(특히 내부망 등 느린 환경)에 실행되어 이전 높이
        // 기준으로 계산되는 문제를 방지합니다.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            api.resetRowHeights();
            api.redrawRows();
            api.refreshCells({ force: true });

            api.ensureIndexVisible(boundedIndex, 'middle');

            if (insertAt === 'focused') {
              const focusedCell = api.getFocusedCell();
              if (focusedCell) {
                api.setFocusedCell(boundedIndex, focusedCell.column.getColId());
              }
            } else if (insertAt === 'end') {
              const viewportElement = document.querySelector('.ag-body-viewport');
              if (viewportElement) {
                viewportElement.scrollTop = viewportElement.scrollHeight;
              }
            }
          });
        });
      }

      return finalRows;
    });
  };
}

/**
 * 행 삭제 핸들러 생성기 (공용)
 * @param setRowData 행 데이터 setState
 * @param options.idKey 고유 id 필드명
 */
export function createDeleteRowHandler<RowType extends Record<string, unknown>, IDType extends string | number>(
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  options: {
    idKey: keyof RowType;
  }
) {
  const { idKey } = options;

  return (rowId: IDType) => {
    setRowData((prev) => prev.filter((row) => row[idKey] !== rowId));
  };
}

/**
 * 다중 행 삭제 핸들러 생성기 (공용)
 * @param setRowData 행 데이터 setState
 * @param options.idKey 고유 id 필드명
 */
export function createDeleteRowsHandler<RowType extends Record<string, unknown>, IDType extends string | number>(
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  options: {
    idKey: keyof RowType;
  }
) {
  const { idKey } = options;

  return (rowIds: IDType[]) => {
    const idSet = new Set(rowIds);
    setRowData((prev) => prev.filter((row) => !idSet.has(row[idKey] as IDType)));
  };
}

/**
 * 선택된 행 삭제 핸들러 생성기 (공용, gridApiRef 자동 사용)
 * @param setRowData 행 데이터 setState
 * @param gridApiRef ag-Grid API ref
 * @param options.idKey 고유 id 필드명
 */
export function createDeleteSelectedRowsHandler<RowType extends Record<string, unknown>>(
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  gridApiRef: React.RefObject<GridApi<RowType> | null>,
  options: {
    idKey: keyof RowType;
  }
) {
  const { idKey } = options;

  return () => {
    const selectedNodes = gridApiRef.current?.getSelectedNodes() || [];
    const selectedIds: unknown[] = selectedNodes
      .map((node) => node.data?.[idKey])
      .filter((id) => id !== undefined && id !== null);

    if (selectedIds.length > 0) {
      const idSet = new Set(selectedIds);
      setRowData((prev) =>
        prev.filter((row) => {
          const rowIdValue = row[idKey] as unknown;
          return !idSet.has(rowIdValue);
        })
      );
    }
  };
}

/**
 * 행 복제 후 바로 아래 삽입 핸들러 생성기 (공용)
 * @param setRowData 행 데이터 setState
 * @param options.idKey 고유 id 필드명
 * @param options.getNextId 다음 id 생성 함수
 * @param options.patchCopiedRow 복제 행에 추가로 반영할 값
 */
export function createInsertCopiedRowHandler<RowType extends Record<string, unknown>, IDType extends string | number>(
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  options: {
    idKey: keyof RowType;
    getNextId: (rows: RowType[]) => IDType;
    patchCopiedRow?: (sourceRow: RowType, nextId: IDType) => Partial<RowType>;
  }
) {
  const { idKey, getNextId, patchCopiedRow } = options;

  return (sourceRowId: IDType) => {
    setRowData((prev) => {
      const sourceIndex = prev.findIndex((row) => row[idKey] === sourceRowId);
      if (sourceIndex === -1) return prev;

      const sourceRow = prev[sourceIndex];
      const nextId = getNextId(prev);
      const copiedRow = {
        ...sourceRow,
        [idKey]: nextId,
        ...(patchCopiedRow ? patchCopiedRow(sourceRow, nextId) : {}),
      } as RowType;

      const nextRows = [...prev];
      nextRows.splice(sourceIndex + 1, 0, copiedRow);
      return nextRows;
    });
  };
}

/**
 * 중복(복제) 버튼 셀 렌더러 생성기 (공용)
 * @param options.idKey 행 데이터의 고유 id 필드명
 * @param options.onDuplicate 복제 실행 핸들러
 * @param options.onDelete 삭제 실행 핸들러 (설정 시 isDeleteVisible 조건을 만족하는 행에 삭제 버튼 노출)
 * @param options.isVisible 복제 버튼 노출 여부 (기본: 현재 셀 값 truthy)
 * @param options.isDeleteVisible 삭제 버튼 노출 여부
 * @param options.ariaLabel 복제 버튼 접근성 라벨
 * @param options.deleteAriaLabel 삭제 버튼 접근성 라벨
 */
export function createDuplicateButtonCellRenderer<
  RowType extends Record<string, unknown>,
  Key extends keyof RowType,
>(options: {
  idKey: Key;
  onDuplicate: (id: Extract<RowType[Key], string | number>) => void;
  onDelete?: (id: Extract<RowType[Key], string | number>) => void;
  isVisible?: (params: ICellRendererParams<RowType>) => boolean;
  isDeleteVisible?: (params: ICellRendererParams<RowType>) => boolean;
  ariaLabel?: string;
  deleteAriaLabel?: string;
}) {
  const {
    idKey,
    onDuplicate,
    onDelete,
    isVisible = (params) => Boolean(params.value),
    isDeleteVisible,
    ariaLabel = '행 복제',
    deleteAriaLabel = '행 삭제',
  } = options;

  const isStringOrNumber = <T,>(value: T): value is Extract<T, string | number> => {
    return typeof value === 'string' || typeof value === 'number';
  };

  const renderer = (params: ICellRendererParams<RowType>) => {
    const showDelete = Boolean(onDelete && isDeleteVisible?.(params));
    const showDuplicate = !showDelete && isVisible(params);

    if (!showDelete && !showDuplicate) {
      return <Grow className="w-full h-full flex items-center justify-center"></Grow>;
    }

    const row = params.data;
    if (!row) return '';

    const rowId = row[idKey];
    if (!isStringOrNumber(rowId)) return '';

    if (showDelete && onDelete) {
      return (
        <Grow className="w-full h-full flex items-center justify-center">
          <Button
            aria-label={deleteAriaLabel}
            variant={'outlined'}
            only={'icon'}
            className="uiux-delete-btn"
            size={'sm'}
            color={'gray-light'}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onDelete(rowId);
            }}
          />
        </Grow>
      );
    }

    return (
      <Grow className="w-full h-full flex items-center justify-center">
        <Button
          aria-label={ariaLabel}
          variant={'outlined'}
          only={'icon'}
          className="uiux-duplicate-btn"
          size={'sm'}
          color={'gray-light'}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onDuplicate(rowId);
          }}
        />
      </Grow>
    );
  };

  return Object.assign(renderer, { displayName: 'AgGridDuplicateButtonCellRenderer' });
}

/**
 * 행 복제 + 버튼 렌더러 통합 생성기 (공용)
 * @param setRowData 행 데이터 setState
 * @param options.idKey 고유 id 필드명
 * @param options.getNextId 다음 id 생성 함수
 * @param options.patchCopiedRow 복제 행에 추가로 반영할 값
 * @param options.isVisible 복제 버튼 노출 여부 (기본: 현재 셀 값 truthy)
 * @param options.isDeleteVisible 삭제 버튼 노출 여부 (설정 시 해당 행에 삭제 버튼 렌더링 및 클릭 시 행 삭제)
 * @param options.ariaLabel 복제 버튼 접근성 라벨
 * @param options.deleteAriaLabel 삭제 버튼 접근성 라벨
 */
export function createInsertCopiedRowButtonCellRenderer<
  RowType extends Record<string, unknown>,
  Key extends keyof RowType,
>(
  setRowData: React.Dispatch<React.SetStateAction<RowType[]>>,
  options: {
    idKey: Key;
    getNextId: (rows: RowType[]) => Extract<RowType[Key], string | number>;
    patchCopiedRow?: (sourceRow: RowType, nextId: Extract<RowType[Key], string | number>) => Partial<RowType>;
    isVisible?: (params: ICellRendererParams<RowType>) => boolean;
    isDeleteVisible?: (params: ICellRendererParams<RowType>) => boolean;
    ariaLabel?: string;
    deleteAriaLabel?: string;
  }
) {
  const { idKey, getNextId, patchCopiedRow, isVisible, isDeleteVisible, ariaLabel, deleteAriaLabel } = options;

  const onDuplicate = createInsertCopiedRowHandler<RowType, Extract<RowType[Key], string | number>>(setRowData, {
    idKey,
    getNextId,
    patchCopiedRow,
  });

  const onDelete = isDeleteVisible
    ? createDeleteRowHandler<RowType, Extract<RowType[Key], string | number>>(setRowData, { idKey })
    : undefined;

  return createDuplicateButtonCellRenderer<RowType, Key>({
    idKey,
    onDuplicate,
    onDelete,
    isVisible,
    isDeleteVisible,
    ariaLabel,
    deleteAriaLabel,
  });
}

export type DuplicateRowBase = {
  /** 행 고유 식별자 */
  id: string | number;
  /** 복제 생성 행 여부 */
  isDuplicate?: boolean;
  /** 체크 상태(업무 화면별 의미 확장 가능) */
  isChecked?: boolean;
  /** 파일 경로 세그먼트 이력(업무 정책에 따라 누적) */
  filePath?: string[];
};

/**
 * rowData setState 래퍼.
 * - 행이 새로 추가된 경우, `isDuplicate`인 신규 행을 찾아
 *   `pendingSelectIdRef`에 기록(후속 선택 처리용).
 */
export function rowDataWithTrackingFactory<T extends { id: string | number; isDuplicate?: boolean }>(
  setRowData: React.Dispatch<React.SetStateAction<T[]>>,
  pendingSelectIdRef: React.MutableRefObject<string | number | null>
) {
  return (updater: T[] | ((prev: T[]) => T[])) => {
    setRowData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (next.length > prev.length) {
        const prevIds = new Set(prev.map((row) => row.id));
        const newDuplicate = next.find((row) => !prevIds.has(row.id) && row.isDuplicate);
        if (newDuplicate) {
          pendingSelectIdRef.current = newDuplicate.id;
        }
      }
      return next;
    });
  };
}

/**
 * 현재 rows에서 다음 숫자 id를 계산.
 * - 숫자 문자열도 number로 변환해 비교.
 * - 유효한 숫자 id가 없으면 1 반환.
 */
export function getNextNumericRowId<T extends { id: string | number }>(rows: T[]): number {
  const ids = rows.map((row) => (typeof row.id === 'number' ? row.id : Number(row.id))).filter((id) => !isNaN(id));
  const maxId = ids.length > 0 ? Math.max(...ids) : 0;
  return maxId + 1;
}

/**
 * 복제 행 생성 시 공통 보정값을 적용.
 * - `id`: 새 id
 * - `displayNo`: 원본 id
 * - `isDuplicate`, `isChecked`: true
 * - `filePath`: 기존 경로에 새 id 문자열 추가
 */
export function patchCopiedDuplicateRow<T extends DuplicateRowBase>(
  originalRow: T,
  nextId: number
): T & { displayNo: string | number } {
  return {
    ...originalRow,
    id: nextId,
    displayNo: originalRow.id,
    isDuplicate: true,
    isChecked: true,
    filePath: Array.isArray(originalRow.filePath) ? [...originalRow.filePath, String(nextId)] : [String(nextId)],
  };
}

/**
 * 복제 버튼 노출 조건.
 * - 행이 선택되어 있고,
 * - 이미 복제된 행이 아닐 때만 노출.
 */
export function isCopyButtonVisible<T extends { isDuplicate?: boolean }>(params: {
  node?: { isSelected?: () => boolean | undefined };
  data?: T;
}): boolean {
  const isRowChecked = params.node?.isSelected?.() ?? false;
  const isCopiedRow = params.data?.isDuplicate === true;
  return isRowChecked && !isCopiedRow;
}

/**
 * [Ag-Grid Helper] 셀 텍스트 말줄임(Truncated) 처리 시 툴팁 반환 게터 생성기
 *
 * - 셀의 텍스트가 생략되었을 때(말줄임 상태) 툴팁에 표시할 원본 값을 가져옴
 * @param label 라벨 (예: 담보명)
 * @param field 데이터 필드명
 * @param valueGetter 데이터에서 값을 꺼내는 커스텀 함수
 */
export function createTooltipValueGetter<T extends Record<string, unknown>>(
  options: {
    label?: string;
    field?: keyof T;
    valueGetter?: (data: T) => unknown;
  } = {}
) {
  const { label, field, valueGetter } = options;

  return (params: { data?: T; value?: unknown; valueFormatted?: string | null }) => {
    const rawValue =
      valueGetter && params.data
        ? valueGetter(params.data)
        : field && params.data
          ? params.data[field]
          : (params.valueFormatted ?? params.value ?? '');
    const value = rawValue === null || rawValue === undefined ? '' : String(rawValue);
    if (!label) return value;
    return `${label}: ${value}`;
  };
}

/**
 * 담보명 툴팁 포매터 (공용)
 */
export const productNameTooltipValueGetter = <T extends { productName?: string }>(params: { data?: T }) => {
  if (!params.data) return '';
  return `담보명: ${params.data.productName ?? ''}`;
};

/**
 * [Ag-Grid Formatter] 천단위 콤마 포맷터
 *
 * - 숫자 데이터를 천단위 구분을 위해 3자리마다 쉼표(,)가 포함된 문자열로 포맷팅
 */
export const numberValueFormatter = <T,>(params: ValueFormatterParams<T>) => {
  if (params.value === null || params.value === undefined || params.value === '') return '';
  // 문자열이지만 숫자라면 콤마 적용
  const num = Number(params.value);
  if (!isNaN(num)) return num.toLocaleString();
  return params.value;
};

/** 가입금액 입력단위(step) */
export type AmountStepUnit = '천원' | '만원' | '천만원' | '억원';

type AmountStepConfig = {
  /** 1 입력단위의 원 환산값 (+/- 증감폭) */
  unitWon: number;
  /** 최소값(원, 이상) */
  minWon: number;
  /** 최대값(원, 미만 상한에서 1단위 뺀 값) - 억원 등 상한 없으면 생략 */
  maxWon?: number;
  /** 단위 접미어 (Input after) */
  suffix: string;
  /** 최소 버튼 고정 라벨 */
  minLabel: string;
  /** 최대 버튼 고정 라벨 (생략 시 최대 버튼 미노출) */
  maxLabel?: string;
};

/**
 * step 단위별 범위 정의
 * - 천원  : 1원이상 ~ 1만미만
 * - 만원  : 1만이상 ~ 1천미만
 * - 천만원: 1천이상 ~ 1억미만
 * - 억원  : 1억이상 (최대값 없음, 최소 버튼만 노출)
 */
export const AMOUNT_STEP_CONFIG: Record<AmountStepUnit, AmountStepConfig> = {
  천원: {
    unitWon: 1_000,
    minWon: 0,
    maxWon: 10_000 - 1_000,
    suffix: '천',
    minLabel: '최소 0천원',
    maxLabel: '최대 10천원',
  },
  만원: {
    unitWon: 10_000,
    minWon: 10_000,
    maxWon: 10_000_000 - 10_000,
    suffix: '만',
    minLabel: '최소 0만원',
    maxLabel: '최대 1000만원',
  },
  천만원: {
    unitWon: 10_000_000,
    minWon: 10_000_000,
    maxWon: 100_000_000 - 10_000_000,
    suffix: '천만',
    minLabel: '최소 0천만원',
    maxLabel: '최대 10천만원',
  },
  억원: {
    unitWon: 100_000_000,
    minWon: 100_000_000,
    suffix: '억',
    minLabel: '최소 0억원',
  },
};

const isAmountStepUnit = (value: unknown): value is AmountStepUnit =>
  typeof value === 'string' && value in AMOUNT_STEP_CONFIG;

/** 원 단위 금액을 '1억 2,000만원' 형태로 변환 */
export const formatKoreanWon = (won: number): string => {
  const eok = Math.floor(won / 100_000_000);
  const man = Math.floor((won % 100_000_000) / 10_000);
  const rest = won % 10_000;
  const parts: string[] = [];
  if (eok) parts.push(`${eok.toLocaleString()}억`);
  if (man) parts.push(`${man.toLocaleString()}만`);
  if (rest) parts.push(rest.toLocaleString());
  return parts.length ? `${parts.join(' ')}원` : '0원';
};

/** 금액 범위([min, max]) 제한 순수 함수 */
const clampAmount = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Math.round(v * 10_000) / 10_000));

/**
 * 금액(원)을 지정된 단위('만원' | '천만원' | '억원')에 맞추어 포맷팅
 * 예:
 * - (0, '만원') => '0만원'
 * - (1_000_000, '만원') => '100만원'
 * - (0, '천만원') => '0천만원'
 * - (10_000_000, '천만원') => '1천만원'
 * - (50_000_000, '천만원') => '5천만원'
 * - (0, '억원') => '0억원'
 * - (100_000_000, '억원') => '1억원'
 */
export const formatAmountWithUnit = (won: number, unit: '만원' | '천만원' | '억원'): string => {
  let divisor = 10_000;
  if (unit === '천만원') divisor = 10_000_000;
  else if (unit === '억원') divisor = 100_000_000;

  const val = won / divisor;
  const rounded = Math.round(val * 10_000) / 10_000;
  return `${rounded.toLocaleString()}${unit}`;
};

/**
 * Popover를 통한 +/- 조정 기능이 포함된 숫자 편집기 (가입금액 전용 커스텀 Cell Editor)
 *
 * [파라미터]
 * - min: number - 최소금액 (원 단위, 기본값: 0)
 * - max: number - 최대금액 (원 단위, 기본값: 200,000,000원)
 * - step: number - 증감단위 (만원 단위, 기본값: 100만원)
 *   (단, '천원' | '만원' | '천만원' | '억원' 단위 문자열 호환 지원)
 * - valueUnit(기본 10000): 셀 데이터 1의 원 환산값 (가입금액(만원) 컬럼이면 10000)
 *
 * [버튼 라벨 단위 규칙]
 * - max 금액이 천만원 미만: 만원 (예: 최소 0만원, 최대 100만원)
 * - max 금액이 1억 미만: 천만원 (예: 최소 0천만원, 최대 1천만원)
 * - max 금액이 1억 이상: 억원 (예: 최소 0억원, 최대 1억원)
 *
 * [하단 안내 문구]
 * - '가입금액 입력단위: {step}만원'
 *
 * [동작 상세 설명 & 다른 개발자를 위한 가이드]
 * 1. 상태 분리 (로컬 상태 vs 글로벌 상태):
 *    - 값 수정 중(onChange, 버튼 클릭) 실시간으로 부모 React 상태(rowData)를 변경하면 그리드가 전체 리렌더링되면서
 *      현재 열려있는 편집 세션(Cell Editor)이 강제로 파괴(Destroy)되는 현상이 발생합니다.
 *    - 이를 막기 위해 편집 진행 중에는 로컬 상태(`value`, `valueRef`)만 업데이트하고,
 *      최종적으로 에디터가 닫힐 때(unmount 시점) 그리드 데이터와 부모 상태에 한꺼번에 커밋하도록 설계되었습니다.
 *
 * 2. Event Propagation 차단 (인풋 클릭 시 편집 꺼짐 방지):
 *    - ag-Grid는 document 레벨에서 발생하는 click 및 mousedown 이벤트를 감시하여, 셀 바깥 영역이 클릭되면 편집 모드를 종료합니다.
 *    - React의 `e.stopPropagation()` 만으로는 이 네이티브 이벤트 전파를 막을 수 없어 에디터 내 인풋을 클릭했을 때 편집 모드가 종료되는 문제가 있었습니다.
 *    - 따라서 인풋의 `onMouseDown` 및 `onClick` 이벤트 핸들러에서 `e.nativeEvent.stopImmediatePropagation()`을 명시적으로 호출해
 *      ag-Grid 내부의 전파 감지 핸들러로 이벤트가 도달하지 못하도록 확실하게 격리하였습니다.
 *
 * 3. ag-Grid 팝업 선언 (isPopup):
 *    - `isPopup: () => true`를 통해 ag-Grid에게 이 컴포넌트가 셀 내부가 아닌 별도의 팝업(레이어) 형태로 띄워짐을 알려주어,
 *      팝오버 영역 내부 클릭 시 셀 포커스가 튀거나 팝업이 닫히는 현상을 구조적으로 방지합니다.
 */
type PendingArrowNavTimer = {
  timeoutId: ReturnType<typeof setTimeout> | null;
  rafId: number | null;
  cleanupListeners: (() => void) | null;
};

const pendingArrowNavTimers = new WeakMap<GridApi, PendingArrowNavTimer>();

const clearPendingArrowNav = (api: GridApi) => {
  const pending = pendingArrowNavTimers.get(api);
  if (!pending) return;
  if (pending.timeoutId !== null) {
    clearTimeout(pending.timeoutId);
  }
  if (pending.rafId !== null) {
    cancelAnimationFrame(pending.rafId);
  }
  if (pending.cleanupListeners !== null) {
    pending.cleanupListeners();
  }
  pendingArrowNavTimers.delete(api);
};

export const AmountWithPopoverCellEditor = forwardRef((props: ICellEditorParams, ref) => {
  const rawVal = Number(props.value);
  const initialValue = !isNaN(rawVal) ? rawVal : 0;
  // UI 렌더링 동기화를 위한 State와 unmount 시 참조할 최신 값을 보관하는 Ref를 분리하여 관리
  const [value, setValueState] = useState<number>(initialValue);
  const valueRef = useRef<number>(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);
  const isNavigatingRef = useRef(false);
  const [open, setOpen] = useState(true);
  // cellEditorSelector의 params는 props에 병합되어 들어오므로 props 우선, 없으면 colDef 참조
  const editorParams = { ...(props.colDef?.cellEditorParams ?? {}), ...props } as {
    step?: number | AmountStepUnit;
    min?: number;
    max?: number;
    valueUnit?: number;
    /**
     * 그리드 스크롤 시 팝오버 동작 모드
     * - `'close'` (기본값): 그리드 바디 스크롤 시 팝오버 및 편집 모드 자동 종료
     * - `'keep'`: `.ag-theme-alpine` 내부에 팝오버를 렌더링하고 스크롤 시에도 닫지 않고 셀을 따라 유지
     */
    scrollMode?: 'close' | 'keep';
  };
  const scrollMode: 'close' | 'keep' = editorParams.scrollMode ?? 'close';
  const keepOpenOnScroll = scrollMode === 'keep';
  const gridThemeContainer = useMemo(
    () => (keepOpenOnScroll ? ((props.eGridCell?.closest?.('.ag-theme-alpine') as HTMLElement | null) ?? null) : null),
    [keepOpenOnScroll, props.eGridCell]
  );
  const stepConfig = isAmountStepUnit(editorParams.step) ? AMOUNT_STEP_CONFIG[editorParams.step] : null;
  const isUnitStep = Boolean(stepConfig);
  const valueUnit = editorParams.valueUnit ?? 10_000; // 셀 값 1 = 1만원 (원 환산 기준)
  // 원 → 셀 값 단위 변환 (부동소수 오차 보정)
  const toCell = (won: number) => Math.round((won / valueUnit) * 10_000) / 10_000;

  // 1. 최소/최대 원 단위 금액 결정 (원 단위로 입력받음)
  const minWon = editorParams.min ?? (stepConfig ? stepConfig.minWon : 0);
  const maxWon = editorParams.max ?? (stepConfig ? stepConfig.maxWon : 200_000_000);

  // 2. 증감 step (만원 단위)
  const step = stepConfig
    ? toCell(stepConfig.unitWon)
    : typeof editorParams.step === 'number'
      ? editorParams.step
      : 100;

  // 3. 셀 값 기준의 최소/최대 한도 (만원 단위)
  const minCell = toCell(minWon);
  const maxCell = maxWon !== undefined ? toCell(maxWon) : Infinity;

  // 범위 제한(minCell ~ maxCell) 헬퍼 함수
  const clamp = (v: number) => clampAmount(v, minCell, maxCell);

  // 4. max 금액(원) 기준 버튼 단위 판별:
  // - 천만원 미만: 만원
  // - 1억 미만: 천만원
  // - 1억 이상: 억원
  const buttonUnit: '만원' | '천만원' | '억원' =
    maxWon !== undefined && maxWon < 10_000_000
      ? '만원'
      : maxWon !== undefined && maxWon < 100_000_000
        ? '천만원'
        : '억원';

  // 5. 표시용 버튼 라벨
  const minButtonLabel =
    stepConfig && editorParams.min === undefined
      ? stepConfig.minLabel
      : `최소 ${formatAmountWithUnit(minWon, buttonUnit)}`;

  const maxButtonLabel =
    maxWon !== undefined
      ? stepConfig && editorParams.max === undefined
        ? stepConfig.maxLabel
        : `최대 ${formatAmountWithUnit(maxWon, buttonUnit)}`
      : undefined;

  const unitLabel = isUnitStep ? `1${editorParams.step}` : `${step.toLocaleString()}만원`;
  // 바닥화면(가입금액 만원 단위)과 동일하게 언제나 만원 단위로 일관성 있게 표시
  // const popoverDisplayValue = typeof value === 'number' ? value.toLocaleString() : (value ?? '');
  // const popoverSuffix = '만';

  // 값 업데이트 시 State와 Ref를 동시에 동기화
  const updateValue = useCallback((newValue: number) => {
    valueRef.current = newValue;
    setValueState(newValue);
  }, []);

  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 마운트 시 인풋 포커스 및 텍스트 전체 선택 처리 (연속 입력 편의성 제공 - useMounted 훅 사용)
  useMounted(
    () => {
      focusTimerRef.current = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 50);
    },
    () => {
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
      }
    }
  );

  // [중요] 에디터 컴포넌트가 언마운트(소멸)되는 최종 시점에 최종 누적값을 그리드 셀에 반영
  // 이 처리를 통해 여러 번 버튼을 클릭하여 수정한 최종 값이 중간 유실 없이 상위 rowData 상태까지 일괄 동기화됩니다.
  useEffect(() => {
    return () => {
      if (props.node && props.column) {
        props.node.setDataValue(props.column.getColId(), clampAmount(valueRef.current, minCell, maxCell));
      }
    };
  }, [props.node, props.column, minCell, maxCell]);

  // 그리드 바디 스크롤 발생 시 동작: scrollMode === 'close'(기본)일 때만 자동으로 에디터 팝업을 닫음
  const { api, stopEditing } = props;
  useEffect(() => {
    if (keepOpenOnScroll) return;

    const handleScroll = () => {
      stopEditing?.(false);
    };
    api?.addEventListener('bodyScroll', handleScroll);
    return () => {
      api?.removeEventListener('bodyScroll', handleScroll);
    };
  }, [api, stopEditing, keepOpenOnScroll]);

  useImperativeHandle(
    ref,
    () => ({
      getValue: () => clampAmount(valueRef.current, minCell, maxCell),
      isCancelAfterEnd: () => false,
      // keep 모드에서는 셀 내부 인라인 에디터로 동작해 그리드 스크롤 시 PopoverAnchor가 셀과 함께 이동
      isPopup: () => !keepOpenOnScroll,
    }),
    [minCell, maxCell, keepOpenOnScroll]
  );

  // 팝오버의 열림/닫힘 상태가 바뀔 때 에디팅 모드를 함께 종료시켜줍니다.
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (!nextOpen) {
        props.stopEditing?.(false);
      }
    },
    [props]
  );

  // 상하 방향키(ArrowUp / ArrowDown) 누를 때 이전/다음 행의 가입금액 셀로 이동하며 셀 선택 및 편집 세션을 함께 이동하는 핸들러
  const handleArrowNavigation = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;

      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();

      if (isNavigatingRef.current) return;
      isNavigatingRef.current = true;

      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }

      const api = props.api;
      const column = props.column;
      if (!api || !column) {
        props.stopEditing?.(false);
        return;
      }

      clearPendingArrowNav(api);

      const colKey = column.getColId();
      const colDef = props.colDef;
      const currentRowIndex = props.node?.rowIndex ?? props.rowIndex ?? 0;
      const direction = e.key === 'ArrowUp' ? -1 : 1;
      const totalRows = api.getDisplayedRowCount?.() ?? 0;

      const isRowNodeEditable = (targetNode: IRowNode | undefined): boolean => {
        if (!targetNode) return false;
        // 그룹 타이틀 행이면서 편집 불가인 경우 건너뜀
        if (targetNode.data?.isStandard?.group && !targetNode.data?.isStandard?.edit) {
          return false;
        }
        if (typeof colDef?.editable === 'function') {
          try {
            return !!colDef.editable({
              node: targetNode,
              data: targetNode.data,
              column: column,
              colDef: colDef,
              api: api,
              context: props.context,
            } as unknown as EditableCallbackParams);
          } catch {
            return true;
          }
        }
        if (colDef?.editable === false) {
          return false;
        }
        return true;
      };

      let targetRowIndex: number | null = null;
      let idx = currentRowIndex + direction;

      while (idx >= 0 && idx < totalRows) {
        const targetNode = api.getDisplayedRowAtIndex?.(idx);
        if (isRowNodeEditable(targetNode)) {
          targetRowIndex = idx;
          break;
        }
        idx += direction;
      }

      // 현재 변경된 값을 명시적으로 셀에 먼저 커밋
      if (props.node && props.column) {
        props.node.setDataValue(props.column.getColId(), clampAmount(valueRef.current, minCell, maxCell));
      }

      // 현재 편집 모드 종료
      props.stopEditing?.(false);

      // 대상 행으로 이동 후, 방향키를 떼는 시점(keyup)의 최종 포커스 위치에서 편집 레이어 오픈
      if (targetRowIndex !== null) {
        const nextIdx = targetRowIndex;
        const selectCellAt = (rowIndex: number) => {
          api.clearCellSelection?.();
          api.addCellRange?.({
            rowStartIndex: rowIndex,
            rowEndIndex: rowIndex,
            rowStartPinned: null,
            rowEndPinned: null,
            columnStart: colKey,
            columnEnd: colKey,
          });
        };

        // 포커스와 스크롤을 동기적으로 이동하고 이전 범위 선택 잔상은 정리
        try {
          api.ensureIndexVisible(nextIdx);
          api.setFocusedCell(nextIdx, colKey);
          api.clearCellSelection?.();
        } catch {
          // 포커스 이동 실패 시 무시
        }

        const pending: PendingArrowNavTimer = {
          timeoutId: null,
          rafId: null,
          cleanupListeners: null,
        };

        const handleCancel = () => {
          clearPendingArrowNav(api);
        };

        const handleKeyUp = (upEvent: KeyboardEvent) => {
          if (upEvent.key !== 'ArrowUp' && upEvent.key !== 'ArrowDown') return;

          // 리스너를 먼저 해제한 뒤 최종 포커스 위치에 편집 레이어 오픈 예약
          if (pending.cleanupListeners) {
            pending.cleanupListeners();
            pending.cleanupListeners = null;
          }

          pending.timeoutId = setTimeout(() => {
            pending.timeoutId = null;
            try {
              const focused = api.getFocusedCell?.();
              if (!focused || focused.column.getColId() !== colKey) {
                clearPendingArrowNav(api);
                return;
              }

              const finalRowIndex = focused.rowIndex;
              const finalNode = api.getDisplayedRowAtIndex?.(finalRowIndex);
              if (!isRowNodeEditable(finalNode)) {
                clearPendingArrowNav(api);
                return;
              }

              api.ensureIndexVisible(finalRowIndex);
              selectCellAt(finalRowIndex);
              api.startEditingCell({
                rowIndex: finalRowIndex,
                colKey: colKey,
              });
              selectCellAt(finalRowIndex);

              pending.rafId = requestAnimationFrame(() => {
                pending.rafId = null;
                pendingArrowNavTimers.delete(api);
                try {
                  const currentFocused = api.getFocusedCell?.();
                  if (
                    currentFocused &&
                    currentFocused.rowIndex === finalRowIndex &&
                    currentFocused.column.getColId() === colKey
                  ) {
                    selectCellAt(finalRowIndex);
                  }
                } catch {
                  // 셀 선택 동기화 실패 시 무시
                }
              });
            } catch {
              clearPendingArrowNav(api);
            }
          }, 0);
        };

        window.addEventListener('keyup', handleKeyUp, true);
        window.addEventListener('mousedown', handleCancel, true);
        window.addEventListener('blur', handleCancel);
        pending.cleanupListeners = () => {
          window.removeEventListener('keyup', handleKeyUp, true);
          window.removeEventListener('mousedown', handleCancel, true);
          window.removeEventListener('blur', handleCancel);
        };

        pendingArrowNavTimers.set(api, pending);
      }
    },
    [props, minCell, maxCell]
  );

  return (
    <div className="flex items-center w-full h-full">
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverAnchor asChild>
          <input
            ref={inputRef}
            className="ag-input-field-input flex-1 w-full h-full border-none outline-none text-right bg-transparent p-0"
            type="number"
            value={value}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (!isNaN(val)) {
                updateValue(val);
              }
            }}
            // [중요] input 영역 마우스 클릭 시 ag-Grid가 외부 클릭으로 인지해 편집 모드를 Cancel(Destroy)하는 현상 완전 방지
            onMouseDown={(e) => {
              e.nativeEvent.stopImmediatePropagation(); // ag-Grid document mousedown 핸들러 차단
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.nativeEvent.stopImmediatePropagation(); // ag-Grid document click 핸들러 차단
              e.stopPropagation();
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                handleArrowNavigation(e);
                return;
              }
              if (e.key === 'Enter') {
                updateValue(clamp(valueRef.current));
                props.stopEditing?.(false);
                return;
              }
              e.stopPropagation(); // 팝오버 내부 입력 시 그리드 이벤트 전파 방지
            }}
            autoFocus
          />
        </PopoverAnchor>
        <PopoverContent
          side="right"
          align="center"
          className="p-3 flex flex-col gap-2 w-[19.4rem] ag-custom-component-popup"
          closeButton={false}
          portalContainer={keepOpenOnScroll ? gridThemeContainer : undefined}
          collisionBoundary={keepOpenOnScroll ? gridThemeContainer : undefined}
          sticky={keepOpenOnScroll ? 'partial' : undefined}
          hideWhenDetached={keepOpenOnScroll}
          onOpenAutoFocus={(e) => e.preventDefault()} // 팝오버 오픈 시 인풋 포커스 유지
        >
          <Gcol placement="ss">
            <Grow className="w-full" gap={1} placement="ss">
              <Gcol gap={1.5} className="w-auto" placement="ss">
                <Button
                  aria-label={'금액 추가'}
                  variant={'outlined'}
                  only={'icon'}
                  size={'md'}
                  color={'gray'}
                  onMouseDown={(e) => e.stopPropagation()} // 클릭 시 그리드 편집 모드 유지
                  onClick={() => updateValue(clamp(valueRef.current + step))}
                >
                  <PlusIcon color={'var(--color-primary-50)'} />
                </Button>
                <Button
                  aria-label={'금액 차감'}
                  variant={'outlined'}
                  only={'icon'}
                  size={'md'}
                  color={'gray'}
                  onMouseDown={(e) => e.stopPropagation()} // 클릭 시 그리드 편집 모드 유지
                  onClick={() => updateValue(clamp(valueRef.current - step))}
                >
                  <MinusIcon color={'var(--color-primary-50)'} />
                </Button>
              </Gcol>
              <Gcol gap={1.5} className="w-full flex-1">
                {maxButtonLabel && (
                  <Button
                    size={'md'}
                    onMouseDown={(e) => e.stopPropagation()} // 클릭 시 그리드 편집 모드 유지
                    onClick={() => updateValue(maxCell)}
                    className="w-full"
                  >
                    {maxButtonLabel}
                  </Button>
                )}
                <Button
                  size={'md'}
                  color={'secondary'}
                  onMouseDown={(e) => e.stopPropagation()} // 클릭 시 그리드 편집 모드 유지
                  onClick={() => updateValue(minCell)}
                  className="w-full"
                >
                  {minButtonLabel}
                </Button>
              </Gcol>
            </Grow>
            <Typo icon="ref" color="gray" className="mt-1">
              가입단위: {unitLabel}
            </Typo>
          </Gcol>
        </PopoverContent>
      </Popover>
    </div>
  );
});
AmountWithPopoverCellEditor.displayName = 'AmountWithPopoverCellEditor';

/**
 * 선택형 셀 UI 렌더러.
 *
 * 역할:
 * - 값 텍스트 + 우측 드롭다운 화살표 아이콘을 일관된 레이아웃으로 표시
 * - 클릭 토글 핸들러에서 입력성 컴포넌트로 인식되도록 `editor-select` class 제공
 *
 * @param params ag-Grid 셀 렌더 파라미터
 * @param params.align 텍스트 정렬(`left` | `center` | `right`, 기본 `right`)
 */
export function editableSelectCellRenderer<RowType>(
  params: ICellRendererParams<RowType> & {
    align?: 'left' | 'center' | 'right';
    paddingClass?: string;
  }
) {
  const align = params.align ?? 'right';
  let textClass = 'text-right';
  let defaultPaddingClass = 'px-[0.6rem]';

  if (align === 'left') {
    textClass = 'text-left';
    defaultPaddingClass = 'pr-[1.4rem]';
  } else if (align === 'center') {
    textClass = 'text-center';
    defaultPaddingClass = 'pr-[1.4rem]';
  } else if (align === 'right') {
    textClass = 'text-right';
    defaultPaddingClass = 'pr-[1.4rem]';
  }

  const paddingClass = params.paddingClass ?? defaultPaddingClass;
  const displayValue =
    params.valueFormatted !== undefined && params.valueFormatted !== null ? params.valueFormatted : params.value;
  return (
    <div className={`relative flex w-full h-full items-center ${paddingClass} editor-select select-none`}>
      <span className={`block flex-1 min-w-0 truncate-no ${textClass}`}>{displayValue}</span>
    </div>
  );
}

/** DatePicker 편집기 동작 모드: 단일 날짜 / 범위 날짜 */
type DatePickerEditorMode = 'single' | 'range';

type DatePickerRangeValue = {
  /** 범위 시작일 문자열 */
  from?: string;
  /** 범위 종료일 문자열 */
  to?: string;
};

type DatePickerCellEditorParams = {
  /** 셀 편집 모드 지정(미지정 시 single) */
  mode?: DatePickerEditorMode;
  /** 월만 선택하는 모드(월 단위 그리드 캘린더) 여부 */
  monthOnly?: boolean;
};

function parseRangeFromValue(rawValue: unknown): DatePickerRangeValue {
  // 1) 이미 객체 형태({ from, to })로 들어온 경우
  if (rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)) {
    const fromValue = 'from' in rawValue ? rawValue.from : undefined;
    const toValue = 'to' in rawValue ? rawValue.to : undefined;

    return {
      from: typeof fromValue === 'string' ? fromValue : '',
      to: typeof toValue === 'string' ? toValue : '',
    };
  }

  // 2) 비어있거나 문자열이 아닌 경우: 빈 범위로 정규화
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return { from: '', to: '' };
  }

  // 3) "YYYY-MM-DD ~ YYYY-MM-DD" 같은 문자열을 분해
  const [from = '', to = ''] = rawValue.split('~').map((part) => part.trim());
  return { from, to };
}

/**
 * [Ag-Grid Cell Editor] DatePicker 달력 입력 에디터
 *
 * - 직접 날짜 입력(YYYY-MM-DD) 및 달력 팝업을 통한 날짜 선택 기능 제공
 * - ag-Grid 컬럼 설정의 cellEditorParams로 DatePickerCellEditorParams 옵션 전달 가능
 */
export function DatePickerCellEditor<RowType = unknown>(props: ICellEditorParams<RowType>) {
  const rawParams =
    (props as unknown as { cellEditorParams?: DatePickerCellEditorParams }).cellEditorParams ??
    props.colDef?.cellEditorParams ??
    {};
  const editorParams = { ...rawParams, ...props } as DatePickerCellEditorParams;
  const mode: DatePickerEditorMode = editorParams.mode ?? 'single';

  const [value, setValue] = React.useState<string>(() => {
    if (mode === 'range') {
      const initialRange = parseRangeFromValue(props.value);
      if (initialRange.from && initialRange.to) {
        return `${initialRange.from} ~ ${initialRange.to}`;
      }
      return initialRange.from ?? '';
    }

    return typeof props.value === 'string' ? props.value : '';
  });
  const [rangeValue, setRangeValue] = React.useState<DatePickerRangeValue>(() => parseRangeFromValue(props.value));
  const inputRef = React.useRef<HTMLInputElement>(null);

  type CellEditorImperativeRef = {
    getValue: () => string;
    isCancelAfterEnd: () => boolean;
  };
  type CellEditorPropsWithForwardedRef<T> = ICellEditorParams<T> & {
    forwardedRef?: React.Ref<CellEditorImperativeRef>;
  };
  const propsWithForwardedRef = props as unknown as CellEditorPropsWithForwardedRef<RowType>;

  const [prevValueProp, setPrevValueProp] = React.useState<unknown>(props.value);
  const [prevModeProp, setPrevModeProp] = React.useState<DatePickerEditorMode>(mode);

  // 셀 진입 시마다 최신 value로 동기화 (렌더 단계에서 동기화)
  if (props.value !== prevValueProp || mode !== prevModeProp) {
    setPrevValueProp(props.value);
    setPrevModeProp(mode);

    if (mode === 'range') {
      const nextRange = parseRangeFromValue(props.value);
      setRangeValue(nextRange);
      if (nextRange.from && nextRange.to) {
        setValue(`${nextRange.from} ~ ${nextRange.to}`);
      } else {
        setValue(nextRange.from ?? '');
      }
    } else {
      setRangeValue({ from: '', to: '' });
      setValue(typeof props.value === 'string' ? props.value : '');
    }
  }

  React.useEffect(() => {
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  }, []);

  const handleChange = (_: Date | undefined, formatted: string) => {
    if (mode === 'range') {
      const [from = '', to = ''] = formatted.split('~').map((part) => part.trim());
      const nextRangeValue = { from, to };
      setRangeValue(nextRangeValue);
      setValue(formatted);

      // 시작일과 종료일이 모두 완결되었을 때 또는 완전히 지워졌을 때만 AG Grid 셀 값 반영 및 편집 종료
      if (from && to) {
        if (props.node && props.column) {
          props.node.setDataValue(props.column.getColId(), formatted);
        }
        if (props.stopEditing) {
          setTimeout(() => props.stopEditing(), 0);
        }
      } else if (!from && !to) {
        if (props.node && props.column) {
          props.node.setDataValue(props.column.getColId(), '');
        }
      }
      return;
    }

    setValue(formatted);

    // monthOnly 인 경우 YYYY-MM (7자리 문자열) 완결 시만 편집 완료
    // 일반 single 인 경우 YYYY-MM-DD (10자리 문자열) 완결 시만 편집 완료
    // 중간 입력 과정 중에는 stopEditing을 호출하지 않아 키보드 직접 입력 지원
    const isCompleted = editorParams.monthOnly
      ? /^\d{4}-\d{2}$/.test(formatted)
      : /^\d{4}-\d{2}-\d{2}$/.test(formatted);

    if (isCompleted) {
      if (props.node && props.column) {
        props.node.setDataValue(props.column.getColId(), formatted);
      }
      if (props.stopEditing) {
        setTimeout(() => props.stopEditing(), 0);
      }
    } else if (formatted === '') {
      if (props.node && props.column) {
        props.node.setDataValue(props.column.getColId(), '');
      }
    }
  };

  // ag-Grid는 커스텀 에디터에 forwardedRef를 넘김
  React.useImperativeHandle(
    propsWithForwardedRef.forwardedRef,
    () => ({
      getValue: () => value,
      isCancelAfterEnd: () => false,
    }),
    [value]
  );

  return (
    <DatePickerInput
      mode={mode}
      monthOnly={editorParams.monthOnly}
      value={mode === 'single' ? value : undefined}
      rangeValue={mode === 'range' ? rangeValue : undefined}
      onChange={handleChange}
      size="md"
      width="full"
    />
  );
}

/**
 * 필드 렌더러 컴포넌트가 받는 최소 props 계약.
 * - 행 데이터 전체를 옵션으로 전달한다.
 */
type FieldRendererComponentProps<T> = { data?: T };
/** 행 데이터를 받아 ReactNode를 반환하는 렌더 함수 시그니처 */
type FieldRendererResolver<T> = (data?: T) => React.ReactNode;
/** 컴포넌트 형태의 렌더러 타입 */
type FieldRendererComponent<T> = React.ComponentType<FieldRendererComponentProps<T>>;
/**
 * 필드 렌더 소스 유니온.
 * - 키 문자열 / 정적 노드 / 함수 / 컴포넌트 모두 허용
 */
type FieldRendererSource<T> = keyof T | React.ReactNode | FieldRendererResolver<T> | FieldRendererComponent<T>;

type OverflowTooltipTextProps = {
  /** 툴팁에 표시할 원문(없으면 툴팁 미표시) */
  text?: string;
  /** 실제 셀에 렌더할 콘텐츠 */
  children: React.ReactNode;
};

export function OverflowTooltipText({ text, children }: OverflowTooltipTextProps) {
  const textRef = React.useRef<HTMLSpanElement>(null);
  const [isOverflowed, setIsOverflowed] = React.useState(false);

  /**
   * 실제 렌더된 DOM 크기를 기준으로 overflow 여부 계산.
   * - 가로/세로 어느 한쪽이라도 넘치면 툴팁 표시 대상으로 간주.
   */
  const updateOverflowState = React.useCallback(() => {
    const element = textRef.current;

    if (!element) {
      setIsOverflowed(false);
      return;
    }

    const hasHorizontalOverflow = element.scrollWidth > element.clientWidth;
    const hasVerticalOverflow = element.scrollHeight > element.clientHeight;
    setIsOverflowed(hasHorizontalOverflow || hasVerticalOverflow);
  }, []);

  React.useEffect(() => {
    updateOverflowState();

    const element = textRef.current;
    if (!element) {
      return;
    }

    if (typeof ResizeObserver === 'undefined') {
      // 구형 환경 fallback: window resize 이벤트만 감시
      window.addEventListener('resize', updateOverflowState);

      return () => {
        window.removeEventListener('resize', updateOverflowState);
      };
    }

    const resizeObserver = new ResizeObserver(() => {
      updateOverflowState();
    });

    resizeObserver.observe(element);

    return () => {
      resizeObserver.disconnect();
    };
  }, [updateOverflowState, text, children]);

  const content = (
    <span ref={textRef} className="inline-block w-full truncate-no">
      {children}
    </span>
  );

  if (!text || !isOverflowed) {
    return content;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent variant="default" side="top" align="start">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * 2단 셀 렌더러 팩토리.
 * - `field` 키, 렌더 함수, 컴포넌트, ReactNode를 모두 입력으로 지원
 * - 각 행의 상/하단 라인을 공통 레이아웃으로 렌더
 */
export const createFieldRenderer = <T extends Record<string, unknown>>(
  field1: FieldRendererSource<T>,
  field2?: FieldRendererSource<T>,
  div: 'row' | 'col' = 'col',
  ratio: [number, number] = [1, 1]
) => {
  const renderer = (params: ICellRendererParams<T>) => {
    const data = params.data as T | undefined;

    const parseSizedField = (
      field: FieldRendererSource<T> | undefined
    ): { source: FieldRendererSource<T> | undefined; size?: number } => {
      if (typeof field !== 'string') {
        return { source: field };
      }

      const matched = field.match(/^\[\s*([^,\]]+)\s*,\s*(\d+)\s*\]$/);
      if (!matched) {
        return { source: field };
      }

      const parsedSize = Number(matched[2]);
      if (!Number.isFinite(parsedSize)) {
        return { source: matched[1].trim() };
      }

      return {
        source: matched[1].trim(),
        size: parsedSize,
      };
    };

    const parsedField1 = parseSizedField(field1);
    const parsedField2 = parseSizedField(field2);

    // field1, field2 공통 resolver
    const resolveNode = (field: FieldRendererSource<T> | undefined): React.ReactNode => {
      if (field === undefined || field === null) return '';

      if (typeof field === 'function') {
        try {
          const result = (field as FieldRendererResolver<T>)(data);
          if (React.isValidElement(result) || typeof result === 'string' || typeof result === 'number') {
            return result;
          }
          return React.createElement(field as FieldRendererComponent<T>, { data });
        } catch {
          try {
            return React.createElement(field as FieldRendererComponent<T>, { data });
          } catch {
            return '';
          }
        }
      }

      if (typeof field === 'string' && data && (field as keyof T) in data) {
        return String(data?.[field as keyof T] ?? '');
      }

      return (field as React.ReactNode) ?? '';
    };

    const aNode = resolveNode(parsedField1.source);
    const bNode = resolveNode(parsedField2.source);

    const resolveTooltipText = (value: React.ReactNode): string | undefined => {
      if (value === null || value === undefined) {
        return undefined;
      }

      if (typeof value === 'string') {
        return value;
      }

      if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') {
        return String(value);
      }

      return undefined;
    };

    const aTooltipText = resolveTooltipText(aNode);
    const bTooltipText = resolveTooltipText(bNode);

    const renderCell = (value: React.ReactNode) => {
      if (React.isValidElement(value)) return value;
      return <Typo>{String(value ?? '')}</Typo>;
    };

    const renderCellWithTooltip = (value: React.ReactNode, tooltipText?: string) => {
      const content = renderCell(value);

      return <OverflowTooltipText text={tooltipText}>{content}</OverflowTooltipText>;
    };

    const getRowCellStyle = (index: 0 | 1, size?: number): React.CSSProperties => {
      if (size === undefined) {
        const flexRatio = ratio[index];
        return {
          flex: `${flexRatio} ${flexRatio} 0%`,
          minWidth: 0,
        };
      }

      return {
        flex: `0 0 ${size}px`,
        width: `${size}px`,
        minWidth: `${size}px`,
      };
    };

    return div === 'col' ? (
      <Grid className="w-full grid-rows-[1fr_1fr] divide-y divide-gray-200" gap={0}>
        <div className="flex items-center h-[3rem] w-full leading-[3rem] truncate-no pl-1">
          {renderCellWithTooltip(aNode, aTooltipText)}
        </div>
        <div className="flex items-center h-[3rem] w-full leading-[3rem] truncate-no pl-1">
          {renderCellWithTooltip(bNode, bTooltipText)}
        </div>
      </Grid>
    ) : (
      <div className="flex w-full h-full justify-start divide-x divide-gray-200">
        <div className="flex items-center truncate-no" style={getRowCellStyle(0, parsedField1.size)}>
          {renderCellWithTooltip(aNode, aTooltipText)}
        </div>
        <div className="flex items-center truncate-no" style={getRowCellStyle(1, parsedField2.size)}>
          {renderCellWithTooltip(bNode, bTooltipText)}
        </div>
      </div>
    );
  };

  return Object.assign(renderer, { displayName: 'AgGridFieldRenderer' });
};

/**
 * [Ag-Grid Hook] ag-Grid 페이지네이션 연동용 커스텀 훅
 *
 * - 외부 TablePagination 컴포넌트와 ag-Grid API의 페이지 상태를 연동
 * - 페이지 크기(pageSize) 단위로 페이지 변경 및 총 페이지 계산 처리
 * @param gridRef ag-Grid API ref (React.useRef)
 * @param pageSize 페이지당 행 수
 */
export function useAgGridPagination<TData>(gridRef: React.RefObject<AgGridReact<TData> | null>, _pageSize: number) {
  const [currentPage, setCurrentPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);

  // ag-Grid onGridReady 핸들러
  const handleGridReady = (params: GridReadyEvent<TData>) => {
    setTotalPages(params.api.paginationGetTotalPages());
    setCurrentPage(params.api.paginationGetCurrentPage() + 1);
    params.api.addEventListener('paginationChanged', () => {
      setTotalPages(params.api.paginationGetTotalPages());
      setCurrentPage(params.api.paginationGetCurrentPage() + 1);
    });
  };

  // TablePagination에서 페이지 변경 시 ag-Grid 페이지 이동
  const handlePageChange = (page: number) => {
    if (gridRef.current?.api) {
      gridRef.current.api.paginationGoToPage(page - 1);
    }
  };

  return {
    currentPage,
    totalPages,
    handleGridReady,
    handlePageChange,
  };
}

interface UseAgGridInfiniteAppendParams<TData> {
  /** 전체 원본 행(서버 응답 또는 상위 상태) */
  allRows: TData[] | number;
  /** 한 번에 확장할 단위 건수 */
  pageSize: number;
  /** 초기 노출 건수(미지정 시 pageSize) */
  initialLoadedCount?: number;
}

/** ag-Grid sortModel 최소 표현 타입 */
type SortState = Array<{
  /** 정렬 대상 컬럼 id */
  colId: string;
  /** 정렬 방향 */
  sort: 'asc' | 'desc';
}>;

/**
 * [Ag-Grid Hook] 무한 스크롤 및 추가 로드(TableMore) 연동용 커스텀 훅
 *
 * - ag-Grid의 Infinite Row Model 데이터 소스를 생성 및 관리
 * - '더보기' 및 '전체보기' 액션에 대응하여 데이터를 추가로 바인딩
 */
export function useAgGridInfiniteAppend<TData>({
  allRows,
  pageSize,
  initialLoadedCount,
}: UseAgGridInfiniteAppendParams<TData>) {
  const totalCount = typeof allRows === 'number' ? allRows : allRows.length;
  const safeInitial = Math.max(0, Math.min(initialLoadedCount ?? pageSize, totalCount));

  const [loadedCount, setLoadedCount] = React.useState<number>(safeInitial);
  const [sortState, setSortState] = React.useState<SortState>([]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.max(1, Math.ceil(Math.max(loadedCount, 1) / pageSize));
  const isLastPage = loadedCount >= totalCount;

  const handleLoadNext = React.useCallback(() => {
    setLoadedCount((prev) => Math.min(totalCount, prev + pageSize));
  }, [pageSize, totalCount]);

  const handleLoadAll = React.useCallback(() => {
    setLoadedCount((prev) => (prev >= totalCount ? safeInitial : totalCount));
  }, [safeInitial, totalCount]);

  /**
   * 접기: 처음 상태(pageSize 또는 initialLoadedCount)로 복원.
   */
  const handleLoadReset = React.useCallback(() => {
    setLoadedCount(initialLoadedCount ?? pageSize);
  }, [initialLoadedCount, pageSize]);

  /**
   * 정렬 상태 업데이트 (AgGrid onSortChanged 콜백에서 호출)
   */
  const handleSortChanged = React.useCallback((sortModel: SortState) => {
    setSortState(sortModel);
  }, []);

  /**
   * 정렬 로직: sortState에 따라 데이터 정렬
   */
  const getSortedRows = React.useCallback(
    (rows: TData[]): TData[] => {
      if (sortState.length === 0) return rows;

      return [...rows].sort((a, b) => {
        for (const { colId, sort } of sortState) {
          const aVal = (a as Record<string, unknown>)[colId];
          const bVal = (b as Record<string, unknown>)[colId];

          if (aVal === bVal) continue;

          let comparison = 0;
          if (typeof aVal === 'string' && typeof bVal === 'string') {
            comparison = aVal.localeCompare(bVal);
          } else if (typeof aVal === 'number' && typeof bVal === 'number') {
            comparison = aVal - bVal;
          } else {
            comparison = String(aVal).localeCompare(String(bVal));
          }

          return sort === 'asc' ? comparison : -comparison;
        }
        return 0;
      });
    },
    [sortState]
  );

  const dataSource = React.useMemo<IDatasource>(() => {
    return {
      getRows: (params: IGetRowsParams) => {
        // 정렬 적용 후 슬라이싱
        const sortedRows = Array.isArray(allRows) ? getSortedRows(allRows) : [];
        const safeEnd = Math.min(params.endRow, loadedCount);
        const rowsThisBlock = sortedRows.slice(params.startRow, safeEnd);
        const lastRow = loadedCount >= totalCount ? totalCount : loadedCount;

        params.successCallback(rowsThisBlock, lastRow);
      },
    };
  }, [allRows, loadedCount, totalCount, getSortedRows]);

  return {
    loadedCount,
    totalCount,
    totalPages,
    currentPage,
    isLastPage,
    setLoadedCount,
    handleLoadNext,
    handleLoadAll,
    handleLoadReset,
    handleSortChanged,
    dataSource,
  };
}

/**
 * 헤더 체크박스 컴포넌트 추가 파라미터 타입
 */
export type GridHeaderCheckboxExtraParams = {
  getAllChecked: (api?: GridApi) => boolean;
  toggleAll: (next: boolean) => void;
};

/**
 * 헤더 체크박스 컴포넌트 Props 타입 (ag-grid IHeaderParams 확장)
 */
export type GridHeaderCheckboxParams = IHeaderParams & GridHeaderCheckboxExtraParams;

/**
 * 헤더 체크박스 공통 컴포넌트
 * - 열 전체 선택/해제
 * - getAllChecked: grid API로 현재 체크 상태 조회 (stale state 없음)
 * - toggleAll: grid API로 전체 행 값 변경 + 헤더 자동 갱신
 *
 * @example
 * headerComponent: GridHeaderCheckbox,
 * headerComponentParams: createHeaderCheckboxParams(gridApiRef, 'isCheck'),
 */
export const GridHeaderCheckbox = (props: GridHeaderCheckboxParams) => {
  const checked = props.getAllChecked(props.api);
  const display = props.displayName ?? props.column.getColDef().headerName;

  return (
    <Grow className="ag-header-cell-label w-full" placement="cc">
      <Checkbox
        color="primary"
        variant={'noneText'}
        checked={checked}
        size={'md'}
        onClick={(e) => e.stopPropagation()}
        onCheckedChange={(value) => {
          props.toggleAll(value === true);
          props.api.refreshHeader();
        }}
      >
        {display && <span className="ag-header-cell-text font-bold! sr-only">{display}</span>}
      </Checkbox>
    </Grow>
  );
};

/**
 * 헤더 체크박스 headerComponentParams 생성기 (공용)
 * - getAllChecked: grid API에서 직접 읽어 stale React state 문제 해결
 * - toggleAll: grid API를 통해 전체 행 값 일괄 변경 후 헤더 갱신
 *
 * @param gridApiRef grid API ref (React.useRef<GridApi<T> | null>)
 * @param field 체크박스 필드명 (keyof T)
 *
 * @example
 * headerComponent: GridHeaderCheckbox,
 * headerComponentParams: createHeaderCheckboxParams(gridApiRef, 'isCheck'),
 */
export function createHeaderCheckboxParams<T extends Record<string, unknown>>(
  gridApiRef: React.RefObject<GridApi<T> | null>,
  field: keyof T & string
): GridHeaderCheckboxExtraParams {
  return {
    getAllChecked: (api?: GridApi<T>) => {
      const resolvedApi = api ?? gridApiRef.current;
      if (!resolvedApi) return false;
      const rows: T[] = [];
      resolvedApi.forEachNode((node) => {
        if (node.data) rows.push(node.data);
      });
      return rows.length > 0 && rows.every((row) => Boolean(row[field]));
    },
    toggleAll: (next: boolean) => {
      const api = gridApiRef.current;
      if (!api) return;
      api.forEachNode((node) => {
        if (node.data) node.setDataValue(field, next);
      });
      api.refreshHeader();
    },
  };
}

/**
 * 헤더 체크박스 동기화 onCellValueChanged 핸들러 생성기 (공용)
 * - 체크박스 셀 값 변경 시 헤더를 자동 갱신 (전체체크 상태 즉시 반영)
 * - createHeaderCheckboxParams와 함께 사용
 *
 * @param fields 헤더 체크박스와 연결된 필드명 (단일 또는 배열)
 *
 * @example
 * // AgGridReact에 적용
 * onCellValueChanged={createHeaderCheckboxOnCellValueChanged(['isCheck1', 'isCheck2'])}
 */
export function createHeaderCheckboxOnCellValueChanged<T>(fields: (keyof T & string) | (keyof T & string)[]) {
  const fieldSet = new Set(Array.isArray(fields) ? fields : [fields]);
  return (params: CellValueChangedEvent<T>) => {
    if (fieldSet.has(params.column.getColId() as keyof T & string)) {
      params.api.refreshHeader();
    }
  };
}

/**
 * [Ag-Grid Component] 데이터가 없을 때 노출하는 Empty 오버레이 UI
 */
interface AgGridEmptyComponentProps extends React.ComponentProps<'div'> {
  message?: string;
}

export function AgGridEmptyComponent({ className: _className, message }: AgGridEmptyComponentProps) {
  return (
    message && (
      <div className="bg-(--color-gray-0) w-full h-full flex items-center justify-center gap-1 text-(--color-gray-70)">
        <InfoBoxWarningIcon color="var(--color-gray-50)" />
        {message ?? '조회 결과가 없습니다.'}
      </div>
    )
  );
}

type FieldKey<TData> = Extract<keyof TData, string>;

interface UseAgGridColumnVisibilityParams<TData extends object> {
  /** 제어 대상 ag-Grid 인스턴스 ref */
  gridRef: RefObject<AgGridReact<TData> | null>;
  /** 토글 허용 컬럼 목록(화이트리스트) */
  toggleFields: readonly FieldKey<TData>[];
  /** 초기 표시 컬럼 목록(미지정 시 toggleFields 전체) */
  initialVisibleFields?: readonly FieldKey<TData>[];
}

export function useAgGridColumnVisibility<TData extends object>({
  gridRef,
  toggleFields,
  initialVisibleFields,
}: UseAgGridColumnVisibilityParams<TData>) {
  /**
   * 현재 사용자에게 노출 중인 컬럼 key 목록.
   * - 초기값은 initialVisibleFields 우선
   * - 없으면 toggleFields 전체 노출
   */
  const [visibleFields, setVisibleFields] = useState<FieldKey<TData>[]>(() => {
    if (initialVisibleFields && initialVisibleFields.length > 0) {
      return [...initialVisibleFields];
    }
    return [...toggleFields];
  });

  const applyColumnVisibility = useCallback(
    (selectedFields: readonly FieldKey<TData>[]) => {
      const api = gridRef.current?.api;
      if (!api) return;

      // 먼저 대상 컬럼(toggleFields)을 모두 숨긴 뒤,
      // 선택된 컬럼만 다시 표시하여 상태를 단순/명확하게 유지.
      api.setColumnsVisible([...toggleFields], false);
      api.setColumnsVisible([...selectedFields], true);
      api.refreshHeader();
    },
    [gridRef, toggleFields]
  );

  useEffect(() => {
    applyColumnVisibility(visibleFields);
  }, [applyColumnVisibility, visibleFields]);

  const onGridReady = useCallback(
    (_event: GridReadyEvent<TData>) => {
      applyColumnVisibility(visibleFields);
    },
    [applyColumnVisibility, visibleFields]
  );

  const onVisibleFieldsChange = useCallback(
    (fields: string[]) => {
      // 외부에서 들어온 임의 문자열 중 실제 토글 가능한 필드만 필터링
      const next = fields.filter((field): field is FieldKey<TData> => toggleFields.includes(field as FieldKey<TData>));
      setVisibleFields(next);
    },
    [toggleFields]
  );

  return {
    visibleFields,
    setVisibleFields,
    onVisibleFieldsChange,
    onGridReady,
    applyColumnVisibility,
  };
}

/**
 * 페이지 셸의 aside 표시/확장 상태를 관리하는 공통 훅.
 */
export function useAsideToggleState(initialState = false) {
  const [isWidthExpanded, setIsWidthExpanded] = useState(initialState);

  return {
    isWidthExpanded,
    setIsWidthExpanded,
    hideAside: isWidthExpanded,
  };
}

export const getCurrentRootFontSize = (fallbackFontSize = 10): number => {
  /**
   * html(root) 기준 font-size를 읽어 반응형 px 계산의 기준값으로 사용.
   * SSR 환경에서는 `window`가 없으므로 fallback을 반환한다.
   */
  if (typeof window === 'undefined') return fallbackFontSize;

  const computedFontSize = parseFloat(window.getComputedStyle(document.documentElement).fontSize);

  if (Number.isNaN(computedFontSize)) {
    return fallbackFontSize;
  }

  return computedFontSize;
};

/**
 * 기본 폰트 크기 변화에 대응하여 상대적인 px 값을 반환하는 함수
 * @param targetPx - 변환하고자 하는 기준 px 값 (예: 100)
 * @param standardFontSize - 기준이 되는 기본 폰트 크기 (기본값: 12)
 * @returns 현재 폰트 크기 비율이 적용된 px 값
 */
export const getDynamicPx = (targetPx: number, standardFontSize: number = 12): number => {
  const currentRootFontSize = getCurrentRootFontSize(standardFontSize);

  // 2. 기준 크기 대비 현재 크기의 비율 계산 후 적용
  // 공식: (현재 폰트 / 기준 폰트) * 목표 수치
  return (currentRootFontSize / standardFontSize) * targetPx;
};

export function useDynamicPx(targetPx: number, standardFontSize: number = 12): number {
  const [dynamicPx, setDynamicPx] = useState<number>(() => getDynamicPx(targetPx, standardFontSize));

  useEffect(() => {
    const updateDynamicPx = () => {
      setDynamicPx(getDynamicPx(targetPx, standardFontSize));
    };

    updateDynamicPx();

    if (typeof window === 'undefined') {
      return;
    }

    window.addEventListener(SCALE_CHANGE_EVENT, updateDynamicPx);

    return () => {
      window.removeEventListener(SCALE_CHANGE_EVENT, updateDynamicPx);
    };
  }, [standardFontSize, targetPx]);

  return dynamicPx;
}

export function renderTbodyTh(children: React.ReactNode) {
  return (
    <Grow className="w-full px-2 py-1  h-full">
      <Typo className="w-full whitespace-pre-wrap text-[#000] font-[500]" color="gray" tag="span" variant="body-md">
        {children}
      </Typo>
    </Grow>
  );
}

export function useDynamicColumnWidths() {
  const standardFontSize = 10;
  const [scaleRatio, setScaleRatio] = useState<number>(
    () => getCurrentRootFontSize(standardFontSize) / standardFontSize
  );

  useEffect(() => {
    const updateScaleRatio = () => {
      setScaleRatio(getCurrentRootFontSize(standardFontSize) / standardFontSize);
    };

    updateScaleRatio();

    if (typeof window === 'undefined') {
      return;
    }

    window.addEventListener(SCALE_CHANGE_EVENT, updateScaleRatio);

    return () => {
      window.removeEventListener(SCALE_CHANGE_EVENT, updateScaleRatio);
    };
  }, [standardFontSize]);

  const attributeColumnWidthPx = useMemo<number[]>(() => {
    const maxWidth = 260;
    // 인덱스 = 원본 px, 값 = 현재 스케일 적용 px
    return Array.from({ length: maxWidth + 1 }, (_, px) => px * scaleRatio);
  }, [scaleRatio]);

  const attributeColumnWidth = useMemo<((px: number) => number) & { [index: number]: number }>(() => {
    // 함수 호출 방식: attributeColumnWidth(37)
    const resolveWidth = ((px: number) => {
      const safePx = Math.max(0, Math.min(260, Math.trunc(px)));
      return attributeColumnWidthPx[safePx] ?? 0;
    }) as ((px: number) => number) & { [index: number]: number };

    // 프로퍼티 접근 방식도 지원: attributeColumnWidth[10] (== 100px 대응)
    for (let index = 0; index <= 26; index += 1) {
      resolveWidth[index] = attributeColumnWidthPx[index * 10] ?? 0;
    }

    return resolveWidth;
  }, [attributeColumnWidthPx]);

  const getAttributeColumnWidth = attributeColumnWidth;

  return {
    attributeColumnWidthPx,
    attributeColumnWidth,
    getAttributeColumnWidth,
  };
}

export const CoveragePopover = ({
  text,
  items,
  api,
}: {
  /** 트리거 버튼에 표시할 요약 텍스트 */
  text: string;
  /** 팝오버 상세 정보(없으면 일부 영역은 비어 있을 수 있음) */
  items?: { title: string; description: string; info: string[] };
  /** ag-Grid API 인스턴스 (스크롤 감지용) */
  api?: GridApi;
}) => {
  /** 팝오버 열림 상태 */
  const [open, setOpen] = useState(false);
  /** 트리거 버튼 ref (접근성/포커스 제어 확장 대비) */
  const triggerRef = useRef<HTMLButtonElement>(null);

  /** AI 질문하기(Ltpa120) 레이어 팝업 열림 상태 (전역 컨트롤러 미존재 시 폴백) */
  const [isLtpa120Open, setIsLtpa120Open] = useState(false);
  /** AI 질문하기(Ltpa120) 최소화 상태 (전역 컨트롤러 미존재 시 폴백) */
  const [isLtpa120Minimized, setIsLtpa120Minimized] = useState(false);

  // 그리드 스크롤 및 마우스 휠 조작 시 팝오버 즉시 닫기
  useEffect(() => {
    if (!open) return;

    const handleClose = () => {
      setOpen(false);
    };

    // 1. ag-Grid 내부 스크롤 이벤트
    api?.addEventListener('bodyScroll', handleClose);

    // 2. 마우스 휠(wheel) 이벤트: 스크롤 렌더링이 일어나기 직전 최우선 감지하여 시차 제거
    window.addEventListener('wheel', handleClose, { capture: true, passive: true });

    // 3. 브라우저/그리드 캡처링 스크롤 이벤트: 모든 스크롤 컨테이너에서의 스크롤을 즉시 감지
    window.addEventListener('scroll', handleClose, { capture: true, passive: true });

    // 4. 모바일/터치 스크롤 이벤트
    window.addEventListener('touchmove', handleClose, { capture: true, passive: true });

    return () => {
      api?.removeEventListener('bodyScroll', handleClose);
      window.removeEventListener('wheel', handleClose, { capture: true });
      window.removeEventListener('scroll', handleClose, { capture: true });
      window.removeEventListener('touchmove', handleClose, { capture: true });
    };
  }, [open, api]);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            className="truncate-no w-full pl-1.5 flex-1 text-left"
            aria-haspopup="dialog"
          >
            {text}
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          motion="none"
          className="max-w-[42.5rem] select-text"
          closeButton={true}
        >
          <Gcol>
            <Grow className="w-full" placement="bws">
              <Typo variant={'heading-sm'}>{items?.title}</Typo>
              <Button
                size={'sm'}
                className="-translate-y-[0.2rem]"
                onClick={() => {
                  setOpen(false); // 팝오버 닫기
                  // 전역 AI 설계비서(Ltpa120)가 있으면 열기 또는 최소화 해제(복원)
                  const handledGlobally = chatbotUtils.open({ minimized: false });
                  if (!handledGlobally) {
                    setIsLtpa120Open(true); // 전역 인스턴스가 없는 환경에서는 로컬 팝업 열기/복원
                    setIsLtpa120Minimized(false);
                  }
                }}
              >
                AI 질문하기
              </Button>
            </Grow>
            <Gcol className="w-full select-text" placement="ss">
              <Typo variant={'body-sm'} color={'gray'}>
                {items?.description}
              </Typo>
              <BulletList type={'star'} size={'xs'}>
                {items?.info.map((item, index) => (
                  <BulletListItem key={index}>{item}</BulletListItem>
                ))}
              </BulletList>
            </Gcol>
          </Gcol>
        </PopoverContent>
      </Popover>
      <Ltpa120
        open={isLtpa120Open}
        setOpen={setIsLtpa120Open}
        minimized={isLtpa120Minimized}
        onMinimizeChange={setIsLtpa120Minimized}
        isButton={false}
        registerGlobal={false}
        className="w-[32rem]"
      />
    </>
  );
};

export const CustomGridLoadingOverlay = (props: CustomLoadingOverlayProps & { loadingMessage?: string }) => {
  return (
    <div className="ag-overlay-loading-wrapper flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 p-6 bg-white rounded-lg ">
        {/* 커스텀 로딩 애니메이션 */}
        <div className="animate-spin rounded-full h-4 w-4 border-b-1 border-[var(--color-primary-50)]"></div>
        <span className="text-sm text-gray-700">{props.loadingMessage || '데이터를 가져오는 중입니다...'}</span>
      </div>
    </div>
  );
};

/**
 * [Ag-Grid Helper] 셀 내부 버튼 클릭 시 그리드가 인풋 편집 모드로 진입하는 것을 방지하는 editable 콜백 생성기
 */
export function createEditableCallbackForButton<T = unknown>(
  isEditable: boolean | ((params: EditableCallbackParams<T>) => boolean) = true
): (params: EditableCallbackParams<T>) => boolean {
  return (params: EditableCallbackParams<T>) => {
    const event = (params as unknown as { event?: MouseEvent }).event;
    const target = (event?.target ?? document.activeElement) as HTMLElement;
    if (target && (target.closest('button') || target.tagName === 'BUTTON' || target.closest('[data-slot="button"]'))) {
      return false; // 버튼 클릭 시 인풋 편집 활성화 방지
    }
    return typeof isEditable === 'function' ? isEditable(params) : isEditable;
  };
}

/**
 * [Ag-Grid Helper] 셀 내부 버튼 클릭 시 그리드가 인풋 편집 모드로 진입하는 것을 방지하는 판별 함수
 */
export function suppressClickEditForButton(params: { event?: MouseEvent | KeyboardEvent }) {
  const event = (params as unknown as { event?: MouseEvent }).event;
  const target = (event?.target ?? document.activeElement) as HTMLElement;
  return !!(
    target &&
    (target.closest('button') || target.tagName === 'BUTTON' || target.closest('[data-slot="button"]'))
  );
}

/**
 * [Ag-Grid Helper] Input + 검색 버튼 공통 Cell Renderer (비편집 셀 상태)
 */
export function InputWithSearchCellRenderer<T = unknown>(params: ICellRendererParams<T>) {
  const onButtonClick = params.colDef?.cellRendererParams?.onButtonClick;
  const disabled = Boolean(params.colDef?.cellRendererParams?.disabled || params.colDef?.cellRendererParams?.readOnly);

  const handleAction = (e: React.SyntheticEvent) => {
    if (disabled) return;
    e.stopPropagation();
    if (e.nativeEvent) {
      e.nativeEvent.stopImmediatePropagation();
    }
    if (typeof onButtonClick === 'function') {
      onButtonClick(params);
    }
  };

  return (
    <Grow className="w-full h-full min-w-0 overflow-hidden gap-1" placement="bwc">
      <span className="min-w-0 flex-1 truncate text-left">{params.value || ''}</span>
      <Button
        className="shrink-0"
        aria-label="검색"
        variant="outlined"
        only="icon"
        size="md"
        color="gray-light"
        disabled={disabled}
        onMouseDown={(e) => {
          if (!disabled) handleAction(e);
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          if (!disabled) handleAction(e);
        }}
      >
        <SearchIcon color={disabled ? 'var(--color-gray-40)' : 'var(--color-primary-50)'} />
      </Button>
    </Grow>
  );
}

/**
 * [Ag-Grid Helper] Input + 검색 버튼 공통 Cell Editor (셀 편집 상태)
 */
export function InputWithSearchCellEditor<T = unknown>(props: CustomCellEditorProps<T>) {
  const [value, setValue] = React.useState(props.value ?? '');
  const onButtonClick = props.colDef?.cellEditorParams?.onButtonClick;
  const inputProps = props.colDef?.cellEditorParams?.inputProps;
  const disabled = Boolean(
    props.colDef?.cellEditorParams?.disabled ||
    props.colDef?.cellEditorParams?.readOnly ||
    inputProps?.disabled ||
    inputProps?.readOnly
  );

  return (
    <Grow className="w-full h-full gap-1" placement="bwc">
      <Input
        {...inputProps}
        value={value}
        onChange={(e) => {
          const val = e.target.value;
          setValue(val);
          props.onValueChange(val);
        }}
        autoFocus
      />
      <Button
        aria-label="검색"
        variant="outlined"
        only="icon"
        size="md"
        color="gray-light"
        disabled={disabled}
        onClick={() => {
          if (!disabled && typeof onButtonClick === 'function') {
            onButtonClick(value, props);
          }
        }}
      >
        <SearchIcon color={disabled ? 'var(--color-gray-40)' : 'var(--color-primary-50)'} />
      </Button>
    </Grow>
  );
}

/**
 * [Ag-Grid Helper] 방안 4: React Portal 기반 에러 툴팁 Cell Editor (상공 팝업/확대축소 시 짤림 100% 방지)
 * - AG Grid의 overflow: hidden 및 뷰포트 영역 제약을 완벽히 극복하기 위해
 *   Radix Portal(document.body)을 사용해 에러 메시지 툴팁을 띄우는 공용 에디터입니다.
 */
export function PortalErrorTooltipCellEditor<T = unknown>(props: CustomCellEditorProps<T>) {
  const [value, setValue] = React.useState(props.value ?? '');
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const getErrorMessage = props.colDef?.cellEditorParams?.getErrorMessage;
  const errorMessage = React.useMemo(() => {
    if (typeof getErrorMessage === 'function') {
      return getErrorMessage(value, props);
    }
    if (value === '' || value === null || value === undefined) {
      return '필수 입력 항목입니다.';
    }
    return null;
  }, [value, getErrorMessage, props]);

  React.useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const isError = Boolean(errorMessage);
  const maxLength = props.colDef?.cellEditorParams?.maxLength;

  return (
    <div className="w-full h-full flex items-center relative">
      <Tooltip open={isError}>
        <TooltipTrigger asChild>
          <Input
            ref={inputRef}
            type="text"
            error={isError}
            maxLength={maxLength}
            value={value}
            onChange={(e) => {
              const val = e.target.value;
              setValue(val);
              props.onValueChange(val);
            }}
          />
        </TooltipTrigger>
        {errorMessage && (
          <TooltipContent side="top" align="start" variant="danger" sideOffset={4}>
            {errorMessage}
          </TooltipContent>
        )}
      </Tooltip>
    </div>
  );
}

/**
 * [Ag-Grid Component] 비동기 데이터 로딩 툴팁 버튼 컴포넌트 (공용)
 *
 * - 마우스 호버 시 지정된 delay(기본 1000ms) 또는 fetchContent (Promise 콜백)을 실행해
 *   로딩 툴팁을 노출한 뒤 데이터가 준비되는 즉시 내용을 표출합니다.
 */
export interface AsyncTooltipButtonProps {
  /** 버튼 텍스트 또는 렌더링 노드 */
  label: React.ReactNode;
  /** 비동기 데이터 로드 콜백 (지연 후 표시할 콘텐츠 반환 함수) */
  fetchContent?: () => Promise<React.ReactNode> | React.ReactNode;
  /** 호버 후 데이터 요청/딜레이 시간 (ms, 기본값: 1000) */
  delay?: number;
  /** 툴팁 노출 방향 ('top' | 'right' | 'bottom' | 'left', 기본값: 'top') */
  side?: 'top' | 'right' | 'bottom' | 'left';
  /** 로딩 중 표기할 텍스트/노드 (기본값: '불러오는 중...') */
  loadingText?: React.ReactNode;
  /** 비동기 대신 고정 표시할 콘텐츠 */
  content?: React.ReactNode;
  /** 버튼 커스텀 스타일 및 속성 */
  buttonProps?: Omit<React.ComponentProps<typeof Button>, 'children'>;
}

export function AsyncTooltipButton({
  label,
  fetchContent,
  delay = 1000,
  side = 'top',
  loadingText = '불러오는 중...',
  content,
  buttonProps,
}: AsyncTooltipButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [tooltipContent, setTooltipContent] = React.useState<React.ReactNode | null>(content ?? null);
  const timerRef = React.useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setOpen(true);

    if (content) {
      setTooltipContent(content);
      setLoading(false);
      return;
    }

    setLoading(true);
    setTooltipContent(null);

    timerRef.current = setTimeout(async () => {
      if (fetchContent) {
        try {
          const res = await fetchContent();
          setTooltipContent(res);
        } catch {
          setTooltipContent('데이터를 불러오지 못했습니다.');
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    }, delay);
  };

  const handleMouseLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setOpen(false);
    setLoading(false);
    setTooltipContent(null);
  };

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <Button
          color="link"
          only="default"
          size="lg"
          variant="text"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          {...buttonProps}
        >
          {label}
        </Button>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={1}>
        {loading ? (
          <Typo tag="span" variant="body-sm" className="break-all whitespace-pre-wrap text-gray-400">
            {loadingText}
          </Typo>
        ) : (
          <Typo tag="span" variant="body-sm" className="break-all whitespace-pre-wrap">
            {tooltipContent}
          </Typo>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

export type TwoRadioCellRendererOptions = {
  trueLabel?: string;
  falseLabel?: string;
  trueValue?: string;
  falseValue?: string;
};

/**
 * [Ag-Grid Helper] 그룹 헤더 클릭 시 지정된 필드 또는 하위 자식 컬럼 정렬을 토글하고
 * 정렬 방향 아이콘(↑/↓)을 표시하는 커스텀 그룹 헤더 컴포넌트 팩토리 함수
 *
 * @param targetSortField 그룹 헤더 클릭 시 독립적으로 정렬할 필드 ID (지정 시 자식 컬럼 sort UI에 영향을 주지 않음)
 */
export function createGroupHeaderWithSort(targetSortField?: string) {
  const GroupHeaderWithSortComponent = (props: IHeaderGroupParams) => {
    const [, forceUpdate] = React.useReducer((x) => x + 1, 0);
    const leafCols = props.columnGroup.getLeafColumns();
    const primaryCol = targetSortField ? props.api.getColumn(targetSortField) : leafCols?.[0];

    React.useEffect(() => {
      if (!primaryCol) return;
      const onSortChanged = () => {
        forceUpdate();
      };
      primaryCol.addEventListener('sortChanged', onSortChanged);
      return () => {
        primaryCol.removeEventListener('sortChanged', onSortChanged);
      };
    }, [primaryCol]);

    const sortState = (primaryCol?.getSort() as 'asc' | 'desc' | null) ?? null;

    const handleClick = () => {
      // 3단계 순환: null -> asc -> desc -> null
      const nextSort: 'asc' | 'desc' | null = sortState === null ? 'asc' : sortState === 'asc' ? 'desc' : null;

      if (targetSortField) {
        props.api.applyColumnState({
          state: [{ colId: targetSortField, sort: nextSort }],
          defaultState: { sort: null },
        });
      } else {
        if (!leafCols || leafCols.length === 0) return;

        const targetCol = leafCols[0];
        props.api.applyColumnState({
          state: [{ colId: targetCol.getColId(), sort: nextSort }],
          defaultState: { sort: null },
        });
      }

      forceUpdate();
    };

    return (
      <Grow onClick={handleClick} placement="cc" className="w-full cursor-pointer select-none gap-1">
        <span className="font-bold">{props.displayName}</span>
        {sortState === 'asc' && <span className="ag-icon ag-icon-asc" role="presentation" />}
        {sortState === 'desc' && <span className="ag-icon ag-icon-desc" role="presentation" />}
      </Grow>
    );
  };

  return GroupHeaderWithSortComponent;
}

export const GroupHeaderWithSort = createGroupHeaderWithSort();

/** 복합 2행 헤더 컬럼별 정렬 타겟 저장용 맵 */
const activeDualRowTargetMap: Record<string, string> = {};

/**
 * [Ag-Grid Helper] 2행 구조 복합 헤더의 동적 정렬 비교 함수 (숫자 및 한국어 텍스트 정렬 지원)
 */
export const dualRowSortComparator = (
  _valueA: unknown,
  _valueB: unknown,
  nodeA: { data?: Record<string, unknown> },
  nodeB: { data?: Record<string, unknown> }
) => {
  let targetField = '';
  for (const key in activeDualRowTargetMap) {
    if (activeDualRowTargetMap[key]) {
      targetField = activeDualRowTargetMap[key];
      break;
    }
  }
  if (!targetField) return 0;

  const valA = nodeA.data?.[targetField] ?? '';
  const valB = nodeB.data?.[targetField] ?? '';

  if (typeof valA === 'number' && typeof valB === 'number') {
    return valA - valB;
  }
  return String(valA).localeCompare(String(valB), 'ko-KR', { numeric: true });
};

/**
 * [Ag-Grid Helper] 단일 컬럼 내 2행 헤더(상단/하단 항목 각각 독립 정렬 지원) 컴포넌트 팩토리 함수
 *
 * @example
 * headerComponent: createDualRowHeader('상품명/구분', 'field02', '고지유형/플랜명', 'field03'), 타이틀 2개 내용도 2개
 * comparator: dualRowSortComparator,
 */
export function createDualRowHeader<TData extends Record<string, unknown>>(
  topTitle: string,
  topField: keyof TData & string,
  bottomTitle: string,
  bottomField: keyof TData & string
) {
  const DualRowHeaderComponent = (props: CustomHeaderProps) => {
    const colId = props.column.getColId();
    const [, forceUpdate] = React.useReducer((x) => x + 1, 0);

    React.useEffect(() => {
      const onSortChanged = () => {
        forceUpdate();
      };
      props.column.addEventListener('sortChanged', onSortChanged);
      return () => {
        props.column.removeEventListener('sortChanged', onSortChanged);
      };
    }, [props.column]);

    const currentSort = (props.column.getSort() as 'asc' | 'desc' | null) ?? null;
    const targetField = activeDualRowTargetMap[colId] ?? '';

    const topSortState = currentSort !== null && targetField === topField ? currentSort : null;
    const bottomSortState = currentSort !== null && targetField === bottomField ? currentSort : null;

    const handleTopClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      // 순환: null -> asc -> desc -> null
      const nextSort: 'asc' | 'desc' | null = topSortState === null ? 'asc' : topSortState === 'asc' ? 'desc' : null;

      if (nextSort === null) {
        delete activeDualRowTargetMap[colId];
      } else {
        activeDualRowTargetMap[colId] = topField;
      }

      props.api.applyColumnState({
        state: [{ colId, sort: nextSort }],
        defaultState: { sort: null },
      });

      forceUpdate();
    };

    const handleBottomClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      // 순환: null -> asc -> desc -> null
      const nextSort: 'asc' | 'desc' | null =
        bottomSortState === null ? 'asc' : bottomSortState === 'asc' ? 'desc' : null;

      if (nextSort === null) {
        delete activeDualRowTargetMap[colId];
      } else {
        activeDualRowTargetMap[colId] = bottomField;
      }

      props.api.applyColumnState({
        state: [{ colId, sort: nextSort }],
        defaultState: { sort: null },
      });

      forceUpdate();
    };

    return (
      <Grid className="grid-rows-[1fr_1fr] divide-y divide-gray-300 w-full h-full select-none" gap={0}>
        <Grow onClick={handleTopClick} placement="cc" className="min-h-[3rem] gap-1 cursor-pointer">
          <span>{topTitle}</span>
          {topSortState === 'asc' && <span className="ag-icon ag-icon-asc" role="presentation" />}
          {topSortState === 'desc' && <span className="ag-icon ag-icon-desc" role="presentation" />}
        </Grow>
        <Grow onClick={handleBottomClick} placement="cc" className="min-h-[3rem] gap-1 cursor-pointer">
          <span>{bottomTitle}</span>
          {bottomSortState === 'asc' && <span className="ag-icon ag-icon-asc" role="presentation" />}
          {bottomSortState === 'desc' && <span className="ag-icon ag-icon-desc" role="presentation" />}
        </Grow>
      </Grid>
    );
  };

  return DualRowHeaderComponent;
}

/**
 * [Ag-Grid Helper] 커스텀 단일 헤더 정렬 지원 팩토리 함수
 *
 * @example
 * headerComponent: createHeaderWithSort('2026-03-01~2026-03-16, 입원(2일)', 'text-[1.2rem]! font-normal text-center')
 */
export function createHeaderWithSort(label: string, className: string = 'text-[1.2rem]! font-normal text-center') {
  const HeaderWithSortComponent = (props: CustomHeaderProps) => {
    const [, forceUpdate] = React.useReducer((x) => x + 1, 0);

    React.useEffect(() => {
      const onSortChanged = () => {
        forceUpdate();
      };
      props.column.addEventListener('sortChanged', onSortChanged);
      return () => {
        props.column.removeEventListener('sortChanged', onSortChanged);
      };
    }, [props.column]);

    const sortState = (props.column.getSort() as 'asc' | 'desc' | null) ?? null;

    const handleClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      const nextSort: 'asc' | 'desc' | null = sortState === null ? 'asc' : sortState === 'asc' ? 'desc' : null;

      props.api.applyColumnState({
        state: [{ colId: props.column.getColId(), sort: nextSort }],
        defaultState: { sort: null },
      });

      forceUpdate();
    };

    return (
      <Grow onClick={handleClick} placement="cc" className="w-full cursor-pointer select-none gap-1">
        <span className={className}>{label}</span>
        {sortState === 'asc' && <span className="ag-icon ag-icon-asc" role="presentation" />}
        {sortState === 'desc' && <span className="ag-icon ag-icon-desc" role="presentation" />}
      </Grow>
    );
  };

  return HeaderWithSortComponent;
}

/**
 * 가입금액 행의 기본 데이터 인터페이스 (옵션 목록 및 기준 담보 여부)
 */
export interface InsuredAmountRowData {
  id?: string | number;
  filePath?: string[];
  isSelectedInsuredAmount?: boolean;
  insuredAmountOptions?: (number | string)[];
  options?: (number | string)[];
  isStandard?: {
    group?: boolean;
    edit?: boolean;
  };
  _tooltipOn?: boolean;
  _tooltipMsg?: string;
  [key: string]: unknown;
}

/** 셀 툴팁 제어를 위한 최소 행 데이터 구조 */
export interface CellTooltipRowBase {
  id?: string | number;
  filePath?: string[];
  isStandard?: {
    group?: boolean;
    edit?: boolean;
  };
  _tooltipOn?: boolean;
  _tooltipMsg?: string;
}

/** 셀 툴팁 노출을 위한 최근 클릭/이벤트 셀 컨텍스트 */
export interface CellTooltipContext<T extends CellTooltipRowBase = CellTooltipRowBase> {
  api?: GridApi<T>;
  data?: T;
  node?: IRowNode<T>;
  colId?: string;
  cellEl?: HTMLElement | null;
}

/** AG Grid 이벤트 파라미터(CellClickedEvent, CellValueChangedEvent, ICellRendererParams 등) 호환 인터페이스 */
export interface CellTooltipParamsLike<T extends CellTooltipRowBase = CellTooltipRowBase> {
  api?: GridApi<T>;
  data?: T;
  node?: IRowNode<T>;
  column?: { getColId?: () => string } | null;
  colDef?: { field?: string; colId?: string } | null;
  eGridCell?: HTMLElement | null;
  event?: Event | null;
  colId?: string;
  cellEl?: HTMLElement | null;
}

/**
 * 셀 툴팁 생성 위치 모드
 * - `'self'` (기본값): 그룹 여부와 무관하게 이벤트가 발생한(클릭한) 해당 셀 영역에 직접 생성
 * - `'standard'`: 동일 그룹(`filePath[0]`) 내 기준 담보(`isStandard.edit === true`) 셀 영역에 생성 (없으면 해당 셀 폴백)
 */
export type CellTooltipTargetMode = 'self' | 'standard';

/** `showCellTooltip` 세부 설정 옵션 */
export interface CellTooltipOptions<T extends CellTooltipRowBase = CellTooltipRowBase> {
  /** AG Grid 이벤트 파라미터(onCellClicked, onCellValueChanged, cellRenderer params 등) */
  params?: CellTooltipParamsLike<T>;
  /** 툴팁을 생성할 대상 셀 모드 또는 직접 지정할 DOM 엘리먼트 (기본값: `'self'`) */
  target?: CellTooltipTargetMode | HTMLElement | null;
  /** 특정 컬럼(col-id / field)의 셀에 툴팁을 띄우고자 할 때 지정 */
  colId?: string;
  /** 특정 행(row-id)의 셀에 툴팁을 띄우고자 할 때 지정 */
  rowId?: string | number;
  /** 자동 삭제 대기 시간(ms) (기본값: `3000` - 3초) */
  duration?: number;
  /** `@uiux/Tooltip` 스타일 변형 (기본값: `'default'`) */
  variant?: 'default' | 'dark' | 'light' | 'danger';
  /** 툴팁 노출 방향 (기본값: `'top'`) */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** 툴팁 정렬 위치 (기본값: `'start'`) */
  align?: 'start' | 'center' | 'end';
  /** 툴팁과 셀 간격 오프셋 (기본값: `-4`) */
  sideOffset?: number;
  /** 툴팁 정렬 축 오프셋 (기본값: `4`) */
  alignOffset?: number;
  /** 화살표 숨김 여부 (기본값: `false`) */
  hideArrow?: boolean;
  /** `TooltipContent`에 추가할 커스텀 클래스 */
  className?: string;
}

/** 최근 상호작용이 발생한 AG Grid 셀의 DOM 메타 정보 */
interface TrackedDomCellInfo {
  cellEl: HTMLElement;
  gridRootEl: HTMLElement | null;
  colId?: string;
  rowId?: string;
  rowIndex?: string;
  timestamp: number;
}

/** 최근 명시적으로 저장된 그리드 셀 컨텍스트 */
interface StoredCellTooltipContext extends CellTooltipContext<CellTooltipRowBase> {
  gridRootEl?: HTMLElement | null;
  timestamp: number;
}

let activeCellTooltipContext: StoredCellTooltipContext | null = null;
let lastDomCellInfo: TrackedDomCellInfo | null = null;
let isGlobalCellTrackerInitialized = false;

/** 싱글톤 툴팁 타이머 및 마운트 인스턴스 관리 변수 */
let activeTooltipTimer: ReturnType<typeof setTimeout> | null = null;
let activeReconnectRaf: number | null = null;
let cleanupScrollListeners: (() => void) | null = null;
let singletonAnchorEl: HTMLDivElement | null = null;
let singletonTooltipRoot: Root | null = null;
let tooltipRenderSeq = 0;

/**
 * 전역 document 캡처 리스너를 1회 등록하여,
 * 프로젝트 내 어떤 AG Grid에서든 셀 클릭/포커스 시 해당 `.ag-cell` 영역을 자동 추적합니다.
 */
function ensureGlobalCellTracker(): void {
  if (isGlobalCellTrackerInitialized || typeof document === 'undefined') return;
  isGlobalCellTrackerInitialized = true;

  const recordCellFromEvent = (e: Event) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const cellEl = target.closest('.ag-cell') as HTMLElement | null;
    if (!cellEl) return;

    const rowEl = cellEl.closest('.ag-row') as HTMLElement | null;
    const gridRootEl = cellEl.closest('.ag-root-wrapper') as HTMLElement | null;

    lastDomCellInfo = {
      cellEl,
      gridRootEl,
      colId: cellEl.getAttribute('col-id') ?? undefined,
      rowId: rowEl?.getAttribute('row-id') ?? undefined,
      rowIndex: rowEl?.getAttribute('row-index') ?? undefined,
      timestamp: Date.now(),
    };
  };

  document.addEventListener('pointerdown', recordCellFromEvent, true);
  document.addEventListener('mousedown', recordCellFromEvent, true);
  document.addEventListener('click', recordCellFromEvent, true);
  document.addEventListener('focusin', recordCellFromEvent, true);
}

// 클라이언트 환경에서 모듈 로드 시 자동 추적기 초기화
if (typeof window !== 'undefined') {
  ensureGlobalCellTracker();
}

/**
 * CSS 속성 선택자 내 특수문자 이스케이프 헬퍼
 */
function escapeSelectorAttr(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}

/**
 * 특정 그리드 루트(또는 document)에서 rowId/rowIndex와 colId에 해당하는 `.ag-cell` DOM 요소를 탐색합니다.
 */
function queryGridCellElement(
  scopeEl: ParentNode,
  colId: string | undefined,
  rowId?: string | number | null,
  rowIndex?: string | number | null
): HTMLElement | null {
  const colSelector = colId ? `.ag-cell[col-id="${escapeSelectorAttr(colId)}"]` : '.ag-cell';

  if (rowId !== undefined && rowId !== null && String(rowId) !== '') {
    const byRowId = scopeEl.querySelector(
      `.ag-row[row-id="${escapeSelectorAttr(String(rowId))}"] ${colSelector}`
    ) as HTMLElement | null;
    if (byRowId) return byRowId;
  }

  if (rowIndex !== undefined && rowIndex !== null && String(rowIndex) !== '') {
    const byRowIndex = scopeEl.querySelector(
      `.ag-row[row-index="${escapeSelectorAttr(String(rowIndex))}"] ${colSelector}`
    ) as HTMLElement | null;
    if (byRowIndex) return byRowIndex;
  }

  return null;
}

/**
 * 셀 클릭 또는 이벤트 발생 시 현재 셀의 컨텍스트(api, data, node, colId, cellEl)를 저장합니다.
 */
export function setActiveCellTooltipContext<T extends CellTooltipRowBase>(context: CellTooltipContext<T>): void {
  ensureGlobalCellTracker();
  const resolvedCellEl =
    context.cellEl ??
    (lastDomCellInfo && Date.now() - lastDomCellInfo.timestamp < 2000 ? lastDomCellInfo.cellEl : null);
  const gridRootEl =
    (resolvedCellEl?.closest?.('.ag-root-wrapper') as HTMLElement | null) ?? lastDomCellInfo?.gridRootEl ?? null;
  const inferredColId = context.colId ?? resolvedCellEl?.getAttribute?.('col-id') ?? lastDomCellInfo?.colId;

  activeCellTooltipContext = {
    ...(context as unknown as CellTooltipContext<CellTooltipRowBase>),
    colId: inferredColId,
    cellEl: resolvedCellEl,
    gridRootEl,
    timestamp: Date.now(),
  };
}

/**
 * 런타임 안전하게 `HTMLElement` 여부를 판별하는 타입 가드
 */
function isHtmlElement(value: unknown): value is HTMLElement {
  return typeof HTMLElement !== 'undefined' && value instanceof HTMLElement;
}

/**
 * 전달된 2번째 인자가 `CellTooltipOptions` 객체인지 판별하는 타입 가드
 */
function isCellTooltipOptions<T extends CellTooltipRowBase>(
  arg: CellTooltipOptions<T> | CellTooltipParamsLike<T> | HTMLElement | null | undefined
): arg is CellTooltipOptions<T> {
  if (!arg || typeof arg !== 'object' || isHtmlElement(arg)) {
    return false;
  }
  return (
    'params' in arg ||
    'target' in arg ||
    'duration' in arg ||
    'variant' in arg ||
    'side' in arg ||
    'align' in arg ||
    'sideOffset' in arg ||
    'alignOffset' in arg ||
    'hideArrow' in arg ||
    'className' in arg ||
    'rowId' in arg
  );
}

/**
 * 현재 열려 있는 셀 툴팁과 타이머(`setTimeout`), 스크롤 리스너를 즉시 제거합니다.
 */
export function hideCellTooltip(): void {
  if (activeTooltipTimer !== null) {
    clearTimeout(activeTooltipTimer);
    activeTooltipTimer = null;
  }
  if (activeReconnectRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(activeReconnectRaf);
    activeReconnectRaf = null;
  }
  if (cleanupScrollListeners) {
    cleanupScrollListeners();
    cleanupScrollListeners = null;
  }
  if (singletonTooltipRoot) {
    singletonTooltipRoot.render(null);
  }
  if (singletonAnchorEl?.parentNode) {
    singletonAnchorEl.parentNode.removeChild(singletonAnchorEl);
  }
}

/**
 * 툴팁을 마운트할 대상 `.ag-cell` DOM 엘리먼트를 해석합니다.
 */
function resolveTargetCellElement<T extends CellTooltipRowBase>(options: CellTooltipOptions<T>): HTMLElement | null {
  if (typeof document === 'undefined') return null;

  // 1) target에 직접 HTMLElement가 지정된 경우
  if (isHtmlElement(options.target)) {
    return (options.target.closest('.ag-cell') as HTMLElement | null) ?? options.target;
  }

  const targetMode: CellTooltipTargetMode = typeof options.target === 'string' ? options.target : 'self';

  const explicitParams = options.params;

  // 최근 DOM 추적 셀과 저장된 컨텍스트 중 유효한 정보 결합
  const isContextRecent =
    activeCellTooltipContext &&
    (!lastDomCellInfo || activeCellTooltipContext.timestamp >= lastDomCellInfo.timestamp - 50);

  const api = (explicitParams?.api ?? (isContextRecent ? activeCellTooltipContext?.api : undefined)) as
    | GridApi<CellTooltipRowBase>
    | undefined;
  const data = (explicitParams?.data ?? (isContextRecent ? activeCellTooltipContext?.data : undefined)) as
    | CellTooltipRowBase
    | undefined;
  const node = (explicitParams?.node ?? (isContextRecent ? activeCellTooltipContext?.node : undefined)) as
    | IRowNode<CellTooltipRowBase>
    | undefined;

  const eventTarget =
    explicitParams?.event && 'target' in explicitParams.event
      ? (explicitParams.event.target as HTMLElement | null)
      : null;

  const directCellEl =
    explicitParams?.eGridCell ??
    explicitParams?.cellEl ??
    (eventTarget?.closest?.('.ag-cell') as HTMLElement | null) ??
    (isContextRecent ? activeCellTooltipContext?.cellEl : null) ??
    lastDomCellInfo?.cellEl ??
    null;

  const scopeRootEl: ParentNode =
    (directCellEl?.closest?.('.ag-root-wrapper') as HTMLElement | null) ??
    (isContextRecent ? activeCellTooltipContext?.gridRootEl : null) ??
    lastDomCellInfo?.gridRootEl ??
    document;

  const colId =
    options.colId ??
    explicitParams?.colId ??
    explicitParams?.column?.getColId?.() ??
    explicitParams?.colDef?.colId ??
    explicitParams?.colDef?.field ??
    directCellEl?.getAttribute?.('col-id') ??
    (isContextRecent ? activeCellTooltipContext?.colId : undefined) ??
    lastDomCellInfo?.colId ??
    'insuredAmount';

  // 2) 명시적 rowId가 지정된 경우
  if (options.rowId !== undefined) {
    const targetNode = api?.getRowNode?.(String(options.rowId));
    const foundByRowId = queryGridCellElement(scopeRootEl, colId, options.rowId, targetNode?.rowIndex);
    if (foundByRowId) return foundByRowId;
  }

  // 3) 명시적으로 target: 'standard'를 지정한 경우에만 기준 담보(isStandard.edit) 셀 탐색
  //    기본값('self')일 때는 무조건 클릭/이벤트가 발생한 현재 셀(directCellEl)에 생성
  const shouldFindStandardCell = targetMode === 'standard';

  if (shouldFindStandardCell && api && data?.filePath?.[0]) {
    const groupRoot = data.filePath[0];
    let standardNode: IRowNode<CellTooltipRowBase> | null = null;

    api.forEachNode((candidate) => {
      if (!standardNode && candidate.data?.filePath?.[0] === groupRoot && candidate.data?.isStandard?.edit) {
        standardNode = candidate;
      }
    });

    if (standardNode) {
      const matchedNode = standardNode as IRowNode<CellTooltipRowBase>;
      const candidateRowId = matchedNode.id ?? matchedNode.data?.id;
      const standardCellEl = queryGridCellElement(scopeRootEl, colId, candidateRowId, matchedNode.rowIndex);
      if (standardCellEl) {
        return standardCellEl;
      }
    }
  }

  // 4) 이벤트가 발생한 셀(directCellEl)이 현재 DOM에 연결되어 있고 동일한 컬럼이면 즉시 반환
  if (directCellEl && directCellEl.isConnected) {
    if (!options.colId || directCellEl.getAttribute('col-id') === options.colId) {
      return directCellEl;
    }
    const siblingCell = directCellEl
      .closest('.ag-row')
      ?.querySelector(`.ag-cell[col-id="${escapeSelectorAttr(options.colId)}"]`) as HTMLElement | null;
    if (siblingCell) return siblingCell;
  }

  // 5) setRowData / 셀 편집 종료 등으로 인해 기존 셀 DOM이 재생성된 경우 rowId / rowIndex + colId로 재탐색
  const fallbackRowId = node?.id ?? data?.id ?? lastDomCellInfo?.rowId;
  const fallbackRowIndex = node?.rowIndex ?? lastDomCellInfo?.rowIndex;
  const requeriedCellEl = queryGridCellElement(scopeRootEl, colId, fallbackRowId, fallbackRowIndex);
  if (requeriedCellEl) {
    return requeriedCellEl;
  }

  // 6) 최후 폴백: 현재 포커스된 그리드 셀
  if (scopeRootEl instanceof HTMLElement) {
    const focusedCell = scopeRootEl.querySelector('.ag-cell-focus') as HTMLElement | null;
    if (focusedCell) return focusedCell;
  }

  return directCellEl;
}

/**
 * [공통 유틸] AG Grid 셀 이벤트(클릭, 값 변경 등)에서 비즈니스 로직/조건 검증 후 호출하여
 * 대상 셀 영역에 `@uiux/Tooltip` 기반 툴팁을 생성하고 3초 후 자동 삭제하는 함수
 *
 * - **툴팁 생성 위치**: 이벤트가 발생한 해당 셀 영역 (단, `isStandard` 종속 담보 그룹 행 클릭 시에는 기준 담보 셀 영역으로 자동 안내하며 `target: 'self'`로 현재 셀 고정 가능)
 * - **타이머/중복 관리**: 싱글톤 `setTimeout` 기반으로 3초(`duration: 3000`) 후 자동 삭제되며, 동일 셀 재실행이나 다른 셀 툴팁 실행 시 기존 타이머와 툴팁을 즉시 정리 후 재생성
 * - **태그 및 ReactNode 지원**: 문자열 내 HTML 태그(`<b>`, `<br/>`, `<span>` 등)와 JSX(`React.ReactNode`) 모두 지원
 * - **범용 사용성**: 어떤 AG Grid에서든 별도 rowData 수정(`_tooltipOn` 등)이나 CSS 가상요소(`:after`) 없이 `showCellTooltip('내용')` 한 줄로 사용 가능
 *
 * @example
 * // 1) 가장 기본적인 사용 (인자 1개, HTML 태그 사용 가능)
 * showCellTooltip('<b>기준담보</b>의 가입금액을 변경하세요.');
 *
 * @example
 * // 2) 셀 이벤트에서 여러 조건/로직 수행 후 동적 결정
 * onCellValueChanged: (params) => {
 *   if (params.colDef.field !== 'insuredAmount') return;
 *   if (Number(params.newValue) > 5000) {
 *     showCellTooltip('최대 가입금액은 <b>5,000만원</b>입니다.', {
 *       params,
 *       variant: 'danger',
 *       target: 'self',
 *     });
 *   }
 * }
 */
export function showCellTooltip<T extends CellTooltipRowBase = CellTooltipRowBase>(
  content: React.ReactNode = '기준담보의 가입금액을 변경하세요.',
  targetOrOptions?: CellTooltipOptions<T> | CellTooltipParamsLike<T> | HTMLElement | null
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  ensureGlobalCellTracker();

  // 옵션 정규화
  let normalizedOptions: CellTooltipOptions<T>;
  if (!targetOrOptions) {
    normalizedOptions = {};
  } else if (isHtmlElement(targetOrOptions)) {
    normalizedOptions = { target: targetOrOptions };
  } else if (isCellTooltipOptions<T>(targetOrOptions)) {
    normalizedOptions = targetOrOptions;
  } else {
    normalizedOptions = { params: targetOrOptions };
  }

  // params가 직접 전달된 경우 컨텍스트도 최신화
  if (normalizedOptions.params) {
    const p = normalizedOptions.params;
    const pEventTarget = p.event && 'target' in p.event ? (p.event.target as HTMLElement | null) : null;
    setActiveCellTooltipContext({
      api: p.api,
      data: p.data,
      node: p.node,
      colId: p.colId ?? p.column?.getColId?.() ?? p.colDef?.colId ?? p.colDef?.field,
      cellEl: p.eGridCell ?? p.cellEl ?? (pEventTarget?.closest?.('.ag-cell') as HTMLElement | null) ?? null,
    });
  }

  // 기존 실행 중인 타이머 및 스크롤 리스너 즉시 정리 (중복 실행 및 다른 툴팁 실행 대응)
  if (activeTooltipTimer !== null) {
    clearTimeout(activeTooltipTimer);
    activeTooltipTimer = null;
  }
  if (activeReconnectRaf !== null) {
    cancelAnimationFrame(activeReconnectRaf);
    activeReconnectRaf = null;
  }
  if (cleanupScrollListeners) {
    cleanupScrollListeners();
    cleanupScrollListeners = null;
  }

  const targetCellEl = resolveTargetCellElement(normalizedOptions);
  if (!targetCellEl) {
    hideCellTooltip();
    return;
  }

  // 싱글톤 앵커 DOM 및 React Root 보장
  if (!singletonAnchorEl) {
    singletonAnchorEl = document.createElement('div');
    singletonAnchorEl.setAttribute('data-ag-cell-tooltip-anchor', 'true');
    singletonAnchorEl.style.position = 'absolute';
    singletonAnchorEl.style.inset = '0';
    singletonAnchorEl.style.width = '100%';
    singletonAnchorEl.style.height = '100%';
    singletonAnchorEl.style.pointerEvents = 'none';
    singletonAnchorEl.style.zIndex = '1';
  }
  if (!singletonTooltipRoot) {
    singletonTooltipRoot = createRoot(singletonAnchorEl);
  }

  // 대상 셀에 앵커 부착
  if (singletonAnchorEl.parentElement !== targetCellEl) {
    targetCellEl.appendChild(singletonAnchorEl);
  }

  const {
    duration = 3000,
    variant = 'default',
    side = 'top',
    align = 'start',
    sideOffset = -4,
    alignOffset = 4,
    hideArrow = false,
    className,
  } = normalizedOptions;

  const currentSeq = ++tooltipRenderSeq;

  // @uiux/Tooltip 컴포넌트를 제어 모드(open={true})로 렌더링
  singletonTooltipRoot.render(
    <Tooltip key={currentSeq} open={true}>
      <TooltipTrigger asChild>
        <span
          aria-hidden="true"
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        />
      </TooltipTrigger>
      <TooltipContent
        variant={variant}
        side={side}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        hideArrow={hideArrow}
        className={cn('pointer-events-none whitespace-nowrap [&>div]:whitespace-nowrap', className)}
      >
        {content}
      </TooltipContent>
    </Tooltip>
  );

  // onCellValueChanged 등에서 setRowData 직후 AG Grid가 셀 DOM을 교체하는 경우를 대비해 다음 프레임에 재부착 보정
  activeReconnectRaf = requestAnimationFrame(() => {
    activeReconnectRaf = requestAnimationFrame(() => {
      activeReconnectRaf = null;
      if (singletonAnchorEl && !singletonAnchorEl.isConnected) {
        const refreshedCellEl = resolveTargetCellElement(normalizedOptions);
        if (refreshedCellEl) {
          refreshedCellEl.appendChild(singletonAnchorEl);
        }
      }
    });
  });

  // 그리드 스크롤 발생 시 포탈 툴팁이 허공에 남지 않도록 즉시 닫기
  const handleScrollDismiss = () => {
    hideCellTooltip();
  };
  window.addEventListener('wheel', handleScrollDismiss, { passive: true, capture: true });
  window.addEventListener('scroll', handleScrollDismiss, { passive: true, capture: true });
  cleanupScrollListeners = () => {
    window.removeEventListener('wheel', handleScrollDismiss, { capture: true });
    window.removeEventListener('scroll', handleScrollDismiss, { capture: true });
  };

  // 지정된 시간(기본 3초) 후 자동 삭제
  if (duration > 0) {
    activeTooltipTimer = setTimeout(() => {
      hideCellTooltip();
    }, duration);
  }
}

/** showCellTooltip 별칭 */
export const cellTooltip = showCellTooltip;

/** `focusGridCellError` 호출 옵션 */
export interface FocusGridCellErrorOptions<T> {
  /** 에러 대상 행 인덱스 (화면 표시 기준) */
  rowIndex: number;
  /** 에러 대상 컬럼 키 (field / colId) */
  colKey: keyof T & string;
  /** 툴팁에 표시할 에러 메시지 */
  message: string;
  /** 선택적 행 ID (DOM 탐색 폴백용) */
  rowId?: string | number;
  /** 즉시 편집 모드(입력창/셀렉트 드롭다운/달력 팝업)까지 열지 여부 (기본값: `true`) */
  openEditor?: boolean;
  /** 툴팁 유지 시간(ms). 기본값 `0` (입력 시작 또는 값 선택 전까지 유지) */
  duration?: number;
  /** 툴팁 노출 방향 (기본값: `'top'`) */
  side?: 'top' | 'bottom' | 'left' | 'right';
}

/** `validateGridRequired` 필수값 검증 규칙 */
export interface GridRequiredFieldRule<T> {
  /** 검증 대상 컬럼 키 (field / colId) */
  field: keyof T & string;
  /** 기본 에러 메시지에 표시할 항목명 */
  label: string;
  /** 커스텀 에러 메시지 (미지정 시 `${rowIndex + 1}번째 행의 '${label}'을(를) 입력(선택)해 주세요.`) */
  message?: string | ((rowIndex: number, row: T) => string);
  /** 커스텀 미입력 판별 함수 (미지정 시 null/undefined/빈문자열/'선택'을 미입력으로 간주) */
  isEmpty?: (value: T[keyof T], row: T) => boolean;
}

/** `validateGridRequired` 세부 옵션 */
export interface ValidateGridRequiredOptions {
  /** 즉시 편집 모드(입력창/셀렉트/달력)까지 열지 여부 (기본값: `true`) */
  openEditor?: boolean;
  /** 툴팁 유지 시간(ms). 기본값 `0` (입력 시작 또는 값 선택 전까지 유지) */
  duration?: number;
  /** 툴팁 노출 방향 (기본값: `'top'`) */
  side?: 'top' | 'bottom' | 'left' | 'right';
}

let activeCellErrorRaf: number | null = null;
let activeCellErrorTooltipRaf: number | null = null;
let activeCellErrorEditorRaf: number | null = null;
let activeCellErrorEditorObserver: MutationObserver | null = null;
let activeCellErrorEditorTimeout: ReturnType<typeof setTimeout> | null = null;
let activeCellErrorAnchorEl: HTMLDivElement | null = null;
let cleanupActiveCellError: (() => void) | null = null;

function disconnectCellErrorEditorWatcher(): void {
  if (activeCellErrorEditorObserver) {
    activeCellErrorEditorObserver.disconnect();
    activeCellErrorEditorObserver = null;
  }
  if (activeCellErrorEditorTimeout !== null) {
    clearTimeout(activeCellErrorEditorTimeout);
    activeCellErrorEditorTimeout = null;
  }
  if (activeCellErrorEditorRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(activeCellErrorEditorRaf);
    activeCellErrorEditorRaf = null;
  }
}

const ERROR_TOOLTIP_CLASS = 'ag-cell-error-tooltip';

/**
 * 현재 표시 중인 AG Grid 셀 에러 강조(테두리/배경)와 에러 툴팁을 즉시 정리합니다.
 */
export function clearGridCellError(): void {
  if (typeof document !== 'undefined') {
    // React render(null) 비동기 언마운트 중 1프레임 잔상/점프 방지
    document.querySelectorAll<HTMLElement>(`.${ERROR_TOOLTIP_CLASS}`).forEach((el) => {
      const wrapper = (el.closest('[data-radix-popper-content-wrapper]') as HTMLElement | null) ?? el;
      wrapper.style.visibility = 'hidden';
      wrapper.style.opacity = '0';
      wrapper.style.display = 'none';
    });
  }
  if (activeCellErrorRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(activeCellErrorRaf);
    activeCellErrorRaf = null;
  }
  if (activeCellErrorTooltipRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(activeCellErrorTooltipRaf);
    activeCellErrorTooltipRaf = null;
  }
  disconnectCellErrorEditorWatcher();
  cleanupActiveCellError?.();
  cleanupActiveCellError = null;
  hideCellTooltip();
  if (activeCellErrorAnchorEl) {
    activeCellErrorAnchorEl.remove();
    activeCellErrorAnchorEl = null;
  }
}

/**
 * [공통 유틸] AG Grid의 특정 셀(입력/셀렉트/달력 등 모든 에디터)로 스크롤·포커스를 이동하고
 * 에디터(input 포커스, select 드롭다운, 달력 팝업)를 즉시 연 상태에서 에러 강조와 툴팁을 띄웁니다.
 *
 * - 별도의 `error` state, `wrapperRef`, `cellClassRules`, `onCellClicked` 없이 단 1줄로 사용할 수 있습니다.
 * - 기본값(`duration: 0`)으로 입력이 시작(`input`)되거나 값이 선택/변경(`change`/`cellValueChanged`)되기 전까지
 *   에러 툴팁과 강조가 유지되며, 입력/선택 시 자동으로 정리됩니다.
 */
export function focusGridCellError<T>(
  gridApi: GridApi<T> | null | undefined,
  options: FocusGridCellErrorOptions<T>
): void {
  if (!gridApi || typeof window === 'undefined' || typeof document === 'undefined') return;

  const { rowIndex, colKey, message, rowId, openEditor = true, duration = 0, side = 'top' } = options;

  clearGridCellError();
  gridApi.stopEditing();

  // 1. 대상 셀이 화면에 보이도록 스크롤
  gridApi.ensureIndexVisible(rowIndex, 'middle');
  gridApi.ensureColumnVisible(colKey);

  // 2. 스크롤 완료 후 다음 프레임에서 포커스 + 에디터 오픈
  activeCellErrorRaf = requestAnimationFrame(() => {
    activeCellErrorRaf = null;
    if (gridApi.isDestroyed()) return;

    gridApi.setFocusedCell(rowIndex, colKey);

    const resolveCurrentCell = (): HTMLElement | null => {
      const focusedEl = document.activeElement?.closest?.('.ag-cell') as HTMLElement | null;
      if (focusedEl && focusedEl.isConnected && focusedEl.getAttribute('col-id') === colKey) {
        return focusedEl;
      }
      return queryGridCellElement(document, colKey, rowId, rowIndex);
    };

    const initialCellEl = resolveCurrentCell();

    if (openEditor) {
      gridApi.startEditingCell({ rowIndex, colKey });

      const tryFocusMountedEditor = (targetCell: HTMLElement | null): boolean => {
        if (!targetCell || !targetCell.isConnected || gridApi.isDestroyed()) return false;

        const inputEl = targetCell.querySelector<HTMLInputElement>('input:not([disabled]):not([readonly])');
        const calendarTriggerBtn = targetCell.querySelector<HTMLButtonElement>(
          'button[aria-label="Select date"]:not([disabled])'
        );

        if (!inputEl && !calendarTriggerBtn) return false;

        disconnectCellErrorEditorWatcher();

        if (calendarTriggerBtn && calendarTriggerBtn.getAttribute('aria-expanded') !== 'true') {
          calendarTriggerBtn.click();
        }

        if (inputEl) {
          inputEl.focus();
          // 달력 팝업 클릭 직후 포커스가 버튼으로 이동하는 경우를 방지해 다음 프레임에 한 번 더 포커스 보장
          activeCellErrorEditorRaf = requestAnimationFrame(() => {
            activeCellErrorEditorRaf = null;
            if (!gridApi.isDestroyed() && inputEl.isConnected) {
              inputEl.focus();
            }
          });
        }

        return true;
      };

      // 동기 마운트되는 기본 에디터는 즉시 처리, 비동기 마운트되는 React 커스텀 에디터는 MutationObserver로 감지
      const editingCellEl = (initialCellEl?.isConnected ? initialCellEl : null) ?? resolveCurrentCell();
      if (editingCellEl && !tryFocusMountedEditor(editingCellEl) && typeof MutationObserver !== 'undefined') {
        activeCellErrorEditorObserver = new MutationObserver(() => {
          tryFocusMountedEditor(editingCellEl);
        });
        activeCellErrorEditorObserver.observe(editingCellEl, { childList: true, subtree: true });

        // 셀 내부에 input이 없는 에디터(예: agRichSelectCellEditor) 등에서 감시가 남지 않도록 안전 타임아웃
        activeCellErrorEditorTimeout = setTimeout(() => {
          disconnectCellErrorEditorWatcher();
        }, 2000);
      }
    }

    // 3. startEditingCell에 의한 셀 내부 DOM 교체 및 레이아웃 계산이 끝난 다음 프레임에
    //    에러 강조와 툴팁을 부착하여 최초 1회 시에도 좌상단(0, 0)으로 튀지 않도록 보장
    activeCellErrorTooltipRaf = requestAnimationFrame(() => {
      activeCellErrorTooltipRaf = null;
      if (gridApi.isDestroyed()) return;

      const cellEl = (initialCellEl?.isConnected ? initialCellEl : null) ?? resolveCurrentCell();
      const prevBoxShadow = cellEl?.style.boxShadow ?? '';
      const prevBackgroundColor = cellEl?.style.backgroundColor ?? '';

      if (cellEl) {
        cellEl.classList.add('ag-cell-error-border');
        // cellEl.style.boxShadow = 'inset 0 0 0 1px var(--color-danger-50)';
        // cellEl.style.backgroundColor = 'var(--color-input-surface-error, #fff5f5)';
      }

      // AG Grid의 셀 내부 DOM 교체(편집 시작/종료)에 영향받지 않도록
      // document.body에 셀 좌표(getBoundingClientRect)와 동일한 독립 고정 앵커를 생성해 툴팁 부착
      let tooltipTarget: HTMLElement | 'self' = cellEl ?? 'self';
      if (cellEl) {
        const rect = cellEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const anchorEl = document.createElement('div');
          anchorEl.setAttribute('data-ag-cell-error-anchor', 'true');
          anchorEl.style.position = 'fixed';
          anchorEl.style.top = `${rect.top}px`;
          anchorEl.style.left = `${rect.left}px`;
          anchorEl.style.width = `${rect.width}px`;
          anchorEl.style.height = `${rect.height}px`;
          anchorEl.style.pointerEvents = 'none';
          anchorEl.style.zIndex = '0';
          document.body.appendChild(anchorEl);
          activeCellErrorAnchorEl = anchorEl;
          tooltipTarget = anchorEl;
        }
      }

      showCellTooltip(message, {
        target: tooltipTarget,
        rowId,
        colId: colKey,
        variant: 'danger',
        side,
        duration,
        className: ERROR_TOOLTIP_CLASS,
      });

      // 4. 입력 시작(input), 값 선택/변경(change, cellValueChanged), 또는 포커스 이탈(외부 클릭/focusout/cellEditingStopped) 시 툴팁·강조 해제
      const handleClear = () => clearGridCellError();
      const handleEditingStopped = (event: { rowIndex: number | null; column?: { getColId: () => string } }) => {
        if (event.rowIndex !== rowIndex || event.column?.getColId() !== colKey) return;
        clearGridCellError();
      };
      const isInsideErrorTarget = (el: EventTarget | null): boolean => {
        if (!(el instanceof HTMLElement)) return false;
        if (cellEl?.contains(el)) return true;
        // 셀렉트 드롭다운(.ag-popup) 및 달력 팝업(.ag-custom-component-popup) 내부는 유지
        return Boolean(el.closest('.ag-popup, .ag-custom-component-popup, [data-radix-popper-content-wrapper]'));
      };
      const handleOutsidePointerDown = (event: PointerEvent) => {
        if (isInsideErrorTarget(event.target)) return;
        clearGridCellError();
      };
      const handleFocusOut = (event: FocusEvent) => {
        if (isInsideErrorTarget(event.relatedTarget)) return;
        clearGridCellError();
      };

      cellEl?.addEventListener('input', handleClear, { capture: true });
      cellEl?.addEventListener('change', handleClear, { capture: true });
      cellEl?.addEventListener('focusout', handleFocusOut, { capture: true });
      document.addEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
      gridApi.addEventListener('cellValueChanged', handleClear);
      gridApi.addEventListener('cellEditingStopped', handleEditingStopped);

      cleanupActiveCellError = () => {
        document.removeEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
        if (cellEl) {
          cellEl.classList.remove('ag-cell-error-border');
          cellEl.style.boxShadow = prevBoxShadow;
          cellEl.style.backgroundColor = prevBackgroundColor;
          cellEl.removeEventListener('input', handleClear, { capture: true });
          cellEl.removeEventListener('change', handleClear, { capture: true });
          cellEl.removeEventListener('focusout', handleFocusOut, { capture: true });
        }
        if (!gridApi.isDestroyed()) {
          gridApi.removeEventListener('cellValueChanged', handleClear);
          gridApi.removeEventListener('cellEditingStopped', handleEditingStopped);
        }
      };
    });
  });
}

function defaultIsGridCellEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  const text = String(value).trim();
  return text === '' || text === '선택';
}

/**
 * [공통 유틸] AG Grid의 필수 입력/선택 컬럼들을 순서대로 검증하고,
 * 첫 번째 미입력 셀에 자동으로 포커스 + 에러 툴팁을 표시합니다.
 *
 * @returns 모든 필수값이 유효하면 `true`, 미입력 셀이 있으면 `false`
 */
export function validateGridRequired<T>(
  gridApi: GridApi<T> | null | undefined,
  rules: GridRequiredFieldRule<T>[],
  options: ValidateGridRequiredOptions = {}
): boolean {
  if (!gridApi) return true;

  gridApi.stopEditing();

  const found: Array<{ rowIndex: number; rowId?: string | number; colKey: keyof T & string; message: string }> = [];

  gridApi.forEachNodeAfterFilterAndSort((node, rowIndex) => {
    if (found.length > 0 || !node.data) return;

    for (const rule of rules) {
      const value = node.data[rule.field];
      const isEmpty = rule.isEmpty ? rule.isEmpty(value, node.data) : defaultIsGridCellEmpty(value);

      if (isEmpty) {
        const message =
          typeof rule.message === 'function'
            ? rule.message(rowIndex, node.data)
            : (rule.message ?? `${rowIndex + 1}번째 행의 '${rule.label}'을(를) 입력(선택)해 주세요.`);

        found.push({
          rowIndex,
          rowId: node.id,
          colKey: rule.field,
          message,
        });
        return;
      }
    }
  });

  const firstError = found[0];
  if (firstError) {
    focusGridCellError(gridApi, {
      ...firstError,
      ...options,
    });
    return false;
  }

  clearGridCellError();
  return true;
}

/** `useEditableGrid` 훅 옵션 */
export interface UseEditableGridOptions<T extends { id: number }> {
  /** 초기 행 데이터 */
  initialRows: T[];
  /** 행추가 시 신규 행을 생성하는 함수 */
  createRow?: (nextId: number) => T;
  /** 필수 입력/선택 검증 규칙 목록 */
  requiredRules?: GridRequiredFieldRule<T>[];
  /** 에러 툴팁 및 포커스 세부 옵션 */
  validationOptions?: ValidateGridRequiredOptions;
}

const DEFAULT_ROW_SELECTION: RowSelectionOptions = {
  mode: 'multiRow',
  headerCheckbox: false,
  checkboxes: true,
  enableClickSelection: false,
};

const DEFAULT_SELECTION_COLUMN_DEF: SelectionColumnDef = {
  headerName: '선택',
  width: 30,
  cellClass: 'editable-cell',
};

/**
 * [공통 훅] 편집형 AG Grid의 상태·행추가·행삭제·값변경·필수값 검증(에러 툴팁/포커스)과
 * 공통 `<AgGridReact>` props를 하나로 묶어 제공하는 훅입니다.
 */
export function useEditableGrid<T extends { id: number }>(options: UseEditableGridOptions<T>) {
  const { initialRows, createRow, requiredRules, validationOptions } = options;

  const [rowData, setRowData] = useState<T[]>(initialRows);
  const gridApiRef = useRef<GridApi<T> | null>(null);

  const createRowRef = useRef(createRow);
  createRowRef.current = createRow;
  const requiredRulesRef = useRef(requiredRules);
  requiredRulesRef.current = requiredRules;
  const validationOptionsRef = useRef(validationOptions);
  validationOptionsRef.current = validationOptions;

  useMounted(() => {}, clearGridCellError);

  const addRow = useCallback(() => {
    const factory = createRowRef.current;
    if (!factory) return;

    setRowData((prev) => {
      const nextId = prev.reduce((maxId, row) => Math.max(maxId, row.id), 0) + 1;
      return [...prev, factory(nextId)];
    });

    requestAnimationFrame(() => {
      const gridApi = gridApiRef.current;
      if (!gridApi || gridApi.isDestroyed()) return;

      const rowIndex = gridApi.getDisplayedRowCount() - 1;
      if (rowIndex >= 0) {
        gridApi.ensureIndexVisible(rowIndex, 'bottom');
      }
    });
  }, []);

  const deleteSelectedRows = useCallback(() => {
    const gridApi = gridApiRef.current;
    if (!gridApi) return;

    const selectedIds = new Set(
      gridApi
        .getSelectedNodes()
        .map((node) => node.data?.id)
        .filter((id): id is number => id !== undefined)
    );
    if (selectedIds.size === 0) return;

    clearGridCellError();
    setRowData((prev) => prev.filter((row) => !selectedIds.has(row.id)));
  }, []);

  const validate = useCallback((): boolean => {
    const rules = requiredRulesRef.current;
    if (!rules || rules.length === 0) return true;
    return validateGridRequired(gridApiRef.current, rules, validationOptionsRef.current);
  }, []);

  const onGridReady = useCallback((params: GridReadyEvent<T>) => {
    gridApiRef.current = params.api;
  }, []);

  const onCellValueChanged = useCallback((params: CellValueChangedEvent<T>) => {
    const { data, colDef, newValue } = params;
    if (!colDef.field) return;

    setRowData((prev) =>
      prev.map((row) => (row.id === data.id ? { ...row, [colDef.field as string]: newValue } : row))
    );
  }, []);

  const getRowId = useCallback((params: GetRowIdParams<T>) => String(params.data.id), []);

  const gridProps = useMemo(
    () => ({
      rowData,
      getRowId,
      onGridReady,
      onCellValueChanged,
      enableCellSpan: true,
      singleClickEdit: true,
      popupParent: typeof window !== 'undefined' ? document.body : undefined,
      noRowsOverlayComponent: AgGridEmptyComponent,
      rowSelection: DEFAULT_ROW_SELECTION,
      selectionColumnDef: DEFAULT_SELECTION_COLUMN_DEF,
      tooltipShowMode: 'whenTruncated' as const,
      tooltipShowDelay: 0,
    }),
    [rowData, getRowId, onGridReady, onCellValueChanged]
  );

  return {
    rowData,
    setRowData,
    gridApiRef,
    addRow,
    deleteSelectedRows,
    validate,
    clearError: clearGridCellError,
    gridProps,
  };
}

/**
 * 가입금액 셀렉트 옵션 목록 조회 공용 함수
 * - row 데이터의 insuredAmountOptions, options 등을 조회하고, 없을 경우 defaultOptions(기본값 [1000]) 반환
 */
export function getInsuredAmountOptions<T extends InsuredAmountRowData>(
  data?: T,
  defaultOptions: (number | string)[] = []
): (number | string)[] {
  if (!data) return [];
  if (Array.isArray(data.insuredAmountOptions) && data.insuredAmountOptions.length > 0) {
    return data.insuredAmountOptions;
  }
  if (Array.isArray(data.options) && data.options.length > 0) {
    return data.options as (number | string)[];
  }
  return defaultOptions;
}

/**
 * 가입금액 컬럼 편집 가능 여부 판별 공용 함수
 * - 담보 그룹이면서 개별 편집 불가인 경우 false
 * - isSelectedInsuredAmount이면서 셀렉트 옵션이 1개 이하인 경우 false (에디터 모드 제외)
 * - 그 외 true
 */
export function isInsuredAmountEditable<T extends InsuredAmountRowData>(
  data?: T,
  defaultOptions?: (number | string)[]
): boolean {
  if (!data) return false;
  if (data.isStandard?.group && !data.isStandard?.edit) {
    return false;
  }
  if (data.isSelectedInsuredAmount) {
    const options = getInsuredAmountOptions(data, defaultOptions);
    if (options.length <= 1) {
      return false;
    }
  }
  return true;
}

export type RichSelectPopupAlign = 'left' | 'center' | 'right' | 'auto';

export type RichSelectParamsOptions = {
  /**
   * 팝업 창 정렬 기준 (기본값: 'auto')
   * - 'left': 셀의 좌측 끝에 맞춰 오른쪽으로 확장
   * - 'right': 셀의 우측 끝에 맞춰 왼쪽으로 확장
   * - 'center': 셀의 중심에 맞춰 중앙 정렬 확장
   * - 'auto': 셀의 text 정렬 클래스 및 화면 경계에 따라 우측/좌측 자동 판단
   */
  align?: RichSelectPopupAlign;
  [key: string]: unknown;
};

/**
 * agRichSelectCellEditor 옵션 목록 중 가장 긴 문자열을 기준으로 팝업 너비(px)를 계산합니다.
 * - 한글(비ASCII) 10px, 영문/숫자 8px 가중치 + 좌우 패딩/여유분 40px 적용
 *
 * @param values 셀렉트 옵션 목록 배열
 * @param minWidth 최소 보장 너비 (기본값: 90)
 */
export function calculateRichSelectWidth<T = string | number>(values: T[], minWidth = 90): number {
  if (!Array.isArray(values) || values.length === 0) {
    return minWidth;
  }

  // 한글/영문/숫자 폭 가중치 계산 (비ASCII 10px, ASCII 8px)
  const maxPixelWidth = values.reduce((max, val) => {
    const str = String(val ?? '');
    let textWidth = 0;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code > 0x7f) {
        textWidth += 10;
      } else {
        textWidth += 8;
      }
    }
    return Math.max(max, textWidth);
  }, 0);

  // 좌우 패딩 + 스크롤바 영역 + 여유분 고려 (최소 minWidth 보장)
  return Math.ceil(Math.max(minWidth, maxPixelWidth + 40));
}

/**
 * agRichSelectCellEditor 전용 파라미터 자동 생성 공용 헬퍼 함수
 * - values 목록 중 가장 긴 문자열을 기준으로 valueListMaxWidth와 valueListMinWidth를 자동 계산합니다.
 * - AG Grid 가상 스크롤(VirtualList)의 너비가 0으로 접히거나 창 크기가 작아지는 현상을 방지합니다.
 * - 우측/좌측/중앙/자동(align) 정렬 기준을 함께 지정할 수 있습니다.
 *
 * @param values 셀렉트 옵션 목록 배열
 * @param additionalParams 추가로 전달할 cellEditorParams 옵션 (선택 사항, { align: 'right' } 등)
 */
export function createRichSelectCellEditorParams<T = string | number>(
  values: T[],
  additionalParams?: RichSelectParamsOptions
) {
  const align: RichSelectPopupAlign = additionalParams?.align ?? 'auto';
  const calculatedWidth = calculateRichSelectWidth(values);

  if (!Array.isArray(values) || values.length === 0) {
    return {
      values: [],
      valueListMaxWidth: calculatedWidth,
      valueListMinWidth: calculatedWidth,
      align,
      ...additionalParams,
    };
  }

  return {
    values,
    valueListMaxWidth: calculatedWidth,
    valueListMinWidth: calculatedWidth,
    align,
    ...additionalParams,
  };
}

/**
 * AG-Grid 셀 에디터(RichSelect 등) 팝업 정렬 기준 자동 보정 공용 함수
 * - colDef.cellEditorParams.align 또는 셀 렌더러/클래스를 분석하여
 *   우측('right'), 좌측('left'), 중앙('center'), 자동('auto') 기준 위치로 팝업을 재배치합니다.
 */
export function defaultPostProcessPopup(params: PostProcessPopupParams): void {
  const popupEl = params.ePopup;
  if (!popupEl) return;

  // RichSelect 또는 셀렉트 팝업인지 판별
  const isSelectPopup =
    params.type === 'cellEditor' ||
    params.type === 'richSelect' ||
    params.type === 'popup' ||
    popupEl.querySelector('.ag-rich-select-popup, .ag-rich-select-list, .ag-select-list') !== null ||
    popupEl.classList.contains('ag-rich-select-popup') ||
    popupEl.classList.contains('ag-popup-editor');

  if (!isSelectPopup) return;

  const colDef = params.column?.getColDef();
  let editorParams = colDef?.cellEditorParams;
  if (typeof editorParams === 'function') {
    try {
      editorParams = editorParams(params as unknown as ICellEditorParams);
    } catch {
      // ignore
    }
  }

  let align: RichSelectPopupAlign =
    (editorParams?.align as RichSelectPopupAlign) ??
    (colDef?.cellRendererParams?.align as RichSelectPopupAlign) ??
    'auto';

  // 렌더링 프레임 후 실제 너비를 정밀 측정하여 팝업 위치 보정
  requestAnimationFrame(() => {
    if (!popupEl.isConnected) return;

    // 대상 셀 요소 탐색
    const cellEl = ((params.eventSource as HTMLElement)?.closest?.('.ag-cell') ??
      params.eventSource ??
      document.querySelector('.ag-cell-inline-editing') ??
      document.querySelector('.ag-cell-focus')) as HTMLElement | null;

    if (!cellEl) return;

    if (align === 'auto') {
      const cellClass = typeof colDef?.cellClass === 'string' ? colDef.cellClass : '';
      const cellClassFuncResult =
        typeof colDef?.cellClass === 'function'
          ? (colDef.cellClass as (p: unknown) => string)({ ...params, data: params.rowNode?.data })
          : '';
      const combinedClass = `${cellClass} ${cellClassFuncResult}`;

      if (combinedClass.includes('text-right') || combinedClass.includes('right')) {
        align = 'right';
      } else if (combinedClass.includes('text-center') || combinedClass.includes('center')) {
        align = 'center';
      } else {
        // 화면 오른쪽 경계 초과 여부 확인
        const cellRect = cellEl.getBoundingClientRect();
        const popupWidth = popupEl.offsetWidth || popupEl.getBoundingClientRect().width;
        if (cellRect.left + popupWidth > (typeof window !== 'undefined' ? window.innerWidth - 20 : 1000)) {
          align = 'right';
        } else {
          align = 'left';
        }
      }
    }

    if (align === 'left') {
      popupEl.style.transform = '';
      return;
    }

    const cellWidth = cellEl.offsetWidth || cellEl.getBoundingClientRect().width;
    const popupWidth = popupEl.offsetWidth || popupEl.getBoundingClientRect().width;
    const diff = popupWidth - cellWidth;

    if (diff > 0) {
      if (align === 'right') {
        popupEl.style.transform = `translateX(-${diff}px)`;
      } else if (align === 'center') {
        popupEl.style.transform = `translateX(-${Math.round(diff / 2)}px)`;
      }
    } else {
      popupEl.style.transform = '';
    }
  });
}

/**
 * AG Grid Rich Select 팝업 위치 정렬 글로벌 자동 보정기
 * - AG Grid 자체 계산 좌표(left/top)를 훼손하지 않도록 임의의 transform 주입을 제거했습니다.
 */
function adjustRichSelectPopupPosition(): void {
  // AG Grid Enterprise의 기본 좌표 배치를 유지합니다.
}

/**
 * AG Grid Rich Select 팝업 위치 정렬 글로벌 자동 감시기
 */
let isRichSelectObserverInitialized = false;

export function initRichSelectPopupAlignObserver(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (isRichSelectObserverInitialized) return;
  isRichSelectObserverInitialized = true;
  // 임의 셀 타깃팅으로 인한 팝업 위치 왜곡(엉뚱한 컬럼으로 이동하는 현상) 방지를 위해 옵저버 비활성화
}

/**
 * 오버레이 요소가 현재 화면에 표시 중인지 판별합니다.
 */
function isAgOverlayVisible(wrapperEl: Element | null): boolean {
  if (!wrapperEl) return false;
  const overlayEl = wrapperEl.closest('.ag-overlay') as HTMLElement | null;
  if (!overlayEl) return false;
  if (overlayEl.classList.contains('ag-hidden')) return false;
  if (overlayEl.style.display === 'none') return false;
  return true;
}

/**
 * 화면 내 모든 .ag-theme-alpine 요소에 오버레이 상태 클래스(is-loading, is-empty)를 동기화합니다.
 */
function syncAgGridOverlayStateClasses(): void {
  const gridElements = document.querySelectorAll('.ag-theme-alpine');
  gridElements.forEach((gridEl) => {
    const isLoading = isAgOverlayVisible(gridEl.querySelector('.ag-overlay-loading-wrapper'));
    const isEmpty = !isLoading && isAgOverlayVisible(gridEl.querySelector('.ag-overlay-no-rows-wrapper'));

    if (gridEl.classList.contains('is-loading') !== isLoading) {
      gridEl.classList.toggle('is-loading', isLoading);
    }
    if (gridEl.classList.contains('is-empty') !== isEmpty) {
      gridEl.classList.toggle('is-empty', isEmpty);
    }
  });
}

let isAgGridOverlayObserverInitialized = false;

/**
 * AG Grid 로딩/빈 데이터 상태에 따라 상위 .ag-theme-alpine에
 * 'is-loading', 'is-empty' 클래스를 자동으로 부여하는 전역 감시기 (Chrome 109 호환)
 */
export function initAgGridOverlayStateObserver(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (isAgGridOverlayObserverInitialized) return;
  isAgGridOverlayObserverInitialized = true;

  let rafId: number | null = null;
  const scheduleSync = () => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      syncAgGridOverlayStateClasses();
    });
  };

  // 초기 1회 동기화
  scheduleSync();

  const observer = new MutationObserver(() => {
    scheduleSync();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style'],
  });
}

/**
 * agSelectCellEditor 호버 자동 활성화 공통 훅 옵션
 */
export interface UseAgSelectHoverEditOptions {
  onCellMouseOver?: (params: CellMouseOverEvent) => void;
  onCellMouseDown?: (params: CellMouseDownEvent) => void;
  onCellMouseOut?: (params: CellMouseOutEvent) => void;
  onCellEditingStopped?: () => void;
}

/** 호환 옵션 타입 */
export type UseAgSelectAutoEditOptions = UseAgSelectHoverEditOptions;

/**
 * agSelectCellEditor 전용 호버 즉시 활성화 커스텀 훅 (공용)
 *
 * 역할:
 * 1. 마우스 호버 시 편집 모드로 즉시 진입시켜, 클릭 단 1번에 네이티브 드롭다운 목록이 펼쳐지도록 합니다.
 * 2. 마우스가 셀을 벗어나면 원래의 일반 셀 디자인으로 자동 복귀시킵니다.
 * 3. 클릭 후 드롭다운 목록을 고르는 중에는 마우스가 셀 밖으로 나가도 닫히지 않도록 상태를 안전하게 보호합니다.
 *
 * @example
 * const selectHoverProps = useAgSelectHoverEdit();
 * <AgGridReact {...selectHoverProps} ... />
 */
export function useAgSelectHoverEdit(options?: UseAgSelectHoverEditOptions) {
  const isInteractingWithSelectRef = useRef(false);

  const onCellMouseOver = useCallback(
    (params: CellMouseOverEvent) => {
      options?.onCellMouseOver?.(params);

      if (params.colDef.cellEditor === 'agSelectCellEditor' && params.rowIndex !== null) {
        const colId = params.column.getColId();
        const editingCells = params.api.getEditingCells();
        const isAlreadyEditing = editingCells.some((cell) => cell.rowIndex === params.rowIndex && cell.colId === colId);
        if (!isAlreadyEditing) {
          isInteractingWithSelectRef.current = false;
          params.api.startEditingCell({
            rowIndex: params.rowIndex,
            colKey: colId,
          });
        }
      }
    },
    [options]
  );

  const onCellMouseDown = useCallback(
    (params: CellMouseDownEvent) => {
      options?.onCellMouseDown?.(params);

      if (params.colDef.cellEditor === 'agSelectCellEditor') {
        isInteractingWithSelectRef.current = true;
      }
    },
    [options]
  );

  const onCellMouseOut = useCallback(
    (params: CellMouseOutEvent) => {
      options?.onCellMouseOut?.(params);

      if (params.colDef.cellEditor === 'agSelectCellEditor') {
        if (!isInteractingWithSelectRef.current) {
          params.api.stopEditing(true);
        }
      }
    },
    [options]
  );

  const onCellEditingStopped = useCallback(() => {
    options?.onCellEditingStopped?.();
    isInteractingWithSelectRef.current = false;
  }, [options]);

  return {
    onCellMouseOver,
    onCellMouseDown,
    onCellMouseOut,
    onCellEditingStopped,
  };
}

/** 호환 별칭 */
export const useAgSelectAutoEdit = useAgSelectHoverEdit;

/**
 * 툴팁 셀 고정 배치 옵션
 */
export interface FixTooltipToCellOptions {
  /** 툴팁이 표시될 기준 위치 ('bottom' | 'top', 기본값: 'bottom') */
  placement?: 'top' | 'bottom';
  /** 셀과의 간격 (px 단위, 기본값: 4) */
  offset?: number;
}

/**
 * [공통 유틸] AG Grid 툴팁의 위치를 마우스 커서가 아닌 대상 셀(.ag-cell) 위치에 고정시키는 postProcessPopup 핸들러
 *
 * - 마우스 좌표 대신 대상 셀의 위치(BoundingClientRect)를 기준으로 툴팁을 고정합니다.
 * - 하단 공간이 부족하면 자동으로 상단으로 플립(flip)되어 툴팁이 잘리지 않습니다.
 *
 * @example
 * <AgGridReact
 *   postProcessPopup={fixTooltipToCellPosition}
 *   // ...
 * />
 */
export function fixTooltipToCellPosition(params: PostProcessPopupParams): void {
  fixTooltipToCellWithOptions(params, { placement: 'bottom', offset: 4 });
}

/**
 * placement('top' | 'bottom') 및 offset을 커스텀 지정할 수 있는 postProcessPopup 생성 팩토리 함수
 *
 * @example
 * <AgGridReact
 *   postProcessPopup={createCellTooltipPositionHandler({ placement: 'top', offset: 6 })}
 *   // ...
 * />
 */
export function createCellTooltipPositionHandler(options: FixTooltipToCellOptions = {}) {
  return (params: PostProcessPopupParams) => {
    fixTooltipToCellWithOptions(params, options);
  };
}

function fixTooltipToCellWithOptions(params: PostProcessPopupParams, options: FixTooltipToCellOptions = {}): void {
  if (params.type !== 'tooltip') return;

  const cellEl =
    params.eventSource instanceof HTMLElement ? (params.eventSource.closest('.ag-cell') as HTMLElement | null) : null;

  if (!cellEl || !params.ePopup) return;

  const { placement = 'bottom', offset = 4 } = options;

  const cellRect = cellEl.getBoundingClientRect();
  const parentEl = (params.ePopup.offsetParent as HTMLElement | null) ?? document.body;
  const parentRect = parentEl.getBoundingClientRect();

  const relativeLeft = cellRect.left - parentRect.left;
  const popupHeight = params.ePopup.offsetHeight || 30;

  let relativeTop: number;

  if (placement === 'top') {
    relativeTop = cellRect.top - parentRect.top - popupHeight - offset;
  } else {
    // bottom 배치: 화면 하단 여유 공간이 부족하면 상단으로 자동 플립
    const spaceBelow = window.innerHeight - cellRect.bottom;
    if (spaceBelow < popupHeight + offset && cellRect.top > popupHeight + offset) {
      relativeTop = cellRect.top - parentRect.top - popupHeight - offset;
    } else {
      relativeTop = cellRect.bottom - parentRect.top + offset;
    }
  }

  // 화면 우측 넘침 방지
  const popupWidth = params.ePopup.offsetWidth || 150;
  const maxLeft = parentRect.width - popupWidth - 10;
  const clampedLeft = Math.max(10, Math.min(relativeLeft, maxLeft));

  params.ePopup.style.left = `${clampedLeft}px`;
  params.ePopup.style.top = `${relativeTop}px`;
}

// 클라이언트 환경에서 모듈 로드 시 자동 초기화
if (typeof window !== 'undefined') {
  initRichSelectPopupAlignObserver();
  initAgGridOverlayStateObserver();
}
