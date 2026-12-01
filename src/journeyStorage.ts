import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { restoreTrip } from './navigation';
import type { Action, AppState } from './navigation';

const storageKey = '@rota-clara/journey-v1';
type StorageStatus = 'loading' | 'ready' | 'read-error' | 'invalid' | 'write-error';

export function useJourneyStorage(state: AppState, dispatch: Dispatch<Action>) {
  const [storageStatus, setStorageStatus] = useState<StorageStatus>('loading');
  const mounted = useRef(false);
  const readAttempt = useRef(0);
  const writeAttempt = useRef(0);
  const pendingSave = useRef(Promise.resolve());
  const lastQueued = useRef(state);

  const load = useCallback(async () => {
    const attempt = ++readAttempt.current;
    const isCurrent = () => mounted.current && readAttempt.current === attempt;
    setStorageStatus('loading');
    let raw: string | null;
    try {
      raw = await AsyncStorage.getItem(storageKey);
    } catch {
      if (isCurrent()) setStorageStatus('read-error');
      return;
    }
    if (!isCurrent()) return;
    if (raw !== null) {
      let saved: AppState | null;
      try {
        saved = restoreTrip(JSON.parse(raw));
      } catch {
        saved = null;
      }
      if (!saved) {
        setStorageStatus('invalid');
        return;
      }
      lastQueued.current = saved;
      dispatch({ type: 'restore', state: saved });
    }
    setStorageStatus('ready');
  }, [dispatch]);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; };
  }, [load]);

  const queueSave = useCallback((snapshot: AppState) => {
    lastQueued.current = snapshot;
    const attempt = ++writeAttempt.current;
    // Later snapshots wait for the preceding write, including a failed one.
    pendingSave.current = pendingSave.current.then(async () => {
      let result: StorageStatus = 'ready';
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(snapshot));
      } catch {
        result = 'write-error';
      }
      if (mounted.current && writeAttempt.current === attempt) setStorageStatus(result);
    });
  }, []);

  useEffect(() => {
    if ((storageStatus === 'ready' || storageStatus === 'write-error') && state !== lastQueued.current) queueSave(state);
  }, [state, storageStatus, queueSave]);

  return { storageStatus, retryRestore: load, saveCurrent: () => queueSave(state) };
}
