// 브라우저 기본 드래그(HTML5 Drag and Drop)를 쓴다. 별도 라이브러리 없음
import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { moveWithinGroup, neighborInGroup, type Ordered } from '@household-ledger/shared';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 목록 줄 끌어서 순서 바꾸기 (같은 날짜 안에서만).
 * - 줄 앞의 손잡이(⋮⋮)를 잡고 끌면 그 줄이 움직인다. 다른 날짜 줄 위에는 놓을 수 없다.
 * - 키보드: 손잡이에 포커스를 두고 ↑/↓
 * sorted: 지금 화면 순서의 항목들, groupOf: 같이 움직일 수 있는 묶음(보통 날짜)
 * onMove: order가 바뀐 항목들 (저장은 부르는 쪽에서)
 */
export function useRowDrag<T extends Ordered>(
  sorted: readonly T[],
  groupOf: (t: T) => string,
  onMove: (changed: T[]) => void,
  /** false면 손잡이를 숨긴다 (데모 계정) */
  enabled = true,
) {
  // armed: 손잡이를 누른 줄. 그 줄만 draggable이 된다 (줄 아무 데나 잡아 끌면 글자 선택이 안 돼서)
  // dragId: 지금 끌고 있는 줄, over: 놓을 위치 표시 (그 줄의 위/아래에 선)
  const [armed, setArmed] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; below: boolean } | null>(null);

  const byId = (id: string | null) => sorted.find((t) => t.id === id);
  // 두 줄이 같은 묶음(날짜)인지. 다르면 놓을 수 없다
  const sameGroup = (a: string | null, b: string) => {
    const x = byId(a);
    const y = byId(b);
    return !!x && !!y && x !== y && groupOf(x) === groupOf(y);
  };
  // 순서 계산은 shared/domain/order.ts. 바뀐 항목만 받아서 부모가 저장
  const move = (from: string, to: string) => {
    const changed = moveWithinGroup(sorted, groupOf, from, to);
    if (changed.length) onMove(changed);
  };
  const reset = () => {
    setArmed(null);
    setDragId(null);
    setOver(null);
  };

  /** <tr>에 붙이는 것 */
  const rowProps = (id: string) => ({
    draggable: armed === id,
    onDragStart: (e: DragEvent) => {
      if (armed !== id) return e.preventDefault();
      setDragId(id);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
    },
    // preventDefault를 해야 여기에 놓을 수 있다 (같은 날짜일 때만 허용)
    onDragOver: (e: DragEvent) => {
      if (!sameGroup(dragId, id)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      // 끄는 줄보다 아래에 있는 줄 위면 '아래에 놓기' 선, 위면 '위에 놓기' 선
      const below = sorted.findIndex((t) => t.id === id) > sorted.findIndex((t) => t.id === dragId);
      if (over?.id !== id || over.below !== below) setOver({ id, below });
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      if (dragId && sameGroup(dragId, id)) move(dragId, id);
      reset();
    },
    onDragEnd: reset,
    // CSS(app.css)가 이 속성을 보고 끄는 줄을 흐리게, 놓을 자리에 선을 그린다
    'data-dragging': dragId === id || undefined,
    'data-drop': over?.id === id ? (over.below ? 'below' : 'above') : undefined,
  });

  /** 같은 묶음에 다른 줄이 있을 때만 손잡이를 보여 준다 */
  const handle = (id: string, label: string) => {
    const up = neighborInGroup(sorted, groupOf, id, -1);
    const down = neighborInGroup(sorted, groupOf, id, 1);
    if (!enabled || (!up && !down))
      return <span className="drag-handle-space inline-block w-5" aria-hidden />;
    // 키보드로도 순서 변경: ↑ 같은 날짜의 윗줄과, ↓ 아랫줄과 자리 바꾸기
    const onKeyDown = (e: KeyboardEvent) => {
      const to = e.key === 'ArrowUp' ? up : e.key === 'ArrowDown' ? down : null;
      if (!to) return;
      e.preventDefault();
      move(id, to);
    };
    return (
      <button
        type="button"
        className={cn(
          'drag-handle -ml-1 mr-1 inline-flex size-5 cursor-grab items-center justify-center rounded align-middle text-muted-foreground/70 hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none active:cursor-grabbing',
        )}
        aria-label={`${label} 순서 옮기기 (↑↓, 같은 날짜 안에서)`}
        title="끌어서 순서 바꾸기 (같은 날짜 안에서). 포커스 후 ↑↓도 돼요"
        // 누르는 순간 이 줄을 끌 수 있게 하고, 끌지 않고 떼면 되돌린다
        onPointerDown={() => setArmed(id)}
        onPointerUp={() => !dragId && setArmed(null)}
        onKeyDown={onKeyDown}
      >
        <GripVertical className="size-4" />
      </button>
    );
  };

  return { rowProps, handle };
}

export type RowDrag = ReturnType<typeof useRowDrag>;
