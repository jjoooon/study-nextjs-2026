/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as React from 'react';
import { cn } from '@/shared/lib/shadcn/utils';
import dialogSizesData from '@/shared/popups/dialogSizes.json';
import {
  registerDialog,
  unregisterDialog,
  getOpenCount,
  getTopOpenDialogId,
  getDialogLayerIndex,
  subscribeOverlay,
} from '@/shared/utils/popup/dialogOverlayRegistry';
import { changeTitle, resizeWindow } from '@/shared/utils/screenUtils';
import { Grid, Typo } from '@atoms';
import { CloseIcon, FullscreenIcon, FullscreenExitIcon, SplitScreenIcon, SplitScreenExitIcon } from '@icons';
import { Button } from '@uiux/Button';
import { DialogPortalContainerContext, useDialogPortalContainer } from './DialogContainerContext';

type DialogSizeValue = number | string;

type DialogSizePreset = 'xs' | 'sm' | 'md' | 'ml' | 'lg' | 'xl' | '2xl' | 'full' | 'screen';

type DialogSizeConfig = {
  width?: DialogSizeValue;
  height?: DialogSizeValue;
  minWidth?: DialogSizeValue;
  minHeight?: DialogSizeValue;
  maxWidth?: DialogSizeValue;
  maxHeight?: DialogSizeValue;
};

/** 다이얼로그 가로/세로 크기 타입 */
type DialogSize = DialogSizePreset | DialogSizeConfig;

const DEFAULT_DIALOG_CONTENT_Z_INDEX = 100;
const DIALOG_Z_INDEX_STEP = 1;
const DIALOG_VIEWPORT_GAP = '2.4rem';
const DIALOG_DEFAULT_MAX_HEIGHT = `calc(100vh - ${DIALOG_VIEWPORT_GAP})`;
const DIALOG_FULL_WIDTH = `calc(100vw - 2rem)`;
const DIALOG_FULL_HEIGHT = `calc(100vh - 2rem)`;
const DIALOG_SCREEN_WIDTH = '100vw';
const DIALOG_SCREEN_HEIGHT = '100vh';
const DIALOG_PRESET_WIDTH: Record<Exclude<DialogSizePreset, 'full' | 'screen'>, string> = {
  xs: '32rem',
  sm: '48rem',
  md: '56rem',
  ml: '62rem',
  lg: '76rem',
  xl: '96rem',
  '2xl': '118rem',
};

const DIALOG_PRESET_HEIGHT: Partial<Record<DialogSizePreset, string>> = {
  xs: '40rem',
  sm: '50rem',
  md: '56rem',
  ml: '60rem',
  lg: '65rem',
  xl: '75rem',
  '2xl': '80rem',
};

const toCssSize = (value?: DialogSizeValue): string | undefined => {
  if (typeof value === 'number') return `${value}px`;
  if (typeof value === 'string' && value.trim().toLowerCase() === 'auto') return 'auto';
  return value;
};

const isDialogSizeConfig = (size?: DialogSize): size is DialogSizeConfig => {
  return typeof size === 'object' && size !== null;
};

const getRootFontSize = (): number => {
  if (typeof window === 'undefined') return 10;
  try {
    const rootFontSize = parseFloat(window.getComputedStyle(document.documentElement).fontSize);
    return isNaN(rootFontSize) || rootFontSize <= 0 ? 10 : rootFontSize;
  } catch {
    return 10;
  }
};

const parseCssSizeToPx = (value?: DialogSizeValue): number | undefined => {
  if (typeof value === 'number') return value;
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed.toLowerCase() === 'auto') return undefined;
  if (trimmed.toLowerCase() === 'screen' || trimmed === DIALOG_SCREEN_HEIGHT || trimmed === DIALOG_SCREEN_WIDTH) {
    if (typeof window !== 'undefined') return window.innerHeight;
  }
  if (trimmed.toLowerCase() === 'full' || trimmed === DIALOG_FULL_HEIGHT || trimmed === DIALOG_FULL_WIDTH) {
    if (typeof window !== 'undefined') return window.innerHeight - 24;
  }
  if (trimmed.endsWith('rem')) {
    const num = parseFloat(trimmed);
    return isNaN(num) ? undefined : num * getRootFontSize();
  }
  if (trimmed.endsWith('px')) {
    const num = parseFloat(trimmed);
    return isNaN(num) ? undefined : num;
  }
  return undefined;
};

const parseWidthFromClassName = (className?: string): number | undefined => {
  if (!className) return undefined;
  const match = className.match(/\b(?:w|max-w)-\[(.*?)\]/);
  if (match && match[1]) {
    return parseCssSizeToPx(match[1]);
  }
  return undefined;
};

const parseHeightFromClassName = (className?: string): number | undefined => {
  if (!className) return undefined;
  const match = className.match(/\b(?:h|max-h|min-h)-\[(.*?)\]/);
  if (match && match[1]) {
    return parseCssSizeToPx(match[1]);
  }
  return undefined;
};

const parseWidthStrFromClassName = (className?: string): string | undefined => {
  if (!className) return undefined;
  const match = className.match(/\b(?:w|max-w)-\[(.*?)\]/);
  if (match && match[1]) {
    return match[1];
  }
  return undefined;
};

const getTargetWidthPx = (size?: DialogSize, className?: string): number | undefined => {
  if (size === 'full' || size === 'screen') return undefined;
  if (typeof size === 'string' && size in DIALOG_PRESET_WIDTH) {
    return parseCssSizeToPx(DIALOG_PRESET_WIDTH[size as Exclude<DialogSizePreset, 'full' | 'screen'>]);
  }
  if (isDialogSizeConfig(size)) {
    return parseCssSizeToPx(size.width) ?? parseCssSizeToPx(size.maxWidth);
  }
  const classWidth = parseWidthFromClassName(className);
  if (classWidth !== undefined) {
    return classWidth;
  }
  // size 및 className 미지정 시 기본 2xl (118rem = 1180px) 사용
  return parseCssSizeToPx(DIALOG_PRESET_WIDTH['2xl']);
};

const getTargetHeightPx = (size?: DialogSize, className?: string): number | undefined => {
  if (size === 'full' || size === 'screen') return undefined;
  if (typeof size === 'string' && size in DIALOG_PRESET_HEIGHT) {
    return parseCssSizeToPx(DIALOG_PRESET_HEIGHT[size as DialogSizePreset]);
  }
  if (isDialogSizeConfig(size)) {
    return parseCssSizeToPx(size.height) ?? parseCssSizeToPx(size.maxHeight);
  }
  const classHeight = parseHeightFromClassName(className);
  if (classHeight !== undefined) {
    return classHeight;
  }
  return undefined;
};

const resolveSizeValue = (value?: DialogSizeValue, presetMap?: Record<string, string>): string | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number') return `${value}px`;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.toLowerCase() === 'auto') {
      return 'auto';
    }
    if (trimmed.toLowerCase() === 'screen') {
      return presetMap === DIALOG_PRESET_HEIGHT
        ? DIALOG_SCREEN_HEIGHT
        : presetMap === DIALOG_PRESET_WIDTH
          ? DIALOG_SCREEN_WIDTH
          : 'screen';
    }
    if (trimmed.toLowerCase() === 'full') {
      return presetMap === DIALOG_PRESET_HEIGHT
        ? DIALOG_FULL_HEIGHT
        : presetMap === DIALOG_PRESET_WIDTH
          ? DIALOG_FULL_WIDTH
          : 'full';
    }
    if (presetMap && trimmed in presetMap) {
      return presetMap[trimmed];
    }
    if (trimmed.endsWith('rem') || trimmed.endsWith('px') || trimmed.endsWith('%') || trimmed.startsWith('calc')) {
      return trimmed;
    }
    const num = Number(trimmed);
    if (!isNaN(num)) return `${num}px`;
    return trimmed;
  }
  return undefined;
};

const getInitialSectionWidth = (
  size?: DialogSize,
  className?: string,
  predefinedWidth?: string,
  overrideWidth?: DialogSizeValue
): string => {
  const explicitWidth = overrideWidth ?? (isDialogSizeConfig(size) ? size.width : undefined);
  if (explicitWidth !== undefined) {
    const cssW = toCssSize(explicitWidth);
    return `calc(${cssW} - 4.8rem)`;
  }
  if (predefinedWidth) {
    return `calc(${predefinedWidth} - 4.8rem)`;
  }
  if (size === 'screen') {
    return 'calc(100vw - 4.8rem)';
  }
  if (size === 'full') {
    return 'calc(100vw - 6.8rem)';
  }
  if (typeof size === 'string' && size in DIALOG_PRESET_WIDTH) {
    const presetW = DIALOG_PRESET_WIDTH[size as Exclude<DialogSizePreset, 'full' | 'screen'>];
    return `calc(${presetW} - 4.8rem)`;
  }
  const classW = parseWidthStrFromClassName(className);
  if (classW) {
    return `calc(${classW} - 4.8rem)`;
  }
  return `calc(${DIALOG_PRESET_WIDTH['2xl']} - 4.8rem)`;
};

