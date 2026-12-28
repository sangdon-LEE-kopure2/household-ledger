import { useState } from 'react';
import { CalendarRange, Plus, Tags } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    <div className="profile-bar contents text-sm">
      <label htmlFor="profile-select" className="text-sm text-muted-foreground max-sm:sr-only">
        사용자
      </label>
      <select
        id="profile-select"
        className="h-8 max-w-36 rounded-md border border-input bg-background px-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        value={current?.id ?? ''}
        onChange={(e) => onSelect(e.target.value)}
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {adding ? (
        <Input
          autoFocus
          className="profile-name-input h-8 w-44"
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
        <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
          <Plus />새 사용자
        </Button>
      )}
      <Button type="button" variant="outline" size="sm" onClick={onOpenSettings}>
        <CalendarRange />
        기간 설정
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onOpenLabels}>
        <Tags />
        카드·카테고리
      </Button>
    </div>
  );
}
