import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Eye, Pencil, Trash2, Network } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { Cum } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';
import { ImageField, ThumbImage } from '../common/ImageField';
import { InlineMultiPicker } from '../common/InlineMultiPicker';
import { BomTreeViewer } from '../common/BomTreeViewer';
import {
  wouldCreateAssemblyCycle,
  buildAssemblyBomTree,
  flattenBomParts,
  getAssemblyWhereUsed,
} from '../../utils/qtsxHelpers';
import { IMG_ASSETS } from '../../data/seedData';

type CumTabKey = 'chung' | 'chi-tiet-thanh-phan' | 'cum-con' | 'cau-truc' | 'noi-su-dung';

export const AssemblyManagementPage: React.FC = () => {
  const {
    db,
    saveCum,
    deleteCum,
    showToast,
    requestConfirm,
    openStructureLookup,
    modalDeepLink,
    setModalDeepLink,
    navigateToEntityModal,
  } = useQtsx();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<'new' | 'edit' | 'view'>('new');
  const [activeTab, setActiveTab] = useState<CumTabKey>('chung');
  const [form, setForm] = useState<Omit<Cum, 'updatedAt'>>({
    id: '',
    maCum: '',
    tenCum: '',
    lanSuaDoi: '01',
    lanBanHanh: '01',
    hinhAnh: IMG_ASSETS.assembly,
    chieuDai: 0,
    chieuRong: 0,
    chieuCao: 0,
    khoiLuong: 0,
    duongDanHoSo: '',
    moTa: '',
  });
  const [partLinks, setPartLinks] = useState<{ chiTietId: string; soLuong: number }[]>([]);
  const [subLinks, setSubLinks] = useState<{ cumConId: string; soLuong: number }[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [partPickerOpen, setPartPickerOpen] = useState(false);
  const [subPickerOpen, setSubPickerOpen] = useState(false);

  const openModal = (
    targetMode: 'new' | 'edit' | 'view',
    row?: Cum,
    initialTab: CumTabKey = 'chung'
  ) => {
    setMode(targetMode);
    setActiveTab(initialTab);
    setErrors({});
    setPartPickerOpen(false);
    setSubPickerOpen(false);

    if (targetMode === 'new' || !row) {
      setForm({
        id: `cum_${Date.now()}`,
        maCum: '',
        tenCum: '',
        lanSuaDoi: '01',
        lanBanHanh: '01',
        hinhAnh: IMG_ASSETS.assembly,
        chieuDai: 800,
        chieuRong: 500,
        chieuCao: 300,
        khoiLuong: 10,
        duongDanHoSo: '',
        moTa: '',
      });
      setPartLinks([]);
      setSubLinks([]);
    } else {
      setForm({ ...row });
      setPartLinks(
        db.cumChiTiet
          .filter((l) => l.cumId === row.id)
          .map((l) => ({ chiTietId: l.chiTietId, soLuong: l.soLuong }))
      );
      setSubLinks(
        db.cumChaCon
          .filter((l) => l.cumChaId === row.id)
          .map((l) => ({ cumConId: l.cumConId, soLuong: l.soLuong }))
      );
    }
    setModalOpen(true);
  };

  useEffect(() => {
    if (modalDeepLink && modalDeepLink.entity === 'cum') {
      const target = db.cum.find((c) => c.id === modalDeepLink.id);
      if (target) {
        const tabMap: Record<string, CumTabKey> = {
          chung: 'chung',
          'chi-tiet-thanh-phan': 'chi-tiet-thanh-phan',
          'cum-con': 'cum-con',
          'cau-truc': 'cau-truc',
          'noi-su-dung': 'noi-su-dung',
        };
        openModal(modalDeepLink.mode, target, tabMap[modalDeepLink.tab || 'chung'] || 'chung');
      }
      setModalDeepLink(null);
    }
  }, [modalDeepLink]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.cum.filter(
      (c) =>
        !q ||
        c.maCum.toLowerCase().includes(q) ||
        c.tenCum.toLowerCase().includes(q) ||
        c.moTa.toLowerCase().includes(q)
    );
  }, [db.cum, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const candidateParts = useMemo(
    () => db.chiTiet.filter((ct) => !partLinks.some((pl) => pl.chiTietId === ct.id)),
    [db.chiTiet, partLinks]
  );

  const candidateSubAssemblies = useMemo(() => {
    const simulatedSubLinks = [
      ...db.cumChaCon.filter((l) => l.cumChaId !== form.id),
      ...subLinks.map((sl, i) => ({
        id: `sim_${i}`,
        cumChaId: form.id,
        cumConId: sl.cumConId,
        soLuong: sl.soLuong,
      })),
    ];
    return db.cum.filter((c) => {
      if (c.id === form.id) return false;
      if (subLinks.some((sl) => sl.cumConId === c.id)) return false;
      if (wouldCreateAssemblyCycle(form.id, c.id, simulatedSubLinks)) return false;
      return true;
    });
  }, [db.cum, db.cumChaCon, form.id, subLinks]);

  // Live BOM tree & flattened summary for Tab 4
  const liveBomTree = useMemo(() => {
    const exists = db.cum.some((c) => c.id === form.id);
    if (!exists) {
      return {
        key: `root_${form.id}`,
        nodeType: 'cum' as const,
        id: form.id,
        ma: form.maCum || 'CUM-MOI',
        ten: form.tenCum || 'Cụm mới',
        soLuong: 1,
        children: [
          ...subLinks
            .map((sl, i) => buildAssemblyBomTree(db, sl.cumConId, sl.soLuong, `new_sub_${i}`))
            .filter((x): x is NonNullable<typeof x> => Boolean(x)),
          ...partLinks
            .map((pl, i) => buildAssemblyBomTree(db, form.id, 1, `new_pt_${i}`, new Set(), [pl], []))
            .flatMap((n) => n?.children || []),
        ],
      };
    }
    return buildAssemblyBomTree(db, form.id, 1, 'cum_modal', new Set(), partLinks, subLinks);
  }, [db, form, partLinks, subLinks]);

  const flattenedSummary = useMemo(() => flattenBomParts(liveBomTree), [liveBomTree]);
  const whereUsed = useMemo(() => (mode === 'new' ? [] : getAssemblyWhereUsed(db, form.id)), [db, form.id, mode]);

  const handleSave = () => {
    const nextErrs: Record<string, string> = {};
    if (!form.maCum.trim()) nextErrs.maCum = 'Vui lòng nhập mã cụm.';
    if (!form.tenCum.trim()) nextErrs.tenCum = 'Vui lòng nhập tên cụm.';
    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      setActiveTab('chung');
      showToast('error', 'Thiếu thông tin bắt buộc', 'Đã chuyển về tab Thông tin chung để kiểm tra.');
      return;
    }

    if (partLinks.some((p) => !p.soLuong || p.soLuong <= 0)) {
      setErrors({ partQty: 'Số lượng chi tiết thành phần phải lớn hơn 0.' });
      setActiveTab('chi-tiet-thanh-phan');
      showToast('error', 'Số lượng không hợp lệ', 'Kiểm tra lại số lượng chi tiết thành phần.');
      return;
    }

    if (subLinks.some((s) => !s.soLuong || s.soLuong <= 0)) {
      setErrors({ subQty: 'Số lượng cụm con phải lớn hơn 0.' });
      setActiveTab('cum-con');
      showToast('error', 'Số lượng không hợp lệ', 'Kiểm tra lại số lượng cụm con.');
      return;
    }

    const res = saveCum(form, partLinks, subLinks, mode === 'new');
    if (!res.ok) {
      showToast('error', 'Không thể lưu cụm', res.error);
      return;
    }

    showToast(
      'success',
      mode === 'new' ? 'Đã thêm cụm mới' : 'Đã cập nhật cụm',
      `${form.maCum} — ${form.tenCum}`
    );
    setModalOpen(false);
  };

  const handleDelete = (row: Cum) => {
    requestConfirm({
      title: `Xóa cụm ${row.maCum}`,
      message: `Bạn có chắc chắn muốn xóa cụm "${row.maCum} — ${row.tenCum}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteCum(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa cụm', res.error);
        else showToast('success', 'Đã xóa cụm', `${row.maCum} — ${row.tenCum}`);
      },
    });
  };

  const columns: ErpColumn<Cum>[] = [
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
      render: (r) => <ThumbImage src={r.hinhAnh} alt={r.tenCum} fallbackType="assembly" />,
    },
    {
      key: 'ma',
      header: 'Mã cụm',
      width: '105px',
      render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.maCum}</span>,
    },
    {
      key: 'ten',
      header: 'Tên cụm',
      render: (r) => <span className="font-medium text-slate-900">{r.tenCum}</span>,
    },
    {
      key: 'rev',
      header: 'Sửa đổi / BH',
      align: 'center',
      width: '100px',
      render: (r) => (
        <span className="font-mono-code text-[12px] text-slate-600">
          {r.lanSuaDoi} / {r.lanBanHanh}
        </span>
      ),
    },
    {
      key: 'directParts',
      header: 'CT trực tiếp',
      align: 'center',
      width: '96px',
      render: (r) => (
        <span className="font-mono-code font-semibold tabular-nums">
          {db.cumChiTiet.filter((l) => l.cumId === r.id).length}
        </span>
      ),
    },
    {
      key: 'subCum',
      header: 'Cụm con',
      align: 'center',
      width: '86px',
      render: (r) => (
        <span className="font-mono-code font-semibold tabular-nums">
          {db.cumChaCon.filter((l) => l.cumChaId === r.id).length}
        </span>
      ),
    },
    {
      key: 'totalTypes',
      header: 'Tổng loại CT',
      align: 'center',
      width: '105px',
      render: (r) => {
        const flat = flattenBomParts(buildAssemblyBomTree(db, r.id));
        return <span className="font-mono-code font-semibold text-[#3265B4] tabular-nums">{flat.length}</span>;
      },
    },
    {
      key: 'usedProducts',
      header: 'SP sử dụng',
      align: 'center',
      width: '96px',
      render: (r) => {
        const count = getAssemblyWhereUsed(db, r.id).filter((w) => w.loaiDoiTuong === 'Sản phẩm').length;
        return <span className="font-mono-code font-semibold tabular-nums">{count}</span>;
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
            title="Xem cụm"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openModal('edit', r, 'chung')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Cập nhật cụm"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openStructureLookup('cum', r.id, 'tree')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Tra cứu cấu trúc cụm"
          >
            <Network className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(r)}
            className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
            title="Xóa cụm"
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
            <h2 className="text-[18px] font-bold text-slate-900">Quản lý cụm lắp ráp</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Quản lý cụm cấu thành từ chi tiết và cụm con nhiều cấp, tự động tổng hợp định mức chi tiết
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
            placeholder="Tìm theo mã cụm, tên cụm..."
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
            ? 'Thêm mới cụm'
            : mode === 'edit'
              ? `Cập nhật cụm — ${form.maCum}`
              : `Thông tin cụm — ${form.maCum}`
        }
        subtitle={form.tenCum || 'Khai báo chi tiết thành phần, cụm con và tra cứu cây cấu trúc BOM'}
        onClose={() => setModalOpen(false)}
        size="large"
        readOnly={isView}
        onSave={handleSave}
        tabs={[
          {
            key: 'chung',
            label: 'Thông tin chung',
            hasError: Boolean(errors.maCum || errors.tenCum),
          },
          {
            key: 'chi-tiet-thanh-phan',
            label: 'Chi tiết thành phần',
            count: partLinks.length,
            hasError: Boolean(errors.partQty),
          },
          {
            key: 'cum-con',
            label: 'Cụm con',
            count: subLinks.length,
            hasError: Boolean(errors.subQty),
          },
          {
            key: 'cau-truc',
            label: 'Cấu trúc cụm',
          },
          {
            key: 'noi-su-dung',
            label: 'Nơi sử dụng',
            count: whereUsed.length,
          },
        ]}
        activeTab={activeTab}
        onTabChange={(k) => setActiveTab(k as CumTabKey)}
      >
        {/* Tab 1: Thông tin chung */}
        {activeTab === 'chung' && (
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-2.5 bg-[#EDF3FA] border-b border-slate-200">
              <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">Thông tin chung cụm</h3>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 bg-white">
              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Mã cụm <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.maCum}
                  onChange={(e) => setForm({ ...form, maCum: e.target.value })}
                  placeholder="Ví dụ: CUM011"
                  className={`erp-input ${errors.maCum ? 'border-red-500' : ''}`}
                />
                {errors.maCum && <p className="text-[12px] text-red-600 mt-1">{errors.maCum}</p>}
              </div>

              <div className="md:col-span-2">
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Tên cụm <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.tenCum}
                  onChange={(e) => setForm({ ...form, tenCum: e.target.value })}
                  className={`erp-input ${errors.tenCum ? 'border-red-500' : ''}`}
                />
                {errors.tenCum && <p className="text-[12px] text-red-600 mt-1">{errors.tenCum}</p>}
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Lần sửa đổi</label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.lanSuaDoi}
                  onChange={(e) => setForm({ ...form, lanSuaDoi: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Lần ban hành</label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.lanBanHanh}
                  onChange={(e) => setForm({ ...form, lanBanHanh: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Khối lượng (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={isView}
                  value={form.khoiLuong}
                  onChange={(e) => setForm({ ...form, khoiLuong: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chiều dài (mm)</label>
                <input
                  type="number"
                  disabled={isView}
                  value={form.chieuDai}
                  onChange={(e) => setForm({ ...form, chieuDai: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chiều rộng (mm)</label>
                <input
                  type="number"
                  disabled={isView}
                  value={form.chieuRong}
                  onChange={(e) => setForm({ ...form, chieuRong: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chiều cao (mm)</label>
                <input
                  type="number"
                  disabled={isView}
                  value={form.chieuCao}
                  onChange={(e) => setForm({ ...form, chieuCao: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div className="md:col-span-3">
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
                  label="Hình ảnh cụm"
                  value={form.hinhAnh}
                  onChange={(val) => setForm({ ...form, hinhAnh: val })}
                  readOnly={isView}
                  presetCategory="assembly"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Chi tiết thành phần */}
        {activeTab === 'chi-tiet-thanh-phan' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Chi tiết thành phần trực tiếp ({partLinks.length})
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  Chỉ nhập số lượng trên một cụm; thông số và bước gia công được tham chiếu tự động từ danh mục chi tiết.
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
                title="Chọn chi tiết thành phần cho cụm"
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
                  showToast('success', `Đã thêm ${ids.length} chi tiết thành phần`);
                }}
                columns={[
                  {
                    key: 'img',
                    header: 'Hình ảnh',
                    width: '64px',
                    render: (ct) => <ThumbImage src={ct.hinhAnh} alt={ct.tenChiTiet} fallbackType="part" />,
                  },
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
                    key: 'vl',
                    header: 'Vật liệu',
                    render: (ct) => db.vatLieu.find((v) => v.id === ct.vatLieuId)?.ten || '—',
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
                    <th className="px-3 py-2 w-16">Hình ảnh</th>
                    <th className="px-3 py-2 w-28">Mã chi tiết</th>
                    <th className="px-3 py-2">Tên chi tiết</th>
                    <th className="px-3 py-2">Vật liệu</th>
                    <th className="px-3 py-2">Công đoạn</th>
                    <th className="px-3 py-2 text-center w-24">Bước GC</th>
                    <th className="px-3 py-2 text-center w-36">Số lượng / 1 cụm</th>
                    {!isView && <th className="px-3 py-2 text-center w-20">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {partLinks.length === 0 ? (
                    <tr>
                      <td colSpan={isView ? 8 : 9} className="py-8 text-center text-slate-500">
                        Chưa có chi tiết thành phần trực tiếp.
                      </td>
                    </tr>
                  ) : (
                    partLinks.map((pl, idx) => {
                      const part = db.chiTiet.find((c) => c.id === pl.chiTietId);
                      if (!part) return null;
                      return (
                        <tr key={pl.chiTietId} className="hover:bg-[#F3F6FA]">
                          <td className="px-3 py-2 text-center tabular-nums text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2">
                            <ThumbImage src={part.hinhAnh} alt={part.tenChiTiet} fallbackType="part" />
                          </td>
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

        {/* Tab 3: Cụm con */}
        {activeTab === 'cum-con' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Danh sách cụm con trực tiếp ({subLinks.length})
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  Hệ thống tự động loại trừ cụm hiện tại và các cụm có nguy cơ tạo quan hệ vòng lặp.
                </p>
              </div>
              {!isView && !subPickerOpen && (
                <button
                  type="button"
                  onClick={() => setSubPickerOpen(true)}
                  className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm cụm con</span>
                </button>
              )}
            </div>

            {!isView && (
              <InlineMultiPicker
                open={subPickerOpen}
                title="Chọn cụm con cấu thành"
                items={candidateSubAssemblies}
                rowKey={(c) => c.id}
                searchMatcher={(c, q) =>
                  c.maCum.toLowerCase().includes(q) || c.tenCum.toLowerCase().includes(q)
                }
                searchPlaceholder="Tìm theo mã cụm hoặc tên cụm..."
                itemNoun="cụm con"
                onCancel={() => setSubPickerOpen(false)}
                onConfirm={(ids) => {
                  setSubLinks((prev) => [
                    ...prev,
                    ...ids
                      .filter((id) => !prev.some((x) => x.cumConId === id))
                      .map((id) => ({ cumConId: id, soLuong: 1 })),
                  ]);
                  setSubPickerOpen(false);
                  showToast('success', `Đã thêm ${ids.length} cụm con`);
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
                    header: 'Số chi tiết',
                    align: 'center',
                    width: '100px',
                    render: (c) => (
                      <span className="tabular-nums font-semibold">
                        {db.cumChiTiet.filter((l) => l.cumId === c.id).length}
                      </span>
                    ),
                  },
                  {
                    key: 'subs',
                    header: 'Số cụm con',
                    align: 'center',
                    width: '100px',
                    render: (c) => (
                      <span className="tabular-nums font-semibold">
                        {db.cumChaCon.filter((l) => l.cumChaId === c.id).length}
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
                    <th className="px-3 py-2 text-center w-36">Số CT thành phần</th>
                    <th className="px-3 py-2 text-center w-28">Số cụm con</th>
                    <th className="px-3 py-2 text-center w-36">SL trên cụm cha</th>
                    {!isView && <th className="px-3 py-2 text-center w-20">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {subLinks.length === 0 ? (
                    <tr>
                      <td colSpan={isView ? 6 : 7} className="py-8 text-center text-slate-500">
                        Cụm này chưa khai báo cụm con trực tiếp.
                      </td>
                    </tr>
                  ) : (
                    subLinks.map((sl, idx) => {
                      const sub = db.cum.find((c) => c.id === sl.cumConId);
                      if (!sub) return null;
                      return (
                        <tr key={sl.cumConId} className="hover:bg-[#F3F6FA]">
                          <td className="px-3 py-2 text-center tabular-nums text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2 font-mono-code font-semibold text-[#3265B4]">
                            {sub.maCum}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{sub.tenCum}</td>
                          <td className="px-3 py-2 text-center tabular-nums font-semibold">
                            {db.cumChiTiet.filter((l) => l.cumId === sub.id).length}
                          </td>
                          <td className="px-3 py-2 text-center tabular-nums font-semibold">
                            {db.cumChaCon.filter((l) => l.cumChaId === sub.id).length}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={1}
                              disabled={isView}
                              value={sl.soLuong}
                              onChange={(e) => {
                                const val = Math.max(1, Number(e.target.value) || 1);
                                setSubLinks((prev) =>
                                  prev.map((x) =>
                                    x.cumConId === sl.cumConId ? { ...x, soLuong: val } : x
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
                                  setSubLinks((prev) =>
                                    prev.filter((x) => x.cumConId !== sl.cumConId)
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

        {/* Tab 4: Cấu trúc cụm + Bảng tổng hợp số lượng chi tiết */}
        {activeTab === 'cau-truc' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-2">
              <h3 className="text-[14px] font-bold text-slate-900">
                Cây cấu trúc BOM nhiều cấp
              </h3>
              <BomTreeViewer
                root={liveBomTree}
                onSelectNode={(node) => {
                  if (node.nodeType === 'chi-tiet') {
                    navigateToEntityModal({ entity: 'chi-tiet', id: node.id, mode: 'view' });
                  }
                }}
              />
            </div>

            <div className="lg:col-span-5 space-y-2">
              <h3 className="text-[14px] font-bold text-slate-900">
                Tổng hợp chi tiết cần thiết cho 1 cụm ({flattenedSummary.length} loại)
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
                    {flattenedSummary.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500">
                          Chưa có chi tiết thành phần để tổng hợp.
                        </td>
                      </tr>
                    ) : (
                      flattenedSummary.map((row) => (
                        <tr key={row.chiTietId} className="hover:bg-[#F3F6FA]">
                          <td className="px-2.5 py-2 font-mono-code font-semibold text-[#3265B4]">
                            {row.maChiTiet}
                          </td>
                          <td className="px-2.5 py-2 font-medium text-slate-900">
                            {row.tenChiTiet}
                          </td>
                          <td className="px-2.5 py-2 text-slate-600">{row.congDoanTen}</td>
                          <td className="px-2.5 py-2 text-right font-mono-code font-bold text-slate-900 tabular-nums">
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

        {/* Tab 5: Nơi sử dụng */}
        {activeTab === 'noi-su-dung' && (
          <div className="space-y-3">
            <div>
              <h3 className="text-[14px] font-bold text-slate-900">
                Các cụm cha và sản phẩm đang sử dụng cụm này ({whereUsed.length})
              </h3>
            </div>
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#3265B4] text-white">
                  <tr>
                    <th className="px-3 py-2 w-36">Loại đối tượng</th>
                    <th className="px-3 py-2 w-32">Mã đối tượng</th>
                    <th className="px-3 py-2">Tên đối tượng</th>
                    <th className="px-3 py-2 text-center w-32">Số lượng</th>
                    <th className="px-3 py-2 w-32">Quan hệ</th>
                    <th className="px-3 py-2 text-center w-24">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {whereUsed.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Cụm này chưa được gán vào cụm cha hoặc sản phẩm nào.
                      </td>
                    </tr>
                  ) : (
                    whereUsed.map((wu) => (
                      <tr key={wu.id} className="hover:bg-[#F3F6FA]">
                        <td className="px-3 py-2 text-slate-700 font-medium">{wu.loaiDoiTuong}</td>
                        <td className="px-3 py-2 font-mono-code font-semibold text-[#3265B4]">
                          {wu.ma}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">{wu.ten}</td>
                        <td className="px-3 py-2 text-center font-mono-code font-semibold tabular-nums">
                          {wu.soLuong}
                        </td>
                        <td className="px-3 py-2 text-slate-700">{wu.quanHe}</td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setModalOpen(false);
                              navigateToEntityModal({
                                entity: wu.targetType,
                                id: wu.targetId,
                                mode: 'view',
                              });
                            }}
                            className="px-2.5 py-1 text-[12px] font-medium text-[#3265B4] hover:bg-[#EBF3FC] rounded"
                          >
                            Xem
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