const resolveDialogSize = (
  size?: DialogSize,
  viewportWidth?: number | null,
  className?: string,
  predefinedSize?: { width?: DialogSizeValue; height?: DialogSizeValue },
  overrideHeight?: DialogSizeValue,
  overrideWidth?: DialogSizeValue
) => {
  if (size === 'screen') {
    return {
      width: DIALOG_SCREEN_WIDTH,
      height: DIALOG_SCREEN_HEIGHT,
      maxHeight: DIALOG_SCREEN_HEIGHT,
      maxWidth: DIALOG_SCREEN_WIDTH,
      isFullSize: true,
      isFullWidth: true,
      isScreenSize: true,
    };
  }

  if (size === 'full') {
    return {
      width: DIALOG_FULL_WIDTH,
      height: DIALOG_FULL_HEIGHT,
      maxHeight: DIALOG_FULL_HEIGHT,
      maxWidth: DIALOG_FULL_WIDTH,
      isFullSize: true,
      isFullWidth: true,
      isScreenSize: false,
    };
  }

  // 외부 prop(width/height 또는 size 객체 내의 width/height)이 있는 경우 최우선 적용, 없을 경우 predefinedSize(dialogSizes.json) 적용
  const explicitWidth = overrideWidth ?? (isDialogSizeConfig(size) ? size.width : undefined);
  const explicitHeight = overrideHeight ?? (isDialogSizeConfig(size) ? size.height : undefined);

  const predefinedWidthCss = resolveSizeValue(predefinedSize?.width, DIALOG_PRESET_WIDTH);
  const predefinedHeightCss = resolveSizeValue(predefinedSize?.height, DIALOG_PRESET_HEIGHT);

  const effectiveWidthCss = explicitWidth !== undefined ? toCssSize(explicitWidth) : predefinedWidthCss;
  const effectiveHeightCss = explicitHeight !== undefined ? toCssSize(explicitHeight) : predefinedHeightCss;

  const effectiveWidth = explicitWidth !== undefined ? explicitWidth : predefinedSize?.width;
  const effectiveHeight = explicitHeight !== undefined ? explicitHeight : predefinedSize?.height;

  const isHeightScreen =
    effectiveHeight === 'screen' || effectiveHeightCss === 'screen' || effectiveHeightCss === DIALOG_SCREEN_HEIGHT;
  const isWidthScreen =
    effectiveWidth === 'screen' || effectiveWidthCss === 'screen' || effectiveWidthCss === DIALOG_SCREEN_WIDTH;
  const isHeightFull =
    effectiveHeight === 'full' || effectiveHeightCss === 'full' || effectiveHeightCss === DIALOG_FULL_HEIGHT;
  const isWidthFull =
    effectiveWidth === 'full' || effectiveWidthCss === 'full' || effectiveWidthCss === DIALOG_FULL_WIDTH;

  if (isWidthScreen && isHeightScreen) {
    return {
      width: DIALOG_SCREEN_WIDTH,
      height: DIALOG_SCREEN_HEIGHT,
      maxWidth: DIALOG_SCREEN_WIDTH,
      maxHeight: DIALOG_SCREEN_HEIGHT,
      isFullSize: true,
      isFullWidth: true,
      isScreenSize: true,
    };
  }

  const targetWidth =
    effectiveWidthCss !== undefined ? parseCssSizeToPx(effectiveWidthCss) : getTargetWidthPx(size, className);

  // 모달 목표 가로 크기가 브라우저 뷰포트 크기 - 20px 이상이면 가로만 풀사이즈(width: DIALOG_FULL_WIDTH)로 반환 (세로는 제외)
  if (!isWidthScreen && viewportWidth && targetWidth !== undefined && targetWidth >= viewportWidth - 20) {
    return {
      width: DIALOG_FULL_WIDTH,
      height: isHeightScreen ? DIALOG_SCREEN_HEIGHT : isHeightFull ? DIALOG_FULL_HEIGHT : effectiveHeightCss,
      maxWidth: DIALOG_FULL_WIDTH,
      maxHeight: isHeightScreen
        ? DIALOG_SCREEN_HEIGHT
        : isHeightFull
          ? DIALOG_FULL_HEIGHT
          : ((isDialogSizeConfig(size) ? toCssSize(size.maxHeight) : undefined) ?? DIALOG_DEFAULT_MAX_HEIGHT),
      isFullSize: isHeightFull || isHeightScreen,
      isFullWidth: true,
      isScreenSize: false,
    };
  }

  if (effectiveWidthCss !== undefined || effectiveHeightCss !== undefined) {
    const isConfig = isDialogSizeConfig(size);
    const hasConfigHeight = explicitHeight !== undefined || (isConfig && size.height !== undefined);
    const defaultMaxH = isHeightScreen
      ? DIALOG_SCREEN_HEIGHT
      : isHeightFull
        ? DIALOG_FULL_HEIGHT
        : hasConfigHeight && (!isConfig || size.maxHeight === undefined)
          ? undefined
          : DIALOG_DEFAULT_MAX_HEIGHT;

    return {
      width: isWidthScreen
        ? DIALOG_SCREEN_WIDTH
        : isWidthFull
          ? DIALOG_FULL_WIDTH
          : (effectiveWidthCss ??
            (typeof size === 'string' && size in DIALOG_PRESET_WIDTH
              ? DIALOG_PRESET_WIDTH[size as Exclude<DialogSizePreset, 'full' | 'screen'>]
              : isDialogSizeConfig(size)
                ? toCssSize(size.width)
                : undefined)),
      height: isHeightScreen
        ? DIALOG_SCREEN_HEIGHT
        : isHeightFull
          ? DIALOG_FULL_HEIGHT
          : (effectiveHeightCss ??
            (typeof size === 'string' && size in DIALOG_PRESET_HEIGHT
              ? DIALOG_PRESET_HEIGHT[size as DialogSizePreset]
              : isDialogSizeConfig(size)
                ? toCssSize(size.height)
                : undefined)),
      minWidth: isDialogSizeConfig(size) ? toCssSize(size.minWidth) : undefined,
      minHeight: isDialogSizeConfig(size) ? toCssSize(size.minHeight) : undefined,
      maxWidth: isWidthScreen
        ? DIALOG_SCREEN_WIDTH
        : isWidthFull
          ? DIALOG_FULL_WIDTH
          : ((isDialogSizeConfig(size) ? toCssSize(size.maxWidth) : undefined) ?? DIALOG_FULL_WIDTH),
      maxHeight: defaultMaxH,
      isFullSize: (isHeightFull || isHeightScreen) && (isWidthFull || isWidthScreen),
      isFullWidth: isWidthFull || isWidthScreen,
      isScreenSize: false,
    };
  }

  if (
    size === 'xs' ||
    size === 'sm' ||
    size === 'md' ||
    size === 'ml' ||
    size === 'lg' ||
    size === 'xl' ||
    size === '2xl'
  ) {
    return {
      width: DIALOG_PRESET_WIDTH[size],
      maxWidth: DIALOG_FULL_WIDTH,
      maxHeight: DIALOG_DEFAULT_MAX_HEIGHT,
      isFullSize: false,
      isFullWidth: false,
      isScreenSize: false,
    };
  }

  if (isDialogSizeConfig(size)) {
    const hasHeight = size.height !== undefined;
    return {
      width: toCssSize(size.width),
      height: toCssSize(size.height),
      minWidth: toCssSize(size.minWidth),
      minHeight: toCssSize(size.minHeight),
      maxWidth: toCssSize(size.maxWidth) ?? DIALOG_FULL_WIDTH,
      maxHeight: toCssSize(size.maxHeight) ?? (hasHeight ? undefined : DIALOG_DEFAULT_MAX_HEIGHT),
      isFullSize: false,
      isScreenSize: false,
    };
  }

  return {
    maxWidth: DIALOG_FULL_WIDTH,
    maxHeight: DIALOG_DEFAULT_MAX_HEIGHT,
    isFullSize: false,
    isScreenSize: false,
  };
};

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

type DialogDim = 'dark' | 'transparent' | 'none';

type DialogPredefinedSizeItem = {
  id: string;
  title?: string;
  width?: DialogSizeValue;
  height?: DialogSizeValue;
  isIframe?: boolean;
  dim?: DialogDim;
};

const dialogSizesList: DialogPredefinedSizeItem[] = dialogSizesData as DialogPredefinedSizeItem[];

/**
 * dialogSizes.json에서 ID(대소문자 무관)에 매칭되는 크기, 제목 및 딤 설정 정보를 반환합니다.
 */
export const getDialogPredefinedSize = (
  id?: string
):
  | {
      id?: string;
      title?: string;
      width?: DialogSizeValue;
      height?: DialogSizeValue;
      isIframe?: boolean;
      dim?: DialogDim;
    }
  | undefined => {
  if (!id) return undefined;
  const cleanId = id.trim().toLowerCase();
  const found = dialogSizesList.find((item) => item.id?.trim().toLowerCase() === cleanId);
  if (found) {
    return {
      id: found.id,
      title: found.title,
      width: found.width,
      height: found.height,
      isIframe: found.isIframe,
      dim: found.dim,
    };
  }
  return undefined;
};

/**
 * 현재 브라우저 URL 또는 Storybook 쿼리로부터 팝업 ID를 자동 추출합니다.
 */
export const getCurrentPopupIdFromUrl = (): string | undefined => {
  if (typeof window === 'undefined') return undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    const storyId = params.get('id') || params.get('story') || params.get('popupId');
    if (storyId) {
      // 1) '--' 뒤의 스토리 명칭 제거 (예: app-popup-ltpz998--default -> app-popup-ltpz998)
      const baseStoryId = storyId.split('--')[0];
      // 2) 앞의 접두사 제거 (app-popup-, app-page-, popup-, page- 등)
      const cleanId = baseStoryId.replace(/^(?:app-)?(?:popup|page)-/i, '');
      if (cleanId) {
        return cleanId;
      }
    }
    // 3) pathname 에서 추출 (/popup/system/ltpz999, /popups/ltpz998 등)
    const pathSegments = window.location.pathname.split('/').filter(Boolean);
    if (pathSegments.length > 0) {
      const lastSegment = pathSegments[pathSegments.length - 1];
      return lastSegment.replace(/^(?:app-)?(?:popup|page)-/i, '');
    }
  } catch {
    return undefined;
  }
  return undefined;
};

/**
 * 컴포넌트 내부 DOM 요소(타이틀 등)에서 팝업 ID 텍스트(예: LTPZ998, LTPA060)를 추출합니다.
 */
export const getPopupIdFromElement = (element?: HTMLElement | null): string | undefined => {
  if (!element) return undefined;
  try {
    const text = element.textContent || '';
    const match = text.match(/\b(LTP[A-Z0-9_-]+|LTR[A-Z0-9_-]+)\b/i);
    if (match && match[1]) {
      return match[1];
    }
  } catch {
    return undefined;
  }
  return undefined;
};

/**
 * React children 노드 트리에서 팝업 ID 텍스트(예: LTPZ998, LTPA060)를 동기적으로 추출합니다.
 */
export const getPopupIdFromReactNode = (node: React.ReactNode): string | undefined => {
  if (!node) return undefined;
  if (typeof node === 'string' || typeof node === 'number') {
    const match = String(node).match(/\b(LTP[A-Z0-9_-]+|LTR[A-Z0-9_-]+)\b/i);
    return match?.[1];
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = getPopupIdFromReactNode(item);
      if (found) return found;
    }
    return undefined;
  }
  if (React.isValidElement(node)) {
    const props = node.props as { scrid?: string; popupId?: string; children?: React.ReactNode } | undefined;
    if (props?.scrid) return props.scrid;
    if (props?.popupId) return props.popupId;
    if (props?.children) {
      return getPopupIdFromReactNode(props.children);
    }
  }
  return undefined;
};

/**
 * dialogSizes.json의 isIframe 설정 또는 URL 기반으로 현재 창의 iframe 모드 여부를 검사합니다.
 * - 단, 부모 iframe ID가 'storybook-preview-iframe'인 경우 Storybook 환경이므로 false를 반환합니다.
 */
export const isExternalOrCustomIframe = (popupId?: string): boolean => {
  if (typeof window === 'undefined') return false;

  // 1. Storybook UI 내부 프리뷰(storybook-preview-iframe)인 경우 최우선으로 false 반환
  try {
    const isInsideStorybookPreview =
      window.name === 'storybook-preview-iframe' ||
      (typeof window.frameElement !== 'undefined' && window.frameElement?.id === 'storybook-preview-iframe') ||
      (typeof window.parent !== 'undefined' &&
        window.parent !== window.self &&
        Boolean(window.parent?.document?.getElementById('storybook-preview-iframe')));

    if (isInsideStorybookPreview) {
      return false;
    }
  } catch {
    // Cross-origin 접근 제한 발생 시 (진짜 외부 iframe 환경이므로 isIframe 판별 진행)
  }

  const currentId = popupId || getCurrentPopupIdFromUrl();
  const cleanId = currentId?.trim().toUpperCase();

  // LTPZ120 / LTPA120(AI 챗봇) 등은 iframe 상태 판별에서 제외(항상 false)
  if (cleanId === 'LTPZ120' || cleanId === 'LTPA120') {
    return false;
  }

  // 2. dialogSizes.json에서 현재 팝업의 isIframe 설정값 조회
  const predefined = getDialogPredefinedSize(currentId);
  if (predefined?.isIframe !== undefined) {
    return predefined.isIframe;
  }

  // 3. 사전 정의되지 않은 경우 기본값 false 반환 (dialogSizes.json 또는 Prop으로 명시된 경우만 iframe 모드 적용)
  return false;
};

/**
 * 2차 상위 프레임(부모 iframe의 부모 iframe, 즉 `window.parent.parent`)의 주소/도메인에
 * 'hwsfa'가 포함되어 있는지 판별합니다. (현재 창 및 직계 부모는 검사 대상에서 제외)
 */
export const checkIsHwsfa = (): boolean => {
  if (typeof window === 'undefined') return false;

  const parentWindow = window.parent;
  // 직계 부모가 없거나, 부모의 부모(조부모 프레임)가 존재하지 않으면 false
  if (!parentWindow || parentWindow === window) {
    return false;
  }

  const grandParentWindow = parentWindow.parent;
  if (!grandParentWindow || grandParentWindow === parentWindow) {
    return false;
  }

  // 1. ancestorOrigins[1]: Cross-Origin 환경에서도 2단계 위(부모의 부모)의 origin을 안전하게 조회 (Chrome/Edge/Safari 지원)
  //    (index 0 = 직계 부모, index 1 = 부모의 부모)
  const ancestorOrigins = window.location.ancestorOrigins;
  if (ancestorOrigins && ancestorOrigins.length >= 2 && /hwsfa/i.test(ancestorOrigins[1])) {
    return true;
  }

  // 2. 나와 직계 부모가 Same-Origin인 경우, 직계 부모의 document.referrer(부모의 부모 주소) 검사
  //    (부모의 부모가 Cross-Origin이어도 안전하게 읽을 수 있음)
  try {
    const parentReferrer = parentWindow.document.referrer;
    if (parentReferrer && /hwsfa/i.test(parentReferrer)) {
      return true;
    }
  } catch {
    // 직계 부모가 Cross-Origin인 경우 무시
  }

  // 3. 부모의 부모까지 Same-Origin인 경우, 전체 URL 직접 검사
  try {
    if (/hwsfa/i.test(grandParentWindow.location.href)) {
      return true;
    }
  } catch {
    // 부모의 부모가 Cross-Origin인 경우 무시
  }

  return false;
};

