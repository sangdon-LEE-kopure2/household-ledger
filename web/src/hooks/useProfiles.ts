import { useEffect, useState } from 'react';
import { DEFAULT_PERIOD, type PeriodSettings } from '@household-ledger/shared';
import { getLastProfileId, setLastProfileId, store, type Profile } from '../storage';

export function useProfiles() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);

  useEffect(() => {
    store.listProfiles().then((list) => {
      setProfiles(list);
      const last = getLastProfileId();
      setCurrentId(list.some((p) => p.id === last) ? last : (list[0]?.id ?? null));
    });
  }, []);

  const select = (id: string) => {
    setCurrentId(id);
    setLastProfileId(id);
  };

  const create = async (name: string) => {
    const profile = await store.createProfile(name);
    setProfiles((prev) => [...prev, profile]);
    select(profile.id);
  };

  const current = profiles.find((p) => p.id === currentId) ?? null;

  const updatePeriod = async (period: PeriodSettings) => {
    if (!current) return;
    const updated = { ...current, period };
    await store.updateProfile(updated);
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  return {
    profiles,
    current,
    period: current?.period ?? DEFAULT_PERIOD,
    select,
    create,
    updatePeriod,
  };
}
