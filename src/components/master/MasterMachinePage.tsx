import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { Machine } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';

export const MasterMachinePage: React.FC = () => {
  const { db, saveMachine, deleteMachine, showToast, requestConfirm } = useQtsx();
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<Machine>({
    id: '',
    machineCode: '',
    machineName: '',
    assetCode: '',
    machineType: 'Máy đột dập',
    processStageId: '',
    tonnage: 110,
    manufacturer: '',
    location: '',
    status: 'Sẵn sàng',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.machines.filter((m) => {
      if (filterStage && m.processStageId !== filterStage) return false;
      if (q && !m.machineCode.toLowerCase().includes(q) && !m.machineName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.machines, search, filterStage]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openNew = () => {
    setIsNew(true);
    setForm({
      id: `m_${Date.now()}`,
      machineCode: '',
      machineName: '',
      assetCode: '',
      machineType: 'Máy đột dập',
      processStageId: db.processStages[0]?.id || '',
      tonnage: 110,
      manufacturer: '',
      location: '',
      status: 'Sẵn sàng',
    });
    setModalOpen(true);
  };

  const openEdit = (row: Machine) => {
    setIsNew(false);
    setForm({ ...row });
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.machineCode.trim() || !form.machineName.trim()) {
      showToast('error', 'Thiếu thông tin', 'Vui lòng nhập đầy đủ mã máy và tên máy.');
      return;
    }
    const res = saveMachine(form, isNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu máy', res.error);
      return;
    }
    showToast('success', isNew ? 'Đã thêm máy mới' : 'Đã cập nhật máy', `${form.machineCode} — ${form.machineName}`);
    setModalOpen(false);
  };

  const handleDelete = (row: Machine) => {
    requestConfirm({
      title: `Xóa máy ${row.machineCode}`,
      message: `Xác nhận xóa "${row.machineCode} — ${row.machineName}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteMachine(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa', res.error);
        else showToast('success', 'Đã xóa máy');
      },
    });
  };

  const columns: ErpColumn<Machine>[] = [
    { key: 'stt', header: 'STT', align: 'center', width: '55px', render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span> },
    { key: 'code', header: 'Mã máy', width: '100px', render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.machineCode}</span> },
    { key: 'name', header: 'Tên máy', render: (r) => <span className="font-medium text-slate-900">{r.machineName}</span> },
    { key: 'asset', header: 'Mã tài sản', width: '120px', render: (r) => <span className="font-mono-code text-slate-600">{r.assetCode}</span> },
    { key: 'type', header: 'Loại máy', render: (r) => r.machineType },
    { key: 'stage', header: 'Công đoạn', render: (r) => db.processStages.find((s) => s.id === r.processStageId)?.name || '—' },
    { key: 'ton', header: 'Lực dập/chấn', align: 'right', width: '110px', render: (r) => <span className="tabular-nums">{r.tonnage > 0 ? `${r.tonnage} Tấn` : '—'}</span> },
    { key: 'loc', header: 'Vị trí', render: (r) => r.location },
    { key: 'status', header: 'Trạng thái', width: '130px', render: (r) => <span className="font-medium text-slate-800">{r.status}</span> },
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
          <h2 className="text-[17px] font-bold text-slate-900">Quản lý máy sản xuất</h2>
          <p className="text-[12.5px] text-slate-500">Danh mục máy phục vụ giao việc và phân bổ lịch sản xuất</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Tìm mã máy, tên máy..."
            className="erp-input w-[230px]"
          />
          <select
            value={filterStage}
            onChange={(e) => { setFilterStage(e.target.value); setPage(1); }}
            className="erp-select w-[170px]"
          >
            <option value="">Tất cả công đoạn</option>
            {db.processStages.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm máy</span>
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
        title={isNew ? 'Thêm mới máy' : `Cập nhật máy — ${form.machineCode}`}
        onClose={() => setModalOpen(false)}
        size="medium"
        onSave={handleSave}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mã máy *</label>
            <input type="text" value={form.machineCode} onChange={(e) => setForm({ ...form, machineCode: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Tên máy *</label>
            <input type="text" value={form.machineName} onChange={(e) => setForm({ ...form, machineName: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mã tài sản</label>
            <input type="text" value={form.assetCode} onChange={(e) => setForm({ ...form, assetCode: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Loại máy</label>
            <input type="text" value={form.machineType} onChange={(e) => setForm({ ...form, machineType: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Công đoạn</label>
            <select value={form.processStageId} onChange={(e) => setForm({ ...form, processStageId: e.target.value })} className="erp-select">
              {db.processStages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Lực dập / chấn (Tấn)</label>
            <input type="number" value={form.tonnage} onChange={(e) => setForm({ ...form, tonnage: Number(e.target.value) })} className="erp-input tabular-nums" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Vị trí</label>
            <input type="text" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="erp-input" />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Trạng thái</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Machine['status'] })} className="erp-select">
              <option value="Sẵn sàng">Sẵn sàng</option>
              <option value="Đang vận hành">Đang vận hành</option>
              <option value="Bảo trì">Bảo trì</option>
            </select>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