type DialogContextValue = {
  depth: number;
  dialogId: string | null;
  title?: string;
  scrid?: string;
  isMinimized: boolean;
  setMinimized: React.Dispatch<React.SetStateAction<boolean>>;
  isFullscreen: boolean;
  setIsFullscreen: (val: React.SetStateAction<boolean> | boolean) => void;
  isSplit: boolean;
  setIsSplit: (val: React.SetStateAction<boolean> | boolean) => void;
  showFullscreenButton?: boolean;
  showSplitButton?: boolean;
  showMinimizeButton?: boolean;
  modal: boolean;
  setModalOverride?: (override: boolean | null) => void;
  open: boolean;
  isIframe?: boolean;
  autoFocus?: boolean;
  allowOverflowDrag?: boolean;
  closeOnEscape?: boolean;
};

const DialogDepthContext = React.createContext<DialogContextValue>({
  depth: 0,
  dialogId: null,
  title: undefined,
  scrid: undefined,
  isMinimized: false,
  setMinimized: () => {},
  isFullscreen: false,
  setIsFullscreen: () => {},
  isSplit: false,
  setIsSplit: () => {},
  showFullscreenButton: undefined,
  showSplitButton: undefined,
  showMinimizeButton: undefined,
  modal: true,
  open: false,
  isIframe: false,
  autoFocus: false,
  allowOverflowDrag: false,
  closeOnEscape: true,
});

type DialogSizeContextValue = {
  size?: DialogSize;
  initialSectionWidth?: string;
  isFullSize?: boolean;
  isAutoFullSize?: boolean;
  isAutoFullWidth?: boolean;
};

const DialogSizeContext = React.createContext<DialogSizeContextValue>({
  size: undefined,
  initialSectionWidth: undefined,
  isFullSize: false,
  isAutoFullSize: false,
  isAutoFullWidth: false,
});

interface DialogProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root> {
  /**
   * 다이얼로그의 열림 상태 (Controlled)
   */
  open?: boolean;
  /**
   * 다이얼로그의 기본 초기 열림 상태 (Uncontrolled)
   */
  defaultOpen?: boolean;
  /**
   * 다이얼로그 열림 상태가 바뀔 때 호출되는 콜백 함수
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * 모달 형태로 작동할지 여부 (배경 클릭 차단 등)
   * @default true
   */
  modal?: boolean;
  /**
   * 다이얼로그의 접힘 상태 (Controlled)
   */
  minimized?: boolean;
  /**
   * 다이얼로그의 기본 초기 접힘 상태 (Uncontrolled)
   */
  defaultMinimized?: boolean;
  /**
   * 다이얼로그 접힘 상태가 바뀔 때 호출되는 콜백 함수
   */
  onMinimizeChange?: (minimized: boolean) => void;
  /**
   * 다이얼로그의 전체화면 상태 (Controlled)
   */
  fullscreen?: boolean;
  /**
   * 다이얼로그의 기본 초기 전체화면 상태 (Uncontrolled)
   */
  defaultFullscreen?: boolean;
  /**
   * 다이얼로그 전체화면 상태가 바뀔 때 호출되는 콜백 함수
   */
  onFullscreenChange?: (fullscreen: boolean) => void;
  /**
   * 전체화면 버튼 노출 여부
   */
  showFullscreenButton?: boolean;
  /**
   * 다이얼로그의 화면분할(우측 35%) 상태 (Controlled)
   */
  split?: boolean;
  /**
   * 다이얼로그의 기본 초기 화면분할 상태 (Uncontrolled)
   */
  defaultSplit?: boolean;
  /**
   * 다이얼로그 화면분할 상태가 바뀔 때 호출되는 콜백 함수
   */
  onSplitChange?: (split: boolean) => void;
  /**
   * 화면분할 버튼 노출 여부
   */
  showSplitButton?: boolean;
  /**
   * 최소화 버튼 노출 여부
   */
  showMinimizeButton?: boolean;
  /**
   * iframe 환경 여부 강제 지정 (boolean)
   * - true/false 값이 전달되면 dialogSizes.json 설정 및 URL 감지보다 이 값이 최우선 적용됩니다.
   * - 지정하지 않거나 undefined인 경우 dialogSizes.json 의 isIframe 설정 및 URL 기반으로 판단합니다.
   */
  iframe?: boolean;
  isIframe?: boolean;
  /**
   * 다이얼로그가 열릴 때 내부 첫 번째 포커스 가능 요소로 자동 포커스를 이동할지 여부
   * @default false
   */
  autoFocus?: boolean;
  /**
   * 드래그 이동 시 화면 밖(뷰포트 외부)으로 이동 허용 여부
   * - true: 화면 경계를 벗어나 화면 밖으로 자유롭게 드래그 가능 (최소 60px은 화면에 남아 다시 잡을 수 있도록 안전 마진 유지)
   * - false: 뷰포트 화면 안에서만 이동 가능 (기본값)
   * @default false
   */
  allowOverflowDrag?: boolean;
  /**
   * ESC 키 입력으로 다이얼로그를 닫을 수 있는지 여부
   * - true: ESC 키를 누르면 다이얼로그가 닫힘
   * - false: ESC 키로 닫히지 않음
   * @default true
   */
  closeOnEscape?: boolean;
}

/**
 * 다이얼로그 루트 컴포넌트 (Dialog)
 * - 팝업/모달의 라이프사이클과 중첩(Depth) 깊이에 따른 레이어 포커스를 관리합니다.
 */
function Dialog({
  open: openProp,
  defaultOpen,
  onOpenChange,
  minimized: minimizedProp,
  defaultMinimized,
  onMinimizeChange,
  fullscreen: fullscreenProp,
  defaultFullscreen,
  onFullscreenChange,
  showFullscreenButton,
  split: splitProp,
  defaultSplit,
  onSplitChange,
  showSplitButton,
  showMinimizeButton,
  modal = true,
  iframe: iframeProp,
  isIframe: isIframeProp,
  autoFocus = false,
  allowOverflowDrag = true,
  closeOnEscape = true,
  ...props
}: DialogProps) {
  const parentDialogContext = React.useContext(DialogDepthContext);
  const newDepth = parentDialogContext.depth + 1;
  const dialogId = React.useId();
  const [modalOverride, setModalOverride] = React.useState<boolean | null>(null);

  // controlled / uncontrolled minimized 상태 추적
  const [minimizedState, setMinimizedState] = React.useState(defaultMinimized ?? false);
  const isMinimizedControlled = minimizedProp !== undefined;
  const isMinimized = isMinimizedControlled ? minimizedProp : minimizedState;

  // controlled / uncontrolled fullscreen 상태 추적
  const [fullscreenState, setFullscreenState] = React.useState(defaultFullscreen ?? false);
  const isFullscreenControlled = fullscreenProp !== undefined;
  const isFullscreen = isFullscreenControlled ? fullscreenProp : fullscreenState;

  // controlled / uncontrolled split 상태 추적
  const [splitState, setSplitState] = React.useState(defaultSplit ?? false);
  const isSplitControlled = splitProp !== undefined;
  const isSplit = isSplitControlled ? splitProp : splitState;

  const handleMinimizeChange = React.useCallback(
    (val: React.SetStateAction<boolean>) => {
      const nextVal = typeof val === 'function' ? (val as (prev: boolean) => boolean)(isMinimized) : val;
      if (!isMinimizedControlled) setMinimizedState(nextVal);
      if (nextVal && isSplit) {
        if (!isSplitControlled) setSplitState(false);
        onSplitChange?.(false);
      }
      if (nextVal && isFullscreen) {
        if (!isFullscreenControlled) setFullscreenState(false);
        onFullscreenChange?.(false);
      }
      onMinimizeChange?.(nextVal);
    },
    [
      isMinimizedControlled,
      onMinimizeChange,
      isMinimized,
      isSplit,
      isSplitControlled,
      onSplitChange,
      isFullscreen,
      isFullscreenControlled,
      onFullscreenChange,
    ]
  );

  const handleFullscreenChange = React.useCallback(
    (val: React.SetStateAction<boolean> | boolean) => {
      const nextVal = typeof val === 'function' ? (val as (prev: boolean) => boolean)(isFullscreen) : val;
      if (!isFullscreenControlled) setFullscreenState(nextVal);
      if (nextVal && isSplit) {
        if (!isSplitControlled) setSplitState(false);
        onSplitChange?.(false);
      }
      if (nextVal && isMinimized) {
        if (!isMinimizedControlled) setMinimizedState(false);
        onMinimizeChange?.(false);
      }
      onFullscreenChange?.(nextVal);
    },
    [
      isFullscreenControlled,
      onFullscreenChange,
      isFullscreen,
      isSplit,
      isSplitControlled,
      onSplitChange,
      isMinimized,
      isMinimizedControlled,
      onMinimizeChange,
    ]
  );

  const handleSplitChange = React.useCallback(
    (val: React.SetStateAction<boolean> | boolean) => {
      const nextVal = typeof val === 'function' ? (val as (prev: boolean) => boolean)(isSplit) : val;
      if (!isSplitControlled) setSplitState(nextVal);
      if (nextVal && isFullscreen) {
        if (!isFullscreenControlled) setFullscreenState(false);
        onFullscreenChange?.(false);
      }
      onSplitChange?.(nextVal);
    },
    [isSplitControlled, onSplitChange, isSplit, isFullscreen, isFullscreenControlled, onFullscreenChange]
  );

  // controlled / uncontrolled open 상태 모두 추적
  const [openState, setOpenState] = React.useState(defaultOpen ?? false);
  const isControlled = openProp !== undefined;
  const isOpen = isControlled ? openProp : openState;

  const [prevOpen, setPrevOpen] = React.useState(isOpen);

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (!isOpen) {
      if (!isMinimizedControlled) {
        setMinimizedState(defaultMinimized ?? false);
      }
      if (!isSplitControlled) {
        setSplitState(false);
      }
      if (!isFullscreenControlled) {
        setFullscreenState(false);
      }
      onSplitChange?.(false);
      onFullscreenChange?.(false);
    }
  }

  const handleOpenChange = React.useCallback(
    (val: boolean) => {
      if (!isControlled) setOpenState(val);
      onOpenChange?.(val);
    },
    [isControlled, onOpenChange]
  );

  // open 상태일 때만 _openDialogs 에 등록 및 최소화 상태 반영
  React.useEffect(() => {
    if (!isOpen) return;
    registerDialog(dialogId, newDepth, isMinimized);
    return () => unregisterDialog(dialogId);
  }, [isOpen, dialogId, newDepth, isMinimized]);

  const effectiveModal = isMinimized || isSplit || modalOverride === false ? false : (modalOverride ?? modal);

  const explicitIframe = iframeProp ?? isIframeProp;
  const isIframeEnv = React.useMemo(() => {
    if (explicitIframe !== undefined) return explicitIframe;
    return isExternalOrCustomIframe();
  }, [explicitIframe]);

  return (
    <DialogDepthContext.Provider
      value={{
        depth: newDepth,
        dialogId,
        isMinimized,
        setMinimized: handleMinimizeChange,
        isFullscreen,
        setIsFullscreen: handleFullscreenChange,
        isSplit,
        setIsSplit: handleSplitChange,
        showFullscreenButton,
        showSplitButton,
        showMinimizeButton,
        modal,
        setModalOverride,
        open: isOpen,
        isIframe: isIframeEnv,
        autoFocus,
        allowOverflowDrag,
        closeOnEscape,
      }}
    >
      <DialogPrimitive.Root
        data-slot="dialog"
        open={isOpen}
        defaultOpen={defaultOpen}
        onOpenChange={handleOpenChange}
        modal={effectiveModal}
        {...props}
      />
    </DialogDepthContext.Provider>
  );
}

/**
 * 다이얼로그 트리거 컴포넌트 (DialogTrigger)
 * - 클릭 시 다이얼로그를 오픈하는 버튼 역할을 담당합니다.
 */
function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

/**
 * 다이얼로그 닫기 컴포넌트 (DialogClose)
 * - 클릭 시 다이얼로그를 닫습니다.
 */
function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

type DialogMinimizeProps = Omit<React.ComponentProps<typeof DialogPrimitive.Close>, 'color'>;

/**
 * 다이얼로그 접기 컴포넌트 (DialogMinimize)
 * - 클릭 시 다이얼로그를 접습니다.
 */
