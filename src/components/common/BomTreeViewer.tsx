import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronRight, Box, Layers, Component } from 'lucide-react';
import { BomTreeNode } from '../../types/qtsx';

interface BomTreeViewerProps {
  root: BomTreeNode | null;
  selectedKey?: string;
  onSelectNode?: (node: BomTreeNode) => void;
  defaultExpandAll?: boolean;
  showExpandControls?: boolean;
}

function collectAllKeys(node: BomTreeNode | null): string[] {
  if (!node) return [];
  const keys = [node.key];
  for (const ch of node.children) {
    keys.push(...collectAllKeys(ch));
  }
  return keys;
}

export const BomTreeViewer: React.FC<BomTreeViewerProps> = ({
  root,
  selectedKey,
  onSelectNode,
  defaultExpandAll = true,
  showExpandControls = true,
}) => {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() =>
    defaultExpandAll && root ? new Set(collectAllKeys(root)) : new Set(root ? [root.key] : [])
  );

  useEffect(() => {
    if (root && defaultExpandAll) {
      setExpandedKeys(new Set(collectAllKeys(root)));
    } else if (root) {
      setExpandedKeys(new Set([root.key]));
    }
  }, [root, defaultExpandAll]);

  if (!root) {
    return (
      <div className="p-6 text-center text-[13px] text-slate-500 border border-dashed border-slate-300 rounded">
        Chưa có dữ liệu cấu trúc để hiển thị.
      </div>
    );
  }

  const toggleKey = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => setExpandedKeys(new Set(collectAllKeys(root)));
  const collapseAll = () => setExpandedKeys(new Set([root.key]));

  const renderNode = (node: BomTreeNode, level: number): React.ReactNode => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedKeys.has(node.key);
    const isSelected = selectedKey === node.key;

    const TypeIcon =
      node.nodeType === 'san-pham' ? (
        <Box className="w-4 h-4 text-[#1B3A6B] shrink-0" />
      ) : node.nodeType === 'cum' ? (
        <Layers className="w-4 h-4 text-[#3265B4] shrink-0" />
      ) : (
        <Component className="w-4 h-4 text-slate-600 shrink-0" />
      );

    const typeLabel =
      node.nodeType === 'san-pham' ? 'Sản phẩm' : node.nodeType === 'cum' ? 'Cụm' : 'Chi tiết';

    return (
      <div key={node.key} className="select-none">
        <div
          style={{ paddingLeft: `${level * 22 + 8}px` }}
          className={`flex items-center gap-2 py-1.5 pr-3 rounded text-[13px] transition-colors cursor-pointer ${
            isSelected
              ? 'bg-[#E6F0FA] text-[#1B3A6B] font-medium'
              : 'hover:bg-slate-100/80 text-slate-800'
          }`}
          onClick={() => onSelectNode?.(node)}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleKey(node.key);
              }}
              className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-200 text-slate-500 shrink-0"
              aria-label={isExpanded ? 'Thu gọn nhánh' : 'Mở rộng nhánh'}
            >
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <span className="w-5 h-5 inline-block shrink-0" />
          )}

          {TypeIcon}

          <span className="font-mono-code text-[12px] font-semibold text-[#3265B4] shrink-0">
            {node.ma}
          </span>

          <span className="truncate font-medium text-slate-800">{node.ten}</span>

          {level > 0 && (
            <span className="font-mono-code text-[12px] font-semibold text-slate-900 shrink-0 ml-1">
              × {node.soLuong}
            </span>
          )}

          <span className="ml-auto flex items-center gap-2 text-[12px] text-slate-500 shrink-0 whitespace-nowrap">
            <span>{typeLabel}</span>
            {node.nodeType === 'chi-tiet' && (
              <>
                <span aria-hidden="true">·</span>
                <span>{node.congDoanTen || 'Chưa phân công đoạn'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-medium text-slate-700">
                  {node.soBuocGiaCong ?? 0} bước
                </span>
              </>
            )}
          </span>
        </div>

        {hasChildren && isExpanded && (
          <div className="relative">
            {node.children.map((ch) => renderNode(ch, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="border border-slate-200 rounded-md bg-white overflow-hidden">
      {showExpandControls && (
        <div className="px-3.5 py-2 bg-[#F3F6FA] border-b border-slate-200 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-semibold text-slate-700">
            Cây cấu trúc nhiều cấp
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              Mở rộng tất cả
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              Thu gọn tất cả
            </button>
          </div>
        </div>
      )}
      <div className="p-2.5 overflow-x-auto">{renderNode(root, 0)}</div>
    </div>
  );
};
