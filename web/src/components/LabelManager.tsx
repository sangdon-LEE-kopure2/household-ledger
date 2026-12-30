/**
 * 카드·카테고리 관리 패널 (사용자마다 따로).
 * 할 수 있는 것: 추가 · 이름/색 바꾸기 · 순서(↑↓, 순서 = 입력 칸 번호) · 삭제 · 카드별 이용기간 시작일
 *
 * 패널 안에서 고치는 동안은 "초안(Row 목록)"만 바뀌고, 저장을 눌러야 실제로 반영된다.
 * 저장할 때 원래 이름(orig)과 새 이름을 비교해 "바뀐 이름 목록(renames)"을 만들고,
 * App이 그 목록으로 기존 내역의 카드·카테고리 이름도 같이 바꾼다.
 * 이미 내역에서 쓰는 이름은 삭제할 수 없다 (내역의 배지가 깨지지 않게).
 */
import { useState, type KeyboardEvent } from 'react';
import {
  LABEL_NAME_MAX,
  TRANSFER,
  validateLabels,
  validateRenames,
  type LabelOption,
  type LabelRenames,
  type LabelSettings,
} from '@household-ledger/shared';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { panel } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { saveErrorText } from '../api/client';
import { Badge } from './Badge';

/** 새로 추가할 때 차례로 쓰는 색 */
const PALETTE = ['#a4c2f4', '#b6d7a8', '#ffe599', '#f9cb9c', '#d5a6bd', '#a2c4c9', '#b4a7d6', '#ea9999'];

// 패널 안에서 고치는 한 줄 (입력칸이라 시작일도 글자로 들고 있다)
interface Row {
  key: string;
  /** 원래 이름 (새로 추가한 줄은 없음). 이름을 바꾸면 내역도 같이 바뀐다 */
  orig?: string;
  name: string;
  color: string;
  /** 카드만: 이용기간 시작일 (빈 값 = 기본 시작일) */
  startDay: string;
}

// React key용 일련번호. 이름은 바뀔 수 있어서 key로 못 쓴다
let seq = 0;
const toRows = (list: LabelOption[]): Row[] =>
  list.map((o) => ({
    key: `r${seq++}`,
    orig: o.name,
    name: o.name,
    color: o.color,
    startDay: o.startDay ? String(o.startDay) : '',
  }));

interface ListProps {
  title: string;
  kind: 'card' | 'category';
  rows: Row[];
  onChange: (rows: Row[]) => void;
  /** 이름별 사용 건수 (원래 이름 기준) */
  usage: Map<string, number>;
  /** 카드 목록이면 이용기간 시작일 칸을 보여 준다 (빈 칸 = 이 값) */
  defaultStartDay?: number;
}

