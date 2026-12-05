import {
  QtsxDatabase,
  ChiTietChaCon,
  CumChaCon,
  BomTreeNode,
  FlattenedPartRequirement,
  WhereUsedItem,
} from '../types/qtsx';

export function formatNumber(val: number | undefined | null): string {
  if (val === undefined || val === null || Number.isNaN(val)) return '0';
  return val.toLocaleString('vi-VN');
}

export function formatDimensions(l: number, w: number, t: number): string {
  return `${l} × ${w} × ${t} mm`;
}

export function getNowTimestamp(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/**
 * Checks whether adding parentId -> candidateChildId would create a self-reference or cycle.
 */
export function wouldCreatePartCycle(
  parentId: string,
  candidateChildId: string,
  links: ChiTietChaCon[]
): boolean {
  if (parentId === candidateChildId) return true;
  // BFS from candidateChildId following its descendants; if parentId is reachable, adding parent->child closes a cycle
  const visited = new Set<string>();
  const queue: string[] = [candidateChildId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === parentId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const link of links) {
      if (link.chiTietChaId === curr && !visited.has(link.chiTietConId)) {
        queue.push(link.chiTietConId);
      }
    }
  }
  return false;
}

export function wouldCreateAssemblyCycle(
  parentId: string,
  candidateChildId: string,
  links: CumChaCon[]
): boolean {
  if (parentId === candidateChildId) return true;
  const visited = new Set<string>();
  const queue: string[] = [candidateChildId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === parentId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const link of links) {
      if (link.cumChaId === curr && !visited.has(link.cumConId)) {
        queue.push(link.cumConId);
      }
    }
  }
  return false;
}

/**
 * Builds recursive BOM Tree for a Part (Chi tiết cha -> Chi tiết con)
 */
export function buildPartBomTree(
  db: QtsxDatabase,
  partId: string,
  qty = 1,
  pathPrefix = 'root',
  visitedIds = new Set<string>(),
  customChildLinks?: ChiTietChaCon[]
): BomTreeNode | null {
  const part = db.chiTiet.find((c) => c.id === partId);
  if (!part) return null;
  const stage = db.congDoan.find((cd) => cd.id === part.congDoanId);
  const material = db.vatLieu.find((vl) => vl.id === part.vatLieuId);
  const stepCount = db.buocGiaCong.filter((b) => b.chiTietId === part.id).length;

  const links = customChildLinks || db.chiTietChaCon;
  const nextVisited = new Set(visitedIds);
  nextVisited.add(partId);

  const children: BomTreeNode[] = [];
  const childLinks = links.filter((l) => l.chiTietChaId === partId);
  for (let i = 0; i < childLinks.length; i++) {
    const cl = childLinks[i];
    if (nextVisited.has(cl.chiTietConId)) continue;
    const childNode = buildPartBomTree(
      db,
      cl.chiTietConId,
      cl.soLuong,
      `${pathPrefix}_${partId}_${i}`,
      nextVisited,
      links
    );
    if (childNode) children.push(childNode);
  }

  return {
    key: `${pathPrefix}_${partId}`,
    nodeType: 'chi-tiet',
    id: part.id,
    ma: part.maChiTiet,
    ten: part.tenChiTiet,
    soLuong: qty,
    congDoanTen: stage?.ten || 'Chưa phân công đoạn',
    soBuocGiaCong: stepCount,
    vatLieuTen: material?.ten || '',
    children,
  };
}

/**
 * Builds recursive BOM Tree for a Sub-Assembly (Cụm -> Cụm con + Chi tiết cha -> Chi tiết con)
 */
export function buildAssemblyBomTree(
  db: QtsxDatabase,
  cumId: string,
  qty = 1,
  pathPrefix = 'root',
  visitedCumIds = new Set<string>(),
  customPartLinks?: { chiTietId: string; soLuong: number }[],
  customSubLinks?: { cumConId: string; soLuong: number }[]
): BomTreeNode | null {
  const assembly = db.cum.find((c) => c.id === cumId);
  if (!assembly) return null;

  const nextVisited = new Set(visitedCumIds);
  nextVisited.add(cumId);

  const children: BomTreeNode[] = [];

  // Child sub-assemblies
  const subLinks =
    customSubLinks ??
    db.cumChaCon
      .filter((l) => l.cumChaId === cumId)
      .map((l) => ({ cumConId: l.cumConId, soLuong: l.soLuong }));

  subLinks.forEach((sl, idx) => {
    if (nextVisited.has(sl.cumConId)) return;
    const subNode = buildAssemblyBomTree(
      db,
      sl.cumConId,
      sl.soLuong,
      `${pathPrefix}_sub_${idx}`,
      nextVisited
    );
    if (subNode) children.push(subNode);
  });

  // Direct parts of this assembly
  const partLinks =
    customPartLinks ??
    db.cumChiTiet
      .filter((l) => l.cumId === cumId)
      .map((l) => ({ chiTietId: l.chiTietId, soLuong: l.soLuong }));

  partLinks.forEach((pl, idx) => {
    const pNode = buildPartBomTree(db, pl.chiTietId, pl.soLuong, `${pathPrefix}_pt_${idx}`);
    if (pNode) children.push(pNode);
  });

  return {
    key: `${pathPrefix}_${cumId}`,
    nodeType: 'cum',
    id: assembly.id,
    ma: assembly.maCum,
    ten: assembly.tenCum,
    soLuong: qty,
    children,
  };
}

