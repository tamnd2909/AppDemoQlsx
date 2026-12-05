import React, { useState, useMemo, useEffect } from 'react';
import { ArrowRight, ExternalLink, Layers, Box, Component } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { BomTreeNode } from '../../types/qtsx';
import { BomTreeViewer } from '../common/BomTreeViewer';
import { ThumbImage } from '../common/ImageField';
import {
  buildPartBomTree,
  buildAssemblyBomTree,
  buildProductBomTree,
  flattenBomParts,
  getPartWhereUsed,
  formatDimensions,
} from '../../utils/qtsxHelpers';

interface StructureLookupPageProps {
  initialType?: 'san-pham' | 'cum' | 'chi-tiet';
  processFocus?: boolean;
}

interface FlatTreeRow {
  key: string;
  level: number;
  nodeType: 'san-pham' | 'cum' | 'chi-tiet';
  id: string;
  ma: string;
  ten: string;
  soLuong: number;
  congDoanTen?: string;
  soBuocGiaCong?: number;
}

function flattenTreeToRows(node: BomTreeNode | null, level = 0): FlatTreeRow[] {
  if (!node) return [];
  const rows: FlatTreeRow[] = [
    {
      key: node.key,
      level,
      nodeType: node.nodeType,
      id: node.id,
      ma: node.ma,
      ten: node.ten,
      soLuong: node.soLuong,
      congDoanTen: node.congDoanTen,
      soBuocGiaCong: node.soBuocGiaCong,
    },
  ];
  for (const ch of node.children) {
    rows.push(...flattenTreeToRows(ch, level + 1));
  }
  return rows;
}

