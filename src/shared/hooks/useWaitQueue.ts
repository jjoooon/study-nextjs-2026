/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WaitDefaultProps, WaitDefaultStatus } from '@features/WaitDefault';
import useMounted from '@hooks/useMounted';

export interface WaitQueueSnapshot {
  /** 대기 화면 상태 유형 ('waiting' | 'ipBlocked' | 'overloaded') */
  status?: WaitDefaultStatus;
  /** 진행률 (0 ~ 100) */
  percent: number;
  /** 대기자 수 */
  waitSum: number;
  /** 예상 대기 시간 (초 단위) */
  waitTime: number;
  /** 대기 완료 여부 (true 전달 시 대기 종료 후 onComplete 호출) */
  completed?: boolean;
}

export type WaitQueueState = {
  status: WaitDefaultStatus;
  percent: number;
  waitSum: number;
  waitTime: number;
};

export interface UseWaitQueueOptions {
  /**
   * 대기열 상태를 주기적으로 조회하는 비동기 함수 (폴링 연동용)
   * - 전달된 AbortSignal로 대기 취소 또는 언마운트 시 진행 중인 요청을 중단할 수 있습니다.
   * - `completed: true` 또는 `percent >= 100` 반환 시 자동으로 대기를 종료하고 `onComplete`를 호출합니다.
   */
  fetcher?: (signal: AbortSignal) => Promise<WaitQueueSnapshot>;
  /**
   * 폴링 주기 (ms)
   * @default 1000
   */
  intervalMs?: number;
  /**
   * 초기 대기 상태 값
   */
  initialState?: Partial<WaitQueueState>;
  /**
   * 대기 완료 시 호출되는 콜백 (예: 실제 대상 팝업 오픈)
   */
  onComplete?: () => void;
  /**
   * 사용자가 [돌아가기] 등으로 대기를 취소했을 때 호출되는 콜백
   */
  onCancel?: () => void;
  /**
   * 폴링 조회 중 예외 발생 시 호출되는 콜백
   */
  onError?: (error: unknown) => void;
}

export interface UseWaitQueueReturn {
  /** 대기 화면 열림 여부 */
  open: boolean;
  /** 대기 화면 상태 유형 */
  status: WaitDefaultStatus;
  /** 진행률 (0 ~ 100) */
  percent: number;
  /** 대기자 수 */
  waitSum: number;
  /** 예상 대기 시간 (초 단위) */
  waitTime: number;
  /** 대기 시작 (fetcher가 있으면 즉시 조회 후 주기적 폴링 시작) */
  start: (initialOverride?: Partial<WaitQueueState>) => void;
  /** 대기 상태 수동 갱신 (SSE / WebSocket / 외부 유량제어 SDK 콜백 연동용) */
  update: (snapshot: Partial<WaitQueueSnapshot>) => void;
  /** 대기 완료 처리 (대기 화면 닫기 및 onComplete 호출) */
  complete: () => void;
  /** 대기 취소 처리 (진행 중 요청 중단, 대기 화면 닫기 및 onCancel 호출) */
  cancel: () => void;
  /** `<WaitDefault {...waitProps} />` 형태로 바로 전달 가능한 props 객체 */
  waitProps: Pick<WaitDefaultProps, 'open' | 'status' | 'percent' | 'waitSum' | 'waitTime' | 'onBack'>;
}

const DEFAULT_WAIT_STATE: WaitQueueState = {
  status: 'waiting',
  percent: 0,
  waitSum: 0,
  waitTime: 0,
};

const isAbortError = (error: unknown): boolean => {
  return error instanceof DOMException && error.name === 'AbortError';
};

/**
 * 대기열 팝업(WaitDefault)의 상태 및 완료/취소 흐름을 제어하는 커스텀 훅.
 *
 * - 폴링 방식: `fetcher`를 전달하면 `start()` 시 주기적으로 상태를 조회하고 완료 시 `onComplete`를 실행합니다.
 * - 푸시/SDK 방식: `fetcher` 없이 `start()` 후 `update()` / `complete()`를 호출해 상태를 제어할 수 있습니다.
 */
