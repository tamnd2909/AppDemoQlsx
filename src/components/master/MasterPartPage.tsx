import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, ClipboardCheck } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { ProductionPart, PartProcessGroup } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';
import { ThumbImage } from '../common/ImageField';
import { wouldCreateBomCycle } from '../../utils/bomHelpers';
import { IMG_ASSETS } from '../../data/seedData';
import { JobAssignmentModal } from '../job-assignment/JobAssignmentModal';

export const MasterPartPage: React.FC = () => {
  const { db, savePart, deletePart, showToast, requestConfirm } = useQtsx();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [tab, setTab] = useState<'info' | 'processes' | 'bom'>('info');
  const [form, setForm] = useState<ProductionPart>({
    id: '',
    partCode: '',
    partName: '',
    revisionNo: '01',
    issueNo: '01',
    unitWeightKg: 0.5,
    materialId: '',
    materialCode: '',
    materialName: '',
    partLength: 100,
    partWidth: 50,
    partThickness: 2,
    outerDiameter: 0,
    interDiameter: 0,
    sectionSpec: 'Tấm 2.0mm',
    partImage: IMG_ASSETS.part,
    url: '',
    primaryProcessStageId: '',
    processes: [],
    bomItems: [],
    orderQuantity: 100,
    assignmentStatus: 'Chưa giao việc',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.parts.filter(
      (p) => !q || p.partCode.toLowerCase().includes(q) || p.partName.toLowerCase().includes(q)
    );
  }, [db.parts, search]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openNew = () => {
    setIsNew(true);
    setTab('info');
    const firstMat = db.materials[0];
    const firstStage = db.processStages[0];
    setForm({
      id: `p-${Date.now()}`,
      partCode: '',
      partName: '',
      revisionNo: '01',
      issueNo: '01',
      unitWeightKg: 0.5,
      materialId: firstMat?.id || '',
      materialCode: firstMat?.materialCode || '',
      materialName: firstMat?.materialName || '',
      partLength: 100,
      partWidth: 50,
      partThickness: 2,
      outerDiameter: 0,
      interDiameter: 0,
      sectionSpec: 'Tấm 2.0mm',
      partImage: IMG_ASSETS.part,
      url: '',
      primaryProcessStageId: firstStage?.id || '',
      processes: firstStage
        ? [
            {
              id: `pg-${Date.now()}`,
              processStageId: firstStage.id,
              processStageName: firstStage.name,
              steps: [{ id: `st-${Date.now()}`, stepNo: 1, stepName: 'Bước gia công 1' }],
            },
          ]
        : [],
      bomItems: [],
      orderQuantity: 100,
      assignmentStatus: 'Chưa giao việc',
    });
    setModalOpen(true);
  };

  const openEdit = (row: ProductionPart) => {
    setIsNew(false);
    setTab('info');
    setForm(JSON.parse(JSON.stringify(row)) as ProductionPart);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.partCode.trim() || !form.partName.trim()) {
      setTab('info');
      showToast('error', 'Thiếu thông tin', 'Vui lòng nhập mã chi tiết và tên chi tiết.');
      return;
    }
    const res = savePart(form, isNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu chi tiết', res.error);
      return;
    }
    showToast('success', isNew ? 'Đã thêm chi tiết' : 'Đã cập nhật chi tiết', `${form.partCode} — ${form.partName}`);
    setModalOpen(false);
  };

  const handleDelete = (row: ProductionPart) => {
    requestConfirm({
      title: `Xóa chi tiết ${row.partCode}`,
      message: `Xác nhận xóa "${row.partCode} — ${row.partName}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deletePart(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa', res.error);
        else showToast('success', 'Đã xóa chi tiết');
      },
    });
  };

  const addProcessGroup = (stageId: string) => {
    const stg = db.processStages.find((s) => s.id === stageId);
    if (!stg) return;
    if (form.processes.some((p) => p.processStageId === stageId)) {
      showToast('warning', 'Công đoạn đã tồn tại trong chi tiết này');
      return;
    }
    const newGroup: PartProcessGroup = {
      id: `pg-${Date.now()}`,
      processStageId: stg.id,
      processStageName: stg.name,
      steps: [{ id: `st-${Date.now()}`, stepNo: form.processes.flatMap((p) => p.steps).length + 1, stepName: '' }],
    };
    setForm((prev) => ({ ...prev, processes: [...prev.processes, newGroup] }));
  };

  const columns: ErpColumn<ProductionPart>[] = [
    { key: 'stt', header: 'STT', align: 'center', width: '55px', render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span> },
    { key: 'img', header: 'Hình ảnh', width: '68px', render: (r) => <ThumbImage src={r.partImage} alt={r.partName} fallbackType={r.bomItems.length > 0 ? 'assembly' : 'part'} /> },
    { key: 'code', header: 'Mã chi tiết', width: '115px', render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.partCode}</span> },
    { key: 'name', header: 'Tên chi tiết', render: (r) => <span className="font-medium text-slate-900">{r.partName}</span> },
    { key: 'stage', header: 'Công đoạn chính', width: '130px', render: (r) => db.processStages.find((s) => s.id === r.primaryProcessStageId)?.name || '—' },
    { key: 'mat', header: 'Vật liệu', width: '110px', render: (r) => r.materialCode },
    { key: 'dim', header: 'D × R × T (mm)', width: '130px', render: (r) => <span className="tabular-nums">{r.partLength} × {r.partWidth} × {r.partThickness}</span> },
    { key: 'steps', header: 'Tổng bước GC', align: 'center', width: '105px', render: (r) => <span className="font-mono-code font-semibold tabular-nums">{r.processes.reduce((a, b) => a + b.steps.length, 0)}</span> },
    { key: 'bom', header: 'CT Con (BOM)', align: 'center', width: '105px', render: (r) => <span className="font-mono-code font-semibold tabular-nums">{r.bomItems.length}</span> },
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

  const candidateBomChildren = db.parts.filter(
    (p) =>
      p.id !== form.id &&
      !form.bomItems.some((b) => b.childPartId === p.id) &&
      !wouldCreateBomCycle(form.id, p.id, db.parts)
  );

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900">Quản lý chi tiết & cụm chi tiết</h2>
          <p className="text-[12.5px] text-slate-500">
            Khai báo thông số kỹ thuật, cấu trúc BOM cha con nhiều cấp và các bước gia công theo công đoạn (khuôn gán qua Nhóm gia công)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Tìm theo mã chi tiết, tên chi tiết..."
            className="erp-input w-[260px]"
          />
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mới</span>
          </button>
          <button
            type="button"
            onClick={() => setAssignModalOpen(true)}
            className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Giao việc</span>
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
        title={isNew ? 'Thêm mới chi tiết' : `Cập nhật chi tiết — ${form.partCode}`}
        subtitle={form.partName}
        onClose={() => setModalOpen(false)}
        size="large"
        onSave={handleSave}
        tabs={[
          { key: 'info', label: 'Thông tin chung' },
          { key: 'processes', label: 'Công đoạn & Bước gia công', count: form.processes.reduce((a, p) => a + p.steps.length, 0) },
          { key: 'bom', label: 'Chi tiết con (BOM)', count: form.bomItems.length },
        ]}
        activeTab={tab}
        onTabChange={(k) => setTab(k as typeof tab)}
      >
        {tab === 'info' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mã chi tiết (partCode) *</label>
              <input type="text" value={form.partCode} onChange={(e) => setForm({ ...form, partCode: e.target.value })} className="erp-input" />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Tên chi tiết (partName) *</label>
              <input type="text" value={form.partName} onChange={(e) => setForm({ ...form, partName: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Công đoạn chính</label>
              <select value={form.primaryProcessStageId} onChange={(e) => setForm({ ...form, primaryProcessStageId: e.target.value })} className="erp-select">
                {db.processStages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Lần sửa đổi (revisionNo)</label>
              <input type="text" value={form.revisionNo} onChange={(e) => setForm({ ...form, revisionNo: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Lần ban hành (issueNo)</label>
              <input type="text" value={form.issueNo} onChange={(e) => setForm({ ...form, issueNo: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Vật liệu</label>
              <select
                value={form.materialId}
                onChange={(e) => {
                  const mat = db.materials.find((m) => m.id === e.target.value);
                  setForm({
                    ...form,
                    materialId: e.target.value,
                    materialCode: mat?.materialCode || '',
                    materialName: mat?.materialName || '',
                  });
                }}
                className="erp-select"
              >
                {db.materials.map((m) => <option key={m.id} value={m.id}>{m.materialCode} — {m.materialName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Khối lượng/CT (kg)</label>
              <input type="number" step="0.01" value={form.unitWeightKg} onChange={(e) => setForm({ ...form, unitWeightKg: Number(e.target.value) })} className="erp-input tabular-nums" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chiều dài (mm)</label>
              <input type="number" value={form.partLength} onChange={(e) => setForm({ ...form, partLength: Number(e.target.value) })} className="erp-input tabular-nums" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chiều rộng (mm)</label>
              <input type="number" value={form.partWidth} onChange={(e) => setForm({ ...form, partWidth: Number(e.target.value) })} className="erp-input tabular-nums" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Chiều dày (mm)</label>
              <input type="number" step="0.1" value={form.partThickness} onChange={(e) => setForm({ ...form, partThickness: Number(e.target.value) })} className="erp-input tabular-nums" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Quy cách tiết diện</label>
              <input type="text" value={form.sectionSpec} onChange={(e) => setForm({ ...form, sectionSpec: e.target.value })} className="erp-input" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Đường kính ngoài (mm)</label>
              <input type="number" value={form.outerDiameter} onChange={(e) => setForm({ ...form, outerDiameter: Number(e.target.value) })} className="erp-input tabular-nums" />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Đường kính trong (mm)</label>
              <input type="number" value={form.interDiameter} onChange={(e) => setForm({ ...form, interDiameter: Number(e.target.value) })} className="erp-input tabular-nums" />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Đường dẫn hồ sơ (url)</label>
              <input type="text" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className="erp-input" />
            </div>
          </div>
        )}

        {tab === 'processes' && (
          <div className="space-y-4">
            <div className="p-3 bg-[#F3F6FA] border border-slate-200 rounded flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12.5px] text-slate-700">
                Một chi tiết có thể đi qua nhiều công đoạn và nhiều bước gia công. Việc gắn khuôn cho bước được cấu hình tại màn hình <strong>Quản lý nhóm gia công</strong>.
              </p>
              <div className="flex items-center gap-2">
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      addProcessGroup(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="erp-select w-[210px]"
                >
                  <option value="">+ Thêm công đoạn vào quy trình...</option>
                  {db.processStages.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {form.processes.map((pg, pgIdx) => (
              <div key={pg.id} className="border border-slate-200 rounded-md overflow-hidden">
                <div className="px-4 py-2 bg-[#E6F0FA] border-b border-[#C8DDF3] flex items-center justify-between">
                  <span className="text-[13.5px] font-bold text-[#1B3A6B]">
                    Công đoạn: {pg.processStageName} ({pg.steps.length} bước)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nextNo = form.processes.flatMap((x) => x.steps).length + 1;
                        setForm((prev) => ({
                          ...prev,
                          processes: prev.processes.map((x, idx) =>
                            idx === pgIdx
                              ? {
                                  ...x,
                                  steps: [
                                    ...x.steps,
                                    { id: `st-${Date.now()}-${nextNo}`, stepNo: nextNo, stepName: '' },
                                  ],
                                }
                              : x
                          ),
                        }));
                      }}
                      className="px-2.5 py-1 text-[12px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193]"
                    >
                      + Thêm bước
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          processes: prev.processes.filter((_, idx) => idx !== pgIdx),
                        }))
                      }
                      className="px-2.5 py-1 text-[12px] font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50"
                    >
                      Xóa công đoạn
                    </button>
                  </div>
                </div>
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead className="bg-[#3265B4] text-white">
                    <tr>
                      <th className="px-3 py-2 w-24 text-center">Thứ tự</th>
                      <th className="px-3 py-2">Tên bước gia công</th>
                      <th className="px-3 py-2 w-72">Nhóm gia công / Khuôn liên kết</th>
                      <th className="px-3 py-2 w-20 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {pg.steps.map((st, sIdx) => {
                      const linkedGroup = db.operationGroups.find((og) => og.processStepIds.includes(st.id));
                      const linkedMold = linkedGroup ? db.molds.find((m) => m.id === linkedGroup.moldId) : null;
                      return (
                        <tr key={st.id}>
                          <td className="px-3 py-2 text-center font-mono-code font-bold text-[#3265B4]">
                            Bước {st.stepNo}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={st.stepName}
                              onChange={(e) => {
                                const val = e.target.value;
                                setForm((prev) => ({
                                  ...prev,
                                  processes: prev.processes.map((x, idx) =>
                                    idx === pgIdx
                                      ? {
                                          ...x,
                                          steps: x.steps.map((s, j) => (j === sIdx ? { ...s, stepName: val } : s)),
                                        }
                                      : x
                                  ),
                                }));
                              }}
                              placeholder="Nhập tên bước gia công..."
                              className="erp-input"
                            />
                          </td>
                          <td className="px-3 py-2 text-[12.5px] text-slate-600">
                            {linkedGroup ? (
                              <span>
                                <strong className="font-mono-code text-[#3265B4]">{linkedMold?.moldCode}</strong> · {linkedGroup.name}
                              </span>
                            ) : (
                              <span className="text-slate-400">Chưa gắn nhóm gia công</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  processes: prev.processes.map((x, idx) =>
                                    idx === pgIdx
                                      ? { ...x, steps: x.steps.filter((_, j) => j !== sIdx) }
                                      : x
                                  ),
                                }))
                              }
                              className="p-1.5 text-slate-500 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}

        {tab === 'bom' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12.5px] text-slate-600">
                Khai báo chi tiết con cấu thành (hỗ trợ nhiều cấp, tự động chặn quan hệ vòng lặp).
              </p>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    setForm((prev) => ({
                      ...prev,
                      bomItems: [...prev.bomItems, { childPartId: e.target.value, quantityPerSet: 1 }],
                    }));
                    e.target.value = '';
                  }
                }}
                className="erp-select w-[300px]"
              >
                <option value="">+ Chọn thêm chi tiết con vào BOM...</option>
                {candidateBomChildren.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.partCode} — {c.partName}
                  </option>
                ))}
              </select>
            </div>

            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#3265B4] text-white">
                  <tr>
                    <th className="px-3 py-2 w-14 text-center">STT</th>
                    <th className="px-3 py-2 w-32">Mã chi tiết</th>
                    <th className="px-3 py-2">Tên chi tiết con</th>
                    <th className="px-3 py-2 w-40 text-center">Số lượng/bộ</th>
                    <th className="px-3 py-2 w-20 text-center">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {form.bomItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Đây là chi tiết độc lập (chưa có chi tiết con).
                      </td>
                    </tr>
                  ) : (
                    form.bomItems.map((bi, idx) => {
                      const child = db.parts.find((p) => p.id === bi.childPartId);
                      if (!child) return null;
                      return (
                        <tr key={bi.childPartId}>
                          <td className="px-3 py-2 text-center tabular-nums text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2 font-mono-code font-semibold text-[#3265B4]">{child.partCode}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{child.partName}</td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={1}
                              value={bi.quantityPerSet}
                              onChange={(e) => {
                                const val = Math.max(1, Number(e.target.value) || 1);
                                setForm((prev) => ({
                                  ...prev,
                                  bomItems: prev.bomItems.map((x, j) =>
                                    j === idx ? { ...x, quantityPerSet: val } : x
                                  ),
                                }));
                              }}
                              className="erp-input w-24 text-center tabular-nums mx-auto"
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  bomItems: prev.bomItems.filter((_, j) => j !== idx),
                                }))
                              }
                              className="p-1.5 text-slate-500 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </ModalShell>

      <JobAssignmentModal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
      />
    </div>
  );
};
