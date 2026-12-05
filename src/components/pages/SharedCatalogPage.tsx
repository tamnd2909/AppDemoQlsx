import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { SharedCatalogType, SharedCatalogItem } from '../../types/qtsx';
import { ErpTable, ErpColumn } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';

interface CatalogConfig {
  title: string;
  subtitle: string;
  codeLabel: string;
  nameLabel: string;
  extraField?: 'giaTriSo' | 'kyHieu' | 'khuVuc';
  extraLabel?: string;
}

const CATALOG_META: Record<SharedCatalogType, CatalogConfig> = {
  loaiMay: {
    title: 'Quản lý loại máy',
    subtitle: 'Phân loại nhóm máy thiết bị phục vụ sản xuất và gán khuôn',
    codeLabel: 'Mã loại máy',
    nameLabel: 'Tên loại máy',
  },
  loaiKhuon: {
    title: 'Danh mục loại khuôn',
    subtitle: 'Phân loại các nhóm khuôn cắt, đột, dập, chấn và đồ gá hàn',
    codeLabel: 'Mã loại khuôn',
    nameLabel: 'Tên loại khuôn',
  },
  vatLieu: {
    title: 'Danh mục vật liệu',
    subtitle: 'Vật liệu phôi kim loại tấm, thép hình dùng để chế tạo chi tiết',
    codeLabel: 'Mã vật liệu',
    nameLabel: 'Tên vật liệu',
    extraField: 'giaTriSo',
    extraLabel: 'Tỷ trọng (g/cm³)',
  },
  vatLieuLongKhuon: {
    title: 'Danh mục vật liệu lòng khuôn',
    subtitle: 'Thép dụng cụ chế tạo chày, cối và lòng khuôn chịu mài mòn',
    codeLabel: 'Mã vật liệu lòng',
    nameLabel: 'Tên vật liệu lòng khuôn',
  },
  lucDap: {
    title: 'Danh mục lực dập',
    subtitle: 'Dải tải trọng danh định của máy dập, máy chấn và yêu cầu khuôn',
    codeLabel: 'Mã lực dập',
    nameLabel: 'Tên hiển thị',
    extraField: 'giaTriSo',
    extraLabel: 'Giá trị (Tấn)',
  },
  loaiPhoi: {
    title: 'Danh mục loại phôi',
    subtitle: 'Hình thức cấp phôi đầu vào cho khuôn và máy gia công',
    codeLabel: 'Mã loại phôi',
    nameLabel: 'Tên loại phôi',
  },
  donViTinh: {
    title: 'Danh mục đơn vị tính',
    subtitle: 'Đơn vị tính sử dụng cho vật tư, chi tiết, cụm và sản phẩm',
    codeLabel: 'Mã ĐVT',
    nameLabel: 'Tên đơn vị tính',
    extraField: 'kyHieu',
    extraLabel: 'Ký hiệu',
  },
  viTriLuuKhuon: {
    title: 'Danh mục vị trí lưu khuôn',
    subtitle: 'Kho, kệ và khu vực bảo quản khuôn mẫu tại xưởng',
    codeLabel: 'Mã vị trí',
    nameLabel: 'Tên vị trí / Kệ lưu',
    extraField: 'khuVuc',
    extraLabel: 'Khu vực xưởng',
  },
};

