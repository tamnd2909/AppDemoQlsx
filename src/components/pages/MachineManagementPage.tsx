import React, { useState, useMemo } from 'react';
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { May, TinhTrangMay } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';

const TINH_TRANG_OPTIONS: TinhTrangMay[] = [
  'Sẵn sàng',
  'Đang vận hành',
  'Bảo trì',
  'Ngừng hoạt động',
];

export const MachineManagementPage: React.FC = () => {
  const { db, saveMay, deleteMay, showToast, requestConfirm } = useQtsx();

  const [search, setSearch] = useState('');
  const [filterLoaiMay, setFilterLoaiMay] = useState('');
  const [filterCongDoan, setFilterCongDoan] = useState('');
  const [filterTinhTrang, setFilterTinhTrang] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<'new' | 'edit' | 'view'>('new');
  const [form, setForm] = useState<Omit<May, 'updatedAt'>>({
    id: '',
    maMay: '',
    tenMay: '',
    maTaiSan: '',
    loaiMayId: '',
    congDoanId: '',
    lucDapId: '',
    hangSanXuat: '',
    nguonGoc: '',
    viTri: '',
    tinhTrang: 'Sẵn sàng',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.may.filter((m) => {
      if (filterLoaiMay && m.loaiMayId !== filterLoaiMay) return false;
      if (filterCongDoan && m.congDoanId !== filterCongDoan) return false;
      if (filterTinhTrang && m.tinhTrang !== filterTinhTrang) return false;
      if (
        q &&
        !m.maMay.toLowerCase().includes(q) &&
        !m.tenMay.toLowerCase().includes(q) &&
        !m.maTaiSan.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [db.may, search, filterLoaiMay, filterCongDoan, filterTinhTrang]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openModal = (targetMode: 'new' | 'edit' | 'view', row?: May) => {
    setMode(targetMode);
    setErrors({});
    if (targetMode === 'new' || !row) {
      setForm({
        id: `may_${Date.now()}`,
        maMay: '',
        tenMay: '',
        maTaiSan: '',
        loaiMayId: db.loaiMay[0]?.id || '',
        congDoanId: db.congDoan[0]?.id || '',
        lucDapId: db.lucDap[0]?.id || '',
        hangSanXuat: '',
        nguonGoc: '',
        viTri: '',
        tinhTrang: 'Sẵn sàng',
      });
    } else {
      setForm({ ...row });
    }
    setModalOpen(true);
  };

  const handleSave = () => {
    const errs: Record<string, string> = {};
    if (!form.maMay.trim()) errs.maMay = 'Vui lòng nhập mã máy.';
    if (!form.tenMay.trim()) errs.tenMay = 'Vui lòng nhập tên máy.';
    if (!form.loaiMayId) errs.loaiMayId = 'Vui lòng chọn loại máy.';
    if (!form.congDoanId) errs.congDoanId = 'Vui lòng chọn công đoạn áp dụng.';
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      showToast('error', 'Thiếu thông tin bắt buộc', 'Vui lòng điền đầy đủ thông tin máy.');
      return;
    }

    const res = saveMay(form, mode === 'new');
    if (!res.ok) {
      showToast('error', 'Không thể lưu máy', res.error);
      return;
    }
    showToast('success', mode === 'new' ? 'Đã thêm máy mới' : 'Đã cập nhật thông tin máy', `${form.maMay} — ${form.tenMay}`);
    setModalOpen(false);
  };

  const handleDelete = (row: May) => {
    requestConfirm({
      title: `Xóa máy ${row.maMay}`,
      message: `Bạn có chắc chắn muốn xóa máy "${row.maMay} — ${row.tenMay}" khỏi danh mục thiết bị?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteMay(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa', res.error);
        else showToast('success', 'Đã xóa máy', `${row.maMay} — ${row.tenMay}`);
      },
    });
  };

  const columns: ErpColumn<May>[] = [
    {
      key: 'stt',
      header: 'STT',
      align: 'center',
      width: '55px',
      render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span>,
    },
    {
      key: 'maMay',
      header: 'Mã máy',
      width: '100px',
      render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.maMay}</span>,
    },
    {
      key: 'tenMay',
      header: 'Tên máy',
      render: (r) => <span className="font-medium text-slate-900">{r.tenMay}</span>,
    },
    {
      key: 'maTaiSan',
      header: 'Mã tài sản',
      width: '120px',
      render: (r) => <span className="font-mono-code text-[12.5px] text-slate-600">{r.maTaiSan}</span>,
    },
    {
      key: 'loaiMay',
      header: 'Loại máy',
      render: (r) => db.loaiMay.find((x) => x.id === r.loaiMayId)?.ten || '—',
    },
    {
      key: 'congDoan',
      header: 'Công đoạn áp dụng',
      render: (r) => db.congDoan.find((x) => x.id === r.congDoanId)?.ten || '—',
    },
    {
      key: 'lucDap',
      header: 'Lực dập',
      width: '100px',
      render: (r) => (
        <span className="tabular-nums">
          {db.lucDap.find((x) => x.id === r.lucDapId)?.ten || '—'}
        </span>
      ),
    },
    {
      key: 'hang',
      header: 'Hãng / Nguồn gốc',
      render: (r) => (
        <span className="text-slate-700">
          {r.hangSanXuat} {r.nguonGoc ? `· ${r.nguonGoc}` : ''}
        </span>
      ),
    },
    {
      key: 'viTri',
      header: 'Vị trí',
      render: (r) => r.viTri || '—',
    },
    {
      key: 'tinhTrang',
      header: 'Tình trạng',
      width: '130px',
      render: (r) => {
        const cls =
          r.tinhTrang === 'Đang vận hành'
            ? 'text-emerald-700 font-medium'
            : r.tinhTrang === 'Sẵn sàng'
              ? 'text-[#3265B4] font-medium'
              : r.tinhTrang === 'Bảo trì'
                ? 'text-amber-700 font-medium'
                : 'text-red-700 font-medium';
        return <span className={cls}>{r.tinhTrang}</span>;
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '120px',
      render: (r) => (
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={() => openModal('view', r)}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Xem"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openModal('edit', r)}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Cập nhật"
          >
            <Pencil className="w-3.5 h-3.5" />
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
            <h2 className="text-[18px] font-bold text-slate-900">Quản lý máy thiết bị</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Danh mục máy gia công Laser, Chấn CNC, Đột dập, Robot hàn và dây chuyền sơn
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

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm mã máy, tên máy, mã tài sản..."
            className="erp-input"
          />
          <select
            value={filterLoaiMay}
            onChange={(e) => {
              setFilterLoaiMay(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Tất cả loại máy</option>
            {db.loaiMay.map((lm) => (
              <option key={lm.id} value={lm.id}>
                {lm.ten}
              </option>
            ))}
          </select>
          <select
            value={filterCongDoan}
            onChange={(e) => {
              setFilterCongDoan(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Tất cả công đoạn</option>
            {db.congDoan.map((cd) => (
              <option key={cd.id} value={cd.id}>
                {cd.ten}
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
            {TINH_TRANG_OPTIONS.map((tt) => (
              <option key={tt} value={tt}>
                {tt}
              </option>
            ))}
          </select>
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
            ? 'Thêm mới máy thiết bị'
            : mode === 'edit'
              ? `Cập nhật máy — ${form.maMay}`
              : `Thông tin máy — ${form.maMay}`
        }
        onClose={() => setModalOpen(false)}
        size="medium"
        readOnly={isView}
        onSave={handleSave}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Mã máy <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              disabled={isView}
              value={form.maMay}
              onChange={(e) => setForm({ ...form, maMay: e.target.value })}
              className={`erp-input ${errors.maMay ? 'border-red-500' : ''}`}
            />
            {errors.maMay && <p className="text-[12px] text-red-600 mt-1">{errors.maMay}</p>}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Tên máy <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              disabled={isView}
              value={form.tenMay}
              onChange={(e) => setForm({ ...form, tenMay: e.target.value })}
              className={`erp-input ${errors.tenMay ? 'border-red-500' : ''}`}
            />
            {errors.tenMay && <p className="text-[12px] text-red-600 mt-1">{errors.tenMay}</p>}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mã tài sản</label>
            <input
              type="text"
              disabled={isView}
              value={form.maTaiSan}
              onChange={(e) => setForm({ ...form, maTaiSan: e.target.value })}
              className="erp-input"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Loại máy <span className="text-red-600">*</span>
            </label>
            <select
              disabled={isView}
              value={form.loaiMayId}
              onChange={(e) => setForm({ ...form, loaiMayId: e.target.value })}
              className="erp-select"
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
              Công đoạn áp dụng <span className="text-red-600">*</span>
            </label>
            <select
              disabled={isView}
              value={form.congDoanId}
              onChange={(e) => setForm({ ...form, congDoanId: e.target.value })}
              className="erp-select"
            >
              <option value="">Chọn công đoạn...</option>
              {db.congDoan.map((cd) => (
                <option key={cd.id} value={cd.id}>
                  {cd.ten}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Lực dập</label>
            <select
              disabled={isView}
              value={form.lucDapId}
              onChange={(e) => setForm({ ...form, lucDapId: e.target.value })}
              className="erp-select"
            >
              <option value="">Không áp dụng / Chọn lực dập...</option>
              {db.lucDap.map((ld) => (
                <option key={ld.id} value={ld.id}>
                  {ld.ten}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Hãng sản xuất</label>
            <input
              type="text"
              disabled={isView}
              value={form.hangSanXuat}
              onChange={(e) => setForm({ ...form, hangSanXuat: e.target.value })}
              className="erp-input"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Nguồn gốc</label>
            <input
              type="text"
              disabled={isView}
              value={form.nguonGoc}
              onChange={(e) => setForm({ ...form, nguonGoc: e.target.value })}
              className="erp-input"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Vị trí lắp đặt</label>
            <input
              type="text"
              disabled={isView}
              value={form.viTri}
              onChange={(e) => setForm({ ...form, viTri: e.target.value })}
              className="erp-input"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Tình trạng</label>
            <select
              disabled={isView}
              value={form.tinhTrang}
              onChange={(e) => setForm({ ...form, tinhTrang: e.target.value as TinhTrangMay })}
              className="erp-select"
            >
              {TINH_TRANG_OPTIONS.map((tt) => (
                <option key={tt} value={tt}>
                  {tt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