function DialogMinimize({ className, ...props }: DialogMinimizeProps) {
  const { isMinimized, setMinimized } = React.useContext(DialogDepthContext);
  return (
    <Button
      variant={'none'}
      color="transparent"
      onClick={() => setMinimized(!isMinimized)}
      title={isMinimized ? '원래 크기로 복원' : '최소화'}
      aria-label={isMinimized ? '원래 크기로 복원' : '최소화'}
      className={cn(
        'flex items-center justify-center w-[2.4rem] h-[2.4rem] p-0 hover:bg-black/5 rounded-xs transition-colors',
        className
      )}
      {...props}
    >
      {isMinimized ? (
        <span className="w-[1rem] h-[1rem] border border-[var(--color-gray-70)] border-[0.15rem] rounded-[0.2rem]"></span>
      ) : (
        <span className="w-[1.3rem] h-[0.2rem] bg-[var(--color-gray-70)] rounded-[0.2rem]"></span>
      )}
    </Button>
  );
}

type DialogFullscreenProps = Omit<React.ComponentProps<typeof Button>, 'children'> & {
  isFullscreen?: boolean;
};

/**
 * 다이얼로그 전체화면 토글 컴포넌트 (DialogFullscreen)
 */
function DialogFullscreen({ className, isFullscreen: isFullscreenProp, onClick, ...props }: DialogFullscreenProps) {
  const { isFullscreen: contextIsFullscreen, setIsFullscreen } = React.useContext(DialogDepthContext);
  const isFullscreen = isFullscreenProp ?? contextIsFullscreen;

  return (
    <Button
      variant={'none'}
      color="transparent"
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          setIsFullscreen(!isFullscreen);
        }
      }}
      title={isFullscreen ? '원래 크기로 복원' : '전체화면'}
      aria-label={isFullscreen ? '원래 크기로 복원' : '전체화면'}
      className={cn(
        'flex items-center justify-center w-[2.4rem] h-[2.4rem] p-0 hover:bg-black/5 rounded-xs transition-colors',
        className
      )}
      {...props}
    >
      {isFullscreen ? (
        <FullscreenExitIcon size={14} color="currentColor" />
      ) : (
        <FullscreenIcon size={14} color="currentColor" />
      )}
    </Button>
  );
}

type DialogSplitProps = Omit<React.ComponentProps<typeof Button>, 'children'> & {
  isSplit?: boolean;
};

/**
 * 다이얼로그 화면분할(우측 35%) 토글 컴포넌트 (DialogSplit)
 */
function DialogSplit({ className, isSplit: isSplitProp, onClick, ...props }: DialogSplitProps) {
  const { isSplit: contextIsSplit, setIsSplit } = React.useContext(DialogDepthContext);
  const isSplit = isSplitProp ?? contextIsSplit;

  return (
    <Button
      variant={'none'}
      color="transparent"
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          setIsSplit(!isSplit);
        }
      }}
      title={isSplit ? '화면분할 해제' : '오른쪽 35% 화면분할'}
      aria-label={isSplit ? '화면분할 해제' : '오른쪽 35% 화면분할'}
      className={cn(
        'flex items-center justify-center w-[2.4rem] h-[2.4rem] p-0 hover:bg-black/5 rounded-xs transition-colors',
        className
      )}
      {...props}
    >
      {isSplit ? (
        <SplitScreenExitIcon size={14} color="currentColor" />
      ) : (
        <SplitScreenIcon size={14} color="currentColor" />
      )}
    </Button>
  );
}

interface DialogOverlayProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay> {
  /**
   * 오픈/클로즈 트랜지션 애니메이션 비활성화 여부
   * @default false
   */
  disableMotion?: boolean;
  /**
   * 오버레이 배경의 딤 타입 (어두운 배경 / 투명 배경)
   * @default 'dark'
   */
  dim?: 'dark' | 'transparent';
}

/**
 * 다이얼로그 백드롭 오버레이 (DialogOverlay)
 * - 다이얼로그 배경을 차단하는 어두운 막 레이어입니다.
 */
function DialogOverlay({ className, style, disableMotion = false, dim = 'dark', ...props }: DialogOverlayProps) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      style={style}
      className={cn(
        'cp-dialog-overlay fixed inset-0 pointer-events-none',
        dim === 'dark' ? 'bg-black/10' : 'bg-transparent',
        disableMotion
          ? 'transition-none'
          : 'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
        className
      )}
      {...props}
    />
  );
}

interface DialogContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /**
   * 다이얼로그 타이틀 (지정 시 dialogSizes.json의 title 보다 우선 적용됩니다)
   */
  title?: string;
  /**
   * 화면 ID / 팝업 ID (지정 시 URL 및 dialogSizes.json 보다 우선 적용됩니다)
   */
  scrid?: string;
  /**
   * 우측 상단에 기본 닫기(X) 버튼을 노출할지 여부
   * @default true
   */
  showCloseButton?: boolean;
  minimizeButtonClassName?: string;
  /**
   * 닫기(X) 버튼에 적용할 추가적인 CSS 클래스명
   */
  closeButtonClassName?: string;
  /**
   * 전체화면 버튼에 적용할 추가적인 CSS 클래스명
   */
  fullscreenButtonClassName?: string;
  /**
   * 화면분할 버튼에 적용할 추가적인 CSS 클래스명
   */
  splitButtonClassName?: string;
  /**
   * 컨트롤 버튼 전체 컨테이너에 적용할 추가적인 CSS 클래스명
   */
  buttonGroupClassName?: string;
  /**
   * 우측 상단에 전체화면 버튼을 노출할지 여부
   */
  showFullscreenButton?: boolean;
  /**
   * 우측 상단에 화면분할 버튼을 노출할지 여부
   */
  showSplitButton?: boolean;
  /**
   * 우측 상단에 최소화 버튼을 노출할지 여부
   */
  showMinimizeButton?: boolean;
  /**
   * 다이얼로그 전체화면 상태 (Controlled)
   */
  fullscreen?: boolean;
  /**
   * 다이얼로그 전체화면 기본 초기 상태 (Uncontrolled)
   */
  defaultFullscreen?: boolean;
  /**
   * 다이얼로그 전체화면 상태 변경 알림 콜백
   */
  onFullscreenChange?: (fullscreen: boolean) => void;
  /**
   * 다이얼로그 화면분할(우측 35%) 상태 (Controlled)
   */
  split?: boolean;
  /**
   * 다이얼로그 화면분할 기본 초기 상태 (Uncontrolled)
   */
  defaultSplit?: boolean;
  /**
   * 다이얼로그 화면분할 상태 변경 알림 콜백
   */
  onSplitChange?: (split: boolean) => void;
  /**
   * 백드롭 오버레이를 렌더링할지 여부.
   * 값을 전달하지 않으면 여러 팝업이 겹쳐 열렸을 때 최상위 팝업에만 오버레이를 자동으로 띄워 가독성을 높입니다.
   */
  showOverlay?: boolean;
  overlayClassName?: string;
  /**
   * 다이얼로그 모션/트랜지션 애니메이션 비활성화 여부
   * @default false
   */
  disableMotion?: boolean;
  /**
   * 마우스 드래그를 통해 다이얼로그 너비/높이를 조절(Resize)할 수 있는지 여부 (신규 전용 옵션)
   * - 기존 페이지들의 일괄 resizable={true} 설정을 방지하고, 이 옵션이 명시적으로 true인 다이얼로그(또는 LTPA120)만 크기 조절이 활성화됩니다.
   * @default false
   */
  allowResize?: boolean;
  /**
   * allowResize의 별칭 (Alias)
   * @default true
   */
  enableResize?: boolean;
  /**
   * 마우스 드래그를 통해 다이얼로그 너비/높이를 조절(Resize)할 수 있는지 여부 (레거시 옵션)
   * @default false
   */
  resizable?: boolean;
  /**
   * 다이얼로그의 z-index 우선순위 수동 지정.
   * 값을 지정하지 않을 경우, 열린 다이얼로그의 레이어 순서에 맞춰 51, 53, 55 순으로 자동 부여됩니다.
   */
  zIndex?: number;
  /**
   * 다이얼로그 크기 규격 설정 (너비/높이 사이즈)
   * - 프리셋: 'xs' | 'sm' | 'md' | 'ml' | 'lg' | 'xl' | '2xl' | 'full' | 'screen'
   * - 커스텀: `{ width, height, minWidth, minHeight, maxWidth, maxHeight }`
   */
  size?: DialogSize;
  /**
   * 다이얼로그 가로 너비 직접 지정 (지정 시 dialogSizes.json의 width 보다 우선 적용됩니다)
   */
  width?: DialogSizeValue;
  /**
   * 다이얼로그 세로 높이 직접 지정 (지정 시 dialogSizes.json의 height 보다 우선 적용됩니다)
   */
  height?: DialogSizeValue;
  /**
   * 다이얼로그의 초기 출력 기준 오프셋 좌표 (x, y)
   */
  defaultPosition?: {
    x: number;
    y: number;
  };
  minimized?: boolean;
  /**
   * 백드롭 딤(Dim) 오버레이 모드 설정
   * - 지정 시 dialogSizes.json의 dim 설정보다 우선 적용됩니다.
   * - 미지정 시 현재 화면 ID에 해당하는 dialogSizes.json의 dim 설정을 사용하며, 없으면 'dark'가 기본 적용됩니다.
   * - 'dark': 어두운 반투명 백드롭 오버레이 표시 (기본값)
   * - 'transparent': 클릭 차단용 투명 오버레이 표시
   * - 'none': 백드롭 오버레이를 전혀 렌더링하지 않음
   * @default 'dark'
   */
  dim?: DialogDim;
  /**
   * iframe 환경일 때 부모 창에 전달할 커스텀 높이 값 (px 또는 rem/string)
   */
  iframeHeight?: number | string;
  /**
   * 팝업 고유 ID (생략 시 URL/DOM에서 자동 감지하여 dialogSizes.json의 사전 정의 크기를 가져옵니다)
   */
  popupId?: string;
  /**
   * 팝업 화면 정렬 위치
   * - 'center': 중앙 정렬 (기본값)
   * - 'left': 화면 좌측 정렬 (2.4rem 여백)
   * - 'right': 화면 우측 정렬 (2.4rem 여백)
   * - 'bottom-right': 화면 우측 하단 정렬 (기본: 우측 1.4rem, 하단 7.5rem)
   * - 'bottom-left': 화면 좌측 하단 정렬
   * - 'top-right': 화면 우측 상단 정렬
   * - 'top-left': 화면 좌측 상단 정렬
   * @default 'center'
   */
  align?: 'center' | 'left' | 'right' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  /**
   * align 적용 시 커스텀 오프셋 설정 (예: { bottom: '7.5rem', right: '1.4rem' })
   */
  alignOffset?: {
    top?: number | string;
    bottom?: number | string;
    left?: number | string;
    right?: number | string;
  };
  /**
   * fixed 화면 중앙 정렬 대신 relative 포지셔닝과 기본 위치값(top:0, left:0, transform:none)을 사용하여
   * 부모 영역 안의 레이아웃 흐름 속에 바로 배치할지 여부
   * @default false
   */
  isRelative?: boolean;
  /**
   * iframe 환경 여부 강제 지정 (boolean)
   * - true/false 값이 전달되면 dialogSizes.json 설정 및 URL 감지보다 이 값이 최우선 적용됩니다.
   * - 지정하지 않거나 undefined인 경우 dialogSizes.json 의 isIframe 설정 및 URL 기반으로 판단합니다.
   */
  iframe?: boolean;
  isIframe?: boolean;
  /**
   * 다이얼로그가 열릴 때 내부 첫 번째 포커스 가능 요소로 자동 포커스를 이동할지 여부
   * @default false
   */
  autoFocus?: boolean;
  /**
   * 드래그 이동 시 화면 밖(뷰포트 외부)으로 이동 허용 여부
   * - true: 화면 경계를 벗어나 화면 밖으로 자유롭게 드래그 가능 (최소 60px은 화면에 남아 다시 잡을 수 있도록 안전 마진 유지)
   * - false: 뷰포트 화면 안에서만 이동 가능 (기본값)
   * @default false
   */
  allowOverflowDrag?: boolean;
  /**
   * ESC 키 입력으로 다이얼로그를 닫을 수 있는지 여부
   * - true: ESC 키를 누르면 다이얼로그가 닫힘
   * - false: ESC 키로 닫히지 않음
   * @default true
   */
  closeOnEscape?: boolean;
}

