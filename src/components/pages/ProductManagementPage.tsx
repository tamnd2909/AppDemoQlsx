import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Eye, Pencil, Trash2, Network } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { SanPham } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';
import { ImageField, ThumbImage } from '../common/ImageField';
import { InlineMultiPicker } from '../common/InlineMultiPicker';
import { BomTreeViewer } from '../common/BomTreeViewer';
import { buildProductBomTree, flattenBomParts } from '../../utils/qtsxHelpers';
import { IMG_ASSETS } from '../../data/seedData';

type SpTabKey = 'chung' | 'cum' | 'chi-tiet' | 'cau-truc';

export const ProductManagementPage: React.FC = () => {
  const {
    db,
    saveSanPham,
    deleteSanPham,
    showToast,
    requestConfirm,
    openStructureLookup,
    modalDeepLink,
    setModalDeepLink,
  } = useQtsx();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<'new' | 'edit' | 'view'>('new');
  const [activeTab, setActiveTab] = useState<SpTabKey>('chung');
  const [form, setForm] = useState<Omit<SanPham, 'updatedAt'>>({
    id: '',
    maSanPham: '',
    tenSanPham: '',
    model: '',
    kdn: '',
    nhomSanPham: '',
    phienBan: 'v1.0',
    duongDanHoSo: '',
    hinhAnh: IMG_ASSETS.product,
    moTa: '',
  });
  const [cumLinks, setCumLinks] = useState<{ cumId: string; soLuong: number }[]>([]);
  const [partLinks, setPartLinks] = useState<{ chiTietId: string; soLuong: number }[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [cumPickerOpen, setCumPickerOpen] = useState(false);
  const [partPickerOpen, setPartPickerOpen] = useState(false);

  const openModal = (
    targetMode: 'new' | 'edit' | 'view',
    row?: SanPham,
    initialTab: SpTabKey = 'chung'
  ) => {
    setMode(targetMode);
    setActiveTab(initialTab);
    setErrors({});
    setCumPickerOpen(false);
    setPartPickerOpen(false);

    if (targetMode === 'new' || !row) {
      setForm({
        id: `sp_${Date.now()}`,
        maSanPham: '',
        tenSanPham: '',
        model: '',
        kdn: '',
        nhomSanPham: 'Tủ điện công nghiệp',
        phienBan: 'v1.0',
        duongDanHoSo: '',
        hinhAnh: IMG_ASSETS.product,
        moTa: '',
      });
      setCumLinks([]);
      setPartLinks([]);
    } else {
      setForm({ ...row });
      setCumLinks(
        db.sanPhamCum
          .filter((l) => l.sanPhamId === row.id)
          .map((l) => ({ cumId: l.cumId, soLuong: l.soLuong }))
      );
      setPartLinks(
        db.sanPhamChiTiet
          .filter((l) => l.sanPhamId === row.id)
          .map((l) => ({ chiTietId: l.chiTietId, soLuong: l.soLuong }))
      );
    }
    setModalOpen(true);
  };

  useEffect(() => {
    if (modalDeepLink && modalDeepLink.entity === 'san-pham') {
      const target = db.sanPham.find((s) => s.id === modalDeepLink.id);
      if (target) {
        openModal(modalDeepLink.mode, target, 'chung');
      }
      setModalDeepLink(null);
    }
  }, [modalDeepLink]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.sanPham.filter(
      (s) =>
        !q ||
        s.maSanPham.toLowerCase().includes(q) ||
        s.tenSanPham.toLowerCase().includes(q) ||
        s.model.toLowerCase().includes(q) ||
        s.kdn.toLowerCase().includes(q)
    );
  }, [db.sanPham, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const candidateCums = useMemo(
    () => db.cum.filter((c) => !cumLinks.some((cl) => cl.cumId === c.id)),
    [db.cum, cumLinks]
  );

  const candidateParts = useMemo(
    () => db.chiTiet.filter((ct) => !partLinks.some((pl) => pl.chiTietId === ct.id)),
    [db.chiTiet, partLinks]
  );

  const liveProductTree = useMemo(() => {
    const exists = db.sanPham.some((s) => s.id === form.id);
    if (!exists) {
      const cumNodes = cumLinks
        .map((cl, idx) => buildProductBomTree(db, form.id, [cl], [])?.children[0])
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      // Build manually for unsaved product
      const tempTree = buildProductBomTree(db, db.sanPham[0]?.id || '', cumLinks, partLinks);
      return tempTree
        ? {
            ...tempTree,
            key: `sp_${form.id}`,
            id: form.id,
            ma: form.maSanPham || 'SP-MOI',
            ten: form.tenSanPham || 'Sản phẩm mới',
          }
        : {
            key: `sp_${form.id}`,
            nodeType: 'san-pham' as const,
            id: form.id,
            ma: form.maSanPham || 'SP-MOI',
            ten: form.tenSanPham || 'Sản phẩm mới',
            soLuong: 1,
            children: cumNodes,
          };
    }
    return buildProductBomTree(db, form.id, cumLinks, partLinks);
  }, [db, form, cumLinks, partLinks]);

  const flattenedParts = useMemo(() => flattenBomParts(liveProductTree), [liveProductTree]);

  const handleSave = () => {
    const nextErrs: Record<string, string> = {};
    if (!form.maSanPham.trim()) nextErrs.maSanPham = 'Vui lòng nhập mã sản phẩm.';
    if (!form.tenSanPham.trim()) nextErrs.tenSanPham = 'Vui lòng nhập tên sản phẩm.';
    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      setActiveTab('chung');
      showToast('error', 'Thiếu thông tin bắt buộc', 'Đã chuyển về tab Thông tin chung để kiểm tra.');
      return;
    }

    const res = saveSanPham(form, cumLinks, partLinks, mode === 'new');
    if (!res.ok) {
      showToast('error', 'Không thể lưu sản phẩm', res.error);
      return;
    }

    showToast(
      'success',
      mode === 'new' ? 'Đã thêm sản phẩm mới' : 'Đã cập nhật sản phẩm',
      `${form.maSanPham} — ${form.tenSanPham}`
    );
    setModalOpen(false);
  };

  const handleDelete = (row: SanPham) => {
    requestConfirm({
      title: `Xóa sản phẩm ${row.maSanPham}`,
      message: `Bạn có chắc chắn muốn xóa sản phẩm "${row.maSanPham} — ${row.tenSanPham}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteSanPham(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa', res.error);
        else showToast('success', 'Đã xóa sản phẩm', `${row.maSanPham} — ${row.tenSanPham}`);
      },
    });
  };

  const columns: ErpColumn<SanPham>[] = [
    {
      key: 'stt',
      header: 'STT',
      align: 'center',
      width: '50px',
      render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span>,
    },
    {
      key: 'img',
      header: 'Hình ảnh',
      width: '68px',
      render: (r) => <ThumbImage src={r.hinhAnh} alt={r.tenSanPham} fallbackType="product" />,
    },
    {
      key: 'ma',
      header: 'Mã sản phẩm',
      width: '115px',
      render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.maSanPham}</span>,
    },
    {
      key: 'ten',
      header: 'Tên sản phẩm',
      render: (r) => <span className="font-medium text-slate-900">{r.tenSanPham}</span>,
    },
    {
      key: 'model',
      header: 'Model',
      width: '130px',
      render: (r) => <span className="font-mono-code text-[12.5px]">{r.model}</span>,
    },
    {
      key: 'kdn',
      header: 'KDN',
      width: '115px',
      render: (r) => <span className="font-mono-code text-[12.5px] text-slate-600">{r.kdn}</span>,
    },
    {
      key: 'nhom',
      header: 'Nhóm sản phẩm',
      render: (r) => r.nhomSanPham || '—',
    },
    {
      key: 'cums',
      header: 'Số cụm',
      align: 'center',
      width: '85px',
      render: (r) => (
        <span className="font-mono-code font-semibold tabular-nums">
          {db.sanPhamCum.filter((l) => l.sanPhamId === r.id).length}
        </span>
      ),
    },
    {
      key: 'parts',
      header: 'Số chi tiết',
      align: 'center',
      width: '95px',
      render: (r) => {
        const totalDistinctParts = flattenBomParts(buildProductBomTree(db, r.id)).length;
        return (
          <span className="font-mono-code font-semibold text-[#3265B4] tabular-nums">
            {totalDistinctParts}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '140px',
      render: (r) => (
        <div className="flex items-center justify-center gap-0.5">
          <button
            type="button"
            onClick={() => openModal('view', r, 'chung')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Xem sản phẩm"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openModal('edit', r, 'chung')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Cập nhật"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openStructureLookup('san-pham', r.id, 'tree')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Xem cấu trúc sản phẩm"
          >
            <Network className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(r)}
            className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
            title="Xóa"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const isView = mode === 'view';

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-slate-900">Quản lý sản phẩm</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Đối tượng cấp cao nhất kết hợp các cụm lắp ráp và chi tiết trực tiếp thành cây cấu trúc hoàn chỉnh
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal('new')}
            className="px-4 py-2 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mới</span>
          </button>
        </div>

        <div className="mt-4 w-full sm:w-[340px]">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo mã sản phẩm, tên, model, KDN..."
            className="erp-input"
          />
        </div>
      </div>

      <ErpTable
        columns={columns}
        data={pagedData}
        rowKey={(r) => r.id}
        page={safePage}
        pageSize={pageSize}
        totalItems={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
      />

      <ModalShell
        open={modalOpen}
        title={
          mode === 'new'
            ? 'Thêm mới sản phẩm'
            : mode === 'edit'
              ? `Cập nhật sản phẩm — ${form.maSanPham}`
              : `Thông tin sản phẩm — ${form.maSanPham}`
        }
        subtitle={form.tenSanPham || 'Khai báo cụm thành phần, chi tiết trực tiếp và cấu trúc sản phẩm'}
        onClose={() => setModalOpen(false)}
        size="large"
        readOnly={isView}
        onSave={handleSave}
        tabs={[
          {
            key: 'chung',
            label: 'Thông tin chung',
            hasError: Boolean(errors.maSanPham || errors.tenSanPham),
          },
          { key: 'cum', label: 'Cụm thành phần', count: cumLinks.length },
          { key: 'chi-tiet', label: 'Chi tiết trực tiếp', count: partLinks.length },
          { key: 'cau-truc', label: 'Cấu trúc sản phẩm' },
        ]}
        activeTab={activeTab}
        onTabChange={(k) => setActiveTab(k as SpTabKey)}
      >
        {activeTab === 'chung' && (
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-2.5 bg-[#EDF3FA] border-b border-slate-200">
              <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">Thông tin chung sản phẩm</h3>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 bg-white">
              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Mã sản phẩm <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.maSanPham}
                  onChange={(e) => setForm({ ...form, maSanPham: e.target.value })}
                  placeholder="Ví dụ: SP006"
                  className={`erp-input ${errors.maSanPham ? 'border-red-500' : ''}`}
                />
                {errors.maSanPham && <p className="text-[12px] text-red-600 mt-1">{errors.maSanPham}</p>}
              </div>

              <div className="md:col-span-2">
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Tên sản phẩm <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.tenSanPham}
                  onChange={(e) => setForm({ ...form, tenSanPham: e.target.value })}
                  className={`erp-input ${errors.tenSanPham ? 'border-red-500' : ''}`}
                />
                {errors.tenSanPham && <p className="text-[12px] text-red-600 mt-1">{errors.tenSanPham}</p>}
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Model</label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">KDN</label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.kdn}
                  onChange={(e) => setForm({ ...form, kdn: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Nhóm sản phẩm</label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.nhomSanPham}
                  onChange={(e) => setForm({ ...form, nhomSanPham: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Phiên bản</label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.phienBan}
                  onChange={(e) => setForm({ ...form, phienBan: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Đường dẫn hồ sơ</label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.duongDanHoSo}
                  onChange={(e) => setForm({ ...form, duongDanHoSo: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mô tả</label>
                <textarea
                  rows={2}
                  disabled={isView}
                  value={form.moTa}
                  onChange={(e) => setForm({ ...form, moTa: e.target.value })}
                  className="erp-textarea"
                />
              </div>

              <div className="md:col-span-3">
                <ImageField
                  label="Hình ảnh sản phẩm"
                  value={form.hinhAnh}
                  onChange={(val) => setForm({ ...form, hinhAnh: val })}
                  readOnly={isView}
                  presetCategory="product"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Cụm thành phần */}
        {activeTab === 'cum' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Cụm thành phần của sản phẩm ({cumLinks.length})
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  Tham chiếu các cụm đã khai báo trong danh mục và nhập số lượng cụm trên một sản phẩm.
                </p>
              </div>
              {!isView && !cumPickerOpen && (
                <button
                  type="button"
                  onClick={() => setCumPickerOpen(true)}
                  className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm cụm thành phần</span>
                </button>
              )}
            </div>

            {!isView && (
              <InlineMultiPicker
                open={cumPickerOpen}
                title="Chọn cụm thành phần"
                items={candidateCums}
                rowKey={(c) => c.id}
                searchMatcher={(c, q) =>
                  c.maCum.toLowerCase().includes(q) || c.tenCum.toLowerCase().includes(q)
                }
                searchPlaceholder="Tìm theo mã cụm, tên cụm..."
                itemNoun="cụm"
                onCancel={() => setCumPickerOpen(false)}
                onConfirm={(ids) => {
                  setCumLinks((prev) => [
                    ...prev,
                    ...ids
                      .filter((id) => !prev.some((x) => x.cumId === id))
                      .map((id) => ({ cumId: id, soLuong: 1 })),
                  ]);
                  setCumPickerOpen(false);
                  showToast('success', `Đã thêm ${ids.length} cụm thành phần`);
                }}
                columns={[
                  {
                    key: 'ma',
                    header: 'Mã cụm',
                    width: '120px',
                    render: (c) => (
                      <span className="font-mono-code font-semibold text-[#3265B4]">{c.maCum}</span>
                    ),
                  },
                  {
                    key: 'ten',
                    header: 'Tên cụm',
                    render: (c) => <span className="font-medium text-slate-900">{c.tenCum}</span>,
                  },
                  {
                    key: 'parts',
                    header: 'Số chi tiết TT',
                    align: 'center',
                    width: '110px',
                    render: (c) => (
                      <span className="tabular-nums font-semibold">
                        {db.cumChiTiet.filter((l) => l.cumId === c.id).length}
                      </span>
                    ),
                  },
                ]}
              />
            )}

            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#3265B4] text-white">
                  <tr>
                    <th className="px-3 py-2 text-center w-12">STT</th>
                    <th className="px-3 py-2 w-28">Mã cụm</th>
                    <th className="px-3 py-2">Tên cụm</th>
                    <th className="px-3 py-2 text-center w-32">CT trực tiếp</th>
                    <th className="px-3 py-2 text-center w-36">Số lượng / SP</th>
                    {!isView && <th className="px-3 py-2 text-center w-20">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {cumLinks.length === 0 ? (
                    <tr>
                      <td colSpan={isView ? 5 : 6} className="py-8 text-center text-slate-500">
                        Chưa chọn cụm thành phần cho sản phẩm.
                      </td>
                    </tr>
                  ) : (
                    cumLinks.map((cl, idx) => {
                      const cum = db.cum.find((c) => c.id === cl.cumId);
                      if (!cum) return null;
                      return (
                        <tr key={cl.cumId} className="hover:bg-[#F3F6FA]">
                          <td className="px-3 py-2 text-center tabular-nums text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2 font-mono-code font-semibold text-[#3265B4]">
                            {cum.maCum}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{cum.tenCum}</td>
                          <td className="px-3 py-2 text-center tabular-nums font-semibold">
                            {db.cumChiTiet.filter((l) => l.cumId === cum.id).length}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={1}
                              disabled={isView}
                              value={cl.soLuong}
                              onChange={(e) => {
                                const val = Math.max(1, Number(e.target.value) || 1);
                                setCumLinks((prev) =>
                                  prev.map((x) =>
                                    x.cumId === cl.cumId ? { ...x, soLuong: val } : x
                                  )
                                );
                              }}
                              className="erp-input text-center tabular-nums w-24 mx-auto"
                            />
                          </td>
                          {!isView && (
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setCumLinks((prev) => prev.filter((x) => x.cumId !== cl.cumId))
                                }
                                className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Chi tiết trực tiếp */}
        {activeTab === 'chi-tiet' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Chi tiết lắp trực tiếp vào sản phẩm ({partLinks.length})
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  Các chi tiết lắp thẳng vào sản phẩm không thông qua cụm trung gian.
                </p>
              </div>
              {!isView && !partPickerOpen && (
                <button
                  type="button"
                  onClick={() => setPartPickerOpen(true)}
                  className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm chi tiết</span>
                </button>
              )}
            </div>

            {!isView && (
              <InlineMultiPicker
                open={partPickerOpen}
                title="Chọn chi tiết trực tiếp cho sản phẩm"
                items={candidateParts}
                rowKey={(ct) => ct.id}
                searchMatcher={(ct, q) =>
                  ct.maChiTiet.toLowerCase().includes(q) || ct.tenChiTiet.toLowerCase().includes(q)
                }
                searchPlaceholder="Tìm mã chi tiết, tên chi tiết..."
                stageFilterOptions={db.congDoan.map((cd) => ({ value: cd.id, label: cd.ten }))}
                stageExtractor={(ct) => ct.congDoanId}
                itemNoun="chi tiết"
                onCancel={() => setPartPickerOpen(false)}
                onConfirm={(ids) => {
                  setPartLinks((prev) => [
                    ...prev,
                    ...ids
                      .filter((id) => !prev.some((x) => x.chiTietId === id))
                      .map((id) => ({ chiTietId: id, soLuong: 1 })),
                  ]);
                  setPartPickerOpen(false);
                  showToast('success', `Đã thêm ${ids.length} chi tiết trực tiếp`);
                }}
                columns={[
                  {
                    key: 'ma',
                    header: 'Mã chi tiết',
                    width: '110px',
                    render: (ct) => (
                      <span className="font-mono-code font-semibold text-[#3265B4]">{ct.maChiTiet}</span>
                    ),
                  },
                  {
                    key: 'ten',
                    header: 'Tên chi tiết',
                    render: (ct) => <span className="font-medium text-slate-900">{ct.tenChiTiet}</span>,
                  },
                  {
                    key: 'cd',
                    header: 'Công đoạn',
                    render: (ct) => db.congDoan.find((c) => c.id === ct.congDoanId)?.ten || '—',
                  },
                  {
                    key: 'steps',
                    header: 'Bước GC',
                    align: 'center',
                    width: '85px',
                    render: (ct) => (
                      <span className="tabular-nums font-semibold">
                        {db.buocGiaCong.filter((b) => b.chiTietId === ct.id).length}
                      </span>
                    ),
                  },
                ]}
              />
            )}

            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#3265B4] text-white">
                  <tr>
                    <th className="px-3 py-2 text-center w-12">STT</th>
                    <th className="px-3 py-2 w-28">Mã chi tiết</th>
                    <th className="px-3 py-2">Tên chi tiết</th>
                    <th className="px-3 py-2">Vật liệu</th>
                    <th className="px-3 py-2">Công đoạn</th>
                    <th className="px-3 py-2 text-center w-24">Bước GC</th>
                    <th className="px-3 py-2 text-center w-36">Số lượng / SP</th>
                    {!isView && <th className="px-3 py-2 text-center w-20">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {partLinks.length === 0 ? (
                    <tr>
                      <td colSpan={isView ? 7 : 8} className="py-8 text-center text-slate-500">
                        Chưa có chi tiết trực tiếp.
                      </td>
                    </tr>
                  ) : (
                    partLinks.map((pl, idx) => {
                      const part = db.chiTiet.find((c) => c.id === pl.chiTietId);
                      if (!part) return null;
                      return (
                        <tr key={pl.chiTietId} className="hover:bg-[#F3F6FA]">
                          <td className="px-3 py-2 text-center tabular-nums text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2 font-mono-code font-semibold text-[#3265B4]">
                            {part.maChiTiet}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{part.tenChiTiet}</td>
                          <td className="px-3 py-2 text-slate-700">
                            {db.vatLieu.find((v) => v.id === part.vatLieuId)?.ten || '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            {db.congDoan.find((c) => c.id === part.congDoanId)?.ten || '—'}
                          </td>
                          <td className="px-3 py-2 text-center tabular-nums font-semibold">
                            {db.buocGiaCong.filter((b) => b.chiTietId === part.id).length}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={1}
                              disabled={isView}
                              value={pl.soLuong}
                              onChange={(e) => {
                                const val = Math.max(1, Number(e.target.value) || 1);
                                setPartLinks((prev) =>
                                  prev.map((x) =>
                                    x.chiTietId === pl.chiTietId ? { ...x, soLuong: val } : x
                                  )
                                );
                              }}
                              className="erp-input text-center tabular-nums w-24 mx-auto"
                            />
                          </td>
                          {!isView && (
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setPartLinks((prev) =>
                                    prev.filter((x) => x.chiTietId !== pl.chiTietId)
                                  )
                                }
                                className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Cấu trúc sản phẩm */}
        {activeTab === 'cau-truc' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-2">
              <h3 className="text-[14px] font-bold text-slate-900">
                Cây cấu trúc toàn diện: Sản phẩm → Cụm → Cụm con → Chi tiết cha → Chi tiết con
              </h3>
              <BomTreeViewer root={liveProductTree} />
            </div>

            <div className="lg:col-span-5 space-y-2">
              <h3 className="text-[14px] font-bold text-slate-900">
                Tổng hợp toàn bộ chi tiết cần thiết ({flattenedParts.length} loại)
              </h3>
              <div className="border border-slate-200 rounded-md overflow-hidden bg-white">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="bg-[#3265B4] text-white">
                    <tr>
                      <th className="px-2.5 py-2 w-24">Mã CT</th>
                      <th className="px-2.5 py-2">Tên chi tiết</th>
                      <th className="px-2.5 py-2">Công đoạn</th>
                      <th className="px-2.5 py-2 text-right w-20">Tổng SL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {flattenedParts.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500">
                          Chưa có dữ liệu cấu trúc sản phẩm.
                        </td>
                      </tr>
                    ) : (
                      flattenedParts.map((row) => (
                        <tr key={row.chiTietId} className="hover:bg-[#F3F6FA]">
                          <td className="px-2.5 py-2 font-mono-code font-semibold text-[#3265B4]">
                            {row.maChiTiet}
                          </td>
                          <td className="px-2.5 py-2 font-medium text-slate-900">{row.tenChiTiet}</td>
                          <td className="px-2.5 py-2 text-slate-600">{row.congDoanTen}</td>
                          <td className="px-2.5 py-2 text-right font-mono-code font-bold tabular-nums">
                            {row.tongSoLuong}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