/**
 * Builds recursive BOM Tree for a Product
 */
export function buildProductBomTree(
  db: QtsxDatabase,
  sanPhamId: string,
  customCumLinks?: { cumId: string; soLuong: number }[],
  customPartLinks?: { chiTietId: string; soLuong: number }[]
): BomTreeNode | null {
  const sp = db.sanPham.find((s) => s.id === sanPhamId);
  if (!sp) return null;

  const children: BomTreeNode[] = [];

  const cumLinks =
    customCumLinks ??
    db.sanPhamCum
      .filter((l) => l.sanPhamId === sanPhamId)
      .map((l) => ({ cumId: l.cumId, soLuong: l.soLuong }));

  cumLinks.forEach((cl, idx) => {
    const cNode = buildAssemblyBomTree(db, cl.cumId, cl.soLuong, `sp_cum_${idx}`);
    if (cNode) children.push(cNode);
  });

  const partLinks =
    customPartLinks ??
    db.sanPhamChiTiet
      .filter((l) => l.sanPhamId === sanPhamId)
      .map((l) => ({ chiTietId: l.chiTietId, soLuong: l.soLuong }));

  partLinks.forEach((pl, idx) => {
    const pNode = buildPartBomTree(db, pl.chiTietId, pl.soLuong, `sp_pt_${idx}`);
    if (pNode) children.push(pNode);
  });

  return {
    key: `sp_${sp.id}`,
    nodeType: 'san-pham',
    id: sp.id,
    ma: sp.maSanPham,
    ten: sp.tenSanPham,
    soLuong: 1,
    children,
  };
}

/**
 * Aggregates and multiplies part quantities across all levels of a BOM Tree (for Assemblies & Products)
 */
export function flattenBomParts(rootNode: BomTreeNode | null): FlattenedPartRequirement[] {
  if (!rootNode) return [];
  const map = new Map<string, FlattenedPartRequirement>();

  function traverse(node: BomTreeNode, multiplier: number, pathLabel: string) {
    const effectiveQty = multiplier * node.soLuong;
    if (node.nodeType === 'chi-tiet') {
      const existing = map.get(node.id);
      if (existing) {
        existing.tongSoLuong += effectiveQty;
        if (pathLabel && !existing.nguonGoc.includes(pathLabel)) {
          existing.nguonGoc.push(pathLabel);
        }
      } else {
        map.set(node.id, {
          chiTietId: node.id,
          maChiTiet: node.ma,
          tenChiTiet: node.ten,
          congDoanTen: node.congDoanTen || '',
          vatLieuTen: node.vatLieuTen || '',
          soBuocGiaCong: node.soBuocGiaCong || 0,
          tongSoLuong: effectiveQty,
          nguonGoc: pathLabel ? [pathLabel] : [],
        });
      }
      for (const child of node.children) {
        traverse(child, effectiveQty, `${node.ma}`);
      }
    } else {
      for (const child of node.children) {
        traverse(child, node.nodeType === 'san-pham' ? 1 : effectiveQty, node.nodeType === 'san-pham' ? 'Trực tiếp' : node.ma);
      }
    }
  }

  for (const child of rootNode.children) {
    traverse(child, 1, rootNode.nodeType === 'san-pham' ? 'Trực tiếp' : rootNode.ma);
  }

  return Array.from(map.values()).sort((a, b) => a.maChiTiet.localeCompare(b.maChiTiet));
}

/**
 * Finds all Parent Parts, Assemblies, and Products where a Part is used (direct or indirect).
 */