/**
 * 다이얼로그 콘텐츠 본체 (DialogContent)
 * - 실제 다이얼로그 팝업 창 영역입니다. 드래그 이동 및 크기 조절(Resizable) 기능을 내장하고 있습니다.
 */
function DialogContent({
  title: titleProp,
  scrid: scridProp,
  className,
  children,
  showCloseButton = true,
  closeButtonClassName,
  minimizeButtonClassName,
  fullscreenButtonClassName,
  splitButtonClassName,
  buttonGroupClassName,
  showFullscreenButton: showFullscreenButtonProp,
  showSplitButton: showSplitButtonProp,
  showMinimizeButton: showMinimizeButtonProp,
  fullscreen: fullscreenProp,
  defaultFullscreen,
  onFullscreenChange: onFullscreenChangeProp,
  split: splitProp,
  defaultSplit,
  onSplitChange: onSplitChangeProp,
  disableMotion = false,
  showOverlay,
  overlayClassName,
  allowResize = true,
  enableResize,
  resizable: _resizable = false,
  zIndex,
  size,
  width: widthProp,
  height: heightProp,
  defaultPosition,
  align = 'center',
  alignOffset,
  onPointerDownOutside,
  onInteractOutside,
  onEscapeKeyDown,
  minimized,
  dim: dimProp,
  iframeHeight,
  popupId,
  isRelative = false,
  iframe: iframeProp,
  isIframe: isIframeProp,
  autoFocus: autoFocusProp,
  allowOverflowDrag: allowOverflowDragProp,
  closeOnEscape: closeOnEscapeProp,
  onOpenAutoFocus,
  ...props
}: DialogContentProps) {
  const parentDialogContext = React.useContext(DialogDepthContext);
  const {
    dialogId,
    isMinimized,
    setMinimized,
    isFullscreen: contextIsFullscreen,
    setIsFullscreen: contextSetIsFullscreen,
    isSplit: contextIsSplit,
    setIsSplit: contextSetIsSplit,
    showFullscreenButton: contextShowFullscreenButton,
    showSplitButton: contextShowSplitButton,
    showMinimizeButton: contextShowMinimizeButton,
    open,
    setModalOverride,
    isIframe: contextIsIframe,
    allowOverflowDrag: contextAllowOverflowDrag,
  } = React.useContext(DialogDepthContext);

  const resolvedAllowOverflowDrag = allowOverflowDragProp ?? contextAllowOverflowDrag ?? false;

  const explicitIframe = iframeProp ?? isIframeProp ?? contextIsIframe;

  // fullscreen 상태 처리
  const [localFullscreenState, setLocalFullscreenState] = React.useState(defaultFullscreen ?? false);
  const isFullscreenControlled = fullscreenProp !== undefined;
  const isFullscreen = isFullscreenControlled ? fullscreenProp : contextIsFullscreen || localFullscreenState;
  const setIsFullscreen = React.useCallback(
    (val: React.SetStateAction<boolean> | boolean) => {
      const nextVal = typeof val === 'function' ? (val as (prev: boolean) => boolean)(isFullscreen) : val;
      if (!isFullscreenControlled) setLocalFullscreenState(nextVal);
      if (nextVal && isMinimized) {
        setMinimized?.(false);
      }
      contextSetIsFullscreen(nextVal);
      onFullscreenChangeProp?.(nextVal);
    },
    [isFullscreenControlled, contextSetIsFullscreen, onFullscreenChangeProp, isFullscreen, isMinimized, setMinimized]
  );

  const handleLocalMinimize = React.useCallback(
    (val: React.SetStateAction<boolean>) => {
      const nextVal = typeof val === 'function' ? (val as (prev: boolean) => boolean)(isMinimized) : val;
      if (nextVal && isFullscreen) {
        setIsFullscreen(false);
      }
      setMinimized?.(nextVal);
    },
    [isMinimized, isFullscreen, setIsFullscreen, setMinimized]
  );

  // split 상태 처리
  const [localSplitState, setLocalSplitState] = React.useState(defaultSplit ?? false);
  const isSplitControlled = splitProp !== undefined;
  const isSplit = isSplitControlled ? splitProp : contextIsSplit || localSplitState;
  const setIsSplit = React.useCallback(
    (val: React.SetStateAction<boolean> | boolean) => {
      const nextVal = typeof val === 'function' ? (val as (prev: boolean) => boolean)(isSplit) : val;
      if (!isSplitControlled) setLocalSplitState(nextVal);
      contextSetIsSplit(nextVal);
      onSplitChangeProp?.(nextVal);
    },
    [isSplitControlled, contextSetIsSplit, onSplitChangeProp, isSplit]
  );

  const resolvedShowFullscreenButton =
    showFullscreenButtonProp ?? contextShowFullscreenButton ?? (fullscreenProp ? true : false);

  const resolvedShowSplitButton = showSplitButtonProp ?? contextShowSplitButton ?? (splitProp ? true : false);

  // 화면분할(isSplit) 활성화 시 BODY에 padding-right: 35% 적용 및 원복 처리
  useIsomorphicLayoutEffect(() => {
    if (!isSplit || typeof document === 'undefined') return;

    const originalPaddingRight = document.body.style.paddingRight;
    document.body.style.paddingRight = '35%';
    document.body.classList.add('dialog-split-active');

    return () => {
      document.body.style.paddingRight = originalPaddingRight;
      document.body.classList.remove('dialog-split-active');
    };
  }, [isSplit]);

  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const [containerNode, setContainerNode] = React.useState<HTMLDivElement | null>(null);
  const handleContentRef = React.useCallback((node: HTMLDivElement | null) => {
    contentRef.current = node;
    setContainerNode((prev) => (prev === node ? prev : node));
  }, []);

  // 화면 ID 기반 dialogSizes.json의 dim 설정 조회 (외부 dim prop이 명시되면 최우선 적용, 없으면 json 설정 -> 기본값 'dark')
  const resolvedScreenIdForDim =
    scridProp ||
    popupId ||
    getPopupIdFromReactNode(children) ||
    getPopupIdFromElement(containerNode) ||
    getCurrentPopupIdFromUrl();
  const resolvedDim: DialogDim = dimProp ?? getDialogPredefinedSize(resolvedScreenIdForDim)?.dim ?? 'dark';

  // resolvedDim === 'none' 일 때는 Radix 비모달(modal=false) 전환 및 바닥 클릭 가능 처리
  useIsomorphicLayoutEffect(() => {
    if (resolvedDim === 'none') {
      setModalOverride?.(false);
      if (typeof document !== 'undefined') {
        const originalPointerEvents = document.body.style.pointerEvents;
        document.body.style.pointerEvents = 'auto';
        return () => {
          setModalOverride?.(null);
          document.body.style.pointerEvents = originalPointerEvents;
        };
      }
      return () => {
        setModalOverride?.(null);
      };
    } else {
      setModalOverride?.(null);
    }
  }, [resolvedDim, setModalOverride]);

  // iframe 환경 검사: iframe prop이 전달된 경우 최우선 적용, 없으면 dialogSizes.json 의 isIframe 설정 기반으로 판별
  const [isIframeState, setIsIframeState] = React.useState(() => {
    if (explicitIframe !== undefined) return explicitIframe;
    if (typeof window === 'undefined') return false;
    const initialId = scridProp || popupId || getCurrentPopupIdFromUrl() || getPopupIdFromReactNode(children);
    return isExternalOrCustomIframe(initialId);
  });

  const [isHwsfaState, setIsHwsfaState] = React.useState(() => {
    return checkIsHwsfa();
  });

  useIsomorphicLayoutEffect(() => {
    const currentId =
      scridProp ||
      popupId ||
      getCurrentPopupIdFromUrl() ||
      getPopupIdFromReactNode(children) ||
      getPopupIdFromElement(contentRef.current);
    const inIframe = explicitIframe !== undefined ? explicitIframe : isExternalOrCustomIframe(currentId);
    // isIframe이 false(일반 모달 형태)이면서 부모/호출 도메인이 hwsfa인 경우
    const inHwsfa = !inIframe && checkIsHwsfa();

    setIsIframeState(inIframe);
    setIsHwsfaState(inHwsfa);

    if (inIframe && typeof document !== 'undefined') {
      document.body.classList.add('is-iframe');
    } else if (typeof document !== 'undefined') {
      document.body.classList.remove('is-iframe');
    }

    if (inHwsfa && typeof document !== 'undefined') {
      document.body.classList.add('is-hwsfa');
    } else if (typeof document !== 'undefined') {
      document.body.classList.remove('is-hwsfa');
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.body.classList.remove('is-iframe');
        document.body.classList.remove('is-hwsfa');
      }
    };
  }, [scridProp, popupId, explicitIframe, children]);

  // iframe 환경일 때 부모 창으로 다이얼로그의 지정된 크기 및 화면 정보 전송 (dialogSizes.json 기반 단일화)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const timer = setTimeout(() => {
      // dialogSizes.json 에서 현재 팝업의 사전 정의 정보 조회
      const currentId = scridProp ?? popupId ?? getCurrentPopupIdFromUrl() ?? getPopupIdFromElement(contentRef.current);
      const predefined = getDialogPredefinedSize(currentId);

      // explicitIframe이 명시되었으면 최우선 적용, 없으면 predefined?.isIframe, 둘 다 없으면 isIframeState 사용
      const inIframe =
        explicitIframe !== undefined
          ? explicitIframe
          : predefined?.isIframe !== undefined
            ? predefined.isIframe
            : isIframeState;
      if (!inIframe) return;

      // 가로 너비 결정
      const predefinedWidthCss = resolveSizeValue(predefined?.width, DIALOG_PRESET_WIDTH);
      const targetWidthPx =
        widthProp !== undefined
          ? parseCssSizeToPx(toCssSize(widthProp))
          : isDialogSizeConfig(size) && size.width !== undefined
            ? parseCssSizeToPx(toCssSize(size.width))
            : predefinedWidthCss !== undefined
              ? parseCssSizeToPx(predefinedWidthCss)
              : getTargetWidthPx(size, className);

      if (!targetWidthPx) return;

      // 세로 높이 결정
      const rawHeight =
        heightProp ?? iframeHeight ?? (isDialogSizeConfig(size) ? size.height : undefined) ?? predefined?.height;
      const isHeightFull = rawHeight === 'full' || rawHeight === 'screen';
      const parsedIframeHeight =
        typeof rawHeight === 'number'
          ? rawHeight
          : isHeightFull
            ? typeof window !== 'undefined'
              ? window.innerHeight
              : 900
            : rawHeight !== undefined
              ? parseCssSizeToPx(resolveSizeValue(rawHeight, DIALOG_PRESET_HEIGHT))
              : undefined;

      const contentHeight = parsedIframeHeight ?? getTargetHeightPx(size, className) ?? 650;
      const finalIframeHeight = contentHeight - 30;

      const popupTitle = titleProp ?? predefined?.title ?? '';

      try {
        if (popupTitle) {
          const titId = `${popupTitle} (${currentId})`;
          changeTitle(titId);
        }
        resizeWindow({ width: Math.round(targetWidthPx) + 2, height: Math.round(finalIframeHeight) });
      } catch {
        // cross-origin 무시
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [
    isIframeState,
    explicitIframe,
    size,
    className,
    widthProp,
    heightProp,
    iframeHeight,
    popupId,
    titleProp,
    scridProp,
  ]);

  const resolvedShowCloseButton = showCloseButton;
  const currentCleanId = (popupId || getCurrentPopupIdFromUrl())?.trim().toUpperCase();
  const resolvedResizable =
    allowResize ?? enableResize ?? (currentCleanId === 'LTPA120' || currentCleanId === 'LTPZ120');
  const resolvedShowMinimizeButton =
    showMinimizeButtonProp ?? contextShowMinimizeButton ?? (minimized !== undefined ? true : false);

  // 오버레이 상태 구독만 (등록은 Dialog 에서 처리)
  const [topOpenDialogId, setTopOpenDialogId] = React.useState(getTopOpenDialogId);
  const [openCount, setOpenCount] = React.useState(getOpenCount);
  const [dialogLayerIndex, setDialogLayerIndex] = React.useState(() => getDialogLayerIndex(dialogId));

  React.useEffect(
    () =>
      subscribeOverlay(() => {
        setTopOpenDialogId(getTopOpenDialogId());
        setOpenCount(getOpenCount());
        setDialogLayerIndex(getDialogLayerIndex(dialogId));
      }),
    [dialogId]
  );

  // 레이어 기반 z-index: 열린 순서대로 100, 101, 102 ...
  const autoContentZIndex = DEFAULT_DIALOG_CONTENT_Z_INDEX + (Math.max(dialogLayerIndex, 1) - 1) * DIALOG_Z_INDEX_STEP;

  // 각 다이얼로그는 자신의 레이어 순서만으로 z-index를 결정
  const parallelZIndex = zIndex !== undefined ? zIndex : autoContentZIndex;

  const overlayZIndex = parallelZIndex - 1;

  // 단일 팝업 → 항상 암막 표시 / 복수 팝업 → 최상위 다이얼로그만 암막 표시 (현재 팝업이 최소화되었거나 iframe 환경인 경우에는 암막 숨김)
  const resolvedShowOverlay =
    !isRelative &&
    !isMinimized &&
    !isSplit &&
    !isIframeState &&
    (showOverlay ?? (openCount <= 1 || (dialogId !== null && dialogId === topOpenDialogId)));
  const disableOverlayMotion = openCount > 1;

  const [viewportWidth, setViewportWidth] = React.useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth;
    }
    return null;
  });

  const [isContentOverflowing, setIsContentOverflowing] = React.useState(false);

  useIsomorphicLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const checkOverflow = () => {
      setViewportWidth(window.innerWidth);
      if (contentRef.current) {
        const rectWidth = contentRef.current.getBoundingClientRect().width;
        const scrollWidth = contentRef.current.scrollWidth;
        if (rectWidth >= window.innerWidth - 20 || scrollWidth >= window.innerWidth - 20) {
          setIsContentOverflowing(true);
        } else {
          setIsContentOverflowing(false);
        }
      }
    };
    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, []);

  // dialogSizes.json 에서 현재 팝업의 사전 정의 크기 조회 (단, iframe 모드가 false인 내부 팝업일 때는 json의 사전 정의 크기를 적용하지 않고 일반 팝업과 동일하게 동작)
  const currentPopupId = popupId || getCurrentPopupIdFromUrl();
  const rawPredefinedSize = getDialogPredefinedSize(currentPopupId);
  const predefinedSize = isIframeState ? rawPredefinedSize : undefined;
  const predefinedWidthCss = resolveSizeValue(predefinedSize?.width, DIALOG_PRESET_WIDTH);

  const effectiveHeight = heightProp ?? iframeHeight;

  const resolvedSize = React.useMemo(
    () => resolveDialogSize(size, viewportWidth, className, predefinedSize, effectiveHeight, widthProp),
    [size, viewportWidth, className, predefinedSize, effectiveHeight, widthProp]
  );
  const isScreenSize = size === 'screen' || Boolean(resolvedSize.isScreenSize);
  const isFullSize = size === 'full' || isScreenSize || resolvedSize.isFullSize;
  const isFullWidth = isFullSize || resolvedSize.isFullWidth || isContentOverflowing;
  const isAutoFullWidth = isFullWidth && size !== 'full' && size !== 'screen';
  const initialSectionWidth = React.useMemo(
    () => getInitialSectionWidth(size, className, predefinedWidthCss, widthProp),
    [size, className, predefinedWidthCss, widthProp]
  );
  const [position, setPosition] = React.useState(defaultPosition ?? { x: 0, y: 0 });
  const [isInitialized, setIsInitialized] = React.useState(false);
  const [resizedSize, setResizedSize] = React.useState({ width: 0, height: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const [isResizing, setIsResizing] = React.useState<string | null>(null);
  const [dragStart, setDragStart] = React.useState({ x: 0, y: 0 });
  // 1. 상태 변수에 초기값을 저장할 변수 추가 (isResizing과 함께 관리)
  const [initialCapture, setInitialCapture] = React.useState<{
    width: number;
    height: number;
    x: number;
    y: number;
    mouseX: number;
    mouseY: number;
  } | null>(null);
  const prevMinimizedRef = React.useRef(isMinimized);
  const prevPositionBeforeMinimizeRef = React.useRef<{ x: number; y: number } | null>(null);
  const prevIsInitializedBeforeMinimizeRef = React.useRef<boolean>(false);
  const dragStartScrollRef = React.useRef({ x: 0, y: 0 });

  // 최소화/확대 상태 변화에 따른 위치 제어 (useIsomorphicLayoutEffect 사용하여 껌벅임 방지)
  useIsomorphicLayoutEffect(() => {
    if (prevMinimizedRef.current !== isMinimized) {
      prevMinimizedRef.current = isMinimized;

      if (isMinimized) {
        // 1) 최소화 시: 현재의 위치와 좌표 모드(isInitialized)를 기억
        prevPositionBeforeMinimizeRef.current = position;
        prevIsInitializedBeforeMinimizeRef.current = isInitialized;

        if (contentRef.current) {
          const rect = contentRef.current.getBoundingClientRect();
          const minimizedWidth = rect.width;
          const minimizedHeight = rect.height;

          if (isInitialized) {
            const x = (window.innerWidth - minimizedWidth) / 2;
            const y = window.innerHeight - minimizedHeight - 8;
            setPosition({ x, y });
          } else {
            const x = 0;
            const y = window.innerHeight / 2 - minimizedHeight - 8;
            setPosition({ x, y });
          }
        }
      } else {
        // 2) 확대(복원) 시: 최소화 직전에 백업해 두었던 위치와 모드로 복원
        const restoredPos = prevPositionBeforeMinimizeRef.current ?? defaultPosition ?? { x: 0, y: 0 };
        const restoredIsInitialized = prevIsInitializedBeforeMinimizeRef.current;

        setIsInitialized(restoredIsInitialized);
        setPosition(restoredPos);
      }
    }
  }, [isMinimized, defaultPosition, isInitialized, position]);

  const [prevOpen, setPrevOpen] = React.useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    setPosition(defaultPosition ?? { x: 0, y: 0 });
    setIsInitialized(false);
    setResizedSize({ width: 0, height: 0 });
    setIsDragging(false);
    setIsResizing(null);
    setInitialCapture(null);
    prevPositionBeforeMinimizeRef.current = null;
    prevIsInitializedBeforeMinimizeRef.current = false;
  }

  const [prevDefaultPosition, setPrevDefaultPosition] = React.useState<typeof defaultPosition>(defaultPosition);

  // defaultPosition 변경 시 최신 상태로 동기화 (렌더 단계에서 동기화, x/y 좌표값 비교로 무한루프 방지)
  if (defaultPosition?.x !== prevDefaultPosition?.x || defaultPosition?.y !== prevDefaultPosition?.y) {
    setPrevDefaultPosition(defaultPosition);
    if (defaultPosition) {
      setPosition(defaultPosition);
      setIsInitialized(false);
    }
  }

  const contentStyle = React.useMemo<React.CSSProperties>(() => {
    if (isIframeState) {
      return {
        ...(props.style ?? {}),
        position: 'absolute',
        top: '0px',
        left: '0px',
        width: '100%',
        height: '100%',
        maxWidth: '100%',
        maxHeight: '100%',
        transform: 'none',
        transition: 'none',
        borderRadius: '0px',
        zIndex: parallelZIndex,
      };
    }

    if (isSplit) {
      return {
        ...(props.style ?? {}),
        position: 'absolute',
        top: '0px',
        right: '0px',
        left: 'auto',
        bottom: '0px',
        width: '35%',
        height: '100vh',
        maxWidth: '35%',
        maxHeight: '100vh',
        transform: 'none',
        borderRadius: '0px',
        zIndex: parallelZIndex,
      };
    }

    if (isFullscreen) {
      return {
        ...(props.style ?? {}),
        position: 'absolute',
        top: '0px',
        left: '0px',
        width: '100vw',
        height: '100vh',
        maxWidth: '100vw',
        maxHeight: '100vh',
        transform: 'none',
        borderRadius: '0px',
        zIndex: parallelZIndex,
        cursor: 'default',
        userSelect: 'auto',
      };
    }

    if (isScreenSize && !isRelative) {
      return {
        ...(props.style ?? {}),
        position: 'fixed',
        top: '0px',
        left: '0px',
        right: '0px',
        bottom: '0px',
        width: '100%',
        height: '100%',
        maxWidth: '100%',
        maxHeight: '100%',
        transform: 'none',
        zIndex: parallelZIndex,
        cursor: 'default',
        userSelect: 'auto',
      };
    }

    if (isRelative) {
      return {
        ...(props.style ?? {}),
        position: 'relative',
        top: '0px',
        left: '0px',
        transform: 'none',
        width: isScreenSize
          ? DIALOG_SCREEN_WIDTH
          : isFullWidth
            ? DIALOG_FULL_WIDTH
            : resizedSize.width > 0
              ? `${resizedSize.width}px`
              : (resolvedSize.width ?? '100%'),
        height: isScreenSize
          ? DIALOG_SCREEN_HEIGHT
          : isFullSize
            ? DIALOG_FULL_HEIGHT
            : resizedSize.height > 0
              ? `${resizedSize.height}px`
              : resolvedSize.height,
        minWidth: resolvedSize.minWidth,
        minHeight: resolvedSize.minHeight,
        maxWidth: 'none',
        maxHeight: isScreenSize ? DIALOG_SCREEN_HEIGHT : isFullSize ? DIALOG_FULL_HEIGHT : resolvedSize.maxHeight,
        zIndex: parallelZIndex,
      };
    }

    let initialLeft = '50%';
    let initialTop = '50%';
    let transformValue = `translate(-50%, -50%)`;

    if (align === 'left') {
      const leftOffset = alignOffset?.left !== undefined ? toCssSize(alignOffset.left)! : '2.4rem';
      initialLeft = leftOffset;
      transformValue = `translate(0, -50%)`;
    } else if (align === 'right') {
      const rightOffset = alignOffset?.right !== undefined ? toCssSize(alignOffset.right)! : '2.4rem';
      initialLeft = `calc(100% - ${rightOffset})`;
      transformValue = `translate(-100%, -50%)`;
    } else if (align === 'bottom-right') {
      const rightOffset = alignOffset?.right !== undefined ? toCssSize(alignOffset.right)! : '1.4rem';
      const bottomOffset = alignOffset?.bottom !== undefined ? toCssSize(alignOffset.bottom)! : '7.5rem';
      initialLeft = `calc(100% - ${rightOffset})`;
      initialTop = `calc(100% - ${bottomOffset})`;
      transformValue = `translate(-100%, -100%)`;
    } else if (align === 'bottom-left') {
      const leftOffset = alignOffset?.left !== undefined ? toCssSize(alignOffset.left)! : '2.4rem';
      const bottomOffset = alignOffset?.bottom !== undefined ? toCssSize(alignOffset.bottom)! : '7.5rem';
      initialLeft = leftOffset;
      initialTop = `calc(100% - ${bottomOffset})`;
      transformValue = `translate(0, -100%)`;
    } else if (align === 'top-right') {
      const rightOffset = alignOffset?.right !== undefined ? toCssSize(alignOffset.right)! : '2.4rem';
      const topOffset = alignOffset?.top !== undefined ? toCssSize(alignOffset.top)! : '2.4rem';
      initialLeft = `calc(100% - ${rightOffset})`;
      initialTop = topOffset;
      transformValue = `translate(-100%, 0)`;
    } else if (align === 'top-left') {
      const leftOffset = alignOffset?.left !== undefined ? toCssSize(alignOffset.left)! : '2.4rem';
      const topOffset = alignOffset?.top !== undefined ? toCssSize(alignOffset.top)! : '2.4rem';
      initialLeft = leftOffset;
      initialTop = topOffset;
      transformValue = `translate(0, 0)`;
    }

    if (isInitialized) {
      initialLeft = '0px';
      transformValue = `translate(${position.x}px, ${position.y}px)`;
    } else if (isMinimized) {
      initialLeft = '50%';
      transformValue = `translate(calc(-50% + ${position.x}px), ${position.y}px)`;
    } else if (defaultPosition) {
      transformValue = `${transformValue} translate(${position.x}px, ${position.y}px)`;
    }

    const effectiveMaxWidth =
      resolvedSize.maxWidth === DIALOG_SCREEN_WIDTH
        ? DIALOG_SCREEN_WIDTH
        : resolvedAllowOverflowDrag
          ? 'none'
          : DIALOG_FULL_WIDTH;

    return {
      ...(props.style ?? {}),
      left: isFullSize ? '50%' : initialLeft,
      top: isFullSize ? '50%' : isInitialized ? '0px' : initialTop,
      transform: isFullSize ? `translate(-50%, -50%)` : transformValue,
      cursor: isDragging ? 'grabbing' : isResizing ? 'auto' : undefined,
      userSelect: isDragging || isResizing ? 'none' : undefined,
      width: isFullWidth
        ? resolvedSize.width === DIALOG_SCREEN_WIDTH
          ? DIALOG_SCREEN_WIDTH
          : DIALOG_FULL_WIDTH
        : resizedSize.width > 0
          ? `${resizedSize.width}px`
          : resolvedSize.width,
      height: isFullSize
        ? resolvedSize.height === DIALOG_SCREEN_HEIGHT
          ? DIALOG_SCREEN_HEIGHT
          : DIALOG_FULL_HEIGHT
        : resizedSize.height > 0
          ? `${resizedSize.height}px`
          : resolvedSize.height,
      minWidth: resolvedSize.minWidth,
      minHeight: resolvedSize.minHeight,
      maxWidth: effectiveMaxWidth,
      maxHeight: isFullSize
        ? resolvedSize.maxHeight === DIALOG_SCREEN_HEIGHT
          ? DIALOG_SCREEN_HEIGHT
          : DIALOG_FULL_HEIGHT
        : resolvedSize.maxHeight,
      zIndex: parallelZIndex,
    };
  }, [
    props.style,
    align,
    alignOffset,
    position.x,
    position.y,
    isDragging,
    isResizing,
    resizedSize,
    resolvedSize,
    parallelZIndex,
    isInitialized,
    isMinimized,
    isFullscreen,
    isSplit,
    defaultPosition,
    isScreenSize,
    isFullSize,
    isFullWidth,
    isRelative,
    isIframeState,
    resolvedAllowOverflowDrag,
  ]);

  const handleMouseDown = React.useCallback(
    (e: React.MouseEvent) => {
      if (isFullSize || isFullscreen || isSplit || isIframeState) return;
      e.stopPropagation();
      const target = e.target as HTMLElement;
      const resizeHandle = target.closest('[data-slot="resize-handle"]');
      const dialogHeader = target.closest('[data-slot="dialog-header"]');
      const dialogClose = target.closest('[data-slot="dialog-close"]');
      const interactiveElement = target.closest('button, a, input, textarea, select, [role="button"]');

      if (dialogClose || interactiveElement) {
        return;
      }

      const shouldAction = resizeHandle || dialogHeader;

      if (!shouldAction) {
        return;
      }

      // 브라우저의 기본 텍스트 선택 및 드래그 중 창 오토스크롤 방지
      e.preventDefault();
      window.getSelection()?.removeAllRanges();

      const scrollX = window.scrollX || document.documentElement.scrollLeft || document.body.scrollLeft || 0;
      const scrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
      dragStartScrollRef.current = { x: scrollX, y: scrollY };

      // 실제 드래그/리사이즈 동작이 개시될 때만 위치를 px 단위로 고정시킵니다.
      let currentPos = position;
      if (!isInitialized && contentRef.current) {
        const rect = contentRef.current.getBoundingClientRect();
        currentPos = { x: rect.left + scrollX, y: rect.top + scrollY };
        setPosition(currentPos);
        setIsInitialized(true);
      }

      if (resizeHandle) {
        const rect = contentRef.current!.getBoundingClientRect();
        setIsResizing(resizeHandle.getAttribute('data-direction'));
        // 리사이즈 시작 시점의 모든 상태를 스냅샷으로 저장
        setInitialCapture({
          width: rect.width,
          height: rect.height,
          x: currentPos.x,
          y: currentPos.y,
          mouseX: e.clientX,
          mouseY: e.clientY,
        });
        return;
      }

      setIsDragging(true);
      setDragStart({
        x: e.clientX + scrollX - currentPos.x,
        y: e.clientY + scrollY - currentPos.y,
      });
    },
    [position, isInitialized, isFullSize, isFullscreen, isSplit, isIframeState]
  );

  // 드래그/리사이즈 중 바닥(문서 전체)과 모달 내 텍스트 선택 차단, 종료 시 원상 복구
  useIsomorphicLayoutEffect(() => {
    if (!isDragging && !isResizing) return;

    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;

    const prevHtmlUserSelect = htmlStyle.userSelect;
    const prevHtmlWebkitUserSelect = htmlStyle.webkitUserSelect;
    const prevBodyUserSelect = bodyStyle.userSelect;
    const prevBodyWebkitUserSelect = bodyStyle.webkitUserSelect;

    window.getSelection()?.removeAllRanges();
    htmlStyle.userSelect = 'none';
    htmlStyle.webkitUserSelect = 'none';
    bodyStyle.userSelect = 'none';
    bodyStyle.webkitUserSelect = 'none';

    const preventSelectStart = (e: Event) => {
      e.preventDefault();
    };

    document.addEventListener('selectstart', preventSelectStart, true);

    return () => {
      document.removeEventListener('selectstart', preventSelectStart, true);
      htmlStyle.userSelect = prevHtmlUserSelect;
      htmlStyle.webkitUserSelect = prevHtmlWebkitUserSelect;
      bodyStyle.userSelect = prevBodyUserSelect;
      bodyStyle.webkitUserSelect = prevBodyWebkitUserSelect;
    };
  }, [isDragging, isResizing]);

  React.useEffect(() => {
    // 드래그 또는 리사이즈 중 가로 스크롤이 자동으로 이동하지 않도록 시작 위치로 고정
    const handleScroll = () => {
      if (isDragging || !!isResizing) {
        const currentScrollX = window.scrollX || document.documentElement.scrollLeft || document.body.scrollLeft || 0;
        if (Math.abs(currentScrollX - dragStartScrollRef.current.x) > 0) {
          window.scrollTo({
            left: dragStartScrollRef.current.x,
            top: window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0,
          });
        }
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      const activeScrollX = dragStartScrollRef.current.x;
      const currentScrollX = window.scrollX || document.documentElement.scrollLeft || document.body.scrollLeft || 0;
      const currentScrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

      // 마우스 이동 시에도 드래그에 의한 가로 스크롤 자동 이동 차단
      if (Math.abs(currentScrollX - activeScrollX) > 0) {
        window.scrollTo({
          left: activeScrollX,
          top: currentScrollY,
        });
      }

      if (isDragging && !isResizing) {
        const mousePageX = e.clientX + activeScrollX;
        const mousePageY = e.clientY + currentScrollY;

        let newX = mousePageX - dragStart.x;
        let newY = mousePageY - dragStart.y;

        if (contentRef.current) {
          const rect = contentRef.current.getBoundingClientRect();

          if (resolvedAllowOverflowDrag) {
            // 화면 밖으로 드래그 허용: 완전히 사라지지 않고 최소 60px은 화면에 걸치도록 경계 설정
            const minVisible = 60;
            const minX = Math.max(-(rect.width - minVisible), activeScrollX - (rect.width - minVisible));
            const maxX = activeScrollX + window.innerWidth - minVisible;
            const minY = 0; // 화면 위쪽(상단)으로 완전히 넘어가서 헤더를 잃어버리는 것은 방지
            const maxY = currentScrollY + window.innerHeight - minVisible;

            newX = Math.min(Math.max(minX, newX), maxX);
            newY = Math.min(Math.max(minY, newY), maxY);
          } else {
            const minX = activeScrollX;
            const maxX = activeScrollX + Math.max(0, window.innerWidth - rect.width);
            const minY = 0;
            const maxY = currentScrollY + Math.max(0, window.innerHeight - rect.height);

            newX = Math.min(Math.max(minX, newX), maxX);
            newY = Math.min(Math.max(minY, newY), maxY);
          }
        }

        setPosition({ x: newX, y: newY });
      }

      if (isResizing && initialCapture) {
        // 시작점으로부터 마우스가 움직인 총 거리
        const deltaX = e.clientX - initialCapture.mouseX;
        const deltaY = e.clientY - initialCapture.mouseY;

        let newWidth = initialCapture.width;
        let newHeight = initialCapture.height;
        let newX = initialCapture.x;
        let newY = initialCapture.y;

        // --- X축 계산 ---
        if (isResizing.includes('e')) {
          // 오른쪽 확장: 좌측(left)이 고정되고 우측으로 너비 확대
          newWidth = Math.max(100, initialCapture.width + deltaX);
          newX = initialCapture.x;
        } else if (isResizing.includes('w')) {
          // 왼쪽 확장: 우측(right)이 고정되고 좌측으로 너비 확대
          newWidth = Math.max(100, initialCapture.width - deltaX);
          const actualWidthChange = newWidth - initialCapture.width;
          newX = initialCapture.x - actualWidthChange;
        }

        // --- Y축 계산 ---
        if (isResizing.includes('s')) {
          // 아래쪽 확장: 위쪽(top)이 고정되고 아래쪽으로 높이 확대
          newHeight = Math.max(100, initialCapture.height + deltaY);
          newY = initialCapture.y;
        } else if (isResizing.includes('n')) {
          // 위쪽 확장: 아래쪽(bottom)이 고정되고 위쪽으로 높이 확대
          newHeight = Math.max(100, initialCapture.height - deltaY);
          const actualHeightChange = newHeight - initialCapture.height;
          newY = initialCapture.y - actualHeightChange;
        }

        setResizedSize({ width: newWidth, height: newHeight });
        setPosition({ x: newX, y: newY });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(null);
      setInitialCapture(null); // 캡처 데이터 초기화
    };

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('blur', handleMouseUp);
      window.addEventListener('scroll', handleScroll, { passive: false });

      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        window.removeEventListener('blur', handleMouseUp);
        window.removeEventListener('scroll', handleScroll);
      };
    }
  }, [isDragging, isResizing, dragStart, resizedSize, initialCapture, resolvedAllowOverflowDrag]);

  const resolvedAutoFocus = autoFocusProp ?? parentDialogContext.autoFocus ?? false;
  const resolvedCloseOnEscape = closeOnEscapeProp ?? parentDialogContext.closeOnEscape ?? true;

  return (
    <DialogDepthContext.Provider
      value={{
        ...parentDialogContext,
        title: titleProp,
        scrid: scridProp,
        isFullscreen,
        setIsFullscreen,
        isSplit,
        setIsSplit,
        isMinimized,
        setMinimized: handleLocalMinimize,
        showFullscreenButton: resolvedShowFullscreenButton,
        showSplitButton: resolvedShowSplitButton,
        showMinimizeButton: resolvedShowMinimizeButton,
        autoFocus: resolvedAutoFocus,
      }}
    >
      <DialogSizeContext.Provider value={{ size, initialSectionWidth, isFullSize, isAutoFullWidth }}>
        <DialogPortal data-slot="dialog-portal">
          {resolvedShowOverlay && resolvedDim !== 'none' && !isIframeState && (
            <DialogOverlay
              dim={resolvedDim === 'transparent' ? 'transparent' : 'dark'}
              style={{ zIndex: overlayZIndex }}
              className={cn(isIframeState && 'is-iframe', overlayClassName)}
              disableMotion={disableOverlayMotion}
            />
          )}
          <DialogPrimitive.Content
            ref={handleContentRef}
            data-slot="dialog-content"
            style={contentStyle}
            data-isminimize={isMinimized ? 'true' : 'false'}
            data-is-iframe={isIframeState ? 'true' : undefined}
            data-is-hwsfa={isHwsfaState ? 'true' : undefined}
            className={cn(
              isRelative ? 'relative w-full' : isScreenSize ? 'fixed inset-0 w-full' : 'absolute w-full',
              'grid grid-rows-[auto_1fr_auto] gap-5 !pointer-events-auto bg-white rounded-[0.2rem] border border-[#1f1f1f] px-0 py-0 shadow-[0_0.2rem_1.2rem_0_#222222] outline-none',
              isScreenSize && 'rounded-none border-0 shadow-none',
              disableMotion || isDragging || !!isResizing || isSplit || isFullscreen || isScreenSize || isIframeState
                ? 'transition-none'
                : 'dialog-bounce-transition',
              (isDragging || !!isResizing) && 'select-none [&_*]:select-none',
              isIframeState && 'is-iframe',
              isHwsfaState && 'is-hwsfa',
              (resolvedDim === 'none' || resolvedDim === 'transparent') && 'is-line',
              className
            )}
            onOpenAutoFocus={(event) => {
              if (!resolvedAutoFocus) {
                event.preventDefault();
              }
              onOpenAutoFocus?.(event);
            }}
            onMouseDown={handleMouseDown}
            onDoubleClick={() => {
              if (isMinimized) {
                setMinimized?.(false);
              }
            }}
            onPointerDownOutside={(event) => {
              event.preventDefault();
              onPointerDownOutside?.(event);
            }}
            onInteractOutside={(event) => {
              event.preventDefault();
              onInteractOutside?.(event);
            }}
            onEscapeKeyDown={(event) => {
              if (
                !resolvedCloseOnEscape ||
                isMinimized ||
                isDragging ||
                !!isResizing ||
                (dialogId && getTopOpenDialogId() !== null && getTopOpenDialogId() !== dialogId)
              ) {
                event.preventDefault();
                onEscapeKeyDown?.(event);
                return;
              }
              onEscapeKeyDown?.(event);
            }}
            {...props}
          >
            <DialogPortalContainerContext.Provider value={containerNode}>
              {children}
            </DialogPortalContainerContext.Provider>
            {(isDragging || !!isResizing) && !isFullSize && !isIframeState && (
              <div
                aria-hidden="true"
                className="absolute inset-0 z-51 bg-transparent"
                style={{
                  cursor: isDragging ? 'grabbing' : undefined,
                }}
              />
            )}
            {/* 우상단 컨트롤 버튼 영역 (상태별 제어 버튼 + 닫기) */}
            <div
              data-slot="dialog-controls"
              className={cn(
                'absolute top-[0.3rem] right-[0.5rem] flex items-center gap-1.5 z-10 pointer-events-auto',
                buttonGroupClassName
              )}
            >
              {resolvedShowSplitButton && (isSplit || (!isMinimized && !isFullscreen)) && (
                <DialogSplit isSplit={isSplit} onClick={() => setIsSplit(!isSplit)} className={splitButtonClassName} />
              )}
              {resolvedShowFullscreenButton && (isFullscreen || isMinimized || !isSplit) && (
                <DialogFullscreen
                  isFullscreen={isFullscreen}
                  onClick={() => {
                    if (isMinimized) {
                      setMinimized?.(false);
                      setIsFullscreen(true);
                    } else {
                      setIsFullscreen(!isFullscreen);
                    }
                  }}
                  className={fullscreenButtonClassName}
                />
              )}
              {resolvedShowMinimizeButton && (isMinimized || isFullscreen || !isSplit) && (
                <DialogMinimize className={minimizeButtonClassName} />
              )}
              {resolvedShowCloseButton && (
                <DialogPrimitive.Close
                  data-slot="dialog-close"
                  className={cn(
                    'flex items-center justify-center w-[2.4rem] h-[2.4rem] ring-offset-background focus:ring-ring data-[state=open]:bg-accent data-[state=open]:text-muted-foreground rounded-xs transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none',
                    closeButtonClassName
                  )}
                >
                  <CloseIcon color="#2C2724" />
                </DialogPrimitive.Close>
              )}
            </div>

            {/* Resize Handles - Only shown when resizable is true and not full size/fullscreen/split/minimized */}
            {resolvedResizable && !isFullSize && !isFullscreen && !isSplit && !isMinimized && (
              <>
                <div
                  data-slot="resize-handle"
                  data-direction="e"
                  className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-blue-500/20 transition-colors"
                />
                <div
                  data-slot="resize-handle"
                  data-direction="w"
                  className="absolute top-0 left-0 w-1 h-full cursor-col-resize hover:bg-blue-500/20 transition-colors"
                />
                <div
                  data-slot="resize-handle"
                  data-direction="s"
                  className="absolute bottom-0 left-0 h-1 w-full cursor-row-resize hover:bg-blue-500/20 transition-colors"
                />
                <div
                  data-slot="resize-handle"
                  data-direction="n"
                  className="absolute top-0 left-0 h-1 w-full cursor-row-resize hover:bg-blue-500/20 transition-colors"
                />
                {/* Corner resize handles */}
                <div
                  data-slot="resize-handle"
                  data-direction="se"
                  className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize hover:bg-blue-500/30 transition-colors rounded-bl-lg"
                />
                <div
                  data-slot="resize-handle"
                  data-direction="sw"
                  className="absolute bottom-0 left-0 w-4 h-4 cursor-sw-resize hover:bg-blue-500/30 transition-colors rounded-br-lg"
                />
                <div
                  data-slot="resize-handle"
                  data-direction="ne"
                  className="absolute top-0 right-0 w-4 h-4 cursor-ne-resize hover:bg-blue-500/30 transition-colors rounded-tl-lg"
                />
                <div
                  data-slot="resize-handle"
                  data-direction="nw"
                  className="absolute top-0 left-0 w-4 h-4 cursor-nw-resize hover:bg-blue-500/30 transition-colors rounded-tr-lg"
                />
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPortal>
      </DialogSizeContext.Provider>
    </DialogDepthContext.Provider>
  );
}

/**
 * 다이얼로그 헤더 영역 (DialogHeader)
 * - 팝업 최상단 타이틀 영역이며, 잡아서 드래그하여 다이얼로그를 이동할 수 있는 트리거 영역입니다.
 */
function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  const { isFullscreen, isSplit } = React.useContext(DialogDepthContext);
  const { isFullSize } = React.useContext(DialogSizeContext);
  const isDraggableDisabled = isFullscreen || isSplit || isFullSize;

  return (
    <div
      data-slot="dialog-header"
      className={cn(
        'flex flex-row content-start w-full min-h-[3rem] justify-center shrink-0 pl-[1rem] pr-[0.5rem] border-b border-b-[0.1rem] border-[var(--color-gray-20)]',
        isDraggableDisabled ? 'cursor-default select-none' : 'cursor-grab active:cursor-grabbing',
        className
      )}
      onMouseDown={(e) => {
        if (isDraggableDisabled) {
          e.stopPropagation();
        }
        props.onMouseDown?.(e);
      }}
      {...props}
    />
  );
}

/**
 * 다이얼로그 하단 푸터 (DialogFooter)
 * - 다이얼로그의 하단 버튼 배치 영역입니다.
 */
function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex flex-col shrink-0 gap-0 p-0 overflow-hidden rounded-bl-[.8rem] rounded-br-[.8rem]',
        className
      )}
      {...props}
    />
  );
}

