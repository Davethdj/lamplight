// Small settings kept on the phone: the weekly recap notification.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Prefs = { weeklyRecap: boolean };

const KEY = 'lamplight.prefs';
const DEFAULTS: Prefs = { weeklyRecap: true };

let current: Prefs = DEFAULTS;
let loaded = false;
const listeners = new Set<(p: Prefs) => void>();

async function load(): Promise<Prefs> {
  if (loaded) return current;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Prefs>) : {};
    current = {
      weeklyRecap: parsed.weeklyRecap ?? DEFAULTS.weeklyRecap,
    };
  } catch {
    current = DEFAULTS;
  }
  loaded = true;
  listeners.forEach((l) => l(current));
  return current;
}

export async function loadPrefs(): Promise<Prefs> {
  return load();
}

export async function savePrefs(changes: Partial<Prefs>): Promise<void> {
  current = { ...(await load()), ...changes };
  listeners.forEach((l) => l(current));
  await AsyncStorage.setItem(KEY, JSON.stringify(current));
}

export function usePrefs(): Prefs {
  const [prefs, setPrefs] = useState(current);
  useEffect(() => {
    listeners.add(setPrefs);
    load().catch(() => undefined);
    return () => {
      listeners.delete(setPrefs);
    };
  }, []);
  return prefs;
}

const INVITE_KEY = 'lamplight.pendingInvite';

/** A group code from a link opened before sign-in, used once the profile is set up. */
export async function savePendingInvite(code: string | null): Promise<void> {
  if (code) await AsyncStorage.setItem(INVITE_KEY, code);
  else await AsyncStorage.removeItem(INVITE_KEY);
}

export async function takePendingInvite(): Promise<string | null> {
  const code = await AsyncStorage.getItem(INVITE_KEY);
  if (code) await AsyncStorage.removeItem(INVITE_KEY);
  return code;
}
