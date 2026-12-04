"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type CellPos = { row: number; col: number };

type GridContextValue = {
  focus: CellPos | null;
  editing: CellPos | null;
  setFocus: (pos: CellPos) => void;
  startEdit: (pos: CellPos) => void;
  stopEdit: () => void;
  moveFocus: (dRow: number, dCol: number) => void;
  moveFocusEditable: (delta: number) => void;
  rowCount: number;
  colCount: number;
  isEditable: (row: number, col: number) => boolean;
  registerEditable: (row: number, col: number, editable: boolean) => void;
};

const EditableGridContext = createContext<GridContextValue | null>(null);

function useGrid() {
  const ctx = useContext(EditableGridContext);
  if (!ctx) {
    throw new Error("EditableGridCell must be used inside EditableGrid");
  }
  return ctx;
}

function posKey(pos: CellPos) {
  return `${pos.row}:${pos.col}`;
}

export function EditableGrid({
  rowCount,
  colCount,
  className,
  children,
}: {
  rowCount: number;
  colCount: number;
  className?: string;
  children: ReactNode;
}) {
  const [focus, setFocusState] = useState<CellPos | null>(null);
  const [editing, setEditing] = useState<CellPos | null>(null);
  const editableRef = useRef<Map<string, boolean>>(new Map());
  const [, bump] = useState(0);

  const isEditable = useCallback((row: number, col: number) => {
    return editableRef.current.get(posKey({ row, col })) === true;
  }, []);

  const registerEditable = useCallback(
    (row: number, col: number, editable: boolean) => {
      const key = posKey({ row, col });
      const prev = editableRef.current.get(key);
      if (prev === editable) return;
      editableRef.current.set(key, editable);
      bump((n) => n + 1);
    },
    [],
  );

  const setFocus = useCallback((pos: CellPos) => {
    setFocusState(pos);
  }, []);

  const startEdit = useCallback(
    (pos: CellPos) => {
      if (!isEditable(pos.row, pos.col)) return;
      setFocusState(pos);
      setEditing(pos);
    },
    [isEditable],
  );

  const stopEdit = useCallback(() => {
    setEditing(null);
  }, []);

  const moveFocus = useCallback(
    (dRow: number, dCol: number) => {
      setFocusState((current) => {
        const base = current ?? { row: 0, col: 0 };
        const next = {
          row: Math.max(0, Math.min(rowCount - 1, base.row + dRow)),
          col: Math.max(0, Math.min(colCount - 1, base.col + dCol)),
        };
        return next;
      });
      setEditing(null);
    },
    [rowCount, colCount],
  );

  const moveFocusEditable = useCallback(
    (delta: number) => {
      const cells: CellPos[] = [];
      for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < colCount; c++) {
          if (isEditable(r, c)) cells.push({ row: r, col: c });
        }
      }
      if (cells.length === 0) return;
      const current = focus ?? editing;
      const idx = current
        ? cells.findIndex((p) => p.row === current.row && p.col === current.col)
        : -1;
      const nextIdx =
        idx < 0
          ? delta > 0
            ? 0
            : cells.length - 1
          : (idx + delta + cells.length) % cells.length;
      const next = cells[nextIdx]!;
      setFocusState(next);
      setEditing(null);
    },
    [rowCount, colCount, focus, editing, isEditable],
  );

  const value = useMemo<GridContextValue>(
    () => ({
      focus,
      editing,
      setFocus,
      startEdit,
      stopEdit,
      moveFocus,
      moveFocusEditable,
      rowCount,
      colCount,
      isEditable,
      registerEditable,
    }),
    [
      focus,
      editing,
      setFocus,
      startEdit,
      stopEdit,
      moveFocus,
      moveFocusEditable,
      rowCount,
      colCount,
      isEditable,
      registerEditable,
    ],
  );

  return (
    <EditableGridContext.Provider value={value}>
      <div
        className={cn(
          "-mx-3 overflow-hidden border-y border-[var(--border)] bg-[var(--panel)] sm:-mx-5 lg:-mx-6",
          className,
        )}
      >
        {children}
      </div>
    </EditableGridContext.Provider>
  );
}

