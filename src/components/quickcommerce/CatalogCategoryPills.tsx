import { useState } from 'react';
import { GripVertical, Plus } from 'lucide-react';
import { dragIdFromDataTransfer } from '../../lib/reorder';

type Category = { id: string; name: string };

type Props = {
  categories: Category[];
  activeId: string | 'all' | null;
  onSelect: (id: string | 'all') => void;
  onReorder?: (fromId: string, toId: string) => void;
  addLabel: string;
  newName: string;
  onNewNameChange: (value: string) => void;
  onAdd: () => void;
  showAddField: boolean;
  onToggleAddField: () => void;
};

function CategoryPill({
  categoryId,
  name,
  active,
  reorderable,
  dragOver,
  onSelect,
  onReorder,
  onDragOver,
}: {
  categoryId: string;
  name: string;
  active: boolean;
  reorderable: boolean;
  dragOver: boolean;
  onSelect: () => void;
  onReorder?: (fromId: string, toId: string) => void;
  onDragOver: (over: boolean) => void;
}) {
  const pillClass = `inline-flex min-h-9 items-center gap-0.5 rounded-full text-sm font-semibold transition ${
    active
      ? 'bg-ink text-white shadow-sm'
      : 'border border-line bg-white text-ink hover:border-brand/30'
  } ${dragOver && reorderable ? 'ring-2 ring-brand/40' : ''}`;

  return (
    <div
      className={pillClass}
      onDragOver={
        reorderable
          ? (e) => {
              e.preventDefault();
              onDragOver(true);
            }
          : undefined
      }
      onDragLeave={() => onDragOver(false)}
      onDrop={
        reorderable
          ? (e) => {
              e.preventDefault();
              onDragOver(false);
              const fromId = dragIdFromDataTransfer(e.dataTransfer);
              if (fromId && fromId !== categoryId) onReorder?.(fromId, categoryId);
            }
          : undefined
      }
    >
      {reorderable ? (
        <button
          type="button"
          draggable
          aria-label={`Drag to reorder ${name}`}
          className={`inline-flex cursor-grab touch-none items-center rounded-l-full py-2 pl-3 pr-1 active:cursor-grabbing ${
            active ? 'text-white/70' : 'text-muted'
          }`}
          onDragStart={(e) => {
            e.dataTransfer.setData('text/plain', categoryId);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </button>
      ) : (
        <span className="pl-4" />
      )}
      <button type="button" onClick={onSelect} className="min-h-9 py-2 pr-4 pl-0.5">
        {name}
      </button>
    </div>
  );
}

export function CatalogCategoryPills({
  categories,
  activeId,
  onSelect,
  onReorder,
  addLabel,
  newName,
  onNewNameChange,
  onAdd,
  showAddField,
  onToggleAddField,
}: Props) {
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {categories.length > 0 ? (
          <button
            type="button"
            onClick={() => onSelect('all')}
            className={`inline-flex min-h-9 items-center rounded-full px-4 text-sm font-semibold transition ${
              activeId === 'all'
                ? 'bg-ink text-white shadow-sm'
                : 'border border-line bg-white text-ink hover:border-brand/30'
            }`}
          >
            All
          </button>
        ) : null}
        {categories.map((category) => (
          <CategoryPill
            key={category.id}
            categoryId={category.id}
            name={category.name}
            active={category.id === activeId}
            reorderable={Boolean(onReorder)}
            dragOver={dragOverId === category.id}
            onSelect={() => onSelect(category.id)}
            onReorder={onReorder}
            onDragOver={(over) => setDragOverId(over ? category.id : null)}
          />
        ))}
        <button
          type="button"
          onClick={onToggleAddField}
          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink hover:border-brand/30"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add
        </button>
      </div>
      {showAddField ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[12rem] flex-1 text-sm">
            <span className="font-semibold">{addLabel}</span>
            <input
              className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              value={newName}
              onChange={(e) => onNewNameChange(e.target.value)}
              placeholder="Name"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') onAdd();
              }}
            />
          </label>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex min-h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
          >
            Save
          </button>
        </div>
      ) : null}
    </div>
  );
}