function DialogFooterArea({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer-area"
      className={cn(
        'flex gap-2 pb-5 px-6 justify-between [&>div]:w-full [&>div]:first:justify-start [&>div]:last:justify-end',
        className
      )}
      {...props}
    />
  );
}

type ElementPropsWithTag = {
  tag?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
};

function replaceTitleAndScridInChildren(
  children: React.ReactNode,
  newTitle?: string,
  newScrid?: string
): React.ReactNode {
  let titleReplaced = false;

  const formattedScrid = newScrid
    ? newScrid.startsWith('(') && newScrid.endsWith(')')
      ? newScrid
      : `(${newScrid})`
    : undefined;

  const replaceRec = (nodes: React.ReactNode): React.ReactNode => {
    return React.Children.map(nodes, (child) => {
      if (!React.isValidElement(child)) return child;

      const element = child as React.ReactElement<ElementPropsWithTag>;
      const props = element.props || {};

      // 1. Title 교체
      if (newTitle && (props.tag === 'strong' || element.type === 'strong')) {
        titleReplaced = true;
        return React.cloneElement(element, { ...props, children: newTitle });
      }

      // 2. Scrid (화면 ID) 교체: <Typo tag="p"> 또는 <p> 태그 또는 텍스트가 (LTP...) 이거나 () 이거나 빈 문자열인 경우
      if (
        formattedScrid &&
        (props.tag === 'p' ||
          element.type === 'p' ||
          (typeof props.children === 'string' && /^\(?([A-Z0-9_-]*)\)?$/i.test(props.children.trim())))
      ) {
        return React.cloneElement(element, { ...props, children: formattedScrid });
      }

      if (props.children && typeof props.children !== 'string') {
        const newChildNodes = replaceRec(props.children);
        return React.cloneElement(element, { ...props, children: newChildNodes });
      }

      return child;
    });
  };

  let result = replaceRec(children);

  if (newTitle && !titleReplaced) {
    if (typeof children === 'string' || typeof children === 'number') {
      result = newTitle;
    } else {
      result = React.Children.map(result, (child, index) => {
        if (index === 0 && React.isValidElement(child)) {
          const element = child as React.ReactElement<ElementPropsWithTag>;
          const props = element.props || {};
          return React.cloneElement(element, { ...props, children: newTitle });
        }
        return child;
      });
    }
  }

  return result;
}