export function EditableGridHeader({
  className,
  children,
  showFrom = "lg",
}: {
  className?: string;
  children: ReactNode;
  /** Minimum viewport width before the header grid is shown (issues list uses xl). */
  showFrom?: "lg" | "xl";
}) {
  const gridAt = showFrom === "xl" ? "xl:grid" : "lg:grid";
  return (
    <div
      className={cn(
        "hidden items-center gap-3 border-b border-[var(--border)] bg-[var(--grid-hover)] px-[var(--row-px)] py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]",
        gridAt,
        className,
      )}
    >
      {children}
    </div>
  );
}

export function EditableGridRow({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-b border-[var(--border)]/80 last:border-b-0 transition-colors hover:bg-[var(--grid-hover)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export type CellEditorApi = {
  close: () => void;
};

type EditorSlot = ReactNode | ((api: CellEditorApi) => ReactNode);

export function EditableGridCell({
  rowIndex,
  colIndex,
  editable = false,
  editOnDoubleClick = false,
  className,
  display,
  editor,
}: {
  rowIndex: number;
  colIndex: number;
  editable?: boolean;
  /** Title cells: navigate on click; edit only on double-click when editable */
  editOnDoubleClick?: boolean;
  className?: string;
  display: ReactNode;
  editor?: EditorSlot;
}) {
  const {
    focus,
    editing,
    setFocus,
    startEdit,
    stopEdit,
    moveFocus,
    moveFocusEditable,
    registerEditable,
  } = useGrid();
  const cellRef = useRef<HTMLDivElement>(null);
  const hasEditor = editor != null;
  const isFocused = focus?.row === rowIndex && focus?.col === colIndex;
  const isEditing =
    editing?.row === rowIndex && editing?.col === colIndex && hasEditor;

  useEffect(() => {
    registerEditable(rowIndex, colIndex, editable && hasEditor);
  }, [registerEditable, rowIndex, colIndex, editable, hasEditor]);

  useEffect(() => {
    if (isFocused && !isEditing) {
      cellRef.current?.focus({ preventScroll: true });
    }
  }, [isFocused, isEditing]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (isEditing) return;
    if (e.key === "Enter" || e.key === "F2") {
      if (editable && hasEditor && !editOnDoubleClick) {
        e.preventDefault();
        startEdit({ row: rowIndex, col: colIndex });
      }
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      moveFocusEditable(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveFocus(0, 1);
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveFocus(0, -1);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveFocus(1, 0);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      moveFocus(-1, 0);
    }
  }

  const editorNode =
    typeof editor === "function" ? editor({ close: stopEdit }) : editor;

  return (
    <div
      ref={cellRef}
      role="gridcell"
      tabIndex={isFocused ? 0 : -1}
      data-editable={editable ? "true" : "false"}
      aria-selected={isFocused}
      className={cn(
        "min-w-0 outline-none",
        editable && !editOnDoubleClick && "cursor-pointer",
        className,
      )}
      onClick={(e) => {
        e.stopPropagation();
        setFocus({ row: rowIndex, col: colIndex });
        if (editable && hasEditor && !editOnDoubleClick && !isEditing) {
          startEdit({ row: rowIndex, col: colIndex });
        }
      }}
      onDoubleClick={(e) => {
        if (!editOnDoubleClick || !editable || !hasEditor) return;
        e.preventDefault();
        e.stopPropagation();
        startEdit({ row: rowIndex, col: colIndex });
      }}
      onKeyDown={onKeyDown}
    >
      {isEditing ? (
        <div
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              stopEdit();
            }
          }}
        >
          {editorNode}
        </div>
      ) : (
        <div className="min-w-0 w-full max-w-full">{display}</div>
      )}
    </div>
  );
}

/** Mobile / stacked layout: same editors without spreadsheet keyboard nav. */
export function InlineEditable({
  editable = false,
  editOnDoubleClick = false,
  className,
  display,
  editor,
}: {
  editable?: boolean;
  editOnDoubleClick?: boolean;
  className?: string;
  display: ReactNode;
  editor?: EditorSlot;
}) {
  const [editing, setEditing] = useState(false);
  const hasEditor = editor != null;
  const close = useCallback(() => setEditing(false), []);
  const editorNode = typeof editor === "function" ? editor({ close }) : editor;

  if (editing && hasEditor) {
    return (
      <div
        className={className}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            close();
          }
        }}
      >
        {editorNode}
      </div>
    );
  }

  return (
    <div
      className={cn(
        editable && hasEditor && !editOnDoubleClick && "cursor-pointer",
        className,
      )}
      onClick={(e) => {
        if (!editable || !hasEditor || editOnDoubleClick) return;
        e.stopPropagation();
        setEditing(true);
      }}
      onDoubleClick={(e) => {
        if (!editOnDoubleClick || !editable || !hasEditor) return;
        e.preventDefault();
        e.stopPropagation();
        setEditing(true);
      }}
    >
      {display}
    </div>
  );
}