export function getPartWhereUsed(db: QtsxDatabase, chiTietId: string): WhereUsedItem[] {
  const results: WhereUsedItem[] = [];
  const addedKeys = new Set<string>();

  // 1. Direct Parent Parts
  const directParentLinks = db.chiTietChaCon.filter((l) => l.chiTietConId === chiTietId);
  for (const link of directParentLinks) {
    const parent = db.chiTiet.find((c) => c.id === link.chiTietChaId);
    if (parent) {
      const key = `ct_direct_${parent.id}`;
      if (!addedKeys.has(key)) {
        addedKeys.add(key);
        results.push({
          id: key,
          loaiDoiTuong: 'Chi tiết cha',
          ma: parent.maChiTiet,
          ten: parent.tenChiTiet,
          soLuong: link.soLuong,
          quanHe: 'Trực tiếp',
          targetType: 'chi-tiet',
          targetId: parent.id,
        });
      }
    }
  }

  // Ancestor parts (indirect)
  const ancestorPartIds = new Set<string>();
  const queue = directParentLinks.map((l) => ({ id: l.chiTietChaId, qty: l.soLuong }));
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (ancestorPartIds.has(curr.id)) continue;
    ancestorPartIds.add(curr.id);
    const higherParents = db.chiTietChaCon.filter((l) => l.chiTietConId === curr.id);
    for (const hp of higherParents) {
      const parent = db.chiTiet.find((c) => c.id === hp.chiTietChaId);
      if (parent) {
        const key = `ct_indirect_${parent.id}`;
        if (!addedKeys.has(key) && !addedKeys.has(`ct_direct_${parent.id}`)) {
          addedKeys.add(key);
          results.push({
            id: key,
            loaiDoiTuong: 'Chi tiết cha',
            ma: parent.maChiTiet,
            ten: parent.tenChiTiet,
            soLuong: curr.qty * hp.soLuong,
            quanHe: 'Gián tiếp',
            targetType: 'chi-tiet',
            targetId: parent.id,
          });
        }
        queue.push({ id: parent.id, qty: curr.qty * hp.soLuong });
      }
    }
  }

  // 2. Assemblies (direct or via child part / sub-assembly)
  for (const cum of db.cum) {
    const tree = buildAssemblyBomTree(db, cum.id);
    const flattened = flattenBomParts(tree);
    const match = flattened.find((f) => f.chiTietId === chiTietId);
    if (match) {
      const isDirect = db.cumChiTiet.some((l) => l.cumId === cum.id && l.chiTietId === chiTietId);
      const key = `cum_${cum.id}`;
      if (!addedKeys.has(key)) {
        addedKeys.add(key);
        results.push({
          id: key,
          loaiDoiTuong: 'Cụm',
          ma: cum.maCum,
          ten: cum.tenCum,
          soLuong: match.tongSoLuong,
          quanHe: isDirect ? 'Trực tiếp' : 'Gián tiếp',
          targetType: 'cum',
          targetId: cum.id,
        });
      }
    }
  }

  // 3. Products (direct or via assemblies / child parts)
  for (const sp of db.sanPham) {
    const tree = buildProductBomTree(db, sp.id);
    const flattened = flattenBomParts(tree);
    const match = flattened.find((f) => f.chiTietId === chiTietId);
    if (match) {
      const isDirect = db.sanPhamChiTiet.some((l) => l.sanPhamId === sp.id && l.chiTietId === chiTietId);
      const key = `sp_${sp.id}`;
      if (!addedKeys.has(key)) {
        addedKeys.add(key);
        results.push({
          id: key,
          loaiDoiTuong: 'Sản phẩm',
          ma: sp.maSanPham,
          ten: sp.tenSanPham,
          soLuong: match.tongSoLuong,
          quanHe: isDirect ? 'Trực tiếp' : 'Gián tiếp',
          targetType: 'san-pham',
          targetId: sp.id,
        });
      }
    }
  }

  return results;
}

/**
 * Finds all Parent Assemblies and Products where a Sub-Assembly is used.
 */
export function getAssemblyWhereUsed(db: QtsxDatabase, cumId: string): WhereUsedItem[] {
  const results: WhereUsedItem[] = [];

  // Direct parent assemblies
  for (const link of db.cumChaCon.filter((l) => l.cumConId === cumId)) {
    const parent = db.cum.find((c) => c.id === link.cumChaId);
    if (parent) {
      results.push({
        id: `cum_parent_${parent.id}`,
        loaiDoiTuong: 'Cụm',
        ma: parent.maCum,
        ten: parent.tenCum,
        soLuong: link.soLuong,
        quanHe: 'Trực tiếp',
        targetType: 'cum',
        targetId: parent.id,
      });
    }
  }

  // Products using this assembly directly or via parent assembly
  for (const sp of db.sanPham) {
    const direct = db.sanPhamCum.find((l) => l.sanPhamId === sp.id && l.cumId === cumId);
    if (direct) {
      results.push({
        id: `sp_direct_${sp.id}`,
        loaiDoiTuong: 'Sản phẩm',
        ma: sp.maSanPham,
        ten: sp.tenSanPham,
        soLuong: direct.soLuong,
        quanHe: 'Trực tiếp',
        targetType: 'san-pham',
        targetId: sp.id,
      });
    } else {
      // Check indirect through parent assemblies
      const tree = buildProductBomTree(db, sp.id);
      if (tree) {
        let indirectQty = 0;
        const walk = (n: BomTreeNode, mult: number) => {
          const eff = n.nodeType === 'san-pham' ? 1 : mult * n.soLuong;
          if (n.nodeType === 'cum' && n.id === cumId) {
            indirectQty += eff;
          }
          n.children.forEach((c) => walk(c, eff));
        };
        walk(tree, 1);
        if (indirectQty > 0) {
          results.push({
            id: `sp_indirect_${sp.id}`,
            loaiDoiTuong: 'Sản phẩm',
            ma: sp.maSanPham,
            ten: sp.tenSanPham,
            soLuong: indirectQty,
            quanHe: 'Gián tiếp',
            targetType: 'san-pham',
            targetId: sp.id,
          });
        }
      }
    }
  }

  return results;
}
