import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Network,
  Workflow,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  GripVertical,
} from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { ChiTiet, BuocGiaCong } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';
import { ImageField, ThumbImage } from '../common/ImageField';
import { InlineMultiPicker } from '../common/InlineMultiPicker';
import { BomTreeViewer } from '../common/BomTreeViewer';
import {
  formatDimensions,
  wouldCreatePartCycle,
  buildPartBomTree,
  getPartWhereUsed,
} from '../../utils/qtsxHelpers';
import { IMG_ASSETS } from '../../data/seedData';

type PartTabKey = 'chung' | 'chi-tiet-con' | 'khuon-ap-dung' | 'buoc-gia-cong' | 'noi-su-dung';

interface DraftChildPart {
  chiTietConId: string;
  soLuong: number;
}

interface DraftStep {
  id: string;
  tenBuoc: string;
  khuonId: string | null;
}

export const PartManagementPage: React.FC = () => {
  const {
    db,
    saveChiTiet,
    deleteChiTiet,
    showToast,
    requestConfirm,
    openStructureLookup,
    modalDeepLink,
    setModalDeepLink,
    navigateToEntityModal,
  } = useQtsx();

  // Main table filters & pagination
  const [search, setSearch] = useState('');
  const [filterCongDoan, setFilterCongDoan] = useState('');
  const [filterVatLieu, setFilterVatLieu] = useState('');
  const [filterHasChildren, setFilterHasChildren] = useState(''); // '' | 'yes' | 'no'
  const [filterHasSteps, setFilterHasSteps] = useState(''); // '' | 'yes' | 'no'
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<'new' | 'edit' | 'view'>('new');
  const [activeTab, setActiveTab] = useState<PartTabKey>('chung');
  const [form, setForm] = useState<Omit<ChiTiet, 'updatedAt'>>({
    id: '',
    maChiTiet: '',
    tenChiTiet: '',
    lanSuaDoi: '01',
    lanBanHanh: '01',
    vatLieuId: '',
    chieuDai: 0,
    chieuRong: 0,
    chieuDay: 0,
    duongKinhNgoai: 0,
    duongKinhTrong: 0,
    quyCachTietDien: '',
    khoiLuong: 0,
    hinhAnh: IMG_ASSETS.part,
    congDoanId: '',
    duongDanHoSo: '',
  });
  const [childLinks, setChildLinks] = useState<DraftChildPart[]>([]);
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Tab 2 inline picker state
  const [childPickerOpen, setChildPickerOpen] = useState(false);
  const [dragStepIdx, setDragStepIdx] = useState<number | null>(null);

  // Tab 3 (Khuôn áp dụng) search & pagination
  const [moldSearch, setMoldSearch] = useState('');
  const [moldPage, setMoldPage] = useState(1);
  const [moldPageSize, setMoldPageSize] = useState(10);

  const openModal = (
    targetMode: 'new' | 'edit' | 'view',
    row?: ChiTiet,
    initialTab: PartTabKey = 'chung'
  ) => {
    setMode(targetMode);
    setActiveTab(initialTab);
    setErrors({});
    setChildPickerOpen(false);
    setMoldSearch('');
    setMoldPage(1);

    if (targetMode === 'new' || !row) {
      setForm({
        id: `ct_${Date.now()}`,
        maChiTiet: '',
        tenChiTiet: '',
        lanSuaDoi: '01',
        lanBanHanh: '01',
        vatLieuId: db.vatLieu[0]?.id || '',
        chieuDai: 100,
        chieuRong: 50,
        chieuDay: 2,
        duongKinhNgoai: 0,
        duongKinhTrong: 0,
        quyCachTietDien: 'Tấm 2mm',
        khoiLuong: 0.15,
        hinhAnh: IMG_ASSETS.part,
        congDoanId: db.congDoan[0]?.id || '',
        duongDanHoSo: '',
      });
      setChildLinks([]);
      setSteps([]);
    } else {
      setForm({ ...row });
      setChildLinks(
        db.chiTietChaCon
          .filter((l) => l.chiTietChaId === row.id)
          .map((l) => ({ chiTietConId: l.chiTietConId, soLuong: l.soLuong }))
      );
      setSteps(
        db.buocGiaCong
          .filter((b) => b.chiTietId === row.id)
          .sort((a, b) => a.thuTu - b.thuTu)
          .map((b) => ({ id: b.id, tenBuoc: b.tenBuoc, khuonId: b.khuonId }))
      );
    }
    setModalOpen(true);
  };

  useEffect(() => {
    if (modalDeepLink && modalDeepLink.entity === 'chi-tiet') {
      const target = db.chiTiet.find((c) => c.id === modalDeepLink.id);
      if (target) {
        const tabMap: Record<string, PartTabKey> = {
          chung: 'chung',
          'chi-tiet-con': 'chi-tiet-con',
          'khuon-ap-dung': 'khuon-ap-dung',
          'buoc-gia-cong': 'buoc-gia-cong',
          'noi-su-dung': 'noi-su-dung',
        };
        openModal(modalDeepLink.mode, target, tabMap[modalDeepLink.tab || 'chung'] || 'chung');
      }
      setModalDeepLink(null);
    }
  }, [modalDeepLink]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredParts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.chiTiet.filter((ct) => {
      if (filterCongDoan && ct.congDoanId !== filterCongDoan) return false;
      if (filterVatLieu && ct.vatLieuId !== filterVatLieu) return false;
      const childCount = db.chiTietChaCon.filter((l) => l.chiTietChaId === ct.id).length;
      if (filterHasChildren === 'yes' && childCount === 0) return false;
      if (filterHasChildren === 'no' && childCount > 0) return false;
      const stepCount = db.buocGiaCong.filter((b) => b.chiTietId === ct.id).length;
      if (filterHasSteps === 'yes' && stepCount === 0) return false;
      if (filterHasSteps === 'no' && stepCount > 0) return false;
      if (q && !ct.maChiTiet.toLowerCase().includes(q) && !ct.tenChiTiet.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.chiTiet, db.chiTietChaCon, db.buocGiaCong, search, filterCongDoan, filterVatLieu, filterHasChildren, filterHasSteps]);

  const totalPages = Math.max(1, Math.ceil(filteredParts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedParts = filteredParts.slice((safePage - 1) * pageSize, safePage * pageSize);

  // Applicable Molds (Reverse relationship from KhuonChiTiet)
  const applicableMolds = useMemo(() => {
    if (mode === 'new') return [];
    const moldIds = db.khuonChiTiet
      .filter((kc) => kc.chiTietId === form.id)
      .map((kc) => kc.khuonId);
    return db.khuon.filter((k) => moldIds.includes(k.id));
  }, [db.khuonChiTiet, db.khuon, form.id, mode]);

  const filteredApplicableMolds = useMemo(() => {
    const q = moldSearch.trim().toLowerCase();
    return applicableMolds.filter(
      (k) => !q || k.maKhuon.toLowerCase().includes(q) || k.tenKhuon.toLowerCase().includes(q)
    );
  }, [applicableMolds, moldSearch]);

  const pagedApplicableMolds = filteredApplicableMolds.slice(
    (moldPage - 1) * moldPageSize,
    moldPage * moldPageSize
  );

  // Candidate child parts (prevent self, duplicate, and circular loops!)
  const candidateChildParts = useMemo(() => {
    const simulatedLinks = [
      ...db.chiTietChaCon.filter((l) => l.chiTietChaId !== form.id),
      ...childLinks.map((cl, idx) => ({
        id: `sim_${idx}`,
        chiTietChaId: form.id,
        chiTietConId: cl.chiTietConId,
        soLuong: cl.soLuong,
      })),
    ];

    return db.chiTiet.filter((ct) => {
      if (ct.id === form.id) return false;
      if (childLinks.some((cl) => cl.chiTietConId === ct.id)) return false;
      if (wouldCreatePartCycle(form.id, ct.id, simulatedLinks)) return false;
      return true;
    });
  }, [db.chiTiet, db.chiTietChaCon, form.id, childLinks]);

  // Live BOM tree preview in Tab 2 reflecting draft childLinks
  const livePartBomTree = useMemo(() => {
    const simulatedLinks = [
      ...db.chiTietChaCon.filter((l) => l.chiTietChaId !== form.id),
      ...childLinks.map((cl, idx) => ({
        id: `sim_${idx}`,
        chiTietChaId: form.id,
        chiTietConId: cl.chiTietConId,
        soLuong: cl.soLuong,
      })),
    ];
    // For new part not yet in db.chiTiet, build virtual root
    const existsInDb = db.chiTiet.some((c) => c.id === form.id);
    if (!existsInDb) {
      const stage = db.congDoan.find((cd) => cd.id === form.congDoanId);
      return {
        key: `root_${form.id}`,
        nodeType: 'chi-tiet' as const,
        id: form.id,
        ma: form.maChiTiet || 'CT-MOI',
        ten: form.tenChiTiet || 'Chi tiết mới',
        soLuong: 1,
        congDoanTen: stage?.ten || '',
        soBuocGiaCong: steps.length,
        children: childLinks
          .map((cl, idx) => buildPartBomTree(db, cl.chiTietConId, cl.soLuong, `new_${idx}`, new Set(), simulatedLinks))
          .filter((x): x is NonNullable<typeof x> => Boolean(x)),
      };
    }
    return buildPartBomTree(db, form.id, 1, 'part_tab', new Set(), simulatedLinks);
  }, [db, form, childLinks, steps.length]);

  // Where-used list (Tab 5)
  const whereUsedList = useMemo(() => {
    if (mode === 'new') return [];
    return getPartWhereUsed(db, form.id);
  }, [db, form.id, mode]);

  // Step ordering helpers
  const moveStep = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const handleDropStep = (targetIdx: number) => {
    if (dragStepIdx === null || dragStepIdx === targetIdx) return;
    setSteps((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(dragStepIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
    setDragStepIdx(null);
  };

  const handleSave = () => {
    const nextErrs: Record<string, string> = {};
    if (!form.maChiTiet.trim()) nextErrs.maChiTiet = 'Vui lòng nhập mã số chi tiết.';
    if (!form.tenChiTiet.trim()) nextErrs.tenChiTiet = 'Vui lòng nhập tên chi tiết.';
    if (!form.congDoanId) nextErrs.congDoanId = 'Vui lòng chọn công đoạn.';
    if (!form.vatLieuId) nextErrs.vatLieuId = 'Vui lòng chọn vật liệu.';

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      setActiveTab('chung');
      showToast('error', 'Thiếu thông tin bắt buộc', 'Đã chuyển về tab Thông tin chung để bổ sung.');
      return;
    }

    // Validate child quantities
    const badQty = childLinks.some((cl) => !cl.soLuong || cl.soLuong <= 0);
    if (badQty) {
      setErrors({ childQty: 'Số lượng thành phần phải lớn hơn 0.' });
      setActiveTab('chi-tiet-con');
      showToast('error', 'Số lượng không hợp lệ', 'Vui lòng kiểm tra số lượng chi tiết con.');
      return;
    }

    // Validate step names
    const badStep = steps.some((st) => !st.tenBuoc.trim());
    if (badStep) {
      setErrors({ stepName: 'Tên bước gia công không được để trống.' });
      setActiveTab('buoc-gia-cong');
      showToast('error', 'Thiếu tên bước gia công', 'Vui lòng nhập tên cho tất cả các bước.');
      return;
    }

    const formattedSteps: Omit<BuocGiaCong, 'chiTietId'>[] = steps.map((st, idx) => ({
      id: st.id,
      thuTu: idx + 1,
      tenBuoc: st.tenBuoc.trim(),
      khuonId: st.khuonId,
    }));

    const res = saveChiTiet(form, childLinks, formattedSteps, mode === 'new');
    if (!res.ok) {
      showToast('error', 'Không thể lưu chi tiết', res.error);
      return;
    }

    showToast(
      'success',
      mode === 'new' ? 'Đã thêm chi tiết mới' : 'Đã cập nhật chi tiết',
      `${form.maChiTiet} — ${form.tenChiTiet}`
    );
    setModalOpen(false);
  };

  const handleDeletePart = (row: ChiTiet) => {
    requestConfirm({
      title: `Xóa chi tiết ${row.maChiTiet}`,
      message: `Bạn có chắc chắn muốn xóa chi tiết "${row.maChiTiet} — ${row.tenChiTiet}" khỏi danh mục?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteChiTiet(row.id);
        if (!res.ok) showToast('error', 'Không thể xóa chi tiết', res.error);
        else showToast('success', 'Đã xóa chi tiết', `${row.maChiTiet} — ${row.tenChiTiet}`);
      },
    });
  };

  const mainColumns: ErpColumn<ChiTiet>[] = [
    {
      key: 'stt',
      header: 'STT',
      align: 'center',
      width: '48px',
      render: (_, i) => <span className="tabular-nums text-slate-500">{i + 1}</span>,
    },
    {
      key: 'img',
      header: 'Hình ảnh',
      width: '64px',
      render: (r) => <ThumbImage src={r.hinhAnh} alt={r.tenChiTiet} fallbackType="part" />,
    },
    {
      key: 'ma',
      header: 'Mã số chi tiết',
      width: '105px',
      render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.maChiTiet}</span>,
    },
    {
      key: 'ten',
      header: 'Tên chi tiết',
      render: (r) => <span className="font-medium text-slate-900">{r.tenChiTiet}</span>,
    },
    {
      key: 'rev',
      header: 'Sửa đổi / BH',
      align: 'center',
      width: '96px',
      render: (r) => (
        <span className="font-mono-code text-[12px] text-slate-600">
          {r.lanSuaDoi} / {r.lanBanHanh}
        </span>
      ),
    },
    {
      key: 'vatLieu',
      header: 'Vật liệu',
      render: (r) => db.vatLieu.find((v) => v.id === r.vatLieuId)?.ten || '—',
    },
    {
      key: 'dim',
      header: 'D × R × T (mm)',
      width: '130px',
      render: (r) => (
        <span className="tabular-nums text-[12.5px]">
          {r.chieuDai} × {r.chieuRong} × {r.chieuDay}
        </span>
      ),
    },
    {
      key: 'mass',
      header: 'KL/CT (kg)',
      align: 'right',
      width: '86px',
      render: (r) => <span className="tabular-nums">{r.khoiLuong.toFixed(2)}</span>,
    },
    {
      key: 'congDoan',
      header: 'Công đoạn',
      width: '125px',
      render: (r) => (
        <span className="font-medium text-slate-800">
          {db.congDoan.find((c) => c.id === r.congDoanId)?.ten || '—'}
        </span>
      ),
    },
    {
      key: 'steps',
      header: 'Bước GC',
      align: 'center',
      width: '82px',
      render: (r) => {
        const count = db.buocGiaCong.filter((b) => b.chiTietId === r.id).length;
        return (
          <button
            type="button"
            onClick={() => openModal('edit', r, 'buoc-gia-cong')}
            className={`font-mono-code font-semibold tabular-nums px-2 py-0.5 rounded hover:bg-[#EBF3FC] ${
              count === 0 ? 'text-amber-700' : 'text-[#3265B4]'
            }`}
            title="Nhấn để khai báo bước gia công"
          >
            {count}
          </button>
        );
      },
    },
    {
      key: 'molds',
      header: 'Khuôn AD',
      align: 'center',
      width: '84px',
      render: (r) => {
        const count = db.khuonChiTiet.filter((kc) => kc.chiTietId === r.id).length;
        return (
          <button
            type="button"
            onClick={() => openModal('view', r, 'khuon-ap-dung')}
            className="font-mono-code font-semibold text-slate-700 hover:text-[#3265B4] tabular-nums"
          >
            {count}
          </button>
        );
      },
    },
    {
      key: 'children',
      header: 'CT Con',
      align: 'center',
      width: '74px',
      render: (r) => {
        const count = db.chiTietChaCon.filter((l) => l.chiTietChaId === r.id).length;
        return (
          <button
            type="button"
            onClick={() => openModal('edit', r, 'chi-tiet-con')}
            className="font-mono-code font-semibold text-slate-700 hover:text-[#3265B4] tabular-nums"
          >
            {count}
          </button>
        );
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '155px',
      render: (r) => (
        <div className="flex items-center justify-center gap-0.5">
          <button
            type="button"
            onClick={() => openModal('view', r, 'chung')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Xem chi tiết"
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
            onClick={() => openStructureLookup('chi-tiet', r.id, 'tree')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Xem cây cấu trúc cha con"
          >
            <Network className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openStructureLookup('chi-tiet', r.id, 'process')}
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded"
            title="Xem quy trình gia công"
          >
            <Workflow className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDeletePart(r)}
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
  const currentStageName = db.congDoan.find((c) => c.id === form.congDoanId)?.ten || 'Chưa chọn';

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-slate-900">Quản lý chi tiết sản xuất</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Khai báo chi tiết, cấu trúc cha con nhiều cấp, khuôn áp dụng và trình tự bước gia công tập trung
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
            placeholder="Tìm theo mã hoặc tên chi tiết..."
            className="erp-input"
          />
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
            value={filterVatLieu}
            onChange={(e) => {
              setFilterVatLieu(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Tất cả vật liệu</option>
            {db.vatLieu.map((vl) => (
              <option key={vl.id} value={vl.id}>
                {vl.ten}
              </option>
            ))}
          </select>
          <select
            value={filterHasChildren}
            onChange={(e) => {
              setFilterHasChildren(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Cấu trúc chi tiết con (Tất cả)</option>
            <option value="yes">Có chi tiết con</option>
            <option value="no">Không có chi tiết con</option>
          </select>
          <select
            value={filterHasSteps}
            onChange={(e) => {
              setFilterHasSteps(e.target.value);
              setPage(1);
            }}
            className="erp-select"
          >
            <option value="">Bước gia công (Tất cả)</option>
            <option value="yes">Đã khai báo bước gia công</option>
            <option value="no">Chưa khai báo bước gia công</option>
          </select>
        </div>
      </div>

      <ErpTable
        columns={mainColumns}
        data={pagedParts}
        rowKey={(r) => r.id}
        page={safePage}
        pageSize={pageSize}
        totalItems={filteredParts.length}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
      />

      {/* Part Multi-Tab Modal */}
      <ModalShell
        open={modalOpen}
        title={
          mode === 'new'
            ? 'Thêm mới chi tiết sản xuất'
            : mode === 'edit'
              ? `Cập nhật chi tiết — ${form.maChiTiet}`
              : `Thông tin chi tiết — ${form.maChiTiet}`
        }
        subtitle={form.tenChiTiet || 'Quản lý thông số kỹ thuật, cấu trúc cha con, khuôn áp dụng và bước gia công'}
        onClose={() => setModalOpen(false)}
        size="large"
        readOnly={isView}
        onSave={handleSave}
        tabs={[
          {
            key: 'chung',
            label: 'Thông tin chung',
            hasError: Boolean(errors.maChiTiet || errors.tenChiTiet || errors.congDoanId || errors.vatLieuId),
          },
          {
            key: 'chi-tiet-con',
            label: 'Chi tiết con',
            count: childLinks.length,
            hasError: Boolean(errors.childQty),
          },
          {
            key: 'khuon-ap-dung',
            label: 'Khuôn áp dụng',
            count: applicableMolds.length,
          },
          {
            key: 'buoc-gia-cong',
            label: 'Bước gia công',
            count: steps.length,
            hasError: Boolean(errors.stepName),
          },
          {
            key: 'noi-su-dung',
            label: 'Nơi sử dụng',
            count: whereUsedList.length,
          },
        ]}
        activeTab={activeTab}
        onTabChange={(k) => setActiveTab(k as PartTabKey)}
      >
        {/* Tab 1: Thông tin chung (4-column layout) */}
        {activeTab === 'chung' && (
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-2.5 bg-[#EDF3FA] border-b border-slate-200">
              <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">Thông số chung chi tiết</h3>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-white">
              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Mã số chi tiết <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.maChiTiet}
                  onChange={(e) => setForm({ ...form, maChiTiet: e.target.value })}
                  placeholder="Ví dụ: CT051"
                  className={`erp-input ${errors.maChiTiet ? 'border-red-500' : ''}`}
                />
                {errors.maChiTiet && <p className="text-[12px] text-red-600 mt-1">{errors.maChiTiet}</p>}
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Tên chi tiết <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.tenChiTiet}
                  onChange={(e) => setForm({ ...form, tenChiTiet: e.target.value })}
                  placeholder="Nhập tên chi tiết..."
                  className={`erp-input ${errors.tenChiTiet ? 'border-red-500' : ''}`}
                />
                {errors.tenChiTiet && <p className="text-[12px] text-red-600 mt-1">{errors.tenChiTiet}</p>}
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Công đoạn <span className="text-red-600">*</span>
                </label>
                <select
                  disabled={isView}
                  value={form.congDoanId}
                  onChange={(e) => setForm({ ...form, congDoanId: e.target.value })}
                  className={`erp-select ${errors.congDoanId ? 'border-red-500' : ''}`}
                >
                  <option value="">Chọn công đoạn...</option>
                  {db.congDoan.map((cd) => (
                    <option key={cd.id} value={cd.id}>
                      {cd.ten}
                    </option>
                  ))}
                </select>
                {errors.congDoanId && <p className="text-[12px] text-red-600 mt-1">{errors.congDoanId}</p>}
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Lần sửa đổi
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.lanSuaDoi}
                  onChange={(e) => setForm({ ...form, lanSuaDoi: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Lần ban hành
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.lanBanHanh}
                  onChange={(e) => setForm({ ...form, lanBanHanh: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Vật liệu <span className="text-red-600">*</span>
                </label>
                <select
                  disabled={isView}
                  value={form.vatLieuId}
                  onChange={(e) => setForm({ ...form, vatLieuId: e.target.value })}
                  className={`erp-select ${errors.vatLieuId ? 'border-red-500' : ''}`}
                >
                  <option value="">Chọn vật liệu...</option>
                  {db.vatLieu.map((vl) => (
                    <option key={vl.id} value={vl.id}>
                      {vl.ten}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Khối lượng/CT (kg)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  disabled={isView}
                  value={form.khoiLuong}
                  onChange={(e) => setForm({ ...form, khoiLuong: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Chiều dài (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  disabled={isView}
                  value={form.chieuDai}
                  onChange={(e) => setForm({ ...form, chieuDai: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Chiều rộng (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  disabled={isView}
                  value={form.chieuRong}
                  onChange={(e) => setForm({ ...form, chieuRong: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Chiều dày (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  disabled={isView}
                  value={form.chieuDay}
                  onChange={(e) => setForm({ ...form, chieuDay: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Quy cách tiết diện
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.quyCachTietDien}
                  onChange={(e) => setForm({ ...form, quyCachTietDien: e.target.value })}
                  className="erp-input"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Đường kính ngoài (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  disabled={isView}
                  value={form.duongKinhNgoai}
                  onChange={(e) => setForm({ ...form, duongKinhNgoai: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Đường kính trong (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  disabled={isView}
                  value={form.duongKinhTrong}
                  onChange={(e) => setForm({ ...form, duongKinhTrong: Number(e.target.value) })}
                  className="erp-input tabular-nums"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Đường dẫn hồ sơ
                </label>
                <input
                  type="text"
                  disabled={isView}
                  value={form.duongDanHoSo}
                  onChange={(e) => setForm({ ...form, duongDanHoSo: e.target.value })}
                  placeholder="\\server-qtsx\ban-ve\..."
                  className="erp-input"
                />
              </div>

              <div className="lg:col-span-4">
                <ImageField
                  label="Hình ảnh chi tiết"
                  value={form.hinhAnh}
                  onChange={(val) => setForm({ ...form, hinhAnh: val })}
                  readOnly={isView}
                  presetCategory="part"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Chi tiết con */}
        {activeTab === 'chi-tiet-con' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Danh sách chi tiết con trực tiếp ({childLinks.length})
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  Khai báo các chi tiết cấu thành nên chi tiết cha này. Hệ thống tự động chặn liên kết trùng hoặc vòng lặp.
                </p>
              </div>
              {!isView && !childPickerOpen && (
                <button
                  type="button"
                  onClick={() => setChildPickerOpen(true)}
                  className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm chi tiết con</span>
                </button>
              )}
            </div>

            {!isView && (
              <InlineMultiPicker
                open={childPickerOpen}
                title="Chọn chi tiết con để thêm vào cấu trúc"
                items={candidateChildParts}
                rowKey={(ct) => ct.id}
                searchMatcher={(ct, q) =>
                  ct.maChiTiet.toLowerCase().includes(q) ||
                  ct.tenChiTiet.toLowerCase().includes(q)
                }
                searchPlaceholder="Tìm mã chi tiết, tên chi tiết..."
                stageFilterOptions={db.congDoan.map((cd) => ({ value: cd.id, label: cd.ten }))}
                stageExtractor={(ct) => ct.congDoanId}
                itemNoun="chi tiết con"
                onCancel={() => setChildPickerOpen(false)}
                onConfirm={(ids) => {
                  setChildLinks((prev) => [
                    ...prev,
                    ...ids
                      .filter((id) => !prev.some((x) => x.chiTietConId === id))
                      .map((id) => ({ chiTietConId: id, soLuong: 1 })),
                  ]);
                  setChildPickerOpen(false);
                  showToast('success', `Đã thêm ${ids.length} chi tiết con`);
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

            {/* Linked Child Parts Table */}
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead className="bg-[#3265B4] text-white">
                    <tr>
                      <th className="px-3 py-2 text-center w-12">STT</th>
                      <th className="px-3 py-2 w-16">Hình ảnh</th>
                      <th className="px-3 py-2 w-28">Mã chi tiết</th>
                      <th className="px-3 py-2">Tên chi tiết</th>
                      <th className="px-3 py-2">Vật liệu</th>
                      <th className="px-3 py-2">Kích thước</th>
                      <th className="px-3 py-2">Công đoạn</th>
                      <th className="px-3 py-2 text-center w-24">Bước GC</th>
                      <th className="px-3 py-2 text-center w-36">SL / 1 chi tiết cha</th>
                      {!isView && <th className="px-3 py-2 text-center w-20">Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {childLinks.length === 0 ? (
                      <tr>
                        <td colSpan={isView ? 9 : 10} className="py-8 text-center text-slate-500">
                          Chi tiết này chưa khai báo chi tiết con trực tiếp.
                        </td>
                      </tr>
                    ) : (
                      childLinks.map((cl, idx) => {
                        const child = db.chiTiet.find((c) => c.id === cl.chiTietConId);
                        if (!child) return null;
                        const vl = db.vatLieu.find((v) => v.id === child.vatLieuId);
                        const cd = db.congDoan.find((c) => c.id === child.congDoanId);
                        const stepCnt = db.buocGiaCong.filter((b) => b.chiTietId === child.id).length;
                        return (
                          <tr key={cl.chiTietConId} className="hover:bg-[#F3F6FA]">
                            <td className="px-3 py-2 text-center tabular-nums text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2">
                              <ThumbImage src={child.hinhAnh} alt={child.tenChiTiet} fallbackType="part" />
                            </td>
                            <td className="px-3 py-2 font-mono-code font-semibold text-[#3265B4]">
                              {child.maChiTiet}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900">{child.tenChiTiet}</td>
                            <td className="px-3 py-2 text-slate-700">{vl?.ten || '—'}</td>
                            <td className="px-3 py-2 tabular-nums text-[12.5px] text-slate-700">
                              {formatDimensions(child.chieuDai, child.chieuRong, child.chieuDay)}
                            </td>
                            <td className="px-3 py-2 text-slate-700">{cd?.ten || '—'}</td>
                            <td className="px-3 py-2 text-center tabular-nums font-semibold">
                              {stepCnt}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <input
                                type="number"
                                min={1}
                                disabled={isView}
                                value={cl.soLuong}
                                onChange={(e) => {
                                  const val = Math.max(1, Number(e.target.value) || 1);
                                  setChildLinks((prev) =>
                                    prev.map((x) =>
                                      x.chiTietConId === cl.chiTietConId ? { ...x, soLuong: val } : x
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
                                    setChildLinks((prev) =>
                                      prev.filter((x) => x.chiTietConId !== cl.chiTietConId)
                                    )
                                  }
                                  className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
                                  title="Xóa liên kết"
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

            {/* Interactive Multi-level BOM Tree */}
            <div className="space-y-2">
              <h4 className="text-[13.5px] font-bold text-slate-900">
                Cây cấu trúc chi tiết (nhấn vào chi tiết bất kỳ để xem thông tin gốc)
              </h4>
              <BomTreeViewer
                root={livePartBomTree}
                onSelectNode={(node) => {
                  if (node.id !== form.id && db.chiTiet.some((c) => c.id === node.id)) {
                    navigateToEntityModal({
                      entity: 'chi-tiet',
                      id: node.id,
                      mode: 'view',
                      tab: 'chung',
                    });
                  }
                }}
              />
            </div>
          </div>
        )}

        {/* Tab 3: Khuôn áp dụng (Read-only reverse lookup) */}
        {activeTab === 'khuon-ap-dung' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Khuôn áp dụng cho chi tiết ({applicableMolds.length})
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  Dữ liệu đồng bộ tự động từ màn hình Quản lý khuôn (chỉ đọc). Nhấn vào mã khuôn để xem thông tin chi tiết khuôn.
                </p>
              </div>
              <div className="w-full sm:w-[280px]">
                <input
                  type="text"
                  value={moldSearch}
                  onChange={(e) => {
                    setMoldSearch(e.target.value);
                    setMoldPage(1);
                  }}
                  placeholder="Tìm mã khuôn, tên khuôn..."
                  className="erp-input"
                />
              </div>
            </div>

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
                  header: 'Hình ảnh khuôn',
                  width: '72px',
                  render: (k) => <ThumbImage src={k.hinhAnh} alt={k.tenKhuon} fallbackType="mold" />,
                },
                {
                  key: 'ma',
                  header: 'Mã khuôn',
                  width: '105px',
                  render: (k) => (
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpen(false);
                        navigateToEntityModal({ entity: 'khuon', id: k.id, mode: 'view', tab: 'info' });
                      }}
                      className="font-mono-code font-semibold text-[#3265B4] hover:underline"
                    >
                      {k.maKhuon}
                    </button>
                  ),
                },
                {
                  key: 'ten',
                  header: 'Tên khuôn',
                  render: (k) => <span className="font-medium text-slate-900">{k.tenKhuon}</span>,
                },
                {
                  key: 'lk',
                  header: 'Loại khuôn',
                  render: (k) => db.loaiKhuon.find((x) => x.id === k.loaiKhuonId)?.ten || '—',
                },
                {
                  key: 'lm',
                  header: 'Loại máy áp dụng',
                  render: (k) => db.loaiMay.find((x) => x.id === k.loaiMayId)?.ten || '—',
                },
                {
                  key: 'ld',
                  header: 'Lực dập',
                  width: '90px',
                  render: (k) => db.lucDap.find((x) => x.id === k.lucDapId)?.ten || '—',
                },
                {
                  key: 'long',
                  header: 'Số lòng',
                  align: 'center',
                  width: '80px',
                  render: (k) => <span className="tabular-nums font-medium">{k.soLongKhuon}</span>,
                },
                {
                  key: 'vt',
                  header: 'Vị trí lưu khuôn',
                  render: (k) => db.viTriLuuKhuon.find((x) => x.id === k.viTriLuuKhuonId)?.ten || '—',
                },
                {
                  key: 'tt',
                  header: 'Tình trạng hiện tại',
                  width: '125px',
                  render: (k) => <span className="font-medium text-slate-800">{k.tinhTrang}</span>,
                },
              ]}
              data={pagedApplicableMolds}
              rowKey={(k) => k.id}
              page={moldPage}
              pageSize={moldPageSize}
              totalItems={filteredApplicableMolds.length}
              onPageChange={setMoldPage}
              onPageSizeChange={(s) => {
                setMoldPageSize(s);
                setMoldPage(1);
              }}
              compact
              emptyText="Chi tiết này chưa được liên kết với khuôn nào tại màn hình Quản lý khuôn."
            />
          </div>
        )}

        {/* Tab 4: Bước gia công */}
        {activeTab === 'buoc-gia-cong' && (
          <div className="space-y-4">
            {/* Summary Banner */}
            <div className="p-3.5 bg-[#F3F6FA] border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-[13px]">
                <div>
                  <span className="text-slate-500">Chi tiết: </span>
                  <span className="font-mono-code font-semibold text-[#3265B4]">
                    {form.maChiTiet || 'Mới'}
                  </span>
                  <span className="mx-1.5 text-slate-400">—</span>
                  <span className="font-semibold text-slate-900">{form.tenChiTiet || 'Chưa đặt tên'}</span>
                </div>
                <span className="text-slate-300">|</span>
                <div>
                  <span className="text-slate-500">Công đoạn: </span>
                  <strong className="text-slate-900">{currentStageName}</strong>
                </div>
                <span className="text-slate-300">|</span>
                <div>
                  <span className="text-slate-500">Tổng số bước: </span>
                  <strong className="font-mono-code text-[#3265B4] tabular-nums">{steps.length}</strong>
                </div>
              </div>

              {!isView && (
                <button
                  type="button"
                  onClick={() =>
                    setSteps((prev) => [
                      ...prev,
                      { id: `b_tmp_${Date.now()}_${prev.length}`, tenBuoc: '', khuonId: null },
                    ])
                  }
                  className="px-3.5 py-1.5 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm bước gia công</span>
                </button>
              )}
            </div>

            {/* Machining Steps Editable Table */}
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#3265B4] text-white">
                  <tr>
                    {!isView && <th className="w-10 px-2 py-2.5 text-center">Kéo</th>}
                    <th className="w-24 px-3 py-2.5 text-center">Thứ tự bước</th>
                    <th className="px-3 py-2.5">Tên bước gia công</th>
                    <th className="w-80 px-3 py-2.5">Khuôn sử dụng</th>
                    {!isView && <th className="w-28 px-3 py-2.5 text-center">Sắp xếp</th>}
                    {!isView && <th className="w-20 px-3 py-2.5 text-center">Xóa</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {steps.length === 0 ? (
                    <tr>
                      <td colSpan={isView ? 3 : 6} className="py-8 text-center text-slate-500">
                        Chưa khai báo bước gia công. Nhấn &ldquo;Thêm bước gia công&rdquo; để bắt đầu.
                      </td>
                    </tr>
                  ) : (
                    steps.map((st, idx) => {
                      const stepNo = String(idx + 1).padStart(2, '0');
                      return (
                        <tr
                          key={st.id}
                          draggable={!isView}
                          onDragStart={() => setDragStepIdx(idx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDropStep(idx)}
                          className={`hover:bg-[#F3F6FA] ${dragStepIdx === idx ? 'opacity-50' : ''}`}
                        >
                          {!isView && (
                            <td className="px-2 py-2 text-center text-slate-400 cursor-grab">
                              <GripVertical className="w-4 h-4 mx-auto" />
                            </td>
                          )}
                          <td className="px-3 py-2 text-center font-mono-code font-bold text-[#3265B4]">
                            {stepNo}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              disabled={isView}
                              value={st.tenBuoc}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSteps((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, tenBuoc: val } : x))
                                );
                              }}
                              placeholder="Ví dụ: Cắt biên dạng, Dập định hình, Đột lỗ..."
                              className="erp-input"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <select
                              disabled={isView}
                              value={st.khuonId || ''}
                              onChange={(e) => {
                                const val = e.target.value || null;
                                setSteps((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, khuonId: val } : x))
                                );
                              }}
                              className="erp-select"
                            >
                              <option value="">Không sử dụng</option>
                              {applicableMolds.map((k) => (
                                <option key={k.id} value={k.id}>
                                  {k.maKhuon} — {k.tenKhuon}
                                </option>
                              ))}
                            </select>
                          </td>
                          {!isView && (
                            <td className="px-3 py-2 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveStep(idx, -1)}
                                  className="p-1 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded disabled:opacity-35"
                                  title="Di chuyển lên"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === steps.length - 1}
                                  onClick={() => moveStep(idx, 1)}
                                  className="p-1 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded disabled:opacity-35"
                                  title="Di chuyển xuống"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                          {!isView && (
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded"
                                title="Xóa bước"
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

            {/* Live Process Sequence Diagram */}
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-2.5 bg-[#EDF3FA] border-b border-slate-200">
                <h4 className="text-[13.5px] font-bold text-[#1B3A6B]">
                  Sơ đồ trình tự gia công (tự động cập nhật theo thứ tự bảng)
                </h4>
              </div>
              <div className="p-4 bg-[#FAFCFF]">
                {steps.length === 0 ? (
                  <p className="text-[13px] text-slate-500 text-center py-4">
                    Chưa có bước gia công để hiển thị sơ đồ.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    {steps.map((st, idx) => {
                      const mold = st.khuonId ? db.khuon.find((k) => k.id === st.khuonId) : null;
                      return (
                        <React.Fragment key={st.id}>
                          <div className="min-w-[165px] max-w-[220px] bg-white border border-[#B8D0EB] rounded p-2.5">
                            <div className="flex items-center justify-between gap-2 text-[11.5px]">
                              <span className="font-mono-code font-bold text-[#3265B4]">
                                Bước {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="font-mono-code font-semibold text-slate-700">
                                {mold ? mold.maKhuon : 'Không dùng khuôn'}
                              </span>
                            </div>
                            <p className="mt-1 text-[13px] font-semibold text-slate-900 truncate" title={st.tenBuoc}>
                              {st.tenBuoc || '(Chưa nhập tên bước)'}
                            </p>
                          </div>
                          {idx < steps.length - 1 && (
                            <ArrowRight className="w-4 h-4 text-[#3265B4] shrink-0" />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Nơi sử dụng */}
        {activeTab === 'noi-su-dung' && (
          <div className="space-y-3">
            <div>
              <h3 className="text-[14px] font-bold text-slate-900">
                Tra cứu nơi sử dụng chi tiết ({whereUsedList.length})
              </h3>
              <p className="text-[12.5px] text-slate-500">
                Danh sách các chi tiết cha, cụm và sản phẩm đang sử dụng trực tiếp hoặc gián tiếp chi tiết này.
              </p>
            </div>
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#3265B4] text-white">
                  <tr>
                    <th className="px-3 py-2 w-36">Loại đối tượng</th>
                    <th className="px-3 py-2 w-32">Mã đối tượng</th>
                    <th className="px-3 py-2">Tên đối tượng</th>
                    <th className="px-3 py-2 text-center w-32">Số lượng sử dụng</th>
                    <th className="px-3 py-2 w-32">Quan hệ</th>
                    <th className="px-3 py-2 text-center w-24">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {whereUsedList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Chi tiết này chưa được sử dụng trong chi tiết cha, cụm hoặc sản phẩm nào.
                      </td>
                    </tr>
                  ) : (
                    whereUsedList.map((wu) => (
                      <tr key={wu.id} className="hover:bg-[#F3F6FA]">
                        <td className="px-3 py-2 font-medium text-slate-700">{wu.loaiDoiTuong}</td>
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
