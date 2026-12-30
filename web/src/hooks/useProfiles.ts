/**
 * 사용자(프로필) 관리 훅.
 * - 처음 그려질 때 저장소에서 사용자 목록을 읽고, 마지막으로 골랐던 사용자를 다시 고른다.
 * - 고른 사용자의 기간 기준(period)과 카드·카테고리(labels)를 돌려준다. 저장된 게 없으면 기본값.
 * "훅(hook)": use로 시작하는 함수. 컴포넌트 안에서 상태와 동작을 묶어 다시 쓰기 좋게 만든 것.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_PERIOD,
  defaultLabels,
  type LabelSettings,
  type PeriodSettings,
} from '@household-ledger/shared';
import { getLastProfileId, setLastProfileId, store, type Profile } from '../storage';

export function useProfiles() {
  // 화면에 보여 줄 사용자 목록, 고른 사용자 id
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);

  // 처음 한 번만 실행 (의존성 배열 [] 이 비어 있음)
  useEffect(() => {
    store.listProfiles().then((list) => {
      setProfiles(list);
      const last = getLastProfileId();
      setCurrentId(list.some((p) => p.id === last) ? last : (list[0]?.id ?? null));
    });
  }, []);

  // 사용자 고르기 + 다음에 열 때도 이 사용자가 나오게 기억
  const select = (id: string) => {
    setCurrentId(id);
    setLastProfileId(id);
  };

  // 새 사용자 만들고 바로 고르기
  const create = async (name: string) => {
    const profile = await store.createProfile(name);
    setProfiles((prev) => [...prev, profile]);
    select(profile.id);
  };

  const current = profiles.find((p) => p.id === currentId) ?? null;

  // 고른 사용자 설정 일부(patch)만 바꿔 저장하고 화면 상태도 바꾼다
  const save = async (patch: Partial<Profile>) => {
    if (!current) return;
    const updated = { ...current, ...patch };
    await store.updateProfile(updated);
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };
  const updatePeriod = (period: PeriodSettings) => save({ period });
  const updateLabels = (labels: LabelSettings) => save({ labels });

  // useMemo: 저장된 labels가 없을 때 기본 목록을 매번 새로 만들지 않게 (불필요한 다시 그리기 방지)
  const savedLabels = current?.labels;
  const labels = useMemo(() => savedLabels ?? defaultLabels(), [savedLabels]);

  return {
    profiles,
    current,
    // 기간 기준이 없으면 기본값 (shared/domain/period.ts의 DEFAULT_PERIOD)
    period: current?.period ?? DEFAULT_PERIOD,
    select,
    create,
    updatePeriod,
    labels,
    updateLabels,
  };
}
