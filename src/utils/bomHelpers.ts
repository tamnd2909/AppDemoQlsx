import { ProductionPart, FlattenedTreeRow } from '../types/qtsx';

/**
 * Checks whether adding parentId -> childId creates a cycle in BOM
 */
export function wouldCreateBomCycle(
  parentId: string,
  childId: string,
  parts: ProductionPart[]
): boolean {
  if (parentId === childId) return true;
  const visited = new Set<string>();
  const queue = [childId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === parentId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    const part = parts.find((p) => p.id === curr);
    if (part) {
      for (const b of part.bomItems) {
        if (!visited.has(b.childPartId)) queue.push(b.childPartId);
      }
    }
  }
  return false;
}

/**
 * Builds visible Tree Table rows for root parts with unlimited BOM nesting levels.
 * Cumulative quantityPerSet is computed down from the root assembly!
 * Formula: Số lượng/chi tiết = Số lượng/bộ × Số lượng/đơn hàng (của gốc).
 */
export function buildTreeTableRows(
  rootParts: ProductionPart[],
  allParts: ProductionPart[],
  expandedKeys: Set<string>
): FlattenedTreeRow[] {
  const rows: FlattenedTreeRow[] = [];

  function walk(
    part: ProductionPart,
    level: number,
    parentRowKey: string | null,
    rootPartId: string,
    cumulativePerSet: number,
    rootOrderQty: number,
    pathKey: string,
    visitedInBranch: Set<string>
  ) {
    const hasChildren = part.bomItems.length > 0;
    const totalPartQuantity = cumulativePerSet * rootOrderQty;

    rows.push({
      rowKey: pathKey,
      part,
      level,
      parentRowKey,
      rootPartId,
      isAssembly: hasChildren,
      hasChildren,
      quantityPerSet: cumulativePerSet,
      orderQuantity: rootOrderQty,
      totalPartQuantity,
    });

    if (hasChildren && expandedKeys.has(pathKey)) {
      const nextVisited = new Set(visitedInBranch);
      nextVisited.add(part.id);

      part.bomItems.forEach((bom, idx) => {
        if (nextVisited.has(bom.childPartId)) return;
        const childPart = allParts.find((p) => p.id === bom.childPartId);
        if (!childPart) return;
        walk(
          childPart,
          level + 1,
          pathKey,
          rootPartId,
          cumulativePerSet * bom.quantityPerSet,
          rootOrderQty,
          `${pathKey}__${childPart.id}_${idx}`,
          nextVisited
        );
      });
    }
  }

  rootParts.forEach((root) => {
    walk(root, 0, null, root.id, 1, root.orderQuantity, `root_${root.id}`, new Set());
  });

  return rows;
}

/**
 * Expands an assembly (or single part) into the exact list of rows to display in JobAssignmentModal.
 * - Independent part: returns only that part (1 row)
 * - Child part row: returns only that child part (1 row)
 * - Assembly row: returns full multi-level BOM items with cumulative quantityPerSet and totalPartQuantity
 */
export function collectModalScopeRows(
  targetRow: FlattenedTreeRow,
  allParts: ProductionPart[]
): FlattenedTreeRow[] {
  if (!targetRow.hasChildren) {
    return [targetRow];
  }

  const results: FlattenedTreeRow[] = [];

  function walk(
    part: ProductionPart,
    level: number,
    parentRowKey: string | null,
    cumulativePerSet: number,
    baseOrderQty: number,
    pathKey: string,
    visited: Set<string>
  ) {
    const hasChildren = part.bomItems.length > 0;
    results.push({
      rowKey: pathKey,
      part,
      level,
      parentRowKey,
      rootPartId: targetRow.part.id,
      isAssembly: hasChildren,
      hasChildren,
      quantityPerSet: cumulativePerSet,
      orderQuantity: baseOrderQty,
      totalPartQuantity: cumulativePerSet * baseOrderQty,
    });

    if (hasChildren) {
      const nextVisited = new Set(visited);
      nextVisited.add(part.id);
      part.bomItems.forEach((bom, idx) => {
        if (nextVisited.has(bom.childPartId)) return;
        const child = allParts.find((p) => p.id === bom.childPartId);
        if (!child) return;
        walk(
          child,
          level + 1,
          pathKey,
          cumulativePerSet * bom.quantityPerSet,
          baseOrderQty,
          `${pathKey}__${child.id}_${idx}`,
          nextVisited
        );
      });
    }
  }

  walk(
    targetRow.part,
    0,
    null,
    targetRow.quantityPerSet,
    targetRow.orderQuantity,
    `scope_${targetRow.rowKey}`,
    new Set()
  );

  return results;
}
