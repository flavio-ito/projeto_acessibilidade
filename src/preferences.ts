import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const storageKey = '@rota-clara/preferences-v1';
export const fontSizes = [100, 125, 150, 175, 200] as const;
type FontSize = typeof fontSizes[number];
const defaults = {
  reduceMotion: false, currentStepOnly: false, essentialNoticesOnly: false,
  fontSize: 100 as FontSize, highContrast: false,
};
export type Preferences = typeof defaults;

export function usePreferences() {
  const [preferences, setPreferences] = useState(defaults);
  const [systemReducedMotion, setSystemReducedMotion] = useState(true);
  const [status, setStatus] = useState<'loading' | 'ready' | 'read-error' | 'write-error'>('loading');
  const mounted = useRef(false);
  const latestWrite = useRef(0);
  const pendingSave = useRef(Promise.resolve());
  const currentPreferences = useRef(defaults);

  useEffect(() => {
    let active = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      changed = true;
      setSystemReducedMotion(enabled);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (active && !changed) setSystemReducedMotion(enabled);
    }).catch(() => {});
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!active) return;
      if (raw !== null) {
        const saved: Partial<Preferences> = JSON.parse(raw);
        const loaded: Preferences = {
          reduceMotion: saved.reduceMotion === true,
          currentStepOnly: saved.currentStepOnly === true,
          essentialNoticesOnly: saved.essentialNoticesOnly === true,
          fontSize: fontSizes.find(size => size === saved.fontSize) ?? defaults.fontSize,
          highContrast: saved.highContrast === true,
        };
        currentPreferences.current = loaded;
        setPreferences(loaded);
      }
      setStatus('ready');
    }).catch(() => { if (active) setStatus('read-error'); });
    return () => { active = false; mounted.current = false; };
  }, []);

  function save(snapshot: Preferences) {
    const attempt = ++latestWrite.current;
    pendingSave.current = pendingSave.current.then(async () => {
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(snapshot));
        if (mounted.current && latestWrite.current === attempt) setStatus('ready');
      } catch {
        if (mounted.current && latestWrite.current === attempt) setStatus('write-error');
      }
    });
  }

  function changePreference<Key extends keyof Preferences>(key: Key, value: Preferences[Key]) {
    const updated = { ...currentPreferences.current, [key]: value };
    currentPreferences.current = updated;
    setPreferences(updated);
    save(updated);
  }

  return { preferences, systemReducedMotion, status, changePreference, retrySave: () => save(currentPreferences.current) };
}
