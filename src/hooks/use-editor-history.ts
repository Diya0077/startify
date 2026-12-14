"use client";

import { useCallback, useState } from "react";

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

const MAX_HISTORY = 40;

export function useEditorHistory<T>(initialPresent: T) {
  const [history, setHistory] = useState<HistoryState<T>>({
    past: [],
    present: initialPresent,
    future: [],
  });

  const setPresent = useCallback((next: T | ((prev: T) => T), record = true) => {
    setHistory((curr) => {
      const resolved = typeof next === "function" ? (next as (prev: T) => T)(curr.present) : next;
      if (!record) {
        return { ...curr, present: resolved };
      }
      if (JSON.stringify(resolved) === JSON.stringify(curr.present)) {
        return curr;
      }
      const nextPast = [...curr.past, curr.present].slice(-MAX_HISTORY);
      return {
        past: nextPast,
        present: resolved,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      const nextPast = curr.past.slice(0, -1);
      return {
        past: nextPast,
        present: previous,
        future: [curr.present, ...curr.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const next = curr.future[0];
      const nextFuture = curr.future.slice(1);
      return {
        past: [...curr.past, curr.present].slice(-MAX_HISTORY),
        present: next,
        future: nextFuture,
      };
    });
  }, []);

  const reset = useCallback((nextPresent: T) => {
    setHistory({
      past: [],
      present: nextPresent,
      future: [],
    });
  }, []);

  return {
    state: history.present,
    setState: setPresent,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
