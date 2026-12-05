import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { Khuon, TinhTrangKhuon } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';
import { ImageField, ThumbImage } from '../common/ImageField';
import { InlineMultiPicker } from '../common/InlineMultiPicker';
import { formatDimensions, formatNumber } from '../../utils/qtsxHelpers';
import { IMG_ASSETS } from '../../data/seedData';

const TINH_TRANG_KHUON: TinhTrangKhuon[] = [
  'Sẵn sàng',
  'Đang sử dụng',
  'Bảo trì',
  'Chờ kiểm tra',
  'Ngừng sử dụng',
];

export const MoldManagementPage: React.FC = () => {
  const {
    db,
    saveKhuon,
    deleteKhuon,
    showToast,
    requestConfirm,
    modalDeepLink,
    setModalDeepLink,
  } = useQtsx();

  // Main list state
  const [search, setSearch] = useState('');
  const [filterLoaiKhuon, setFilterLoaiKhuon] = useState('');
  const [filterLoaiMay, setFilterLoaiMay] = useState('');
  const [filterLucDap, setFilterLucDap] = useState('');
  const [filterTinhTrang, setFilterTinhTrang] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<'new' | 'edit' | 'view'>('new');
  const [activeTab, setActiveTab] = useState<'info' | 'parts'>('info');
  const [form, setForm] = useState<Omit<Khuon, 'updatedAt'>>({
    id: '',
    maKhuon: '',
    tenKhuon: '',
    loaiKhuonId: '',
    loaiMayId: '',
    hinhAnh: IMG_ASSETS.mold,
    thoiGianSetup: 20,
    thoiGianDap: 2.5,
    soLanDapHienTai: 0,
    soLanDapToiDa: 150000,
    tinhTrang: 'Sẵn sàng',
    viTriLuuKhuonId: '',
    maFolderHoSo: '',
    nguonGoc: '',
    ngayDuaVaoSuDung: '',
    chieuDai: 450,
    chieuRong: 320,
    chieuCao: 240,
    lucDapId: '',
    soLongKhuon: 1,
    vatLieuLongKhuonId: '',
    loaiPhoiId: '',
  });
  const [linkedPartIds, setLinkedPartIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Tab 2 inline picker & independent applied table search/pagination
  const [pickerOpen, setPickerOpen] = useState(false);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedPage, setAppliedPage] = useState(1);
  const [appliedPageSize, setAppliedPageSize] = useState(10);

  const openModal = (
    targetMode: 'new' | 'edit' | 'view',
    row?: Khuon,
    initialTab: 'info' | 'parts' = 'info'
  ) => {
    setMode(targetMode);
    setActiveTab(initialTab);
    setErrors({});
    setPickerOpen(false);
    setAppliedSearch('');
    setAppliedPage(1);

    if (targetMode === 'new' || !row) {
      setForm({
        id: `k_${Date.now()}`,
        maKhuon: '',
        tenKhuon: '',
        loaiKhuonId: db.loaiKhuon[0]?.id || '',
        loaiMayId: db.loaiMay[0]?.id || '',
        hinhAnh: IMG_ASSETS.mold,
        thoiGianSetup: 20,
        thoiGianDap: 2.5,
        soLanDapHienTai: 0,
        soLanDapToiDa: 150000,
        tinhTrang: 'Sẵn sàng',
        viTriLuuKhuonId: db.viTriLuuKhuon[0]?.id || '',
        maFolderHoSo: '',
        nguonGoc: 'Gia công nội bộ',
        ngayDuaVaoSuDung: '2026-12-05',
        chieuDai: 450,
        chieuRong: 320,
        chieuCao: 220,
        lucDapId: db.lucDap[0]?.id || '',
        soLongKhuon: 1,
        vatLieuLongKhuonId: db.vatLieuLongKhuon[0]?.id || '',
        loaiPhoiId: db.loaiPhoi[0]?.id || '',
      });
      setLinkedPartIds([]);
    } else {
      setForm({ ...row });
      const existingLinks = db.khuonChiTiet
        .filter((kc) => kc.khuonId === row.id)
        .map((kc) => kc.chiTietId);
      setLinkedPartIds(existingLinks);
    }
    setModalOpen(true);
  };

  // Support deep link from Dashboard / Part Modal
  useEffect(() => {
    if (modalDeepLink && modalDeepLink.entity === 'khuon') {
      const target = db.khuon.find((k) => k.id === modalDeepLink.id);
      if (target) {
        openModal(
          modalDeepLink.mode,
          target,
          modalDeepLink.tab === 'chi-tiet-ap-dung' ? 'parts' : 'info'
        );
      }
      setModalDeepLink(null);
    }
  }, [modalDeepLink]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredMolds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.khuon.filter((k) => {
      if (filterLoaiKhuon && k.loaiKhuonId !== filterLoaiKhuon) return false;
      if (filterLoaiMay && k.loaiMayId !== filterLoaiMay) return false;
      if (filterLucDap && k.lucDapId !== filterLucDap) return false;
      if (filterTinhTrang && k.tinhTrang !== filterTinhTrang) return false;
      if (q && !k.maKhuon.toLowerCase().includes(q) && !k.tenKhuon.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.khuon, search, filterLoaiKhuon, filterLoaiMay, filterLucDap, filterTinhTrang]);

  const totalPages = Math.max(1, Math.ceil(filteredMolds.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedMolds = filteredMolds.slice((safePage - 1) * pageSize, safePage * pageSize);

  // Available parts for inline picker (exclude already linked)
  const availablePartsForPicker = useMemo(
    () => db.chiTiet.filter((ct) => !linkedPartIds.includes(ct.id)),
    [db.chiTiet, linkedPartIds]
  );

  // Linked parts resolved & filtered for Tab 2 read-only table
  const linkedPartsResolved = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    return linkedPartIds
      .map((id) => db.chiTiet.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .filter(
        (c) =>
          !q ||
          c.maChiTiet.toLowerCase().includes(q) ||
          c.tenChiTiet.toLowerCase().includes(q)
      );
  }, [linkedPartIds, db.chiTiet, appliedSearch]);

  const appliedTotalPages = Math.max(1, Math.ceil(linkedPartsResolved.length / appliedPageSize));
  const safeAppliedPage = Math.min(appliedPage, appliedTotalPages);
  const pagedAppliedParts = linkedPartsResolved.slice(
    (safeAppliedPage - 1) * appliedPageSize,
    safeAppliedPage * appliedPageSize
  );

  const handleUnlinkPart = (chiTietId: string) => {
    if (mode !== 'new') {
      const usedStep = db.buocGiaCong.find(
        (b) => b.chiTietId === chiTietId && b.khuonId === form.id
      );
      if (usedStep) {
        const part = db.chiTiet.find((c) => c.id === chiTietId);
        showToast(
          'error',
          'Không thể xóa liên kết khuôn — chi tiết',
          `Khuôn ${form.maKhuon} đang được dùng tại bước "${usedStep.tenBuoc}" của chi tiết ${part?.maChiTiet}.`
        );
        return;
      }
    }
    setLinkedPartIds((prev) => prev.filter((id) => id !== chiTietId));
    showToast('info', 'Đã gỡ liên kết khỏi danh sách tạm', 'Nhấn Lưu để xác nhận thay đổi.');
  };

  const handleSave = () => {
    const nextErrs: Record<string, string> = {};
    if (!form.maKhuon.trim()) nextErrs.maKhuon = 'Vui lòng nhập mã khuôn.';
    if (!form.tenKhuon.trim()) nextErrs.tenKhuon = 'Vui lòng nhập tên khuôn.';
    if (!form.loaiKhuonId) nextErrs.loaiKhuonId = 'Vui lòng chọn loại khuôn.';
    if (!form.loaiMayId) nextErrs.loaiMayId = 'Vui lòng chọn loại máy áp dụng.';

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      setActiveTab('info');
      showToast('error', 'Thiếu thông tin bắt buộc', 'Đã chuyển về tab Thông tin khuôn để kiểm tra.');
      return;
    }

    const res = saveKhuon(form, linkedPartIds, mode === 'new');
    if (!res.ok) {
      showToast('error', 'Không thể lưu khuôn', res.error);
      return;
    }

    showToast(
      'success',
      mode === 'new' ? 'Đã thêm khuôn mới' : 'Đã cập nhật khuôn',
      `${form.maKhuon} — ${form.tenKhuon} (${linkedPartIds.length} chi tiết áp dụng)`
    );
    setModalOpen(false);
  };

  const handleDeleteMold = (row: Khuon) => {
    requestConfirm({
      title: `Xóa khuôn ${row.maKhuon}`,
      message: `Bạn có chắc chắn muốn xóa khuôn "${row.maKhuon} — ${row.tenKhuon}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteKhuon(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa khuôn', res.error);
        else showToast('success', 'Đã xóa khuôn', `${row.maKhuon} — ${row.tenKhuon}`);
      },
    });
  };

  const mainColumns: ErpColumn<Khuon>[] = [
    {
      key: 'stt',
      header: 'STT',
      align: 'center',
      width: '50px',
      render: (_, idx) => <span className="tabular-nums text-slate-500">{idx + 1}</span>,
    },
    {
      key: 'img',
      header: 'Hình ảnh',
      width: '68px',
      render: (r) => <ThumbImage src={r.hinhAnh} alt={r.tenKhuon} fallbackType="mold" />,
    },
    {
      key: 'maKhuon',
      header: 'Mã khuôn',
      width: '96px',
      render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.maKhuon}</span>,
    },
    {
      key: 'tenKhuon',
      header: 'Tên khuôn',
      render: (r) => <span className="font-medium text-slate-900">{r.tenKhuon}</span>,
    },
    {
      key: 'loaiKhuon',
      header: 'Loại khuôn',
      render: (r) => db.loaiKhuon.find((x) => x.id === r.loaiKhuonId)?.ten || '—',
    },
    {
      key: 'loaiMay',
      header: 'Loại máy áp dụng',
      render: (r) => db.loaiMay.find((x) => x.id === r.loaiMayId)?.ten || '—',
    },
    {
      key: 'lucDap',
      header: 'Lực dập',
      width: '90px',
      render: (r) => (
        <span className="tabular-nums">
          {db.lucDap.find((x) => x.id === r.lucDapId)?.ten || '—'}
        </span>
      ),
    },
    {
      key: 'soLongKhuon',
      header: 'Số lòng',
      align: 'center',
      width: '76px',
      render: (r) => <span className="tabular-nums font-medium">{r.soLongKhuon}</span>,
    },
    {
      key: 'soChiTiet',
      header: 'Số chi tiết áp dụng',
      align: 'center',
      width: '130px',
      render: (r) => {
        const count = db.khuonChiTiet.filter((kc) => kc.khuonId === r.id).length;
        return (
          <button
            type="button"
            onClick={() => openModal('edit', r, 'parts')}
            className="font-mono-code font-semibold text-[#3265B4] hover:underline tabular-nums px-2 py-0.5 rounded hover:bg-[#EBF3FC]"
            title="Nhấn để mở tab Chi tiết áp dụng"
          >
            {count} chi tiết
          </button>
        );
      },
    },
    {
      key: 'setup',
      header: 'TG Setup',
      align: 'right',
      width: '86px',
      render: (r) => <span className="tabular-nums">{r.thoiGianSetup} phút</span>,
    },
    {
      key: 'dap',
      header: 'TG Dập',
      align: 'right',
      width: '80px',
      render: (r) => <span className="tabular-nums">{r.thoiGianDap} s</span>,
    },
    {
      key: 'viTri',
      header: 'Vị trí lưu khuôn',
      render: (r) => db.viTriLuuKhuon.find((x) => x.id === r.viTriLuuKhuonId)?.ten || '—',
    },
    {
      key: 'tinhTrang',
      header: 'Tình trạng hiện tại',
      width: '125px',
      render: (r) => {
        const cls =
          r.tinhTrang === 'Sẵn sàng'
            ? 'text-emerald-700 font-medium'
            : r.tinhTrang === 'Đang sử dụng'
              ? 'text-[#3265B4] font-medium'
              : r.tinhTrang === 'Bảo trì' || r.tinhTrang === 'Chờ kiểm tra'
                ? 'text-amber-700 font-medium'
                : 'text-red-700 font-medium';
        return <span className={cls}>{r.tinhTrang}</span>;
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '115px',
      render: (r) => (
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={() => openModal('view', r, 'info')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Xem khuôn"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openModal('edit', r, 'info')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Cập nhật khuôn"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteMold(r)}
            className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
            title="Xóa khuôn"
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
      {/* Header & Filters */}
      <div className="bg-white border border-slate-200 rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-slate-900">Quản lý khuôn</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Quản lý danh mục khuôn dập, khuôn chấn, đồ gá và danh sách chi tiết sản xuất áp dụng
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal('new')}
            className="px-4 py-2 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mới</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo mã khuôn, tên khuôn..."
            className="erp-input"
          />
          <select
            value={filterLoaiKhuon}
            onChange={(e) => {
              setFilterLoaiKhuon(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Tất cả loại khuôn</option>
            {db.loaiKhuon.map((lk) => (
              <option key={lk.id} value={lk.id}>
                {lk.ten}
              </option>
            ))}
          </select>
          <select
            value={filterLoaiMay}
            onChange={(e) => {
              setFilterLoaiMay(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Tất cả loại máy áp dụng</option>
            {db.loaiMay.map((lm) => (
              <option key={lm.id} value={lm.id}>
                {lm.ten}
              </option>
            ))}
          </select>
          <select
            value={filterLucDap}
            onChange={(e) => {
              setFilterLucDap(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Tất cả lực dập</option>
            {db.lucDap.map((ld) => (
              <option key={ld.id} value={ld.id}>
                {ld.ten}
              </option>
            ))}
          </select>
          <select
            value={filterTinhTrang}
            onChange={(e) => {
              setFilterTinhTrang(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Tất cả tình trạng</option>
            {TINH_TRANG_KHUON.map((tt) => (
              <option key={tt} value={tt}>
                {tt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Molds Table */}
      <ErpTable
        columns={mainColumns}
        data={pagedMolds}
        rowKey={(r) => r.id}
        page={safePage}
        pageSize={pageSize}
        totalItems={filteredMolds.length}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
      />

      {/* Mold Modal (Exactly 2 Tabs) */}
      <ModalShell
        open={modalOpen}
        title={
          mode === 'new'
            ? 'Thêm mới khuôn'
            : mode === 'edit'
              ? `Cập nhật khuôn — ${form.maKhuon}`
              : `Chi tiết khuôn — ${form.maKhuon}`
        }
        subtitle={form.tenKhuon || 'Khai báo thông tin kỹ thuật và liên kết chi tiết sản xuất áp dụng'}
        onClose={() => setModalOpen(false)}
        size="large"
        readOnly={isView}
        onSave={handleSave}
        tabs={[
          {
            key: 'info',
            label: 'Thông tin khuôn',
            hasError: Object.keys(errors).length > 0,
          },
          {
            key: 'parts',
            label: 'Chi tiết áp dụng',
            count: linkedPartIds.length,
          },
        ]}
        activeTab={activeTab}
        onTabChange={(k) => setActiveTab(k as 'info' | 'parts')}
      >
        {activeTab === 'info' ? (
          <div className="space-y-5">
            {/* Group 1: Thông tin chung */}
            <section className="border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-2.5 bg-[#EDF3FA] border-b border-slate-200">
                <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">Thông tin chung</h3>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 bg-white">
                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Mã khuôn <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    disabled={isView}
                    value={form.maKhuon}
                    onChange={(e) => setForm({ ...form, maKhuon: e.target.value })}
                    placeholder="Ví dụ: K026"
                    className={`erp-input ${errors.maKhuon ? 'border-red-500' : ''}`}
                  />
                  {errors.maKhuon && <p className="text-[12px] text-red-600 mt-1">{errors.maKhuon}</p>}
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Tên khuôn <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    disabled={isView}
                    value={form.tenKhuon}
                    onChange={(e) => setForm({ ...form, tenKhuon: e.target.value })}
                    placeholder="Nhập tên đầy đủ của khuôn..."
                    className={`erp-input ${errors.tenKhuon ? 'border-red-500' : ''}`}
                  />
                  {errors.tenKhuon && <p className="text-[12px] text-red-600 mt-1">{errors.tenKhuon}</p>}
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Loại khuôn <span className="text-red-600">*</span>
                  </label>
                  <select
                    disabled={isView}
                    value={form.loaiKhuonId}
                    onChange={(e) => setForm({ ...form, loaiKhuonId: e.target.value })}
                    className={`erp-select ${errors.loaiKhuonId ? 'border-red-500' : ''}`}
                  >
                    <option value="">Chọn loại khuôn...</option>
                    {db.loaiKhuon.map((lk) => (
                      <option key={lk.id} value={lk.id}>
                        {lk.ten}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Loại máy áp dụng <span className="text-red-600">*</span>
                  </label>
                  <select
                    disabled={isView}
                    value={form.loaiMayId}
                    onChange={(e) => setForm({ ...form, loaiMayId: e.target.value })}
                    className={`erp-select ${errors.loaiMayId ? 'border-red-500' : ''}`}
                  >
                    <option value="">Chọn loại máy...</option>
                    {db.loaiMay.map((lm) => (
                      <option key={lm.id} value={lm.id}>
                        {lm.ten}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Tình trạng hiện tại
                  </label>
                  <select
                    disabled={isView}
                    value={form.tinhTrang}
                    onChange={(e) => setForm({ ...form, tinhTrang: e.target.value as TinhTrangKhuon })}
                    className="erp-select"
                  >
                    {TINH_TRANG_KHUON.map((tt) => (
                      <option key={tt} value={tt}>
                        {tt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Thời gian setup (phút)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isView}
                    value={form.thoiGianSetup}
                    onChange={(e) => setForm({ ...form, thoiGianSetup: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Thời gian dập (s)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    disabled={isView}
                    value={form.thoiGianDap}
                    onChange={(e) => setForm({ ...form, thoiGianDap: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Vị trí lưu khuôn
                  </label>
                  <select
                    disabled={isView}
                    value={form.viTriLuuKhuonId}
                    onChange={(e) => setForm({ ...form, viTriLuuKhuonId: e.target.value })}
                    className="erp-select"
                  >
                    <option value="">Chọn vị trí lưu...</option>
                    {db.viTriLuuKhuon.map((vt) => (
                      <option key={vt.id} value={vt.id}>
                        {vt.ten} ({vt.khuVuc})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Số lần dập hiện tại
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isView}
                    value={form.soLanDapHienTai}
                    onChange={(e) => setForm({ ...form, soLanDapHienTai: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Số lần dập tối đa
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isView}
                    value={form.soLanDapToiDa}
                    onChange={(e) => setForm({ ...form, soLanDapToiDa: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Mã folder hồ sơ
                  </label>
                  <input
                    type="text"
                    disabled={isView}
                    value={form.maFolderHoSo}
                    onChange={(e) => setForm({ ...form, maFolderHoSo: e.target.value })}
                    placeholder="Ví dụ: HS-K026-2026"
                    className="erp-input"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Nguồn gốc khuôn
                  </label>
                  <input
                    type="text"
                    disabled={isView}
                    value={form.nguonGoc}
                    onChange={(e) => setForm({ ...form, nguonGoc: e.target.value })}
                    className="erp-input"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Ngày đưa vào sử dụng
                  </label>
                  <input
                    type="date"
                    disabled={isView}
                    value={form.ngayDuaVaoSuDung}
                    onChange={(e) => setForm({ ...form, ngayDuaVaoSuDung: e.target.value })}
                    className="erp-input"
                  />
                </div>

                <div className="md:col-span-3">
                  <ImageField
                    label="Hình ảnh khuôn"
                    value={form.hinhAnh}
                    onChange={(val) => setForm({ ...form, hinhAnh: val })}
                    readOnly={isView}
                    presetCategory="mold"
                  />
                </div>
              </div>
            </section>

            {/* Group 2: Thông số kỹ thuật */}
            <section className="border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-2.5 bg-[#EDF3FA] border-b border-slate-200">
                <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">Thông số kỹ thuật</h3>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 bg-white">
                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Chiều dài khuôn (mm)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isView}
                    value={form.chieuDai}
                    onChange={(e) => setForm({ ...form, chieuDai: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Chiều rộng khuôn (mm)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isView}
                    value={form.chieuRong}
                    onChange={(e) => setForm({ ...form, chieuRong: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Chiều cao khuôn (mm)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isView}
                    value={form.chieuCao}
                    onChange={(e) => setForm({ ...form, chieuCao: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Lực dập (tấn)
                  </label>
                  <select
                    disabled={isView}
                    value={form.lucDapId}
                    onChange={(e) => setForm({ ...form, lucDapId: e.target.value })}
                    className="erp-select"
                  >
                    <option value="">Chọn lực dập...</option>
                    {db.lucDap.map((ld) => (
                      <option key={ld.id} value={ld.id}>
                        {ld.ten}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Số lòng khuôn
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={isView}
                    value={form.soLongKhuon}
                    onChange={(e) => setForm({ ...form, soLongKhuon: Number(e.target.value) })}
                    className="erp-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Vật liệu lòng khuôn
                  </label>
                  <select
                    disabled={isView}
                    value={form.vatLieuLongKhuonId}
                    onChange={(e) => setForm({ ...form, vatLieuLongKhuonId: e.target.value })}
                    className="erp-select"
                  >
                    <option value="">Chọn vật liệu lòng khuôn...</option>
                    {db.vatLieuLongKhuon.map((vl) => (
                      <option key={vl.id} value={vl.id}>
                        {vl.ten}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    Loại phôi
                  </label>
                  <select
                    disabled={isView}
                    value={form.loaiPhoiId}
                    onChange={(e) => setForm({ ...form, loaiPhoiId: e.target.value })}
                    className="erp-select"
                  >
                    <option value="">Chọn loại phôi...</option>
                    {db.loaiPhoi.map((lp) => (
                      <option key={lp.id} value={lp.id}>
                        {lp.ten}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
          </div>
        ) : (
          /* Tab 2: Chi tiết áp dụng */
          <div className="space-y-4">
            {/* Top Bar inside Tab 2 */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Danh sách chi tiết áp dụng ({linkedPartIds.length})
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  Xác định các chi tiết sản xuất có thể sử dụng khuôn này (chỉ đọc thông tin chi tiết, thứ tự sử dụng khai báo tại bước gia công).
                </p>
              </div>
              {!isView && !pickerOpen && (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm chi tiết</span>
                </button>
              )}
            </div>

            {/* Inline Expandable Multi-Select Area (No Drawer, No Sub-Modal) */}
            {!isView && (
              <InlineMultiPicker
                open={pickerOpen}
                title="Lựa chọn chi tiết sản xuất để áp dụng khuôn"
                items={availablePartsForPicker}
                rowKey={(ct) => ct.id}
                searchMatcher={(ct, q) =>
                  ct.maChiTiet.toLowerCase().includes(q) ||
                  ct.tenChiTiet.toLowerCase().includes(q)
                }
                searchPlaceholder="Tìm theo mã chi tiết hoặc tên chi tiết..."
                stageFilterOptions={db.congDoan.map((cd) => ({ value: cd.id, label: cd.ten }))}
                stageExtractor={(ct) => ct.congDoanId}
                itemNoun="chi tiết"
                onCancel={() => setPickerOpen(false)}
                onConfirm={(selectedIds) => {
                  setLinkedPartIds((prev) => Array.from(new Set([...prev, ...selectedIds])));
                  setPickerOpen(false);
                  showToast('success', `Đã thêm ${selectedIds.length} chi tiết vào danh sách áp dụng`);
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
                      <span className="font-mono-code font-semibold text-[#3265B4]">
                        {ct.maChiTiet}
                      </span>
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
                    key: 'dim',
                    header: 'Kích thước',
                    render: (ct) => (
                      <span className="tabular-nums text-[12.5px]">
                        {formatDimensions(ct.chieuDai, ct.chieuRong, ct.chieuDay)}
                      </span>
                    ),
                  },
                  {
                    key: 'cd',
                    header: 'Công đoạn',
                    render: (ct) => db.congDoan.find((c) => c.id === ct.congDoanId)?.ten || '—',
                  },
                  {
                    key: 'steps',
                    header: 'Số bước GC',
                    align: 'center',
                    width: '90px',
                    render: (ct) => (
                      <span className="tabular-nums font-medium">
                        {db.buocGiaCong.filter((b) => b.chiTietId === ct.id).length}
                      </span>
                    ),
                  },
                ]}
              />
            )}

            {/* Applied Parts Table (Independent Search & Pagination, Strictly Read-Only) */}
            <div className="space-y-2.5">
              <div className="w-full sm:w-[320px]">
                <input
                  type="text"
                  value={appliedSearch}
                  onChange={(e) => {
                    setAppliedSearch(e.target.value);
                    setAppliedPage(1);
                  }}
                  placeholder="Tìm trong danh sách chi tiết đã áp dụng..."
                  className="erp-input"
                />
              </div>

              <ErpTable
                columns={[
                  {
                    key: 'stt',
                    header: 'STT',
                    align: 'center',
                    width: '55px',
                    render: (_, idx) => <span className="tabular-nums text-slate-500">{idx + 1}</span>,
                  },
                  {
                    key: 'img',
                    header: 'Hình ảnh',
                    width: '68px',
                    render: (ct) => <ThumbImage src={ct.hinhAnh} alt={ct.tenChiTiet} fallbackType="part" />,
                  },
                  {
                    key: 'ma',
                    header: 'Mã chi tiết',
                    width: '115px',
                    render: (ct) => (
                      <span className="font-mono-code font-semibold text-[#3265B4]">
                        {ct.maChiTiet}
                      </span>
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
                    key: 'dim',
                    header: 'Kích thước',
                    render: (ct) => (
                      <span className="tabular-nums text-[12.5px]">
                        {formatDimensions(ct.chieuDai, ct.chieuRong, ct.chieuDay)}
                      </span>
                    ),
                  },
                  {
                    key: 'cd',
                    header: 'Công đoạn sản xuất',
                    render: (ct) => db.congDoan.find((c) => c.id === ct.congDoanId)?.ten || '—',
                  },
                  {
                    key: 'steps',
                    header: 'Số bước gia công',
                    align: 'center',
                    width: '125px',
                    render: (ct) => (
                      <span className="tabular-nums font-semibold">
                        {formatNumber(db.buocGiaCong.filter((b) => b.chiTietId === ct.id).length)}
                      </span>
                    ),
                  },
                  ...(!isView
                    ? [
                        {
                          key: 'unlink',
                          header: 'Thao tác',
                          align: 'center' as const,
                          width: '85px',
                          render: (ct: (typeof linkedPartsResolved)[number]) => (
                            <button
                              type="button"
                              onClick={() => handleUnlinkPart(ct.id)}
                              className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
                              title="Xóa liên kết chi tiết"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ),
                        },
                      ]
                    : []),
                ]}
                data={pagedAppliedParts}
                rowKey={(ct) => ct.id}
                page={safeAppliedPage}
                pageSize={appliedPageSize}
                totalItems={linkedPartsResolved.length}
                onPageChange={setAppliedPage}
                onPageSizeChange={(s) => {
                  setAppliedPageSize(s);
                  setAppliedPage(1);
                }}
                compact
                emptyText="Chưa có chi tiết nào được liên kết với khuôn này."
              />
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
