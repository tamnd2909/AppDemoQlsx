import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { ProcessStage } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';

export const MasterStagePage: React.FC = () => {
  const { db, saveProcessStage, deleteProcessStage, showToast, requestConfirm } = useQtsx();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<ProcessStage>({
    id: '',
    code: '',
    name: '',
    description: '',
    isActive: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.processStages.filter(
      (s) => !q || s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    );
  }, [db.processStages, search]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openNew = () => {
    setIsNew(true);
    setForm({ id: `cd-${Date.now()}`, code: '', name: '', description: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (row: ProcessStage) => {
    setIsNew(false);
    setForm({ ...row });
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.code.trim() || !form.name.trim()) {
      showToast('error', 'Thiếu thông tin', 'Vui lòng nhập mã và tên công đoạn.');
      return;
    }
    const res = saveProcessStage(form, isNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu', res.error);
      return;
    }
    showToast('success', isNew ? 'Đã thêm công đoạn' : 'Đã cập nhật công đoạn');
    setModalOpen(false);
  };

  const handleDelete = (row: ProcessStage) => {
    requestConfirm({
      title: `Xóa công đoạn ${row.code}`,
      message: `Xác nhận xóa công đoạn "${row.code} — ${row.name}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteProcessStage(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa', res.error);
        else showToast('success', 'Đã xóa công đoạn');
      },
    });
  };

  const columns: ErpColumn<ProcessStage>[] = [
    { key: 'stt', header: 'STT', align: 'center', width: '55px', render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span> },
    { key: 'code', header: 'Mã công đoạn', width: '130px', render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.code}</span> },
    { key: 'name', header: 'Tên công đoạn', width: '200px', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'desc', header: 'Mô tả', render: (r) => <span className="text-slate-600">{r.description}</span> },
    {
      key: 'parts',
      header: 'Số chi tiết',
      align: 'center',
      width: '120px',
      render: (r) => (
        <span className="font-mono-code font-semibold tabular-nums">
          {db.parts.filter((p) => p.primaryProcessStageId === r.id).length}
        </span>
      ),
    },
    {
      key: 'active',
      header: 'Trạng thái',
      width: '130px',
      render: (r) => <span className={r.isActive ? 'text-emerald-700 font-medium' : 'text-slate-500'}>{r.isActive ? 'Kích hoạt' : 'Tạm ngưng'}</span>,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '100px',
      render: (r) => (
        <div className="flex items-center justify-center gap-1">
          <button type="button" onClick={() => openEdit(r)} className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"><Pencil className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => handleDelete(r)} className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900">Quản lý công đoạn</h2>
          <p className="text-[12.5px] text-slate-500">Nhóm hoạt động sản xuất: Chấn đột, Laser, Hàn, Cơ khí, Sơn, Lắp ráp</p>
        </div>
        <div className="flex items-center gap-2.5">
          <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Tìm mã, tên công đoạn..." className="erp-input w-[240px]" />
          <button type="button" onClick={openNew} className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>Thêm mới</span>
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

      <ModalShell open={modalOpen} title={isNew ? 'Thêm mới công đoạn' : `Cập nhật — ${form.code}`} onClose={() => setModalOpen(false)} size="small" onSave={handleSave}>
        <div className="space-y-3">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mã công đoạn *</label>
            <input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Tên công đoạn *</label>
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mô tả</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="erp-textarea" />
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
