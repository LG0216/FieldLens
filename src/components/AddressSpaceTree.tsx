import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Eye,
  Folder,
  Gauge,
  Plus,
  Search,
  Terminal,
} from "lucide-react";
import { useFieldStore } from "../store/useFieldStore";
import { I18N } from "../lib/i18n";
import type { AddressNode } from "../types/field";

interface TreeNodeProps {
  node: AddressNode;
  depth: number;
  filter: string;
}

const TreeNodeItem: React.FC<TreeNodeProps> = ({ node, depth, filter }) => {
  const [expanded, setExpanded] = useState(true);
  const {
    selectedNodeId,
    watchedNodeIds,
    lang,
    setSelectedNodeId,
    toggleWatchNode,
  } = useFieldStore();
  const t = I18N[lang];

  const isSelected = selectedNodeId === node.node_id;
  const isWatched = watchedNodeIds.includes(node.node_id);
  const hasChildren = node.children.length > 0;

  const matchesSelf =
    !filter ||
    node.display_name.toLowerCase().includes(filter) ||
    node.node_id.toLowerCase().includes(filter);

  const matchingChildren = (n: AddressNode): boolean => {
    if (
      n.display_name.toLowerCase().includes(filter) ||
      n.node_id.toLowerCase().includes(filter)
    ) {
      return true;
    }
    return n.children.some(matchingChildren);
  };

  if (filter && !matchesSelf && !node.children.some(matchingChildren)) {
    return null;
  }

  const Icon =
    node.node_class === "object"
      ? depth === 0
        ? Cpu
        : Folder
      : node.node_class === "method"
        ? Terminal
        : Gauge;

  const iconColor =
    node.node_class === "object"
      ? "text-amber-400"
      : node.node_class === "method"
        ? "text-purple-400"
        : "text-emerald-400";

  return (
    <div>
      <div
        onClick={() => setSelectedNodeId(node.node_id)}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        className={`group pr-2 py-1 flex items-center justify-between gap-1 text-xs cursor-pointer transition-colors ${
          isSelected
            ? "bg-emerald-500/15 text-emerald-200"
            : "hover:bg-slate-900 text-slate-300"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((v) => !v);
              }}
              className="text-slate-500 hover:text-slate-200"
            >
              {expanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-3.5" />
          )}
          <Icon className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
          <span className="truncate font-mono text-[11px]">
            {node.display_name}
          </span>
        </div>

        {node.node_class === "variable" && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleWatchNode(node.node_id);
            }}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 flex items-center gap-0.5 ${
              isWatched
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "opacity-0 group-hover:opacity-100 bg-slate-800 hover:bg-slate-700 text-slate-300"
            }`}
          >
            {isWatched ? (
              <>
                <Eye className="w-2.5 h-2.5" /> {t.watching}
              </>
            ) : (
              <>
                <Plus className="w-2.5 h-2.5" /> {t.watch}
              </>
            )}
          </button>
        )}
      </div>

      {hasChildren && expanded && (
        <div>
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.node_id}
              node={child}
              depth={depth + 1}
              filter={filter}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const AddressSpaceTree: React.FC = () => {
  const { addressSpace, lang } = useFieldStore();
  const t = I18N[lang];
  const [query, setQuery] = useState("");

  return (
    <aside className="w-[290px] bg-slate-950 border-r border-slate-800 flex flex-col shrink-0">
      <div className="h-9 px-3 bg-slate-900/70 border-b border-slate-800 flex items-center justify-between text-xs shrink-0">
        <span className="font-medium text-slate-200">{t.addressSpace}</span>
      </div>

      <div className="p-2 border-b border-slate-800/80 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchNodes}
            className="w-full bg-slate-900 border border-slate-800 rounded pl-7 pr-2 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {addressSpace.map((root) => (
          <TreeNodeItem
            key={root.node_id}
            node={root}
            depth={0}
            filter={query.trim().toLowerCase()}
          />
        ))}
      </div>
    </aside>
  );
};
