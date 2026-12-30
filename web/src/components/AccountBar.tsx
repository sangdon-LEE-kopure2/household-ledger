/** 헤더의 계정 영역: 이름, 기간 설정, 카드·카테고리. 데모 계정이면 설정 버튼을 끈다 */
import { CalendarRange, Tags } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Me } from '../api/client';

interface Props {
  me: Me;
  /** 데모 계정이거나 아직 내역을 읽는 중이면 끈다 */
  disabled: boolean;
  onOpenSettings: () => void;
  onOpenLabels: () => void;
}

export function AccountBar({ me, disabled, onOpenSettings, onOpenLabels }: Props) {
  return (
    // contents: 이 div는 레이아웃에 끼지 않고, 안의 요소가 바로 헤더 줄에 놓인다
    <div className="account-bar contents text-sm">
      <span className="account-name mr-1 max-w-40 truncate text-sm font-medium" title={me.email}>
        {me.name}
      </span>
      <Button type="button" variant="outline" size="sm" onClick={onOpenSettings} disabled={disabled}>
        <CalendarRange />
        기간 설정
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onOpenLabels} disabled={disabled}>
        <Tags />
        카드·카테고리
      </Button>
    </div>
  );
}
