import { useCallback, useContext, useEffect, useRef } from "react";
import { UNSAFE_LocationContext } from "react-router-dom";

export interface DeferredDeleteTask {
  key: string;
  label: string;
  onOptimisticRemove: () => void;
  onRestore: () => void;
  onCommit: () => Promise<void> | void;
}

export interface UseDeferredDeleteOptions {
  delayMs?: number;
  onShowUndoToast?: (payload: {
    key: string;
    message: string;
    onUndo: () => void;
  }) => void;
  onDismissUndoToast?: (key: string) => void;
}

interface PendingEntry {
  task: DeferredDeleteTask;
  timerId: ReturnType<typeof setTimeout>;
}

const FLUSH_REGISTRY = new Set<() => void>();

/**
 * Flush every currently pending deferred delete immediately across all mounted instances
 * (used before sign-out or session teardown).
 */
export function flushAllDeferredDeletes(): void {
  FLUSH_REGISTRY.forEach((flushFn) => {
    try {
      flushFn();
    } catch {
      // Errors inside commit handlers are handled per-task
    }
  });
}

export function useDeferredDelete(options: UseDeferredDeleteOptions = {}) {
  const { delayMs = 4500, onShowUndoToast, onDismissUndoToast } = options;

  const pendingRef = useRef<Map<string, PendingEntry>>(new Map());
  const callbacksRef = useRef({ onShowUndoToast, onDismissUndoToast });
  callbacksRef.current = { onShowUndoToast, onDismissUndoToast };

  // Safe optional router pathname observer (does not throw if rendered without Router)
  const locationCtx = useContext(UNSAFE_LocationContext);
  const currentPathname = locationCtx?.location?.pathname ?? null;
  const lastPathnameRef = useRef<string | null>(currentPathname);

  const commitKey = useCallback((key: string) => {
    const entry = pendingRef.current.get(key);
    if (!entry) return;
    clearTimeout(entry.timerId);
    pendingRef.current.delete(key);
    callbacksRef.current.onDismissUndoToast?.(key);
    void entry.task.onCommit();
  }, []);

  const undoDelete = useCallback((key: string) => {
    const entry = pendingRef.current.get(key);
    if (!entry) return;
    clearTimeout(entry.timerId);
    pendingRef.current.delete(key);
    callbacksRef.current.onDismissUndoToast?.(key);
    entry.task.onRestore();
  }, []);

  const flushPending = useCallback(() => {
    if (pendingRef.current.size === 0) return;
    const keys = Array.from(pendingRef.current.keys());
    for (const key of keys) {
      commitKey(key);
    }
  }, [commitKey]);

  const scheduleDelete = useCallback(
    (task: DeferredDeleteTask) => {
      // If replacing a pending delete for the same key, commit the earlier one first
      if (pendingRef.current.has(task.key)) {
        commitKey(task.key);
      }

      task.onOptimisticRemove();

      const timerId = setTimeout(() => {
        commitKey(task.key);
      }, delayMs);

      pendingRef.current.set(task.key, { task, timerId });

      callbacksRef.current.onShowUndoToast?.({
        key: task.key,
        message: task.label,
        onUndo: () => undoDelete(task.key),
      });
    },
    [commitKey, delayMs, undoDelete]
  );

  // Register global flush callback (sign-out) and pagehide listener
  useEffect(() => {
    FLUSH_REGISTRY.add(flushPending);
    const onPageHide = () => {
      flushPending();
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      FLUSH_REGISTRY.delete(flushPending);
      window.removeEventListener("pagehide", onPageHide);
      flushPending();
    };
  }, [flushPending]);

  // Flush pending deletes whenever route pathname changes
  useEffect(() => {
    if (
      lastPathnameRef.current !== null &&
      currentPathname !== null &&
      lastPathnameRef.current !== currentPathname
    ) {
      flushPending();
    }
    lastPathnameRef.current = currentPathname;
  }, [currentPathname, flushPending]);

  return {
    scheduleDelete,
    undoDelete,
    flushPending,
  };
}