export const StructureLookupPage: React.FC<StructureLookupPageProps> = ({
  initialType = 'san-pham',
  processFocus = false,
}) => {
  const { db, lookupRequest, setLookupRequest, navigateToEntityModal } = useQtsx();

  const [objType, setObjType] = useState<'san-pham' | 'cum' | 'chi-tiet'>(initialType);
  const [leftSearch, setLeftSearch] = useState('');
  const [selectedRootId, setSelectedRootId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'tree' | 'table'>('tree');
  const [inspectedNode, setInspectedNode] = useState<{
    type: 'san-pham' | 'cum' | 'chi-tiet';
    id: string;
    key?: string;
  } | null>(null);

  // Sync with prop changes (sidebar menu switches)
  useEffect(() => {
    setObjType(initialType);
    setLeftSearch('');
    const firstId =
      initialType === 'san-pham'
        ? db.sanPham[0]?.id
        : initialType === 'cum'
          ? db.cum[0]?.id
          : db.chiTiet.find((c) => c.maChiTiet === 'CT100')?.id || db.chiTiet[0]?.id;
    if (firstId) {
      setSelectedRootId(firstId);
      setInspectedNode({ type: initialType, id: firstId });
    }
  }, [initialType]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle explicit lookup request (from table "Xem cây cấu trúc" / "Xem quy trình gia công")
  useEffect(() => {
    if (lookupRequest) {
      setObjType(lookupRequest.type);
      setSelectedRootId(lookupRequest.id);
      setInspectedNode({ type: lookupRequest.type, id: lookupRequest.id });
      if (lookupRequest.viewMode === 'table') setViewMode('table');
      else setViewMode('tree');
      setLookupRequest(null);
    }
  }, [lookupRequest, setLookupRequest]);

  // Left pane object list
  const leftItems = useMemo(() => {
    const q = leftSearch.trim().toLowerCase();
    if (objType === 'san-pham') {
      return db.sanPham
        .filter((s) => !q || s.maSanPham.toLowerCase().includes(q) || s.tenSanPham.toLowerCase().includes(q))
        .map((s) => ({ id: s.id, ma: s.maSanPham, ten: s.tenSanPham, sub: s.model }));
    }
    if (objType === 'cum') {
      return db.cum
        .filter((c) => !q || c.maCum.toLowerCase().includes(q) || c.tenCum.toLowerCase().includes(q))
        .map((c) => ({ id: c.id, ma: c.maCum, ten: c.tenCum, sub: `SĐ ${c.lanSuaDoi}` }));
    }
    return db.chiTiet
      .filter((ct) => !q || ct.maChiTiet.toLowerCase().includes(q) || ct.tenChiTiet.toLowerCase().includes(q))
      .map((ct) => ({
        id: ct.id,
        ma: ct.maChiTiet,
        ten: ct.tenChiTiet,
        sub: db.congDoan.find((cd) => cd.id === ct.congDoanId)?.ten || '',
      }));
  }, [objType, leftSearch, db]);

  // Ensure a valid selectedRootId
  const activeRootId = useMemo(() => {
    if (selectedRootId && leftItems.some((x) => x.id === selectedRootId)) return selectedRootId;
    return leftItems[0]?.id || '';
  }, [selectedRootId, leftItems]);

  const bomTree = useMemo(() => {
    if (!activeRootId) return null;
    if (objType === 'san-pham') return buildProductBomTree(db, activeRootId);
    if (objType === 'cum') return buildAssemblyBomTree(db, activeRootId);
    return buildPartBomTree(db, activeRootId);
  }, [db, objType, activeRootId]);

  const flatRows = useMemo(() => flattenTreeToRows(bomTree), [bomTree]);

  // Inspected target resolution
  const activeInspected = useMemo(() => {
    if (inspectedNode) return inspectedNode;
    if (activeRootId) return { type: objType, id: activeRootId };
    return null;
  }, [inspectedNode, activeRootId, objType]);

  const inspectedPart = useMemo(() => {
    if (activeInspected?.type !== 'chi-tiet') return null;
    return db.chiTiet.find((c) => c.id === activeInspected.id) || null;
  }, [activeInspected, db.chiTiet]);

  const inspectedPartSteps = useMemo(() => {
    if (!inspectedPart) return [];
    return db.buocGiaCong
      .filter((b) => b.chiTietId === inspectedPart.id)
      .sort((a, b) => a.thuTu - b.thuTu);
  }, [inspectedPart, db.buocGiaCong]);

  const inspectedPartMolds = useMemo(() => {
    if (!inspectedPart) return [];
    const moldIds = db.khuonChiTiet
      .filter((kc) => kc.chiTietId === inspectedPart.id)
      .map((kc) => kc.khuonId);
    return db.khuon.filter((k) => moldIds.includes(k.id));
  }, [inspectedPart, db.khuonChiTiet, db.khuon]);

  const inspectedPartWhereUsed = useMemo(() => {
    if (!inspectedPart) return [];
    return getPartWhereUsed(db, inspectedPart.id);
  }, [inspectedPart, db]);

  const inspectedCum = useMemo(() => {
    if (activeInspected?.type !== 'cum') return null;
    return db.cum.find((c) => c.id === activeInspected.id) || null;
  }, [activeInspected, db.cum]);

  const inspectedCumFlattened = useMemo(() => {
    if (!inspectedCum) return [];
    return flattenBomParts(buildAssemblyBomTree(db, inspectedCum.id));
  }, [inspectedCum, db]);

  const inspectedProduct = useMemo(() => {
    if (activeInspected?.type !== 'san-pham') return null;
    return db.sanPham.find((s) => s.id === activeInspected.id) || null;
  }, [activeInspected, db.sanPham]);

  const inspectedProductFlattened = useMemo(() => {
    if (!inspectedProduct) return [];
    return flattenBomParts(buildProductBomTree(db, inspectedProduct.id));
  }, [inspectedProduct, db]);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold text-slate-900">
            {processFocus ? 'Tra cứu quy trình gia công chi tiết' : 'Tra cứu cấu trúc tổng thể (BOM)'}
          </h2>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Phân tích cấu trúc nhiều cấp Sản phẩm → Cụm → Chi tiết cha → Chi tiết con và trình tự bước gia công
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded border border-slate-200">
          <button
            type="button"
            onClick={() => setViewMode('tree')}
            className={`px-3 py-1.5 text-[12.5px] font-semibold rounded transition-colors ${
              viewMode === 'tree'
                ? 'bg-[#3265B4] text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Chế độ xem cây
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 text-[12.5px] font-semibold rounded transition-colors ${
              viewMode === 'table'
                ? 'bg-[#3265B4] text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Chế độ xem bảng
          </button>
        </div>
      </div>

      {/* 3-Pane Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Pane 1 (Left): Object Type & Object List */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col max-h-[calc(100vh-200px)]">
          <div className="p-3 bg-[#F3F6FA] border-b border-slate-200 space-y-2.5 shrink-0">
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded">
              {(
                [
                  { key: 'san-pham', label: 'Sản phẩm' },
                  { key: 'cum', label: 'Cụm' },
                  { key: 'chi-tiet', label: 'Chi tiết' },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setObjType(t.key);
                    setLeftSearch('');
                    const first =
                      t.key === 'san-pham'
                        ? db.sanPham[0]?.id
                        : t.key === 'cum'
                          ? db.cum[0]?.id
                          : db.chiTiet[0]?.id;
                    if (first) {
                      setSelectedRootId(first);
                      setInspectedNode({ type: t.key, id: first });
                    }
                  }}
                  className={`py-1.5 text-[12px] font-semibold rounded transition-colors ${
                    objType === t.key
                      ? 'bg-white text-[#3265B4] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={leftSearch}
              onChange={(e) => setLeftSearch(e.target.value)}
              placeholder="Tìm mã hoặc tên đối tượng..."
              className="erp-input"
            />
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {leftItems.length === 0 ? (
              <div className="p-6 text-center text-[12.5px] text-slate-500">
                Không tìm thấy đối tượng phù hợp.
              </div>
            ) : (
              leftItems.map((item) => {
                const isSelected = activeRootId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedRootId(item.id);
                      setInspectedNode({ type: objType, id: item.id });
                    }}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors ${
                      isSelected ? 'bg-[#E6F0FA]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code text-[12.5px] font-semibold text-[#3265B4]">
                        {item.ma}
                      </span>
                      {item.sub && (
                        <span className="text-[11.5px] text-slate-500 truncate">{item.sub}</span>
                      )}
                    </div>
                    <p className="text-[13px] font-medium text-slate-800 truncate mt-0.5">
                      {item.ten}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Pane 2 (Center): Structure Tree or Table View */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#E6F0FA] border-b border-[#C8DDF3] flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[#1B3A6B]">
              {viewMode === 'tree' ? 'Cây cấu trúc nhiều cấp' : 'Bảng phân rã cấu trúc nhiều cấp'}
            </h3>
            <span className="text-[12px] text-slate-600 tabular-nums">
              {flatRows.length} nút cấu trúc
            </span>
          </div>

          <div className="p-3 max-h-[calc(100vh-260px)] overflow-y-auto">
            {viewMode === 'tree' ? (
              <BomTreeViewer
                root={bomTree}
                selectedKey={activeInspected?.key}
                onSelectNode={(node) =>
                  setInspectedNode({ type: node.nodeType, id: node.id, key: node.key })
                }
              />
            ) : (
              <div className="border border-slate-200 rounded overflow-hidden">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="bg-[#3265B4] text-white">
                    <tr>
                      <th className="px-2.5 py-2 w-14 text-center">Cấp</th>
                      <th className="px-2.5 py-2 w-24">Loại</th>
                      <th className="px-2.5 py-2 w-24">Mã</th>
                      <th className="px-2.5 py-2">Tên đối tượng</th>
                      <th className="px-2.5 py-2 text-right w-16">SL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {flatRows.map((row) => (
                      <tr
                        key={row.key}
                        onClick={() =>
                          setInspectedNode({ type: row.nodeType, id: row.id, key: row.key })
                        }
                        className={`cursor-pointer transition-colors ${
                          activeInspected?.key === row.key
                            ? 'bg-[#E6F0FA]'
                            : 'hover:bg-[#F3F6FA]'
                        }`}
                      >
                        <td className="px-2.5 py-2 text-center font-mono-code text-slate-500">
                          L{row.level}
                        </td>
                        <td className="px-2.5 py-2 text-slate-600">
                          {row.nodeType === 'san-pham'
                            ? 'Sản phẩm'
                            : row.nodeType === 'cum'
                              ? 'Cụm'
                              : 'Chi tiết'}
                        </td>
                        <td className="px-2.5 py-2 font-mono-code font-semibold text-[#3265B4]">
                          {row.ma}
                        </td>
                        <td className="px-2.5 py-2 font-medium text-slate-900">
                          <span style={{ paddingLeft: `${row.level * 12}px` }}>{row.ten}</span>
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono-code font-semibold tabular-nums">
                          {row.soLuong}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Pane 3 (Right): Detailed Inspector for Selected Node */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F3F6FA] border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-slate-900">Thông tin đối tượng đang chọn</h3>
            {activeInspected && (
              <button
                type="button"
                onClick={() =>
                  navigateToEntityModal({
                    entity: activeInspected.type,
                    id: activeInspected.id,
                    mode: 'edit',
                  })
                }
                className="text-[12px] font-semibold text-[#3265B4] hover:underline inline-flex items-center gap-1"
              >
                <span>Mở chỉnh sửa</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="p-4 max-h-[calc(100vh-260px)] overflow-y-auto space-y-4">
            {/* Inspector: PART */}
            {inspectedPart && (
              <>
                <div className="flex items-start gap-3">
                  <ThumbImage
                    src={inspectedPart.hinhAnh}
                    alt={inspectedPart.tenChiTiet}
                    fallbackType="part"
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] text-slate-500">
                      <Component className="w-3.5 h-3.5 text-[#3265B4]" />
                      <span>Chi tiết sản xuất</span>
                    </div>
                    <p className="font-mono-code text-[14px] font-bold text-[#3265B4] mt-0.5">
                      {inspectedPart.maChiTiet}
                    </p>
                    <p className="text-[14px] font-semibold text-slate-900 leading-snug">
                      {inspectedPart.tenChiTiet}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 p-3 bg-[#F8FAFC] border border-slate-200 rounded text-[12.5px]">
                  <div>
                    <span className="text-slate-500 block">Vật liệu</span>
                    <strong className="text-slate-900">
                      {db.vatLieu.find((v) => v.id === inspectedPart.vatLieuId)?.ten || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Công đoạn</span>
                    <strong className="text-slate-900">
                      {db.congDoan.find((c) => c.id === inspectedPart.congDoanId)?.ten || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Kích thước</span>
                    <strong className="text-slate-900 tabular-nums">
                      {formatDimensions(
                        inspectedPart.chieuDai,
                        inspectedPart.chieuRong,
                        inspectedPart.chieuDay
                      )}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Số bước gia công</span>
                    <strong className="font-mono-code text-[#3265B4] tabular-nums">
                      {inspectedPartSteps.length} bước
                    </strong>
                  </div>
                </div>

                {/* Applicable molds */}
                <div>
                  <h4 className="text-[13px] font-bold text-slate-900 mb-1.5">
                    Khuôn áp dụng ({inspectedPartMolds.length})
                  </h4>
                  {inspectedPartMolds.length === 0 ? (
                    <p className="text-[12.5px] text-slate-500">Chưa gắn khuôn áp dụng.</p>
                  ) : (
                    <div className="border border-slate-200 rounded divide-y divide-slate-100 text-[12.5px]">
                      {inspectedPartMolds.map((k) => (
                        <div key={k.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono-code font-semibold text-[#3265B4] mr-2">
                              {k.maKhuon}
                            </span>
                            <span className="text-slate-800">{k.tenKhuon}</span>
                          </div>
                          <span className="text-[11.5px] text-slate-500 shrink-0">{k.tinhTrang}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Machining Step Sequence */}
                <div>
                  <h4 className="text-[13px] font-bold text-slate-900 mb-1.5">
                    Trình tự các bước gia công ({inspectedPartSteps.length})
                  </h4>
                  {inspectedPartSteps.length === 0 ? (
                    <p className="text-[12.5px] text-amber-700">
                      Chi tiết này chưa khai báo bước gia công.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {inspectedPartSteps.map((st, idx) => {
                        const mold = st.khuonId ? db.khuon.find((k) => k.id === st.khuonId) : null;
                        return (
                          <React.Fragment key={st.id}>
                            <div className="p-2 bg-[#F8FAFC] border border-slate-200 rounded flex items-center justify-between gap-2 text-[12.5px]">
                              <div className="min-w-0">
                                <span className="font-mono-code font-bold text-[#3265B4] mr-2">
                                  {String(st.thuTu).padStart(2, '0')}
                                </span>
                                <span className="font-medium text-slate-900">{st.tenBuoc}</span>
                              </div>
                              <span className="font-mono-code text-[12px] text-slate-600 shrink-0">
                                {mold ? mold.maKhuon : 'Không dùng khuôn'}
                              </span>
                            </div>
                            {idx < inspectedPartSteps.length - 1 && (
                              <div className="flex justify-center">
                                <ArrowRight className="w-3.5 h-3.5 text-slate-400 rotate-90" />
                              </div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Where Used */}
                <div>
                  <h4 className="text-[13px] font-bold text-slate-900 mb-1.5">
                    Nơi sử dụng ({inspectedPartWhereUsed.length})
                  </h4>
                  {inspectedPartWhereUsed.length === 0 ? (
                    <p className="text-[12.5px] text-slate-500">Chưa được sử dụng ở cấp cao hơn.</p>
                  ) : (
                    <div className="border border-slate-200 rounded divide-y divide-slate-100 text-[12.5px]">
                      {inspectedPartWhereUsed.map((wu) => (
                        <div key={wu.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                          <div className="min-w-0 truncate">
                            <span className="text-slate-500 mr-1.5">{wu.loaiDoiTuong}:</span>
                            <span className="font-mono-code font-semibold text-[#3265B4] mr-1.5">
                              {wu.ma}
                            </span>
                            <span className="text-slate-800">{wu.ten}</span>
                          </div>
                          <span className="font-mono-code font-semibold tabular-nums shrink-0">
                            × {wu.soLuong}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Inspector: ASSEMBLY */}
            {inspectedCum && (
              <>
                <div className="flex items-start gap-3">
                  <ThumbImage
                    src={inspectedCum.hinhAnh}
                    alt={inspectedCum.tenCum}
                    fallbackType="assembly"
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] text-slate-500">
                      <Layers className="w-3.5 h-3.5 text-[#3265B4]" />
                      <span>Cụm lắp ráp</span>
                    </div>
                    <p className="font-mono-code text-[14px] font-bold text-[#3265B4] mt-0.5">
                      {inspectedCum.maCum}
                    </p>
                    <p className="text-[14px] font-semibold text-slate-900 leading-snug">
                      {inspectedCum.tenCum}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 p-3 bg-[#F8FAFC] border border-slate-200 rounded text-[12.5px]">
                  <div>
                    <span className="text-slate-500 block">Kích thước (D×R×C)</span>
                    <strong className="text-slate-900 tabular-nums">
                      {inspectedCum.chieuDai} × {inspectedCum.chieuRong} × {inspectedCum.chieuCao} mm
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Khối lượng</span>
                    <strong className="text-slate-900 tabular-nums">{inspectedCum.khoiLuong} kg</strong>
                  </div>
                </div>

                <div>
                  <h4 className="text-[13px] font-bold text-slate-900 mb-1.5">
                    Tổng hợp chi tiết thành phần ({inspectedCumFlattened.length} loại)
                  </h4>
                  <div className="border border-slate-200 rounded overflow-hidden">
                    <table className="w-full text-left border-collapse text-[12px]">
                      <thead className="bg-[#3265B4] text-white">
                        <tr>
                          <th className="px-2.5 py-1.5">Mã CT</th>
                          <th className="px-2.5 py-1.5">Tên chi tiết</th>
                          <th className="px-2.5 py-1.5 text-right">Tổng SL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {inspectedCumFlattened.map((f) => (
                          <tr key={f.chiTietId}>
                            <td className="px-2.5 py-1.5 font-mono-code font-semibold text-[#3265B4]">
                              {f.maChiTiet}
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-800">{f.tenChiTiet}</td>
                            <td className="px-2.5 py-1.5 text-right font-mono-code font-bold tabular-nums">
                              {f.tongSoLuong}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* Inspector: PRODUCT */}
            {inspectedProduct && (
              <>
                <div className="flex items-start gap-3">
                  <ThumbImage
                    src={inspectedProduct.hinhAnh}
                    alt={inspectedProduct.tenSanPham}
                    fallbackType="product"
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] text-slate-500">
                      <Box className="w-3.5 h-3.5 text-[#1B3A6B]" />
                      <span>Sản phẩm hoàn chỉnh</span>
                    </div>
                    <p className="font-mono-code text-[14px] font-bold text-[#3265B4] mt-0.5">
                      {inspectedProduct.maSanPham}
                    </p>
                    <p className="text-[14px] font-semibold text-slate-900 leading-snug">
                      {inspectedProduct.tenSanPham}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 p-3 bg-[#F8FAFC] border border-slate-200 rounded text-[12.5px]">
                  <div>
                    <span className="text-slate-500 block">Model</span>
                    <strong className="font-mono-code text-slate-900">{inspectedProduct.model}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">KDN</span>
                    <strong className="font-mono-code text-slate-900">{inspectedProduct.kdn}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Nhóm sản phẩm</span>
                    <strong className="text-slate-900">{inspectedProduct.nhomSanPham}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Phiên bản</span>
                    <strong className="font-mono-code text-slate-900">{inspectedProduct.phienBan}</strong>
                  </div>
                </div>

                <div>
                  <h4 className="text-[13px] font-bold text-slate-900 mb-1.5">
                    Tổng hợp toàn bộ chi tiết cần thiết ({inspectedProductFlattened.length} loại)
                  </h4>
                  <div className="border border-slate-200 rounded overflow-hidden">
                    <table className="w-full text-left border-collapse text-[12px]">
                      <thead className="bg-[#3265B4] text-white">
                        <tr>
                          <th className="px-2.5 py-1.5">Mã CT</th>
                          <th className="px-2.5 py-1.5">Tên chi tiết</th>
                          <th className="px-2.5 py-1.5 text-right">Tổng SL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {inspectedProductFlattened.map((f) => (
                          <tr key={f.chiTietId}>
                            <td className="px-2.5 py-1.5 font-mono-code font-semibold text-[#3265B4]">
                              {f.maChiTiet}
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-800">{f.tenChiTiet}</td>
                            <td className="px-2.5 py-1.5 text-right font-mono-code font-bold tabular-nums">
                              {f.tongSoLuong}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
