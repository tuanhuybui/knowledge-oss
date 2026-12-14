import React, { useState, useCallback, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getSectionId } from '../utils/helpers';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical, Plus, Sparkles, Pencil, Check, X, Loader2, ChevronRight, FolderPlus, Trash2
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface DocSection {
  id?: string;
  title: string;
  content?: string;
  icon?: string;
  subsections?: DocSection[];
}

interface FlatItem {
  id: string;
  title: string;
  content: string;
  icon?: string;
  depth: number;
  parentId: string | null;
}

// ─── Tree helpers ─────────────────────────────────────────────────────────────

const flattenTree = (
  sections: DocSection[],
  depth = 0,
  parentId: string | null = null
): FlatItem[] => {
  const result: FlatItem[] = [];
  for (const sec of sections) {
    const id = sec.id || getSectionId(sec, parentId);
    result.push({
      id,
      title: sec.title,
      content: sec.content || '',
      icon: sec.icon,
      depth,
      parentId,
    });
    if (sec.subsections?.length) {
      result.push(...flattenTree(sec.subsections, depth + 1, id));
    }
  }
  return result;
};

const buildTree = (flat: FlatItem[]): DocSection[] => {
  const nodes = new Map<string, DocSection & { subsections: DocSection[] }>();
  for (const item of flat) {
    nodes.set(item.id, {
      id: item.id,
      title: item.title,
      content: item.content,
      icon: item.icon,
      subsections: [],
    });
  }
  const roots: DocSection[] = [];
  for (const item of flat) {
    const node = nodes.get(item.id)!;
    if (item.parentId && nodes.has(item.parentId)) {
      nodes.get(item.parentId)!.subsections!.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
};

/** After reordering, recompute parentId of every item based on depth adjacency. */
const updateParentIds = (items: FlatItem[]): FlatItem[] =>
  items.map((item, i) => {
    if (item.depth === 0) return { ...item, parentId: null };
    for (let j = i - 1; j >= 0; j--) {
      if (items[j].depth === item.depth - 1) {
        return { ...item, parentId: items[j].id };
      }
    }
    // No valid parent → promote to root
    return { ...item, depth: 0, parentId: null };
  });

/** Get all descendant IDs of an item in the flat list. */
const getDescendantIds = (flat: FlatItem[], parentId: string): string[] => {
  const ids: string[] = [];
  let depth: number | null = null;
  let collecting = false;
  for (const item of flat) {
    if (item.id === parentId) {
      depth = item.depth;
      collecting = true;
      continue;
    }
    if (collecting) {
      if (item.depth > depth!) {
        ids.push(item.id);
      } else {
        break;
      }
    }
  }
  return ids;
};

// ─── Heading helper ───────────────────────────────────────────────────────────

const flattenText = (node: any): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(flattenText).join('');
  if (node.props?.children) return flattenText(node.props.children);
  return String(node);
};

const generateSlug = (children: React.ReactNode) =>
  flattenText(children)
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');

// ─── Sortable item ────────────────────────────────────────────────────────────

interface SortableItemProps {
  item: FlatItem;
  theme: 'dark' | 'light';
  isEditing: boolean;
  isEnhancing: boolean;
  editTitle: string;
  editContent: string;
  setEditTitle: (v: string) => void;
  setEditContent: (v: string) => void;
  onStartEdit: (id: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onEnhance: (id: string) => void;
  onAddChild: (parentId: string) => void;
  onDelete: (id: string) => void;
  isDragOverlay?: boolean;
}

const INDENT = 28;

const SortableItem: React.FC<SortableItemProps> = ({
  item, theme, isEditing, isEnhancing,
  editTitle, editContent, setEditTitle, setEditContent,
  onStartEdit, onSaveEdit, onCancelEdit, onEnhance, onAddChild, onDelete,
  isDragOverlay = false,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isDragOverlay ? undefined : transition,
    opacity: isDragging && !isDragOverlay ? 0.3 : 1,
  };

  const headingClass = item.depth === 0
    ? 'text-[28px] md:text-[36px] font-black tracking-tight text-[var(--header-text)] uppercase'
    : item.depth === 1
    ? 'text-[22px] font-bold tracking-tight text-[var(--header-text)]'
    : 'text-[18px] font-semibold text-[var(--text-main)]';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={`group relative ${isDragging ? 'z-50' : ''}`}
    >
      <div
        style={{ paddingLeft: `${item.depth * INDENT}px` }}
        className={`relative flex flex-col gap-3 py-5 ${
          item.depth > 0
            ? 'border-l border-[var(--border)]/40 pl-4'
            : ''
        } ${isDragging && !isDragOverlay ? 'bg-[var(--accent)]/5 rounded-xl' : ''}`}
      >
        {/* ── Action Bar (visible on hover) ── */}
        {!isDragOverlay && (
          <div className="absolute top-4 right-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-150 z-20">
            {/* Drag handle */}
            <button
              {...listeners}
              className="p-1.5 rounded-lg cursor-grab active:cursor-grabbing text-[var(--text-dim)] hover:text-[var(--text-main)] hover:bg-[var(--btn-hover)] transition-colors"
              title="Kéo để sắp xếp"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </button>

            {/* Add child */}
            <button
              onClick={() => onAddChild(item.id)}
              className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors"
              title="Thêm mục con"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>

            {/* Enhance */}
            <button
              onClick={() => onEnhance(item.id)}
              disabled={isEnhancing}
              className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-purple-400 hover:bg-purple-500/10 transition-colors disabled:opacity-40"
              title="Enhance với AI"
            >
              {isEnhancing
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <Sparkles className="w-3.5 h-3.5" />
              }
            </button>

            {/* Edit */}
            {!isEditing && (
              <button
                onClick={() => onStartEdit(item.id)}
                className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--text-main)] hover:bg-[var(--btn-hover)] transition-colors"
                title="Chỉnh sửa"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Delete */}
            <button
              onClick={() => onDelete(item.id)}
              className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-red-400 hover:bg-red-500/10 transition-colors"
              title="Xóa"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ── Editing mode ── */}
        {isEditing && !isDragOverlay ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={editTitle}
                onChange={e => setEditTitle(e.target.value)}
                className={`${headingClass} bg-transparent border-b-2 border-[var(--accent)] outline-none w-full pb-1 placeholder:opacity-30`}
                placeholder="Tiêu đề..."
                onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); if (e.key === 'Escape') onCancelEdit(); }}
              />
              <button onClick={onSaveEdit} className="p-1.5 rounded-lg bg-[var(--accent)] text-[var(--bg)] shrink-0">
                <Check className="w-3.5 h-3.5" />
              </button>
              <button onClick={onCancelEdit} className="p-1.5 rounded-lg bg-[var(--btn-hover)] text-[var(--text-dim)] shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              value={editContent}
              onChange={e => setEditContent(e.target.value)}
              rows={8}
              className="w-full bg-[var(--btn-hover)]/30 border border-[var(--border)] rounded-xl p-4 font-mono text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-y min-h-[120px]"
              placeholder="Nội dung Markdown..."
            />
          </div>
        ) : (
          /* ── View mode ── */
          <>
            <div
              className="cursor-pointer"
              onClick={() => !isDragOverlay && onStartEdit(item.id)}
              title="Click để chỉnh sửa tiêu đề"
            >
              <span className={`${headingClass} hover:opacity-70 transition-opacity`}>
                {item.title || <em className="opacity-30 font-normal">Chưa có tiêu đề...</em>}
              </span>
            </div>

            {/* Skeleton loading while AI is enhancing */}
            {isEnhancing ? (
              <div className="flex flex-col gap-2 mt-1 animate-pulse">
                <div className="flex items-center gap-2 mb-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400 shrink-0" />
                  <span className="text-xs text-purple-400 font-medium">AI đang viết lại nội dung...</span>
                </div>
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-full" />
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-11/12" />
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-10/12" />
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-4/5" />
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-full" />
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-9/12" />
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-11/12" />
                <div className="h-3 bg-[var(--btn-hover)] rounded-full w-3/4" />
                <div className="h-8 bg-[var(--btn-hover)] rounded-lg w-1/2 mt-1" />
              </div>
            ) : item.content ? (
              <div
                className={`prose ${theme === 'dark' ? 'prose-invert' : ''} max-w-none document-view-content cursor-pointer`}
                onClick={() => !isDragOverlay && onStartEdit(item.id)}
                title="Click để chỉnh sửa nội dung"
              >
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children }) => <h1 id={generateSlug(children)}>{children}</h1>,
                    h2: ({ children }) => <h2 id={generateSlug(children)}>{children}</h2>,
                    h3: ({ children }) => <h3 id={generateSlug(children)}>{children}</h3>,
                    h4: ({ children }) => <h4 id={generateSlug(children)}>{children}</h4>,
                    h5: ({ children }) => <h5 id={generateSlug(children)}>{children}</h5>,
                    h6: ({ children }) => <h6 id={generateSlug(children)}>{children}</h6>,
                  }}
                >
                  {item.content}
                </ReactMarkdown>
              </div>
            ) : !isDragOverlay ? (
              <div
                className="text-[var(--text-dim)] opacity-30 text-sm italic cursor-pointer hover:opacity-60 transition-opacity border border-dashed border-[var(--border)] rounded-lg py-3 px-4"
                onClick={() => onStartEdit(item.id)}
              >
                Chưa có nội dung. Click để thêm...
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
};

