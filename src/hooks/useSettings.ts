import { useSyncExternalStore } from 'react';
import { store } from '../lib/store';
import type { Settings } from '../lib/types';

export function useSettings(): Settings {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}