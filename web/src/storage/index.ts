/**
 * 저장소 입구. 화면 코드는 './localStore'를 직접 부르지 않고 항상 여기의 store만 쓴다.
 * → 나중에 NestJS API로 옮길 때 이 파일 한 줄만 바꾸면 화면 코드는 그대로 둘 수 있다.
 */
import { localStore } from './localStore';
import type { LedgerStore } from './types';

/** 앱 전체가 쓰는 저장소. API로 옮길 때 여기만 바꾼다 (apiStore). */
export const store: LedgerStore = localStore;

// 마지막으로 고른 사용자 기억하기 (이 브라우저에만 저장)
export { getLastProfileId, setLastProfileId } from './localStore';
export type { LedgerStore, Profile } from './types';
