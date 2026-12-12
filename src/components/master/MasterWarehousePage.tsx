import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  Layers,
  Pencil,
  Plus,
  Rows3,
  Trash2,
  Warehouse,
} from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { Floor, Storage, StorageLocation } from '../../types/qtsx';
import { ErpColumn, ErpTable } from '../common/ErpTable';
import { ModalShell } from '../common/ModalShell';

export const MasterWarehousePage: React.FC = () => {
  const {
    db,
    saveStorage,
    deleteStorage,
    saveStorageLocation,
    deleteStorageLocation,
    saveFloor,
    deleteFloor,
    showToast,
    requestConfirm,
  } = useQtsx();

  // Selected Storage & StorageLocation (right panel switches between Kệ list and Tầng list)
  const [selectedStorageId, setSelectedStorageId] = useState<string>(() => db.storages[0]?.id || '');
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);

  // Search & Pagination for Kệ (StorageLocation)
  const [locationSearch, setLocationSearch] = useState('');
  const [locationPage, setLocationPage] = useState(1);
  const [locationPageSize, setLocationPageSize] = useState(10);

  // Search & Pagination for Tầng (Floor)
  const [floorSearch, setFloorSearch] = useState('');
  const [floorPage, setFloorPage] = useState(1);
  const [floorPageSize, setFloorPageSize] = useState(10);

  // Storage Modal
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [storageIsNew, setStorageIsNew] = useState(true);
  const [storageForm, setStorageForm] = useState<Storage>({
    id: '',
    code: '',
    name: '',
    description: '',
  });

  // StorageLocation Modal
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationIsNew, setLocationIsNew] = useState(true);
  const [locationForm, setLocationForm] = useState<StorageLocation>({
    id: '',
    storageId: '',
    code: '',
    name: '',
    description: '',
  });

  // Floor Modal
  const [floorModalOpen, setFloorModalOpen] = useState(false);
  const [floorIsNew, setFloorIsNew] = useState(true);
  const [floorForm, setFloorForm] = useState<Floor>({
    id: '',
    storageLocationId: '',
    code: '',
    name: '',
    description: '',
  });

  // Keep selectedStorageId valid if storages list changes (e.g. reset or delete)
  useEffect(() => {
    if (db.storages.length === 0) {
      setSelectedStorageId('');
      setSelectedLocationId(null);
      return;
    }
    if (!db.storages.some((s) => s.id === selectedStorageId)) {
      setSelectedStorageId(db.storages[0].id);
      setSelectedLocationId(null);
    }
  }, [db.storages, selectedStorageId]);

  // Derived counts
  const locationCountByStorage = useMemo(() => {
    const map = new Map<string, number>();
    db.storageLocations.forEach((loc) => {
      map.set(loc.storageId, (map.get(loc.storageId) || 0) + 1);
    });
    return map;
  }, [db.storageLocations]);

  const floorCountByLocation = useMemo(() => {
    const map = new Map<string, number>();
    db.floors.forEach((fl) => {
      map.set(fl.storageLocationId, (map.get(fl.storageLocationId) || 0) + 1);
    });
    return map;
  }, [db.floors]);

  const selectedStorage = useMemo(
    () => db.storages.find((s) => s.id === selectedStorageId) || null,
    [db.storages, selectedStorageId]
  );

  const storageLocationsInSelected = useMemo(() => {
    if (!selectedStorage) return [];
    return db.storageLocations.filter((l) => l.storageId === selectedStorage.id);
  }, [db.storageLocations, selectedStorage]);

  const totalFloorsInSelectedStorage = useMemo(() => {
    return storageLocationsInSelected.reduce(
      (sum, loc) => sum + (floorCountByLocation.get(loc.id) || 0),
      0
    );
  }, [storageLocationsInSelected, floorCountByLocation]);

  const selectedLocation = useMemo(() => {
    if (!selectedLocationId) return null;
    return storageLocationsInSelected.find((l) => l.id === selectedLocationId) || null;
  }, [storageLocationsInSelected, selectedLocationId]);

  const filteredLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    return storageLocationsInSelected.filter(
      (loc) =>
        !q || loc.code.toLowerCase().includes(q) || loc.name.toLowerCase().includes(q)
    );
  }, [storageLocationsInSelected, locationSearch]);

  const pagedLocations = useMemo(
    () =>
      filteredLocations.slice(
        (locationPage - 1) * locationPageSize,
        locationPage * locationPageSize
      ),
    [filteredLocations, locationPage, locationPageSize]
  );

  const floorsInSelectedLocation = useMemo(() => {
    if (!selectedLocation) return [];
    return db.floors.filter((f) => f.storageLocationId === selectedLocation.id);
  }, [db.floors, selectedLocation]);

  const filteredFloors = useMemo(() => {
    const q = floorSearch.trim().toLowerCase();
    return floorsInSelectedLocation.filter(
      (fl) => !q || fl.code.toLowerCase().includes(q) || fl.name.toLowerCase().includes(q)
    );
  }, [floorsInSelectedLocation, floorSearch]);

  const pagedFloors = useMemo(
    () =>
      filteredFloors.slice((floorPage - 1) * floorPageSize, floorPage * floorPageSize),
    [filteredFloors, floorPage, floorPageSize]
  );

  // Navigation handlers
  const handleSelectStorage = (storageId: string) => {
    setSelectedStorageId(storageId);
    setSelectedLocationId(null); // Always return to StorageLocation list when switching warehouse
    setLocationSearch('');
    setLocationPage(1);
    setFloorSearch('');
    setFloorPage(1);
  };

  const handleOpenLocationFloors = (loc: StorageLocation) => {
    setSelectedLocationId(loc.id);
    setFloorSearch('');
    setFloorPage(1);
  };

  const handleBackToLocations = () => {
    setSelectedLocationId(null);
    setFloorSearch('');
    setFloorPage(1);
  };

  // Storage Modal Handlers
  const openNewStorageModal = () => {
    setStorageIsNew(true);
    setStorageForm({
      id: `sto-${Date.now()}`,
      code: '',
      name: '',
      description: '',
    });
    setStorageModalOpen(true);
  };

  const openEditStorageModal = (storage: Storage) => {
    setStorageIsNew(false);
    setStorageForm({ ...storage, description: storage.description || '' });
    setStorageModalOpen(true);
  };

  const handleSaveStorage = () => {
    if (!storageForm.code.trim() || !storageForm.name.trim()) {
      showToast('error', 'Thiếu thông tin', 'Vui lòng nhập đầy đủ mã kho và tên kho.');
      return;
    }
    const res = saveStorage(storageForm, storageIsNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu kho', res.error);
      return;
    }
    if (storageIsNew) {
      setSelectedStorageId(storageForm.id);
      setSelectedLocationId(null);
    }
    showToast('success', storageIsNew ? 'Đã thêm kho mới' : 'Đã cập nhật thông tin kho');
    setStorageModalOpen(false);
  };

  const handleDeleteStorage = (storage: Storage) => {
    requestConfirm({
      title: `Xóa kho ${storage.code}`,
      message: `Xác nhận xóa kho "${storage.code} — ${storage.name}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteStorage(storage.id);
        if (!res.ok) {
          showToast('error', 'Không thể xóa kho', res.error);
        } else {
          showToast('success', `Đã xóa kho ${storage.code}`);
        }
      },
    });
  };

  // StorageLocation (Kệ) Modal Handlers
  const openNewLocationModal = () => {
    if (!selectedStorage) return;
    setLocationIsNew(true);
    setLocationForm({
      id: `loc-${Date.now()}`,
      storageId: selectedStorage.id,
      code: '',
      name: '',
      description: '',
    });
    setLocationModalOpen(true);
  };

  const openEditLocationModal = (loc: StorageLocation) => {
    setLocationIsNew(false);
    setLocationForm({ ...loc, description: loc.description || '' });
    setLocationModalOpen(true);
  };

  const handleSaveLocation = () => {
    if (!locationForm.code.trim() || !locationForm.name.trim()) {
      showToast('error', 'Thiếu thông tin', 'Vui lòng nhập đầy đủ mã kệ và tên kệ.');
      return;
    }
    const res = saveStorageLocation(locationForm, locationIsNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu kệ', res.error);
      return;
    }
    showToast('success', locationIsNew ? 'Đã thêm kệ mới' : 'Đã cập nhật thông tin kệ');
    setLocationModalOpen(false);
  };

  const handleDeleteLocation = (loc: StorageLocation) => {
    requestConfirm({
      title: `Xóa kệ ${loc.code}`,
      message: `Xác nhận xóa kệ "${loc.code} — ${loc.name}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteStorageLocation(loc.id);
        if (!res.ok) {
          showToast('error', 'Không thể xóa kệ', res.error);
        } else {
          if (selectedLocationId === loc.id) {
            setSelectedLocationId(null);
          }
          showToast('success', `Đã xóa kệ ${loc.code}`);
        }
      },
    });
  };

  // Floor (Tầng) Modal Handlers
  const openNewFloorModal = (targetLoc?: StorageLocation) => {
    const loc = targetLoc || selectedLocation;
    if (!loc) return;
    setFloorIsNew(true);
    setFloorForm({
      id: `fl-${Date.now()}`,
      storageLocationId: loc.id,
      code: '',
      name: '',
      description: '',
    });
    setFloorModalOpen(true);
  };

  const openEditFloorModal = (fl: Floor) => {
    setFloorIsNew(false);
    setFloorForm({ ...fl, description: fl.description || '' });
    setFloorModalOpen(true);
  };

  const handleSaveFloor = () => {
    if (!floorForm.code.trim() || !floorForm.name.trim()) {
      showToast('error', 'Thiếu thông tin', 'Vui lòng nhập đầy đủ mã tầng và tên tầng.');
      return;
    }
    const res = saveFloor(floorForm, floorIsNew);
    if (!res.ok) {
      showToast('error', 'Không thể lưu tầng', res.error);
      return;
    }
    showToast('success', floorIsNew ? 'Đã thêm tầng mới' : 'Đã cập nhật thông tin tầng');
    setFloorModalOpen(false);
  };

  const handleDeleteFloor = (fl: Floor) => {
    requestConfirm({
      title: `Xóa tầng ${fl.code}`,
      message: `Xác nhận xóa tầng "${fl.code} — ${fl.name}"?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteFloor(fl.id);
        if (!res.ok) {
          showToast('error', 'Không thể xóa tầng', res.error);
        } else {
          showToast('success', `Đã xóa tầng ${fl.code}`);
        }
      },
    });
  };

  const floorTargetLocation = useMemo(
    () => db.storageLocations.find((l) => l.id === floorForm.storageLocationId) || selectedLocation,
    [db.storageLocations, floorForm.storageLocationId, selectedLocation]
  );

  // Table Columns: StorageLocation (Kệ)
  const locationColumns: ErpColumn<StorageLocation>[] = [
    {
      key: 'code',
      header: 'Mã kệ',
      width: '160px',
      render: (r) => (
        <button
          type="button"
          onClick={() => handleOpenLocationFloors(r)}
          className="font-mono-code font-semibold text-[#3265B4] hover:underline text-left cursor-pointer"
        >
          {r.code}
        </button>
      ),
    },
    {
      key: 'name',
      header: 'Tên kệ',
      render: (r) => (
        <div>
          <button
            type="button"
            onClick={() => handleOpenLocationFloors(r)}
            className="font-semibold text-slate-900 hover:text-[#3265B4] hover:underline text-left cursor-pointer"
          >
            {r.name}
          </button>
          {r.description && (
            <div className="text-[12px] text-slate-500 mt-0.5 truncate max-w-[440px]">
              {r.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'floorCount',
      header: 'Số tầng',
      align: 'center',
      width: '120px',
      render: (r) => (
        <span className="font-mono-code font-semibold text-[#1B3A6B] tabular-nums">
          {floorCountByLocation.get(r.id) || 0} tầng
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '275px',
      render: (r) => (
        <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
          <button
            type="button"
            onClick={() => openEditLocationModal(r)}
            className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:text-[#3265B4] hover:border-[#3265B4] hover:bg-[#F4F8FD] transition-colors"
            title="Sửa thông tin kệ"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Sửa</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenLocationFloors(r)}
            className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium text-[#3265B4] bg-[#EEF4FC] border border-[#B8D1EE] rounded hover:bg-[#DCEBFB] transition-colors"
            title="Xem danh sách tầng"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Xem tầng</span>
          </button>
          <button
            type="button"
            onClick={() => openNewFloorModal(r)}
            className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors"
            title="Thêm tầng mới vào kệ này"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tầng</span>
          </button>
          <button
            type="button"
            onClick={() => handleDeleteLocation(r)}
            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
            title="Xóa kệ"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // Table Columns: Floor (Tầng)
  const floorColumns: ErpColumn<Floor>[] = [
    {
      key: 'code',
      header: 'Mã tầng',
      width: '180px',
      render: (r) => (
        <span className="font-mono-code font-semibold text-[#3265B4]">{r.code}</span>
      ),
    },
    {
      key: 'name',
      header: 'Tên tầng',
      render: (r) => (
        <div>
          <span className="font-semibold text-slate-900">{r.name}</span>
          {r.description && (
            <div className="text-[12px] text-slate-500 mt-0.5">{r.description}</div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      width: '150px',
      render: (r) => (
        <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
          <button
            type="button"
            onClick={() => openEditFloorModal(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:text-[#3265B4] hover:border-[#3265B4] hover:bg-[#F4F8FD] transition-colors"
            title="Sửa thông tin tầng"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Sửa</span>
          </button>
          <button
            type="button"
            onClick={() => handleDeleteFloor(r)}
            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
            title="Xóa tầng"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {/* ==================== 1. PHẦN ĐẦU TRANG ==================== */}
      <div className="bg-white border border-slate-200 rounded-md px-4 py-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-[#1B3A6B]">Quản lý kho</h2>
            <p className="text-[12.5px] text-slate-500 mt-0.5">
              Quản lý danh mục kho (Storage), kệ lưu trữ (StorageLocation) và tầng kệ (Floor)
            </p>
          </div>
          <button
            type="button"
            onClick={openNewStorageModal}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm kho</span>
          </button>
        </div>

        {/* Ba thẻ thống kê */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[12px] font-medium text-slate-500">Tổng số kho</div>
              <div className="text-[20px] font-bold text-[#1B3A6B] mt-0.5">
                {db.storages.length}
              </div>
            </div>
            <div className="w-9 h-9 rounded bg-[#E6F0FA] text-[#3265B4] flex items-center justify-center shrink-0">
              <Warehouse className="w-4.5 h-4.5" />
            </div>
          </div>

          <div className="bg-[#F8FAFC] border border-slate-200 rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[12px] font-medium text-slate-500">Tổng số kệ</div>
              <div className="text-[20px] font-bold text-[#3265B4] mt-0.5">
                {db.storageLocations.length}
              </div>
            </div>
            <div className="w-9 h-9 rounded bg-[#E6F0FA] text-[#3265B4] flex items-center justify-center shrink-0">
              <Rows3 className="w-4.5 h-4.5" />
            </div>
          </div>

          <div className="bg-[#F8FAFC] border border-slate-200 rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[12px] font-medium text-slate-500">Tổng số tầng</div>
              <div className="text-[20px] font-bold text-slate-900 mt-0.5">
                {db.floors.length}
              </div>
            </div>
            <div className="w-9 h-9 rounded bg-[#E6F0FA] text-[#3265B4] flex items-center justify-center shrink-0">
              <Layers className="w-4.5 h-4.5" />
            </div>
          </div>
        </div>
      </div>

      {/* ==================== BỐ CỤC HAI KHU VỰC (25% - 75%) ==================== */}
      <div className="flex flex-col lg:flex-row gap-3 items-start">
        {/* KHU VỰC BÊN TRÁI (25% chiều rộng): DANH SÁCH KHO (Storage) */}
        <div className="w-full lg:w-[25%] shrink-0 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">Danh sách kho</h3>
            <span className="text-[12px] font-medium text-slate-500 tabular-nums">
              {db.storages.length} kho
            </span>
          </div>

          {db.storages.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-slate-500">
              Chưa có kho nào. Nhấn <strong>+ Thêm kho</strong> để bắt đầu.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[calc(100vh-295px)] overflow-y-auto">
              {db.storages.map((storage) => {
                const isSelected = selectedStorage?.id === storage.id;
                const locCount = locationCountByStorage.get(storage.id) || 0;

                return (
                  <button
                    key={storage.id}
                    type="button"
                    onClick={() => handleSelectStorage(storage.id)}
                    className={`w-full text-left px-3.5 py-3 border-l-4 transition-colors ${
                      isSelected
                        ? 'bg-[#E6F0FA] border-l-[#3265B4]'
                        : 'bg-white border-l-transparent hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`text-[13.5px] font-semibold leading-snug ${
                        isSelected ? 'text-[#1B3A6B]' : 'text-slate-900'
                      }`}
                    >
                      {storage.name}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1 text-[12px]">
                      <span className="font-mono-code font-semibold text-[#3265B4]">
                        {storage.code}
                      </span>
                      <span className="text-slate-500 tabular-nums font-medium">
                        {locCount} kệ
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* KHU VỰC BÊN PHẢI (75% chiều rộng) */}
        <div className="w-full lg:w-[75%] min-w-0 flex-1 space-y-3">
          {!selectedStorage ? (
            <div className="bg-white border border-slate-200 rounded-md px-6 py-12 text-center text-[13.5px] text-slate-500">
              Vui lòng chọn một kho ở danh sách bên trái hoặc bấm <strong>+ Thêm kho</strong> để tạo kho mới.
            </div>
          ) : (
            <>
              {/* Thông tin kho đang chọn (luôn giữ nguyên ở phía trên kể cả khi xem tầng) */}
              <div className="bg-white border border-slate-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-code text-[12.5px] font-bold text-[#3265B4] bg-[#EEF4FC] border border-[#B8D1EE] px-2 py-0.5 rounded">
                      {selectedStorage.code}
                    </span>
                    <h3 className="text-[15.5px] font-bold text-[#1B3A6B]">
                      {selectedStorage.name}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-slate-600 tabular-nums">
                    <span>
                      Số kệ:{' '}
                      <strong className="text-slate-900">
                        {storageLocationsInSelected.length}
                      </strong>
                    </span>
                    <span>
                      Số tầng:{' '}
                      <strong className="text-[#3265B4]">{totalFloorsInSelectedStorage}</strong>
                    </span>
                    {selectedStorage.description && (
                      <span className="text-slate-500 truncate max-w-[520px]">
                        • {selectedStorage.description}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditStorageModal(selectedStorage)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-[#3265B4] bg-[#EEF4FC] border border-[#B8D1EE] rounded hover:bg-[#DCEBFB] transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Sửa kho</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStorage(selectedStorage)}
                    className="p-1.5 text-slate-500 hover:text-red-600 bg-white border border-slate-200 hover:border-red-200 hover:bg-red-50 rounded transition-colors"
                    title="Xóa kho"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* CHẾ ĐỘ 1: BẢNG DANH SÁCH KỆ (StorageLocation) */}
              {!selectedLocation ? (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        value={locationSearch}
                        onChange={(e) => {
                          setLocationSearch(e.target.value);
                          setLocationPage(1);
                        }}
                        placeholder="Tìm theo mã kệ, tên kệ..."
                        className="erp-input !w-[260px]"
                      />
                      <span className="text-[12.5px] text-slate-500 tabular-nums">
                        Hiển thị <strong className="text-slate-800">{filteredLocations.length}</strong> kệ
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={openNewLocationModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm kệ</span>
                    </button>
                  </div>

                  <ErpTable
                    columns={locationColumns}
                    data={pagedLocations}
                    rowKey={(r) => r.id}
                    page={locationPage}
                    pageSize={locationPageSize}
                    totalItems={filteredLocations.length}
                    onPageChange={setLocationPage}
                    onPageSizeChange={(s) => {
                      setLocationPageSize(s);
                      setLocationPage(1);
                    }}
                    emptyText={`Kho "${selectedStorage.name}" chưa có kệ nào phù hợp.`}
                  />
                </div>
              ) : (
                /* CHẾ ĐỘ 2: BẢNG DANH SÁCH TẦNG (Floor) THAY THẾ BẢNG KỆ */
                <div className="space-y-3">
                  {/* Breadcrumb + Thông tin kệ đang xem + Nút Quay lại */}
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-md px-4 py-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <nav
                        aria-label="Breadcrumb kệ"
                        className="flex items-center gap-1.5 text-[12.5px]"
                      >
                        <button
                          type="button"
                          onClick={handleBackToLocations}
                          className="font-semibold text-[#3265B4] hover:underline cursor-pointer"
                        >
                          Danh sách kệ
                        </button>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold text-slate-800">
                          {selectedLocation.name}
                        </span>
                      </nav>

                      <button
                        type="button"
                        onClick={handleBackToLocations}
                        className="inline-flex items-center gap-1.5 px-3 py-1 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Quay lại</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[13px] pt-1 border-t border-slate-200">
                      <div>
                        <span className="text-slate-500 mr-1.5">Mã kệ:</span>
                        <strong className="font-mono-code text-[#3265B4]">
                          {selectedLocation.code}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 mr-1.5">Tên kệ:</span>
                        <strong className="text-slate-900">{selectedLocation.name}</strong>
                      </div>
                      <div className="tabular-nums">
                        <span className="text-slate-500 mr-1.5">Số tầng:</span>
                        <strong className="text-[#1B3A6B]">
                          {floorsInSelectedLocation.length} tầng
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Thanh tìm kiếm & nút + Thêm tầng */}
                  <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        value={floorSearch}
                        onChange={(e) => {
                          setFloorSearch(e.target.value);
                          setFloorPage(1);
                        }}
                        placeholder="Tìm theo mã tầng, tên tầng..."
                        className="erp-input !w-[260px]"
                      />
                      <span className="text-[12.5px] text-slate-500 tabular-nums">
                        Hiển thị <strong className="text-slate-800">{filteredFloors.length}</strong> tầng
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openNewFloorModal(selectedLocation)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm tầng</span>
                    </button>
                  </div>

                  <ErpTable
                    columns={floorColumns}
                    data={pagedFloors}
                    rowKey={(r) => r.id}
                    page={floorPage}
                    pageSize={floorPageSize}
                    totalItems={filteredFloors.length}
                    onPageChange={setFloorPage}
                    onPageSizeChange={(s) => {
                      setFloorPageSize(s);
                      setFloorPage(1);
                    }}
                    emptyText={`Kệ "${selectedLocation.name}" chưa có tầng nào phù hợp.`}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ==================== MODAL THÊM / SỬA KHO (Storage) ==================== */}
      <ModalShell
        open={storageModalOpen}
        title={storageIsNew ? 'Thêm kho mới' : `Cập nhật kho — ${storageForm.code}`}
        onClose={() => setStorageModalOpen(false)}
        size="small"
        onSave={handleSaveStorage}
        saveLabel={storageIsNew ? 'Thêm kho' : 'Lưu thay đổi'}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Mã kho <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={storageForm.code}
              onChange={(e) => setStorageForm({ ...storageForm, code: e.target.value })}
              placeholder="VD: KHO-KHUON"
              className="erp-input font-mono-code"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Tên kho <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={storageForm.name}
              onChange={(e) => setStorageForm({ ...storageForm, name: e.target.value })}
              placeholder="VD: Kho Khuôn Đột Dập"
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mô tả</label>
            <textarea
              rows={3}
              value={storageForm.description || ''}
              onChange={(e) => setStorageForm({ ...storageForm, description: e.target.value })}
              placeholder="Mô tả vị trí, phạm vi lưu trữ..."
              className="erp-textarea"
            />
          </div>
        </div>
      </ModalShell>

      {/* ==================== MODAL THÊM / SỬA KỆ (StorageLocation) ==================== */}
      <ModalShell
        open={locationModalOpen}
        title={locationIsNew ? 'Thêm kệ mới' : `Cập nhật kệ — ${locationForm.code}`}
        onClose={() => setLocationModalOpen(false)}
        size="small"
        onSave={handleSaveLocation}
        saveLabel={locationIsNew ? 'Thêm kệ' : 'Lưu thay đổi'}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Thuộc kho
            </label>
            <input
              type="text"
              readOnly
              value={
                selectedStorage ? `${selectedStorage.code} — ${selectedStorage.name}` : ''
              }
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Mã kệ <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={locationForm.code}
              onChange={(e) => setLocationForm({ ...locationForm, code: e.target.value })}
              placeholder="VD: KE-A1"
              className="erp-input font-mono-code"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Tên kệ <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={locationForm.name}
              onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
              placeholder="VD: Kệ A1 – Khuôn dập nhẹ"
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mô tả</label>
            <textarea
              rows={3}
              value={locationForm.description || ''}
              onChange={(e) =>
                setLocationForm({ ...locationForm, description: e.target.value })
              }
              placeholder="Ghi chú tải trọng hoặc phân loại..."
              className="erp-textarea"
            />
          </div>
        </div>
      </ModalShell>

      {/* ==================== MODAL THÊM / SỬA TẦNG (Floor) ==================== */}
      <ModalShell
        open={floorModalOpen}
        title={floorIsNew ? 'Thêm tầng mới' : `Cập nhật tầng — ${floorForm.code}`}
        onClose={() => setFloorModalOpen(false)}
        size="small"
        onSave={handleSaveFloor}
        saveLabel={floorIsNew ? 'Thêm tầng' : 'Lưu thay đổi'}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Thuộc kho
            </label>
            <input
              type="text"
              readOnly
              value={
                selectedStorage ? `${selectedStorage.code} — ${selectedStorage.name}` : ''
              }
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Thuộc kệ
            </label>
            <input
              type="text"
              readOnly
              value={
                floorTargetLocation
                  ? `${floorTargetLocation.code} — ${floorTargetLocation.name}`
                  : ''
              }
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Mã tầng <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={floorForm.code}
              onChange={(e) => setFloorForm({ ...floorForm, code: e.target.value })}
              placeholder="VD: A1-T1"
              className="erp-input font-mono-code"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
              Tên tầng <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={floorForm.name}
              onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })}
              placeholder="VD: Tầng 1 (K01 – K02)"
              className="erp-input"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Mô tả</label>
            <textarea
              rows={2}
              value={floorForm.description || ''}
              onChange={(e) => setFloorForm({ ...floorForm, description: e.target.value })}
              placeholder="Ghi chú thêm về tầng lưu trữ..."
              className="erp-textarea"
            />
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