export const SharedCatalogPage: React.FC<{ catalogType: SharedCatalogType }> = ({
  catalogType,
}) => {
  const { db, saveSharedCatalogItem, deleteSharedCatalogItem, showToast, requestConfirm } =
    useQtsx();

  const meta = CATALOG_META[catalogType];
  const items = db[catalogType];

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<Omit<SharedCatalogItem, 'updatedAt'>>({
    id: '',
    ma: '',
    ten: '',
    moTa: '',
    giaTriSo: undefined,
    kyHieu: '',
    khuVuc: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset paging when switching catalog type
  React.useEffect(() => {
    setSearch('');
    setPage(1);
  }, [catalogType]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (x) =>
        !q ||
        x.ma.toLowerCase().includes(q) ||
        x.ten.toLowerCase().includes(q) ||
        x.moTa.toLowerCase().includes(q)
    );
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openNew = () => {
    setIsNew(true);
    setForm({
      id: `${catalogType}_${Date.now()}`,
      ma: '',
      ten: '',
      moTa: '',
      giaTriSo: undefined,
      kyHieu: '',
      khuVuc: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (row: SharedCatalogItem) => {
    setIsNew(false);
    setForm({
      id: row.id,
      ma: row.ma,
      ten: row.ten,
      moTa: row.moTa,
      giaTriSo: row.giaTriSo,
      kyHieu: row.kyHieu || '',
      khuVuc: row.khuVuc || '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = () => {
    const nextErrs: Record<string, string> = {};
    if (!form.ma.trim()) nextErrs.ma = `Vui lòng nhập ${meta.codeLabel.toLowerCase()}.`;
    if (!form.ten.trim()) nextErrs.ten = `Vui lòng nhập ${meta.nameLabel.toLowerCase()}.`;
    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      showToast('error', 'Thiếu thông tin bắt buộc', 'Vui lòng kiểm tra lại các trường đánh dấu đỏ.');
      return;
    }

    const res = saveSharedCatalogItem(catalogType, form, isNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu dữ liệu', res.error);
      return;
    }

    showToast('success', isNew ? 'Thêm mới thành công' : 'Cập nhật thành công', `${form.ma} — ${form.ten}`);
    setModalOpen(false);
  };

  const handleDelete = (row: SharedCatalogItem) => {
    requestConfirm({
      title: `Xóa bản ghi ${row.ma}`,
      message: `Bạn có chắc chắn muốn xóa "${row.ma} — ${row.ten}" khỏi danh mục?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteSharedCatalogItem(catalogType, row.id);
        if (!res.ok) {
          showToast('error', 'Không thể xóa', res.error);
        } else {
          showToast('success', 'Đã xóa bản ghi', `${row.ma} — ${row.ten}`);
        }
      },
    });
  };

  const columns: ErpColumn<SharedCatalogItem>[] = [
    {
      key: 'stt',
      header: 'STT',
      align: 'center',
      width: '60px',
      render: (_, idx) => <span className="tabular-nums text-slate-500">{idx + 1}</span>,
    },
    {
      key: 'ma',
      header: meta.codeLabel,
      width: '150px',
      render: (r) => <span className="font-mono-code font-semibold text-[#3265B4]">{r.ma}</span>,
    },
    {
      key: 'ten',
      header: meta.nameLabel,
      render: (r) => <span className="font-medium text-slate-900">{r.ten}</span>,
    },
    ...(meta.extraField
      ? [
          {
            key: 'extra',
            header: meta.extraLabel || '',
            width: '160px',
            render: (r: SharedCatalogItem) => (
              <span className="tabular-nums text-slate-700">
                {meta.extraField === 'giaTriSo'
                  ? r.giaTriSo ?? '-'
                  : meta.extraField === 'kyHieu'
                    ? r.kyHieu || '-'
                    : r.khuVuc || '-'}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'moTa',
      header: 'Mô tả',
      render: (r) => <span className="text-slate-600">{r.moTa || '—'}</span>,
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
            className="p-1.5 text-slate-600 hover:text-[#3265B4] hover:bg-[#EBF3FC] rounded transition-colors"
            title="Cập nhật"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(r)}
            className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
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
            <h2 className="text-[18px] font-bold text-slate-900">{meta.title}</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="px-4 py-2 bg-[#3265B4] text-white text-[13px] font-semibold rounded hover:bg-[#275193] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mới</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-[340px]">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={`Tìm kiếm theo ${meta.codeLabel.toLowerCase()}, ${meta.nameLabel.toLowerCase()}...`}
              className="erp-input"
            />
          </div>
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
        title={isNew ? `Thêm mới — ${meta.title}` : `Cập nhật — ${form.ma}`}
        onClose={() => setModalOpen(false)}
        size="small"
        onSave={handleSave}
      >
        <div className="space-y-3.5">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              {meta.codeLabel} <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={form.ma}
              onChange={(e) => setForm({ ...form, ma: e.target.value })}
              placeholder="Ví dụ: DM01"
              className={`erp-input ${errors.ma ? 'border-red-500' : ''}`}
            />
            {errors.ma && <p className="text-[12px] text-red-600 mt-1">{errors.ma}</p>}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              {meta.nameLabel} <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={form.ten}
              onChange={(e) => setForm({ ...form, ten: e.target.value })}
              placeholder={`Nhập ${meta.nameLabel.toLowerCase()}...`}
              className={`erp-input ${errors.ten ? 'border-red-500' : ''}`}
            />
            {errors.ten && <p className="text-[12px] text-red-600 mt-1">{errors.ten}</p>}
          </div>

          {meta.extraField && (
            <div>
              <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                {meta.extraLabel}
              </label>
              {meta.extraField === 'giaTriSo' ? (
                <input
                  type="number"
                  step="0.01"
                  value={form.giaTriSo ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      giaTriSo: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="erp-input"
                />
              ) : meta.extraField === 'kyHieu' ? (
                <input
                  type="text"
                  value={form.kyHieu || ''}
                  onChange={(e) => setForm({ ...form, kyHieu: e.target.value })}
                  className="erp-input"
                />
              ) : (
                <input
                  type="text"
                  value={form.khuVuc || ''}
                  onChange={(e) => setForm({ ...form, khuVuc: e.target.value })}
                  className="erp-input"
                />
              )}
            </div>
          )}

          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mô tả</label>
            <textarea
              rows={3}
              value={form.moTa}
              onChange={(e) => setForm({ ...form, moTa: e.target.value })}
              placeholder="Ghi chú đặc tính kỹ thuật..."
              className="erp-textarea"
            />
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
