import { localStore } from './localStore';
import type { LedgerStore } from './types';

/** 앱 전체가 쓰는 저장소. API로 옮길 때 여기만 바꾼다 (apiStore). */
export const store: LedgerStore = localStore;

export { getLastProfileId, setLastProfileId } from './localStore';
export type { LedgerStore, Profile } from './types';
