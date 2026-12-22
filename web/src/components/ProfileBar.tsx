import { useState } from 'react';
import type { Profile } from '../storage';

interface Props {
  profiles: Profile[];
  current: Profile | null;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onOpenSettings: () => void;
  onOpenLabels: () => void;
}

/** 사용자(프로필) 고르기. 로그인 없이 이 브라우저 안에서 데이터를 나눈다. */
export function ProfileBar({ profiles, current, onSelect, onCreate, onOpenSettings, onOpenLabels }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const create = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setName('');
    setAdding(false);
  };

  return (
    <div className="profile-bar">
      <label htmlFor="profile-select">사용자</label>
      <select id="profile-select" value={current?.id ?? ''} onChange={(e) => onSelect(e.target.value)}>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {adding ? (
        <input
          autoFocus
          className="profile-name-input"
          placeholder="이름 입력 후 Enter"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              create();
            } else if (e.key === 'Escape') {
              setAdding(false);
            }
          }}
          onBlur={() => setAdding(false)}
        />
      ) : (
        <button type="button" onClick={() => setAdding(true)}>
          + 새 사용자
        </button>
      )}
      <button type="button" onClick={onOpenSettings}>
        기간 설정
      </button>
      <button type="button" onClick={onOpenLabels}>
        카드·카테고리
      </button>
    </div>
  );
}