// ─── EditableWiki (editable flat-list DnD mode) ───────────────────────────────

const API_URL = import.meta.env.VITE_API_URL || '';

interface EditableWikiProps {
  sections: DocSection[];
  theme: 'dark' | 'light';
  lang: string;
  onUpdate: (newSections: DocSection[]) => void;
}

const EditableWiki: React.FC<EditableWikiProps> = ({ sections, theme, lang, onUpdate }) => {
  const { getHeaders, userApiKey } = useWorkspace();
  const [flatItems, setFlatItems] = useState<FlatItem[]>(() => flattenTree(sections));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [enhancingId, setEnhancingId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [projectedDepth, setProjectedDepth] = useState<number | null>(null);
  const dragStartXRef = useRef<number>(0);

  // Sync if parent sections change (e.g. after save)
  useEffect(() => {
    setFlatItems(flattenTree(sections));
  }, [sections]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // ── Drag handlers ──

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    dragStartXRef.current = (event.activatorEvent as PointerEvent).clientX ?? 0;
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const xDelta = (event.activatorEvent as PointerEvent).clientX - dragStartXRef.current;
    const depthChange = Math.round(xDelta / 32);
    const activeItem = flatItems.find(f => f.id === event.active.id);
    if (activeItem) {
      const newDepth = Math.max(0, activeItem.depth + depthChange);
      setProjectedDepth(newDepth);
    }
  }, [flatItems]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over, activatorEvent } = event;
    setActiveId(null);
    setProjectedDepth(null);

    if (!over || active.id === over.id) return;

    const oldIndex = flatItems.findIndex(f => f.id === active.id);
    const newIndex = flatItems.findIndex(f => f.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    // Calculate depth change from horizontal drag
    const xDelta = (activatorEvent as PointerEvent).clientX - dragStartXRef.current;
    const depthChange = Math.round(xDelta / 32);
    const activeItem = flatItems[oldIndex];
    const newDepth = Math.max(0, Math.min(activeItem.depth + depthChange, 5));

    // Move item (and its descendants) to new position
    const descendantIds = getDescendantIds(flatItems, active.id as string);
    const movedIds = [active.id as string, ...descendantIds];

    const movedItems = flatItems.filter(f => movedIds.includes(f.id));
    const remainingItems = flatItems.filter(f => !movedIds.includes(f.id));

    // Apply depth delta to moved items
    const depthDelta = newDepth - activeItem.depth;
    const adjustedMovedItems = movedItems.map(m => ({
      ...m,
      depth: Math.max(0, m.depth + depthDelta),
    }));

    // Insert at new position
    const targetIndex = remainingItems.findIndex(f => f.id === over.id);
    const insertAt = targetIndex === -1 ? remainingItems.length : targetIndex;
    const newFlat = [
      ...remainingItems.slice(0, insertAt),
      ...adjustedMovedItems,
      ...remainingItems.slice(insertAt),
    ];

    const updated = updateParentIds(newFlat);
    setFlatItems(updated);
    onUpdate(buildTree(updated));
  }, [flatItems, onUpdate]);

  // ── Edit handlers ──

  const handleStartEdit = useCallback((id: string) => {
    const item = flatItems.find(f => f.id === id);
    if (!item) return;
    setEditingId(id);
    setEditTitle(item.title);
    setEditContent(item.content);
  }, [flatItems]);

  const handleSaveEdit = useCallback(() => {
    if (!editingId) return;
    const updated = flatItems.map(f =>
      f.id === editingId ? { ...f, title: editTitle, content: editContent } : f
    );
    setFlatItems(updated);
    onUpdate(buildTree(updated));
    setEditingId(null);
  }, [editingId, editTitle, editContent, flatItems, onUpdate]);

  const handleCancelEdit = useCallback(() => {
    setEditingId(null);
  }, []);

  // ── Add child ──

  const handleAddChild = useCallback((parentId: string) => {
    const parentItem = flatItems.find(f => f.id === parentId);
    if (!parentItem) return;
    const newDepth = parentItem.depth + 1;
    const newId = `new-${Date.now()}`;
    const newItem: FlatItem = {
      id: newId, title: 'Mục mới', content: '', depth: newDepth, parentId,
    };
    // Insert after last descendant of this parent
    const descendants = getDescendantIds(flatItems, parentId);
    const insertAfterIndex = descendants.length > 0
      ? flatItems.findIndex(f => f.id === descendants[descendants.length - 1])
      : flatItems.findIndex(f => f.id === parentId);

    const updated = [
      ...flatItems.slice(0, insertAfterIndex + 1),
      newItem,
      ...flatItems.slice(insertAfterIndex + 1),
    ];
    setFlatItems(updated);
    onUpdate(buildTree(updated));
    // Auto-open edit mode
    setTimeout(() => handleStartEdit(newId), 50);
  }, [flatItems, onUpdate, handleStartEdit]);

  // Add top-level section
  const handleAddTopLevel = useCallback(() => {
    const newId = `new-${Date.now()}`;
    const newItem: FlatItem = {
      id: newId, title: 'Phần mới', content: '', depth: 0, parentId: null,
    };
    const updated = [...flatItems, newItem];
    setFlatItems(updated);
    onUpdate(buildTree(updated));
    setTimeout(() => handleStartEdit(newId), 50);
  }, [flatItems, onUpdate, handleStartEdit]);

  // ── Delete ──

  const handleDelete = useCallback((id: string) => {
    const descendantIds = getDescendantIds(flatItems, id);
    const toRemove = new Set([id, ...descendantIds]);
    const updated = flatItems.filter(f => !toRemove.has(f.id));
    setFlatItems(updated);
    onUpdate(buildTree(updated));
    if (editingId === id) setEditingId(null);
  }, [flatItems, onUpdate, editingId]);

  // ── Enhance with AI ──

  const handleEnhance = useCallback(async (id: string) => {
    const item = flatItems.find(f => f.id === id);
    if (!item || !item.content.trim()) return;
    setEnhancingId(id);
    try {
      const authHeaders = await getHeaders();
      const res = await fetch(`${API_URL}/api/ai/enhance-section`, {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: item.content, title: item.title, language: lang, apiKey: userApiKey }),
      });
      if (res.ok && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let enhanced = '';
        // Skeleton UI is already showing (isEnhancing=true), content area is hidden.
        // We accumulate here and only update state as chunks arrive.
        
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.type === 'text' && data.content) {
                  enhanced += data.content;
                  setFlatItems(prev => prev.map(f =>
                    f.id === id ? { ...f, content: enhanced } : f
                  ));
                } else if (data.type === 'error') {
                  console.error('Enhance API error:', data.content);
                }
              } catch (e) {
                // Ignore incomplete JSON chunks (though split by \n should usually be complete)
              }
            }
          }
        }
        
        // Apply final accumulated content and save
        const finalFlat = flatItems.map(f =>
          f.id === id ? { ...f, content: enhanced } : f
        );
        setFlatItems(finalFlat);
        onUpdate(buildTree(finalFlat));

      } else {
        // Fallback to /api/ai/format (which is still JSON for now)
        const res2 = await fetch(`${API_URL}/api/ai/format`, {
          method: 'POST',
          headers: {
            ...authHeaders,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ text: item.content, language: lang, apiKey: userApiKey }),
        });
        if (res2.ok) {
          const data2 = await res2.json();
          const enhanced = data2.text || item.content;
          const updated = flatItems.map(f =>
            f.id === id ? { ...f, content: enhanced } : f
          );
          setFlatItems(updated);
          onUpdate(buildTree(updated));
        }
      }
    } catch (err) {
      console.error('Enhance error:', err);
    } finally {
      setEnhancingId(null);
    }
  }, [flatItems, lang, onUpdate, getHeaders, userApiKey]);

  const activeItem = flatItems.find(f => f.id === activeId);

  return (
    <div className="flex flex-col gap-0">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={flatItems.map(f => f.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col divide-y divide-[var(--border)]/20">
            {flatItems.map(item => (
              <SortableItem
                key={item.id}
                item={item}
                theme={theme}
                isEditing={editingId === item.id}
                isEnhancing={enhancingId === item.id}
                editTitle={editTitle}
                editContent={editContent}
                setEditTitle={setEditTitle}
                setEditContent={setEditContent}
                onStartEdit={handleStartEdit}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onEnhance={handleEnhance}
                onAddChild={handleAddChild}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </SortableContext>

        <DragOverlay dropAnimation={null}>
          {activeItem ? (
            <div className="shadow-2xl rounded-xl border border-[var(--accent)]/30 bg-[var(--surface)] overflow-hidden opacity-90 pointer-events-none">
              <SortableItem
                item={activeItem}
                theme={theme}
                isEditing={false}
                isEnhancing={false}
                editTitle=""
                editContent=""
                setEditTitle={() => {}}
                setEditContent={() => {}}
                onStartEdit={() => {}}
                onSaveEdit={() => {}}
                onCancelEdit={() => {}}
                onEnhance={() => {}}
                onAddChild={() => {}}
                onDelete={() => {}}
                isDragOverlay
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Add top-level section button */}
      <button
        onClick={handleAddTopLevel}
        className="mt-6 flex items-center gap-2 text-[var(--text-dim)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/5 transition-all border border-dashed border-[var(--border)] hover:border-[var(--accent)]/40 rounded-xl py-3 px-4 text-[12px] font-medium"
      >
        <Plus className="w-4 h-4" />
        Thêm phần mới
      </button>
    </div>
  );
};

// ─── Read-only recursive wiki (for public portal) ─────────────────────────────

const ReadOnlyWiki: React.FC<{
  sections: DocSection[];
  level: number;
  parentId: string | null;
  theme: 'dark' | 'light';
}> = ({ sections, level, parentId, theme }) => {
  if (!sections || !Array.isArray(sections)) return null;
  return (
    <div className="space-y-24">
      {sections.map((section, idx) => {
        const sectionId = getSectionId(section, parentId);
        return (
          <section key={idx} id={sectionId} className="space-y-10 scroll-mt-24">
            <div className="flex flex-col gap-4">
              {level === 1 && idx === 0 ? (
                <h1 className="text-[32px] md:text-[40px] font-black tracking-tight text-[var(--header-text)] uppercase">
                  {section.title}
                </h1>
              ) : (
                <h2 className={`${level === 1 ? 'text-[32px] md:text-[40px] font-black' : 'text-[24px] font-bold'} tracking-tight text-[var(--header-text)] uppercase`}>
                  {section.title}
                </h2>
              )}
            </div>
            <div className={`prose ${theme === 'dark' ? 'prose-invert' : ''} max-w-none document-view-content`}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ children }) => <h1 id={generateSlug(children)}>{children}</h1>,
                  h2: ({ children }) => <h2 id={generateSlug(children)}>{children}</h2>,
                  h3: ({ children }) => <h3 id={generateSlug(children)}>{children}</h3>,
                  h4: ({ children }) => <h4 id={generateSlug(children)}>{children}</h4>,
                  h5: ({ children }) => <h5 id={generateSlug(children)}>{children}</h5>,
                  h6: ({ children }) => <h6 id={generateSlug(children)}>{children}</h6>,
                }}
              >
                {section.content || ''}
              </ReactMarkdown>
            </div>
            {section.subsections && section.subsections.length > 0 && (
              <div className="md:pl-12 pl-0 mt-8 md:mt-12 space-y-12 md:space-y-16">
                <ReadOnlyWiki
                  sections={section.subsections}
                  level={level + 1}
                  parentId={sectionId}
                  theme={theme}
                />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

// ─── Public entry point (RecursiveWiki) ──────────────────────────────────────

export interface RecursiveWikiProps {
  sections: DocSection[];
  level?: number;
  parentId?: string | null;
  theme?: 'dark' | 'light';
  // Editable mode
  editable?: boolean;
  lang?: string;
  onUpdate?: (newSections: DocSection[]) => void;
}

export const RecursiveWiki: React.FC<RecursiveWikiProps> = ({
  sections,
  level = 1,
  parentId = null,
  theme = 'dark',
  editable = false,
  lang = 'Vietnamese',
  onUpdate,
}) => {
  if (!sections || !Array.isArray(sections)) return null;

  if (editable && onUpdate) {
    return (
      <EditableWiki
        sections={sections}
        theme={theme}
        lang={lang}
        onUpdate={onUpdate}
      />
    );
  }

  return (
    <ReadOnlyWiki
      sections={sections}
      level={level}
      parentId={parentId}
      theme={theme}
    />
  );
};
