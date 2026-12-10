import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { Mold } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';
import { ThumbImage } from '../common/ImageField';
import { IMG_ASSETS } from '../../data/seedData';

export const MasterMoldPage: React.FC = () => {
  const { db, saveMold, deleteMold, showToast, requestConfirm } = useQtsx();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<Mold>({
    id: '',
    moldCode: '',
    moldName: '',
    moldType: 'Một lòng',
    cavityCount: 1,
    tonnageRequired: 110,
    setupMinutes: 45,
    teardownMinutes: 30,
    cycleTimeSec: 5,
    storageLocation: 'Kệ A1-01',
    status: 'Sẵn sàng',
    moldImage: IMG_ASSETS.mold,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.molds.filter(
      (m) => !q || m.moldCode.toLowerCase().includes(q) || m.moldName.toLowerCase().includes(q)
    );
  }, [db.molds, search]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openNew = () => {
    setIsNew(true);
    setForm({
      id: `k_${Date.now()}`,
      moldCode: '',
      moldName: '',
      moldType: 'Một lòng',
      cavityCount: 1,
      tonnageRequired: 110,
      setupMinutes: 45,
      teardownMinutes: 30,
      cycleTimeSec: 5,
      storageLocation: 'Kệ A1-01',
      status: 'Sẵn sàng',
      moldImage: IMG_ASSETS.mold,
    });
    setModalOpen(true);
  };

  const openEdit = (row: Mold) => {
    setIsNew(false);
    setForm({ ...row });
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.moldCode.trim() || !form.moldName.trim()) {
      showToast('error', 'Thiếu thông tin', 'Vui lòng nhập mã khuôn và tên khuôn.');
      return;
    }
    const res = saveMold(form, isNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu khuôn', res.error);
      return;
    }
    showToast('success', isNew ? 'Đã thêm khuôn mới' : 'Đã cập nhật khuôn', `${form.moldCode} — ${form.moldName}`);
    setModalOpen(false);
  };

  const handleDelete = (row: Mold) => {
    requestConfirm({
      title: `Xóa khuôn ${row.moldCode}`,
      message: `Xác nhận xóa khuôn "${row.moldCode} — ${row.moldName}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteMold(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa', res.error);
        else showToast('success', 'Đã xóa khuôn');
      },
    });
  };

  const columns: ErpColumn<Mold>[] = [
    { key: 'stt', header: 'STT', align: 'center', width: '55px', render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span> },
    { key: 'img', header: 'Hình ảnh', width: '68px', render: (r) => <ThumbImage src={r.moldImage} alt={r.moldName} fallbackType="mold" /> },
    { key: 'code', header: 'Mã khuôn', width: '100px', render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.moldCode}</span> },
    { key: 'name', header: 'Tên khuôn', render: (r) => <span className="font-medium text-slate-900">{r.moldName}</span> },
    { key: 'type', header: 'Loại khuôn', width: '110px', render: (r) => r.moldType },
    { key: 'cavity', header: 'Số lòng', align: 'center', width: '80px', render: (r) => <span className="tabular-nums font-semibold">{r.cavityCount}</span> },
    { key: 'ton', header: 'Lực dập', align: 'right', width: '95px', render: (r) => <span className="tabular-nums">{r.tonnageRequired} Tấn</span> },
    { key: 'setup', header: 'Lên khuôn', align: 'right', width: '95px', render: (r) => <span className="tabular-nums">{r.setupMinutes} phút</span> },
    { key: 'down', header: 'Xuống khuôn', align: 'right', width: '105px', render: (r) => <span className="tabular-nums">{r.teardownMinutes} phút</span> },
    { key: 'cycle', header: 'Chu kỳ', align: 'right', width: '85px', render: (r) => <span className="tabular-nums">{r.cycleTimeSec} s</span> },
    { key: 'loc', header: 'Vị trí lưu', width: '115px', render: (r) => r.storageLocation },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '100px',
      render: (r) => (
        <div className="flex items-center justify-center gap-1">
          <button type="button" onClick={() => openEdit(r)} className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded" title="Cập nhật"><Pencil className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => handleDelete(r)} className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded" title="Xóa"><Trash2 className="w-3.5 h-3.5" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900">Quản lý khuôn</h2>
          <p className="text-[12.5px] text-slate-500">Khuôn một lòng, hai lòng và nhiều lòng kèm thời gian lên khuôn / xuống khuôn chuẩn</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Tìm theo mã khuôn, tên khuôn..."
            className="erp-input w-[260px]"
          />
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm khuôn</span>
          </button>
        </div>
      </div>

      <ErpTable
        columns={columns}
        data={paged}
        rowKey={(r) => r.id}
        page={page}
        pageSize={pageSize}
        totalItems={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
      />

      <ModalShell
        open={modalOpen}
        title={isNew ? 'Thêm mới khuôn' : `Cập nhật khuôn — ${form.moldCode}`}
        onClose={() => setModalOpen(false)}
        size="medium"
        onSave={handleSave}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mã khuôn *</label>
            <input type="text" value={form.moldCode} onChange={(e) => setForm({ ...form, moldCode: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Tên khuôn *</label>
            <input type="text" value={form.moldName} onChange={(e) => setForm({ ...form, moldName: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Loại khuôn</label>
            <select value={form.moldType} onChange={(e) => setForm({ ...form, moldType: e.target.value })} className="erp-select">
              <option value="Một lòng">Một lòng</option>
              <option value="Hai lòng">Hai lòng</option>
              <option value="Nhiều lòng">Nhiều lòng</option>
            </select>
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Số lòng khuôn</label>
            <input type="number" min={1} value={form.cavityCount} onChange={(e) => setForm({ ...form, cavityCount: Number(e.target.value) })} className="erp-input tabular-nums" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Thời gian lên khuôn (phút)</label>
            <input type="number" min={0} value={form.setupMinutes} onChange={(e) => setForm({ ...form, setupMinutes: Number(e.target.value) })} className="erp-input tabular-nums" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Thời gian xuống khuôn (phút)</label>
            <input type="number" min={0} value={form.teardownMinutes} onChange={(e) => setForm({ ...form, teardownMinutes: Number(e.target.value) })} className="erp-input tabular-nums" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chu kỳ dập (giây)</label>
            <input type="number" step="0.5" min={0.5} value={form.cycleTimeSec} onChange={(e) => setForm({ ...form, cycleTimeSec: Number(e.target.value) })} className="erp-input tabular-nums" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Vị trí lưu khuôn</label>
            <input type="text" value={form.storageLocation} onChange={(e) => setForm({ ...form, storageLocation: e.target.value })} className="erp-input" />
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
