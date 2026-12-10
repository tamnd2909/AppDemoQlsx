import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { MoldOperationGroup, OperationGroupType } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';

const GROUP_TYPE_LABEL: Record<OperationGroupType, string> = {
  0: 'Một bước gia công (1 lòng)',
  1: 'Hai lòng (2 bước đồng thời)',
  2: 'Nhiều lòng (đồng thời)',
};

export const OperationGroupPage: React.FC = () => {
  const { db, saveOperationGroup, deleteOperationGroup, showToast, requestConfirm } = useQtsx();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [stepSearch, setStepSearch] = useState('');
  const [form, setForm] = useState<MoldOperationGroup>({
    id: '',
    name: '',
    moldId: '',
    groupType: 0,
    cycleTimeSec: 5,
    isActive: true,
    note: '',
    processStepIds: [],
    cavityOutputs: {},
  });

  // Flatten all part steps for lookup & selection
  const allStepCatalog = useMemo(() => {
    const list: Array<{
      stepId: string;
      partId: string;
      partCode: string;
      partName: string;
      stageName: string;
      stepNo: number;
      stepName: string;
    }> = [];
    for (const part of db.parts) {
      for (const pg of part.processes) {
        for (const st of pg.steps) {
          list.push({
            stepId: st.id,
            partId: part.id,
            partCode: part.partCode,
            partName: part.partName,
            stageName: pg.processStageName,
            stepNo: st.stepNo,
            stepName: st.stepName,
          });
        }
      }
    }
    return list;
  }, [db.parts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.operationGroups.filter((og) => {
      const mold = db.molds.find((m) => m.id === og.moldId);
      return (
        !q ||
        og.name.toLowerCase().includes(q) ||
        (mold && (mold.moldCode.toLowerCase().includes(q) || mold.moldName.toLowerCase().includes(q)))
      );
    });
  }, [db.operationGroups, db.molds, search]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openNew = () => {
    setIsNew(true);
    setStepSearch('');
    setForm({
      id: `og-${Date.now()}`,
      name: '',
      moldId: db.molds[0]?.id || '',
      groupType: 0,
      cycleTimeSec: 6,
      isActive: true,
      note: '',
      processStepIds: [],
      cavityOutputs: {},
    });
    setModalOpen(true);
  };

  const openEdit = (row: MoldOperationGroup) => {
    setIsNew(false);
    setStepSearch('');
    setForm({
      ...row,
      processStepIds: [...row.processStepIds],
      cavityOutputs: { ...(row.cavityOutputs || {}) },
    });
    setModalOpen(true);
  };

  const toggleStepSelection = (stepId: string) => {
    setForm((prev) => {
      const exists = prev.processStepIds.includes(stepId);
      const nextIds = exists
        ? prev.processStepIds.filter((x) => x !== stepId)
        : [...prev.processStepIds, stepId];
      return { ...prev, processStepIds: nextIds };
    });
  };

  const handleSave = () => {
    const res = saveOperationGroup(form, isNew);
    if (!res.ok) {
      showToast('error', 'Cấu hình nhóm chưa hợp lệ', res.error);
      return;
    }
    showToast('success', isNew ? 'Đã tạo nhóm gia công' : 'Đã cập nhật nhóm gia công', form.name);
    setModalOpen(false);
  };

  const handleDelete = (row: MoldOperationGroup) => {
    requestConfirm({
      title: 'Xóa nhóm gia công',
      message: `Xác nhận xóa "${row.name}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        deleteOperationGroup(row.id);
        showToast('success', 'Đã xóa nhóm gia công');
      },
    });
  };

  const columns: ErpColumn<MoldOperationGroup>[] = [
    { key: 'stt', header: 'STT', align: 'center', width: '55px', render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span> },
    { key: 'name', header: 'Tên nhóm gia công', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    {
      key: 'mold',
      header: 'Khuôn sử dụng',
      width: '210px',
      render: (r) => {
        const m = db.molds.find((x) => x.id === r.moldId);
        return m ? (
          <span>
            <span className="font-mono-code font-semibold text-[#3265B4] mr-1.5">{m.moldCode}</span>
            <span className="text-slate-700">{m.moldName}</span>
          </span>
        ) : '—';
      },
    },
    { key: 'type', header: 'Loại nhóm (groupType)', width: '190px', render: (r) => <span className="font-medium text-slate-800">{GROUP_TYPE_LABEL[r.groupType]}</span> },
    { key: 'cycle', header: 'Chu kỳ (s)', align: 'right', width: '90px', render: (r) => <span className="tabular-nums font-mono-code">{r.cycleTimeSec}s</span> },
    {
      key: 'steps',
      header: 'Các bước gia công liên kết',
      render: (r) => (
        <div className="space-y-0.5 text-[12px]">
          {r.processStepIds.map((sid) => {
            const st = allStepCatalog.find((x) => x.stepId === sid);
            if (!st) return null;
            const out = r.cavityOutputs?.[sid] || 1;
            return (
              <div key={sid}>
                <span className="font-mono-code font-semibold text-[#3265B4]">{st.partCode}</span>
                {' · '}
                <span>Bước {st.stepNo} ({st.stepName})</span>
                {out > 1 && <span className="text-slate-500 ml-1">[{out} sp/chu kỳ]</span>}
              </div>
            );
          })}
        </div>
      ),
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

  const filteredSteps = allStepCatalog.filter((st) => {
    const q = stepSearch.trim().toLowerCase();
    return (
      !q ||
      st.partCode.toLowerCase().includes(q) ||
      st.partName.toLowerCase().includes(q) ||
      st.stepName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900">Quản lý nhóm gia công (MoldOperationGroup)</h2>
          <p className="text-[12.5px] text-slate-500">
            Liên kết khuôn với bước gia công của chi tiết: 1 lòng (groupType=0), 2 lòng đồng thời (groupType=1), nhiều lòng (groupType=2)
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Tìm tên nhóm hoặc mã khuôn..." className="erp-input w-[260px]" />
          <button type="button" onClick={openNew} className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>Thêm nhóm gia công</span>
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
        title={isNew ? 'Thêm mới nhóm gia công' : `Cập nhật nhóm — ${form.name}`}
        onClose={() => setModalOpen(false)}
        size="large"
        onSave={handleSave}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5 p-3.5 bg-[#F8FAFC] border border-slate-200 rounded">
            <div className="md:col-span-2">
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Tên nhóm gia công *</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ví dụ: Nhóm gia công Pát rulo trái - phải" className="erp-input" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Khuôn (moldId) *</label>
              <select value={form.moldId} onChange={(e) => setForm({ ...form, moldId: e.target.value })} className="erp-select">
                {db.molds.map((m) => (
                  <option key={m.id} value={m.id}>{m.moldCode} — {m.moldName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Loại nhóm (groupType)</label>
              <select value={form.groupType} onChange={(e) => setForm({ ...form, groupType: Number(e.target.value) as OperationGroupType })} className="erp-select">
                <option value={0}>0 — Một bước gia công (1 lòng)</option>
                <option value={1}>1 — Hai lòng (2 bước đồng thời)</option>
                <option value={2}>2 — Nhiều lòng</option>
              </select>
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chu kỳ (cycleTimeSec - giây)</label>
              <input type="number" step="0.5" min={0.5} value={form.cycleTimeSec} onChange={(e) => setForm({ ...form, cycleTimeSec: Number(e.target.value) })} className="erp-input tabular-nums" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Ghi chú</label>
              <input type="text" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="erp-input" />
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-800 cursor-pointer">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="w-4 h-4 accent-[#3265B4]" />
                <span>Kích hoạt nhóm (isActive)</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[13.5px] font-bold text-slate-900">
                Chọn các bước gia công thuộc nhóm (processStepIds: {form.processStepIds.length})
              </h4>
              <input
                type="text"
                value={stepSearch}
                onChange={(e) => setStepSearch(e.target.value)}
                placeholder="Tìm mã chi tiết, tên chi tiết hoặc tên bước..."
                className="erp-input w-[300px]"
              />
            </div>

            <div className="border border-slate-200 rounded-md overflow-hidden max-h-[340px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#3265B4] text-white sticky top-0">
                  <tr>
                    <th className="px-3 py-2 w-10 text-center">Chọn</th>
                    <th className="px-3 py-2 w-28">Mã chi tiết</th>
                    <th className="px-3 py-2">Tên chi tiết</th>
                    <th className="px-3 py-2 w-28">Công đoạn</th>
                    <th className="px-3 py-2 w-20 text-center">Bước</th>
                    <th className="px-3 py-2">Tên bước gia công</th>
                    <th className="px-3 py-2 w-32 text-center">SL đầu ra / CK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredSteps.map((st) => {
                    const checked = form.processStepIds.includes(st.stepId);
                    return (
                      <tr key={st.stepId} className={checked ? 'bg-[#EBF3FC]/60' : 'hover:bg-slate-50'}>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStepSelection(st.stepId)}
                            className="w-4 h-4 accent-[#3265B4] cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-2 font-mono-code font-semibold text-[#3265B4]">{st.partCode}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{st.partName}</td>
                        <td className="px-3 py-2 text-slate-600">{st.stageName}</td>
                        <td className="px-3 py-2 text-center font-mono-code font-semibold">B{st.stepNo}</td>
                        <td className="px-3 py-2 text-slate-800">{st.stepName}</td>
                        <td className="px-3 py-2 text-center">
                          {checked && (
                            <input
                              type="number"
                              min={1}
                              value={form.cavityOutputs?.[st.stepId] ?? 1}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  cavityOutputs: {
                                    ...(prev.cavityOutputs || {}),
                                    [st.stepId]: Math.max(1, Number(e.target.value) || 1),
                                  },
                                }))
                              }
                              className="erp-input w-20 text-center tabular-nums mx-auto"
                            />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