interface DialogTitleProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title> {
  /**
   * 다이얼로그 타이틀 (지정 시 dialogSizes.json 의 title 및 하위 제목 텍스트보다 우선 적용됩니다)
   */
  title?: string;
  /**
   * 화면 ID / 팝업 ID (지정 시 하위 ID 텍스트보다 우선 적용됩니다)
   */
  scrid?: string;
}

/**
 * 다이얼로그 타이틀 (DialogTitle)
 * - 팝업 상단 굵은 텍스트 제목 영역입니다.
 * - title/scrid prop 또는 Dialog/DialogContent 의 title/scrid 가 전달되면 하위 텍스트(Typo strong/p 등)를 자동 교체합니다.
 */
function DialogTitle({ className, children, title: titleProp, scrid: scridProp, ...props }: DialogTitleProps) {
  const { title: contextTitle, scrid: contextScrid } = React.useContext(DialogDepthContext);
  const effectiveTitle = titleProp ?? contextTitle;
  const effectiveScrid = scridProp ?? contextScrid;

  let renderedChildren = children;

  if (effectiveTitle || effectiveScrid) {
    if (children) {
      renderedChildren = replaceTitleAndScridInChildren(children, effectiveTitle, effectiveScrid);
    } else {
      const formattedScrid = effectiveScrid
        ? effectiveScrid.startsWith('(') && effectiveScrid.endsWith(')')
          ? effectiveScrid
          : `(${effectiveScrid})`
        : undefined;

      renderedChildren = (
        <>
          {effectiveTitle && (
            <Typo tag={'strong'} variant={'heading-lg'}>
              {effectiveTitle}
            </Typo>
          )}
          {formattedScrid && (
            <Typo tag={'p'} variant={'body-xl'}>
              {formattedScrid}
            </Typo>
          )}
        </>
      );
    }
  }

  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        'flex items-center gap-0.5 leading-none text-[1.4rem] tracking-[-0.5%] text-left pb-0 w-full pr-6 [&_strong]:text-[1.2rem]! [&_strong]:text-[#111827]! [&_strong]:font-bold! [&_p]:text-[1.2rem]! [&_p]:text-[#111827]! [&_p]:font-bold! [&_p]:leading-[1.2rem]! [&_strong]:leading-[1.2rem]!',
        className
      )}
      {...props}
    >
      {renderedChildren}
    </DialogPrimitive.Title>
  );
}

/**
 * 다이얼로그 세부 설명 (DialogDescription)
 */
function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}

/**
 * 다이얼로그 스크롤 가능 세션 콘텐츠 영역 (DialogSection)
 */
function DialogSection({ children, className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  const { size, initialSectionWidth, isAutoFullWidth } = React.useContext(DialogSizeContext);
  const minWidthValue = isAutoFullWidth
    ? (initialSectionWidth ?? (size ? getInitialSectionWidth(size) : `calc(${DIALOG_PRESET_WIDTH['2xl']} - 4.8rem)`))
    : '100%';

  return (
    <Grid
      data-slot="dialog-section"
      className="pl-6 pr-[calc(2.4rem-1.5rem)] w-full h-full overflow-y-scroll grid-rows-[minmax(0,1fr)]"
      {...props}
    >
      <Grid
        gap={3}
        style={{ minWidth: minWidthValue }}
        className={cn('w-full h-full text-[1.4rem] grid-rows-[minmax(0,1fr)]', className)}
      >
        {children}
      </Grid>
    </Grid>
  );
}

export {
  DialogSection,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogFooterArea,
  DialogMinimize,
  DialogFullscreen,
  DialogSplit,
  DialogPortalContainerContext,
  useDialogPortalContainer,
};