/** Standalone cell editor helpers for use inside EditableGridCell editor slot */

export function GridTextEditor({
  value,
  onSave,
  onCancel,
  disabled,
  className,
  minLength,
  maxLength,
}: {
  value: string;
  onSave: (next: string) => void | Promise<void>;
  onCancel: () => void;
  disabled?: boolean;
  className?: string;
  minLength?: number;
  maxLength?: number;
}) {
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipBlurCommit = useRef(false);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  async function commit() {
    const next = draft.trim();
    if (next === value.trim()) {
      onCancel();
      return;
    }
    if (minLength !== undefined && next.length < minLength) {
      onCancel();
      return;
    }
    setSaving(true);
    try {
      await onSave(next);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Input
      ref={inputRef}
      value={draft}
      disabled={disabled || saving}
      maxLength={maxLength}
      className={cn("h-8 min-h-8 px-2 text-sm", className)}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          skipBlurCommit.current = true;
          void commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          skipBlurCommit.current = true;
          onCancel();
        }
      }}
      onBlur={() => {
        if (skipBlurCommit.current) {
          skipBlurCommit.current = false;
          return;
        }
        void commit();
      }}
    />
  );
}

export type GridSelectOption = {
  value: string;
  label: ReactNode;
  textValue?: string;
  disabled?: boolean;
};

export function GridSelectEditor({
  value,
  options,
  onSave,
  onCancel,
  disabled,
  placeholder,
  className,
}: {
  value: string;
  options: GridSelectOption[];
  onSave: (next: string) => void | Promise<void>;
  onCancel: () => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const committedRef = useRef(false);
  const id = useId();

  async function commit(next: string) {
    if (next === value) {
      committedRef.current = true;
      onCancel();
      return;
    }
    committedRef.current = true;
    setSaving(true);
    try {
      await onSave(next);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Select
      value={value}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && !committedRef.current && !saving) {
          onCancel();
        }
      }}
      onValueChange={(next) => {
        void commit(next);
      }}
      disabled={disabled || saving}
    >
      <SelectTrigger
        id={id}
        className={cn("h-8 min-h-8 min-w-[11rem] px-2 text-sm", className)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="min-w-[11rem]">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            textValue={option.textValue}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Always-visible Select for grid cells (resting UI is the Select, not a badge). */
export function GridSelectControl({
  value,
  options,
  onSave,
  disabled,
  placeholder,
  className,
}: {
  value: string;
  options: GridSelectOption[];
  onSave: (next: string) => void | Promise<void>;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [saving, setSaving] = useState(false);
  const id = useId();

  async function commit(next: string) {
    if (next === value) return;
    setSaving(true);
    try {
      await onSave(next);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        void commit(next);
      }}
      disabled={disabled || saving}
    >
      <SelectTrigger
        id={id}
        variant="ghost"
        className={cn(
          "gap-1 text-sm",
          "disabled:cursor-default disabled:opacity-100 disabled:[&_svg]:hidden",
          "[&>span]:flex-none",
          className,
        )}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <SelectValue placeholder={placeholder}>
          {options.find((option) => option.value === value)?.textValue ??
            placeholder}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="min-w-[11rem]">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            textValue={option.textValue}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