// 카드 목록 또는 카테고리 목록 하나 (같은 컴포넌트를 두 번 쓴다)
function LabelList({ title, kind, rows, onChange, usage, defaultStartDay }: ListProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PALETTE[rows.length % PALETTE.length]);

  // 한 줄의 일부만 바꾸기
  const update = (key: string, patch: Partial<Row>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  // 위/아래 줄과 자리 바꾸기
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  // 새 줄 추가 후, 다음 새 줄에 쓸 색을 미리 골라 둔다
  const add = () => {
    const name = newName.trim();
    if (!name) return;
    onChange([...rows, { key: `r${seq++}`, name, color: newColor, startDay: '' }]);
    setNewName('');
    setNewColor(PALETTE[(rows.length + 1) % PALETTE.length]);
  };
  const onNewKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      add();
    }
  };

  const colorInput =
    'size-8 shrink-0 cursor-pointer rounded-md border border-input bg-background p-0.5 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0';
  return (
    <section className="label-list rounded-lg border bg-card p-3" aria-label={title}>
      <h3 className="mb-2 flex items-baseline gap-2 font-semibold">
        {title}
        <span className="text-xs font-normal text-muted-foreground">
          {rows.length}개 · 위에서부터 입력 칸의 번호
        </span>
      </h3>
      <ol className="flex flex-col">
        {rows.map((r, i) => {
          // used: 이 이름을 쓰는 내역 수 (0보다 크면 삭제 버튼 비활성), renamed: 이름을 바꿨는지
          const used = r.orig ? (usage.get(r.orig) ?? 0) : 0;
          const renamed = r.orig !== undefined && r.name.trim() !== r.orig;
          return (
            <li
              key={r.key}
              className="flex flex-wrap items-center gap-1.5 border-b border-border/60 py-1.5 last:border-b-0 sm:flex-nowrap"
            >
              <span className="picker-num w-5 shrink-0 text-right text-xs text-muted-foreground tabular">
                {i + 1}
              </span>
              <input
                type="color"
                className={colorInput}
                value={r.color}
                aria-label={`${r.name} 색`}
                onChange={(e) => update(r.key, { color: e.target.value })}
              />
              <Input
                className="label-name h-8 min-w-24 flex-1 sm:w-28 sm:flex-none"
                value={r.name}
                maxLength={LABEL_NAME_MAX}
                aria-label={`${title} ${i + 1} 이름`}
                onChange={(e) => update(r.key, { name: e.target.value })}
              />
              {defaultStartDay !== undefined && (
                <label className="label-start flex items-center gap-1 text-xs whitespace-nowrap text-muted-foreground">
                  <Input
                    className="h-8 w-11 px-1.5 text-right"
                    inputMode="numeric"
                    value={r.startDay}
                    placeholder={String(defaultStartDay)}
                    aria-label={`${r.name} 이용기간 시작일`}
                    title="이용기간 시작일 (비우면 기간 설정의 기본 시작일)"
                    onChange={(e) =>
                      update(r.key, { startDay: e.target.value.replace(/\D/g, '').slice(0, 2) })
                    }
                  />
                  일~
                </label>
              )}
              <span className="label-preview hidden w-28 shrink-0 overflow-hidden sm:inline-block">
                <Badge label={r.name.trim() || '이름'} color={r.color} />
              </span>
              <span className="label-usage text-xs whitespace-nowrap text-muted-foreground sm:w-24">
                {used > 0 ? `${used}건` : ''}
                {renamed && used > 0 ? ' · 내역도 같이 바뀜' : ''}
              </span>
              <span className="ml-auto flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="위로"
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => move(i, 1)}
                  disabled={i === rows.length - 1}
                  aria-label="아래로"
                >
                  <ArrowDown />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="delete-button text-destructive hover:text-destructive"
                  disabled={used > 0}
                  title={
                    used > 0
                      ? `${used}건에서 쓰는 중이라 지울 수 없어요. 이름을 바꾸면 내역도 같이 바뀌어요.`
                      : undefined
                  }
                  onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
                >
                  삭제
                </Button>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="label-add mt-2 flex items-center gap-1.5 border-t pt-2">
        <span className="w-5 shrink-0" />
        <input
          type="color"
          className={colorInput}
          value={newColor}
          aria-label="새 항목 색"
          onChange={(e) => setNewColor(e.target.value)}
        />
        <Input
          className="label-name h-8 flex-1"
          placeholder={kind === 'card' ? '새 카드 이름 입력 후 Enter' : '새 카테고리 이름 입력 후 Enter'}
          value={newName}
          maxLength={LABEL_NAME_MAX}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={onNewKey}
        />
        <Button type="button" variant="secondary" size="sm" onClick={add}>
          <Plus />
          추가
        </Button>
      </div>
    </section>
  );
}

interface Props {
  value: LabelSettings;
  /** 기간 설정의 기본 시작일 (카드 시작일을 비우면 이 값) */
  defaultStartDay: number;
  usage: { cards: Map<string, number>; categories: Map<string, number> };
  onSave: (labels: LabelSettings, renames: LabelRenames) => Promise<void>;
  onClose: () => void;
}

/** 사용자별 카드·카테고리 관리: 추가, 이름·색 바꾸기, 순서, 삭제(안 쓰는 것만) */
// useState(() => ...): 처음 한 번만 초안을 만든다 (렌더마다 다시 만들지 않게)
export function LabelManager({ value, defaultStartDay, usage, onSave, onClose }: Props) {
  const [cards, setCards] = useState(() => toRows(value.cards));
  const [categories, setCategories] = useState(() => toRows(value.categories));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // 저장: 초안 → 저장 모양으로 정리 → 바뀐 이름 목록 만들기 → 검사(shared/constants/labels.ts) → 저장
  const save = async () => {
    if (saving) return;
    const strip = (rows: Row[]) =>
      rows.map((r) => ({
        name: r.name.trim(),
        color: r.color,
        ...(r.startDay ? { startDay: Number(r.startDay) } : {}),
      }));
    const renamesOf = (rows: Row[]) =>
      Object.fromEntries(
        rows
          .filter((r) => r.orig !== undefined && r.name.trim() !== r.orig)
          .map((r) => [r.orig!, r.name.trim()]),
      );
    const labels = { cards: strip(cards), categories: strip(categories) };
    const renames = { cards: renamesOf(cards), categories: renamesOf(categories) };
    // 이름 비었음/중복/너무 김, 계좌이체와 같은 이름 등을 검사. 문제가 있으면 안내만 하고 저장 안 함
    const problem = validateLabels(labels) ?? validateRenames(value, labels, renames);
    if (problem) return setError(problem);
    setError('');
    setSaving(true);
    try {
      await onSave(labels, renames);
      onClose();
    } catch (e) {
      setError(saveErrorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className={cn(panel, 'label-manager')}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          save();
        }
      }}
    >
      <div className="label-columns grid gap-3 lg:grid-cols-2">
        <LabelList
          title="카드"
          kind="card"
          rows={cards}
          onChange={setCards}
          usage={usage.cards}
          defaultStartDay={defaultStartDay}
        />
        <LabelList
          title="카테고리"
          kind="category"
          rows={categories}
          onChange={setCategories}
          usage={usage.categories}
        />
      </div>
      <div className="label-actions mt-3 flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" className="save-button" disabled={saving}>
          저장
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          닫기
        </Button>
        <span className="text-xs text-muted-foreground">
          Ctrl+Enter: 저장 · Esc: 닫기 · 카드의 "일~" 칸은 이용기간 시작일 (비우면 기본 {defaultStartDay}일) ·
          쓰는 중인 항목은 지울 수 없어요 · "{TRANSFER}"는 고정지출에 항상 있어요
        </span>
        {error && <span className="status-error basis-full text-destructive">{error}</span>}
      </div>
    </form>
  );
}
