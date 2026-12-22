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
import { Badge } from './Badge';

/** 새로 추가할 때 차례로 쓰는 색 */
const PALETTE = ['#a4c2f4', '#b6d7a8', '#ffe599', '#f9cb9c', '#d5a6bd', '#a2c4c9', '#b4a7d6', '#ea9999'];

interface Row {
  key: string;
  /** 원래 이름 (새로 추가한 줄은 없음). 이름을 바꾸면 내역도 같이 바뀐다 */
  orig?: string;
  name: string;
  color: string;
  /** 카드만: 이용기간 시작일 (빈 값 = 기본 시작일) */
  startDay: string;
}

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

function LabelList({ title, kind, rows, onChange, usage, defaultStartDay }: ListProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PALETTE[rows.length % PALETTE.length]);

  const update = (key: string, patch: Partial<Row>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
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

  return (
    <section className="label-list" aria-label={title}>
      <h3>
        {title} <span className="muted">{rows.length}개 · 위에서부터 입력 칸의 번호</span>
      </h3>
      <ol>
        {rows.map((r, i) => {
          const used = r.orig ? (usage.get(r.orig) ?? 0) : 0;
          const renamed = r.orig !== undefined && r.name.trim() !== r.orig;
          return (
            <li key={r.key}>
              <span className="picker-num">{i + 1}</span>
              <input
                type="color"
                value={r.color}
                aria-label={`${r.name} 색`}
                onChange={(e) => update(r.key, { color: e.target.value })}
              />
              <input
                className="label-name"
                value={r.name}
                maxLength={LABEL_NAME_MAX}
                aria-label={`${title} ${i + 1} 이름`}
                onChange={(e) => update(r.key, { name: e.target.value })}
              />
              {defaultStartDay !== undefined && (
                <label className="label-start">
                  <input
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
              <span className="label-preview">
                <Badge label={r.name.trim() || '이름'} color={r.color} />
              </span>
              <span className="label-usage muted">
                {used > 0 ? `${used}건` : ''}
                {renamed && used > 0 ? ' · 내역도 같이 바뀜' : ''}
              </span>
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="위로">
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === rows.length - 1}
                aria-label="아래로"
              >
                ↓
              </button>
              <button
                type="button"
                className="delete-button"
                disabled={used > 0}
                title={
                  used > 0
                    ? `${used}건에서 쓰는 중이라 지울 수 없어요. 이름을 바꾸면 내역도 같이 바뀌어요.`
                    : undefined
                }
                onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
              >
                삭제
              </button>
            </li>
          );
        })}
      </ol>
      <div className="label-add">
        <input
          type="color"
          value={newColor}
          aria-label="새 항목 색"
          onChange={(e) => setNewColor(e.target.value)}
        />
        <input
          className="label-name"
          placeholder={kind === 'card' ? '새 카드 이름 입력 후 Enter' : '새 카테고리 이름 입력 후 Enter'}
          value={newName}
          maxLength={LABEL_NAME_MAX}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={onNewKey}
        />
        <button type="button" onClick={add}>
          추가
        </button>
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
export function LabelManager({ value, defaultStartDay, usage, onSave, onClose }: Props) {
  const [cards, setCards] = useState(() => toRows(value.cards));
  const [categories, setCategories] = useState(() => toRows(value.categories));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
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
    const problem = validateLabels(labels) ?? validateRenames(value, labels, renames);
    if (problem) return setError(problem);
    setSaving(true);
    try {
      await onSave(labels, renames);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="label-manager"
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
      <div className="label-columns">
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
      <div className="label-actions">
        <button type="submit" className="save-button" disabled={saving}>
          저장
        </button>
        <button type="button" onClick={onClose}>
          닫기
        </button>
        <span className="muted">
          Ctrl+Enter: 저장 · Esc: 닫기 · 카드의 "일~" 칸은 이용기간 시작일 (비우면 기본 {defaultStartDay}일) ·
          쓰는 중인 항목은 지울 수 없어요 · "{TRANSFER}"는 고정지출에 항상 있어요
        </span>
        {error && <span className="status-error">{error}</span>}
      </div>
    </form>
  );
}