export function useWaitQueue({
  fetcher,
  intervalMs = 1000,
  initialState,
  onComplete,
  onCancel,
  onError,
}: UseWaitQueueOptions = {}): UseWaitQueueReturn {
  const [open, setOpen] = useState<boolean>(false);
  const [state, setState] = useState<WaitQueueState>(() => ({
    status: initialState?.status ?? DEFAULT_WAIT_STATE.status,
    percent: initialState?.percent ?? DEFAULT_WAIT_STATE.percent,
    waitSum: initialState?.waitSum ?? DEFAULT_WAIT_STATE.waitSum,
    waitTime: initialState?.waitTime ?? DEFAULT_WAIT_STATE.waitTime,
  }));

  const timerIdRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef<number>(0);

  const callbacksRef = useRef({ fetcher, intervalMs, initialState, onComplete, onCancel, onError });
  useEffect(() => {
    callbacksRef.current = { fetcher, intervalMs, initialState, onComplete, onCancel, onError };
  }, [fetcher, intervalMs, initialState, onComplete, onCancel, onError]);

  const clearPolling = useCallback(() => {
    if (timerIdRef.current !== null) {
      window.clearTimeout(timerIdRef.current);
      timerIdRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const complete = useCallback(() => {
    sessionIdRef.current += 1;
    clearPolling();
    setState((prev) => ({ ...prev, percent: 100, waitSum: 0, waitTime: 0 }));
    setOpen(false);
    callbacksRef.current.onComplete?.();
  }, [clearPolling]);

  const cancel = useCallback(() => {
    sessionIdRef.current += 1;
    clearPolling();
    setOpen(false);
    callbacksRef.current.onCancel?.();
  }, [clearPolling]);

  const update = useCallback(
    (snapshot: Partial<WaitQueueSnapshot>) => {
      const nextStatus = snapshot.status;
      setState((prev) => ({
        status: nextStatus ?? prev.status,
        percent: snapshot.percent ?? prev.percent,
        waitSum: snapshot.waitSum ?? prev.waitSum,
        waitTime: snapshot.waitTime ?? prev.waitTime,
      }));

      if (nextStatus === 'ipBlocked' || nextStatus === 'overloaded') {
        sessionIdRef.current += 1;
        clearPolling();
        return;
      }

      if (snapshot.completed || (snapshot.percent !== undefined && snapshot.percent >= 100)) {
        complete();
      }
    },
    [clearPolling, complete]
  );

  const start = useCallback(
    (initialOverride?: Partial<WaitQueueState>) => {
      clearPolling();
      const sessionId = ++sessionIdRef.current;
      const baseState = callbacksRef.current.initialState;
      const initialStatus = initialOverride?.status ?? baseState?.status ?? DEFAULT_WAIT_STATE.status;

      setState({
        status: initialStatus,
        percent: initialOverride?.percent ?? baseState?.percent ?? DEFAULT_WAIT_STATE.percent,
        waitSum: initialOverride?.waitSum ?? baseState?.waitSum ?? DEFAULT_WAIT_STATE.waitSum,
        waitTime: initialOverride?.waitTime ?? baseState?.waitTime ?? DEFAULT_WAIT_STATE.waitTime,
      });
      setOpen(true);

      if (initialStatus !== 'waiting') return;

      const activeFetcher = callbacksRef.current.fetcher;
      if (!activeFetcher) return;

      const poll = async () => {
        if (sessionIdRef.current !== sessionId) return;

        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          const snapshot = await activeFetcher(controller.signal);
          if (sessionIdRef.current !== sessionId || controller.signal.aborted) return;

          const resolvedStatus = snapshot.status ?? 'waiting';
          setState({
            status: resolvedStatus,
            percent: snapshot.percent,
            waitSum: snapshot.waitSum,
            waitTime: snapshot.waitTime,
          });

          if (resolvedStatus !== 'waiting') {
            clearPolling();
            return;
          }

          if (snapshot.completed || snapshot.percent >= 100) {
            complete();
            return;
          }

          const delay = Math.max(100, callbacksRef.current.intervalMs);
          timerIdRef.current = window.setTimeout(() => {
            void poll();
          }, delay);
        } catch (error: unknown) {
          if (sessionIdRef.current !== sessionId || isAbortError(error)) return;
          clearPolling();
          setOpen(false);
          callbacksRef.current.onError?.(error);
        }
      };

      void poll();
    },
    [clearPolling, complete]
  );

  useMounted(
    () => {},
    () => {
      sessionIdRef.current += 1;
      clearPolling();
    }
  );

  const waitProps = useMemo<Pick<WaitDefaultProps, 'open' | 'status' | 'percent' | 'waitSum' | 'waitTime' | 'onBack'>>(
    () => ({
      open,
      status: state.status,
      percent: state.percent,
      waitSum: state.waitSum,
      waitTime: state.waitTime,
      onBack: cancel,
    }),
    [open, state.status, state.percent, state.waitSum, state.waitTime, cancel]
  );

  return {
    open,
    status: state.status,
    percent: state.percent,
    waitSum: state.waitSum,
    waitTime: state.waitTime,
    start,
    update,
    complete,
    cancel,
    waitProps,
  };
}
