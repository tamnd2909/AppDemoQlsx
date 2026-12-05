import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { CongDoan } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';
import { ThumbImage } from '../common/ImageField';

export const ProcessStagePage: React.FC = () => {
  const { db, saveCongDoan, deleteCongDoan, showToast, requestConfirm, navigateToEntityModal } =
    useQtsx();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<Omit<CongDoan, 'updatedAt'>>({
    id: '',
    ma: '',
    ten: '',
    moTa: '',
    trangThai: 'active',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Modal viewing parts belonging to a stage
  const [viewingStage, setViewingStage] = useState<CongDoan | null>(null);
  const [stagePartsPage, setStagePartsPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.congDoan.filter(
      (c) =>
        !q ||
        c.ma.toLowerCase().includes(q) ||
        c.ten.toLowerCase().includes(q) ||
        c.moTa.toLowerCase().includes(q)
    );
  }, [db.congDoan, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const stageParts = useMemo(() => {
    if (!viewingStage) return [];
    return db.chiTiet.filter((ct) => ct.congDoanId === viewingStage.id);
  }, [db.chiTiet, viewingStage]);

  const openNew = () => {
    setIsNew(true);
    setForm({
      id: `cd_${Date.now()}`,
      ma: '',
      ten: '',
      moTa: '',
      trangThai: 'active',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (row: CongDoan) => {
    setIsNew(false);
    setForm({ ...row });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = () => {
    const errs: Record<string, string> = {};
    if (!form.ma.trim()) errs.ma = 'Vui lòng nhập mã công đoạn.';
    if (!form.ten.trim()) errs.ten = 'Vui lòng nhập tên công đoạn.';
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      showToast('error', 'Thiếu thông tin bắt buộc', 'Vui lòng nhập đầy đủ mã và tên công đoạn.');
      return;
    }

    const res = saveCongDoan(form, isNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu công đoạn', res.error);
      return;
    }
    showToast('success', isNew ? 'Đã thêm công đoạn' : 'Đã cập nhật công đoạn', `${form.ma} — ${form.ten}`);
    setModalOpen(false);
  };

  const handleDelete = (row: CongDoan) => {
    requestConfirm({
      title: `Xóa công đoạn ${row.ma}`,
      message: `Bạn có chắc chắn muốn xóa công đoạn "${row.ma} — ${row.ten}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteCongDoan(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa công đoạn', res.error);
        else showToast('success', 'Đã xóa công đoạn', `${row.ma} — ${row.ten}`);
      },
    });
  };

  const columns: ErpColumn<CongDoan>[] = [
    {
      key: 'stt',
      header: 'STT',
      align: 'center',
      width: '60px',
      render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span>,
    },
    {
      key: 'ma',
      header: 'Mã công đoạn',
      width: '130px',
      render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.ma}</span>,
    },
    {
      key: 'ten',
      header: 'Tên công đoạn',
      width: '200px',
      render: (r) => <span className="font-semibold text-slate-900">{r.ten}</span>,
    },
    {
      key: 'moTa',
      header: 'Mô tả',
      render: (r) => <span className="text-slate-600">{r.moTa}</span>,
    },
    {
      key: 'partCount',
      header: 'Số chi tiết thuộc công đoạn',
      align: 'center',
      width: '190px',
      render: (r) => {
        const count = db.chiTiet.filter((ct) => ct.congDoanId === r.id).length;
        return (
          <button
            type="button"
            onClick={() => {
              setViewingStage(r);
              setStagePartsPage(1);
            }}
            className="font-mono-code font-semibold text-[#3265B4] hover:underline tabular-nums px-2 py-0.5 rounded hover:bg-[#EBF3FC]"
            title="Nhấn để xem danh sách chi tiết thuộc công đoạn này"
          >
            {count} chi tiết
          </button>
        );
      },
    },
    {
      key: 'trangThai',
      header: 'Trạng thái',
      width: '130px',
      render: (r) => (
        <span
          className={
            r.trangThai === 'active'
              ? 'text-emerald-700 font-medium'
              : 'text-slate-500 font-medium'
          }
        >
          {r.trangThai === 'active' ? 'Đang kích hoạt' : 'Tạm ngưng'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '110px',
      render: (r) => (
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(r)}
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

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-slate-900">Quản lý công đoạn sản xuất</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Danh mục dùng chung phân loại nhóm hoạt động sản xuất (Laser, Chấn đột, Hàn, Cơ khí, Sơn, Lắp ráp)
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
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
            placeholder="Tìm theo mã công đoạn, tên công đoạn..."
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

      {/* Add/Edit Process Stage Modal */}
      <ModalShell
        open={modalOpen}
        title={isNew ? 'Thêm mới công đoạn' : `Cập nhật công đoạn — ${form.ma}`}
        onClose={() => setModalOpen(false)}
        size="small"
        onSave={handleSave}
      >
        <div className="space-y-3.5">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Mã công đoạn <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={form.ma}
              onChange={(e) => setForm({ ...form, ma: e.target.value })}
              placeholder="Ví dụ: CD009"
              className={`erp-input ${errors.ma ? 'border-red-500' : ''}`}
            />
            {errors.ma && <p className="text-[12px] text-red-600 mt-1">{errors.ma}</p>}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Tên công đoạn <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={form.ten}
              onChange={(e) => setForm({ ...form, ten: e.target.value })}
              placeholder="Ví dụ: Laser, Chấn đột..."
              className={`erp-input ${errors.ten ? 'border-red-500' : ''}`}
            />
            {errors.ten && <p className="text-[12px] text-red-600 mt-1">{errors.ten}</p>}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mô tả</label>
            <textarea
              rows={3}
              value={form.moTa}
              onChange={(e) => setForm({ ...form, moTa: e.target.value })}
              className="erp-textarea"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              id="cd-active-check"
              type="checkbox"
              checked={form.trangThai === 'active'}
              onChange={(e) =>
                setForm({ ...form, trangThai: e.target.checked ? 'active' : 'inactive' })
              }
              className="w-4 h-4 accent-[#3265B4] rounded"
            />
            <label htmlFor="cd-active-check" className="text-[13px] font-medium text-slate-800">
              Kích hoạt sử dụng công đoạn này
            </label>
          </div>
        </div>
      </ModalShell>

      {/* Parts List for Selected Stage Modal */}
      <ModalShell
        open={Boolean(viewingStage)}
        title={`Chi tiết thuộc công đoạn: ${viewingStage?.ma || ''} — ${viewingStage?.ten || ''}`}
        onClose={() => setViewingStage(null)}
        size="medium"
        readOnly
      >
        <ErpTable
          columns={[
            {
              key: 'stt',
              header: 'STT',
              align: 'center',
              width: '55px',
              render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span>,
            },
            {
              key: 'img',
              header: 'Hình ảnh',
              width: '70px',
              render: (r) => <ThumbImage src={r.hinhAnh} alt={r.tenChiTiet} fallbackType="part" />,
            },
            {
              key: 'ma',
              header: 'Mã số chi tiết',
              width: '120px',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => {
                    setViewingStage(null);
                    navigateToEntityModal({
                      entity: 'chi-tiet',
                      id: r.id,
                      mode: 'view',
                    });
                  }}
                  className="font-mono-code font-semibold text-[#3265B4] hover:underline"
                >
                  {r.maChiTiet}
                </button>
              ),
            },
            {
              key: 'ten',
              header: 'Tên chi tiết',
              render: (r) => <span className="font-medium text-slate-900">{r.tenChiTiet}</span>,
            },
            {
              key: 'vatLieu',
              header: 'Vật liệu',
              render: (r) => db.vatLieu.find((v) => v.id === r.vatLieuId)?.ten || '—',
            },
            {
              key: 'steps',
              header: 'Số bước GC',
              align: 'center',
              width: '100px',
              render: (r) => (
                <span className="tabular-nums font-semibold">
                  {db.buocGiaCong.filter((b) => b.chiTietId === r.id).length}
                </span>
              ),
            },
          ]}
          data={stageParts.slice((stagePartsPage - 1) * 10, stagePartsPage * 10)}
          rowKey={(r) => r.id}
          page={stagePartsPage}
          pageSize={10}
          totalItems={stageParts.length}
          onPageChange={setStagePartsPage}
          compact
          emptyText="Chưa có chi tiết nào thuộc công đoạn này."
        />
      </ModalShell>
    </div>
  );
};
