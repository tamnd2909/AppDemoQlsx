import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  QtsxDatabase,
  MenuKey,
  SharedCatalogType,
  SharedCatalogItem,
  CongDoan,
  May,
  Khuon,
  ChiTiet,
  BuocGiaCong,
  Cum,
  SanPham,
  RecentActivity,
} from '../types/qtsx';
import { createInitialDatabase } from '../data/seedData';
import { getNowTimestamp } from '../utils/qtsxHelpers';

const STORAGE_KEY = 'qtsx_erp_simulation_v1';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

export interface LookupRequest {
  type: 'san-pham' | 'cum' | 'chi-tiet';
  id: string;
  viewMode?: 'tree' | 'table' | 'process';
}

export interface ModalDeepLink {
  entity: 'khuon' | 'chi-tiet' | 'cum' | 'san-pham';
  id: string;
  mode: 'view' | 'edit';
  tab?: string;
}

interface QtsxContextValue {
  db: QtsxDatabase;
  activeMenu: MenuKey;
  setActiveMenu: (menu: MenuKey) => void;
  lookupRequest: LookupRequest | null;
  setLookupRequest: (req: LookupRequest | null) => void;
  openStructureLookup: (type: 'san-pham' | 'cum' | 'chi-tiet', id: string, viewMode?: 'tree' | 'table' | 'process') => void;
  modalDeepLink: ModalDeepLink | null;
  setModalDeepLink: (link: ModalDeepLink | null) => void;
  navigateToEntityModal: (link: ModalDeepLink) => void;

  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;

  confirmDialog: ConfirmOptions | null;
  requestConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;

  resetDatabase: () => void;

  // Shared catalogs CRUD
  saveSharedCatalogItem: (catalog: SharedCatalogType, item: Omit<SharedCatalogItem, 'updatedAt'>, isNew: boolean) => { ok: boolean; error?: string };
  deleteSharedCatalogItem: (catalog: SharedCatalogType, id: string) => { ok: boolean; error?: string };

  // Process Stages CRUD
  saveCongDoan: (item: Omit<CongDoan, 'updatedAt'>, isNew: boolean) => { ok: boolean; error?: string };
  deleteCongDoan: (id: string) => { ok: boolean; error?: string };

  // Machines CRUD
  saveMay: (item: Omit<May, 'updatedAt'>, isNew: boolean) => { ok: boolean; error?: string };
  deleteMay: (id: string) => { ok: boolean; error?: string };

  // Molds CRUD
  saveKhuon: (
    item: Omit<Khuon, 'updatedAt'>,
    linkedChiTietIds: string[],
    isNew: boolean
  ) => { ok: boolean; error?: string };
  deleteKhuon: (id: string) => { ok: boolean; error?: string };

  // Parts CRUD
  saveChiTiet: (
    item: Omit<ChiTiet, 'updatedAt'>,
    childLinks: { chiTietConId: string; soLuong: number }[],
    steps: Omit<BuocGiaCong, 'chiTietId'>[],
    isNew: boolean
  ) => { ok: boolean; error?: string };
  deleteChiTiet: (id: string) => { ok: boolean; error?: string };

  // Assemblies CRUD
  saveCum: (
    item: Omit<Cum, 'updatedAt'>,
    partLinks: { chiTietId: string; soLuong: number }[],
    subAssemblyLinks: { cumConId: string; soLuong: number }[],
    isNew: boolean
  ) => { ok: boolean; error?: string };
  deleteCum: (id: string) => { ok: boolean; error?: string };

  // Products CRUD
  saveSanPham: (
    item: Omit<SanPham, 'updatedAt'>,
    cumLinks: { cumId: string; soLuong: number }[],
    partLinks: { chiTietId: string; soLuong: number }[],
    isNew: boolean
  ) => { ok: boolean; error?: string };
  deleteSanPham: (id: string) => { ok: boolean; error?: string };
}

const QtsxContext = createContext<QtsxContextValue | null>(null);

function loadDatabase(): QtsxDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as QtsxDatabase;
      if (parsed && Array.isArray(parsed.chiTiet) && Array.isArray(parsed.khuon)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh seed data
  }
  return createInitialDatabase();
}

export const QtsxProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<QtsxDatabase>(loadDatabase);
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [lookupRequest, setLookupRequest] = useState<LookupRequest | null>(null);
  const [modalDeepLink, setModalDeepLink] = useState<ModalDeepLink | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmOptions | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore storage quota edge cases
    }
  }, [db]);

  const showToast = useCallback((type: ToastMessage['type'], title: string, description?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirm = useCallback((options: ConfirmOptions) => {
    setConfirmDialog(options);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const appendActivity = (
    prev: QtsxDatabase,
    loai: RecentActivity['loai'],
    ma: string,
    ten: string,
    hanhDong: RecentActivity['hanhDong']
  ): RecentActivity[] => {
    const entry: RecentActivity = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      loai,
      ma,
      ten,
      hanhDong,
      thoiGian: getNowTimestamp(),
    };
    return [entry, ...prev.activities].slice(0, 20);
  };

  const resetDatabase = useCallback(() => {
    const fresh = createInitialDatabase();
    setDb(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('success', 'Đã khôi phục dữ liệu mô phỏng mặc định', '50 chi tiết, 25 khuôn, 10 cụm, 5 sản phẩm, 8 công đoạn, 15 máy.');
  }, [showToast]);

  const openStructureLookup = useCallback(
    (type: 'san-pham' | 'cum' | 'chi-tiet', id: string, viewMode: 'tree' | 'table' | 'process' = 'tree') => {
      setLookupRequest({ type, id, viewMode });
      if (viewMode === 'process') {
        setActiveMenu('tra-cuu-quy-trinh');
      } else if (type === 'san-pham') {
        setActiveMenu('tra-cuu-san-pham');
      } else if (type === 'cum') {
        setActiveMenu('tra-cuu-cum');
      } else {
        setActiveMenu('tra-cuu-chi-tiet');
      }
    },
    []
  );

  const navigateToEntityModal = useCallback((link: ModalDeepLink) => {
    setModalDeepLink(link);
    setActiveMenu(link.entity);
  }, []);

  // Shared Catalog CRUD
  const saveSharedCatalogItem = useCallback(
    (catalog: SharedCatalogType, item: Omit<SharedCatalogItem, 'updatedAt'>, isNew: boolean) => {
      const list = db[catalog];
      const dup = list.some((x) => x.ma.trim().toLowerCase() === item.ma.trim().toLowerCase() && x.id !== item.id);
      if (dup) {
        return { ok: false, error: `Mã "${item.ma}" đã tồn tại trong danh mục.` };
      }
      const now = new Date().toISOString();
      const updatedItem: SharedCatalogItem = { ...item, updatedAt: now };
      setDb((prev) => ({
        ...prev,
        [catalog]: isNew
          ? [updatedItem, ...prev[catalog]]
          : prev[catalog].map((x) => (x.id === item.id ? updatedItem : x)),
        activities: appendActivity(prev, 'Danh mục', item.ma, item.ten, isNew ? 'Thêm mới' : 'Cập nhật'),
      }));
      return { ok: true };
    },
    [db]
  );

  const deleteSharedCatalogItem = useCallback(
    (catalog: SharedCatalogType, id: string) => {
      const item = db[catalog].find((x) => x.id === id);
      if (!item) return { ok: false, error: 'Không tìm thấy bản ghi.' };

      // Relational integrity check
      if (catalog === 'loaiMay') {
        if (db.may.some((m) => m.loaiMayId === id) || db.khuon.some((k) => k.loaiMayId === id)) {
          return { ok: false, error: 'Không thể xóa loại máy đang được sử dụng bởi danh mục Máy hoặc Khuôn.' };
        }
      } else if (catalog === 'loaiKhuon') {
        if (db.khuon.some((k) => k.loaiKhuonId === id)) {
          return { ok: false, error: 'Không thể xóa loại khuôn đang được gắn cho Khuôn.' };
        }
      } else if (catalog === 'vatLieu') {
        if (db.chiTiet.some((c) => c.vatLieuId === id)) {
          return { ok: false, error: 'Không thể xóa vật liệu đang được sử dụng bởi Chi tiết.' };
        }
      } else if (catalog === 'vatLieuLongKhuon') {
        if (db.khuon.some((k) => k.vatLieuLongKhuonId === id)) {
          return { ok: false, error: 'Không thể xóa vật liệu lòng khuôn đang được sử dụng bởi Khuôn.' };
        }
      } else if (catalog === 'lucDap') {
        if (db.khuon.some((k) => k.lucDapId === id) || db.may.some((m) => m.lucDapId === id)) {
          return { ok: false, error: 'Không thể xóa lực dập đang được sử dụng bởi Khuôn hoặc Máy.' };
        }
      } else if (catalog === 'loaiPhoi') {
        if (db.khuon.some((k) => k.loaiPhoiId === id)) {
          return { ok: false, error: 'Không thể xóa loại phôi đang được sử dụng bởi Khuôn.' };
        }
      } else if (catalog === 'viTriLuuKhuon') {
        if (db.khuon.some((k) => k.viTriLuuKhuonId === id)) {
          return { ok: false, error: 'Không thể xóa vị trí đang lưu trữ Khuôn.' };
        }
      }

      setDb((prev) => ({
        ...prev,
        [catalog]: prev[catalog].filter((x) => x.id !== id),
        activities: appendActivity(prev, 'Danh mục', item.ma, item.ten, 'Xóa'),
      }));
      return { ok: true };
    },
    [db]
  );

  // Process Stages CRUD
  const saveCongDoan = useCallback(
    (item: Omit<CongDoan, 'updatedAt'>, isNew: boolean) => {
      const dup = db.congDoan.some((c) => c.ma.trim().toLowerCase() === item.ma.trim().toLowerCase() && c.id !== item.id);
      if (dup) return { ok: false, error: `Mã công đoạn "${item.ma}" đã tồn tại.` };
      const updated: CongDoan = { ...item, updatedAt: new Date().toISOString() };
      setDb((prev) => ({
        ...prev,
        congDoan: isNew ? [updated, ...prev.congDoan] : prev.congDoan.map((c) => (c.id === item.id ? updated : c)),
        activities: appendActivity(prev, 'Công đoạn', item.ma, item.ten, isNew ? 'Thêm mới' : 'Cập nhật'),
      }));
      return { ok: true };
    },
    [db]
  );

  const deleteCongDoan = useCallback(
    (id: string) => {
      const stage = db.congDoan.find((c) => c.id === id);
      if (!stage) return { ok: false, error: 'Không tìm thấy công đoạn.' };
      const usedParts = db.chiTiet.filter((p) => p.congDoanId === id).length;
      const usedMachines = db.may.filter((m) => m.congDoanId === id).length;
      if (usedParts > 0 || usedMachines > 0) {
        return {
          ok: false,
          error: `Không thể xóa công đoạn "${stage.ten}" vì đang có ${usedParts} chi tiết và ${usedMachines} máy sử dụng.`,
        };
      }
      setDb((prev) => ({
        ...prev,
        congDoan: prev.congDoan.filter((c) => c.id !== id),
        activities: appendActivity(prev, 'Công đoạn', stage.ma, stage.ten, 'Xóa'),
      }));
      return { ok: true };
    },
    [db]
  );

  // Machines CRUD
  const saveMay = useCallback(
    (item: Omit<May, 'updatedAt'>, isNew: boolean) => {
      const dup = db.may.some((m) => m.maMay.trim().toLowerCase() === item.maMay.trim().toLowerCase() && m.id !== item.id);
      if (dup) return { ok: false, error: `Mã máy "${item.maMay}" đã tồn tại.` };
      const updated: May = { ...item, updatedAt: new Date().toISOString() };
      setDb((prev) => ({
        ...prev,
        may: isNew ? [updated, ...prev.may] : prev.may.map((m) => (m.id === item.id ? updated : m)),
        activities: appendActivity(prev, 'Máy', item.maMay, item.tenMay, isNew ? 'Thêm mới' : 'Cập nhật'),
      }));
      return { ok: true };
    },
    [db]
  );

  const deleteMay = useCallback(
    (id: string) => {
      const machine = db.may.find((m) => m.id === id);
      if (!machine) return { ok: false, error: 'Không tìm thấy máy.' };
      setDb((prev) => ({
        ...prev,
        may: prev.may.filter((m) => m.id !== id),
        activities: appendActivity(prev, 'Máy', machine.maMay, machine.tenMay, 'Xóa'),
      }));
      return { ok: true };
    },
    [db]
  );

  // Molds CRUD
  const saveKhuon = useCallback(
    (item: Omit<Khuon, 'updatedAt'>, linkedChiTietIds: string[], isNew: boolean) => {
      const dup = db.khuon.some((k) => k.maKhuon.trim().toLowerCase() === item.maKhuon.trim().toLowerCase() && k.id !== item.id);
      if (dup) return { ok: false, error: `Mã khuôn "${item.maKhuon}" đã tồn tại.` };

      // Rule: Cannot unlink mold from a part if mold is currently used in a machining step of that part
      if (!isNew) {
        const previousLinks = db.khuonChiTiet.filter((kc) => kc.khuonId === item.id).map((kc) => kc.chiTietId);
        const removedPartIds = previousLinks.filter((pid) => !linkedChiTietIds.includes(pid));
        for (const pid of removedPartIds) {
          const conflictingStep = db.buocGiaCong.find((b) => b.chiTietId === pid && b.khuonId === item.id);
          if (conflictingStep) {
            const part = db.chiTiet.find((c) => c.id === pid);
            return {
              ok: false,
              error: `Không thể bỏ liên kết với chi tiết ${part?.maChiTiet || pid} vì khuôn đang được dùng tại bước "${conflictingStep.tenBuoc}".`,
            };
          }
        }
      }

      const uniquePartIds = Array.from(new Set(linkedChiTietIds));
      const updatedMold: Khuon = { ...item, updatedAt: new Date().toISOString() };

      setDb((prev) => {
        const otherLinks = prev.khuonChiTiet.filter((kc) => kc.khuonId !== item.id);
        const newLinks = uniquePartIds.map((chiTietId, idx) => ({
          id: `kc_${item.id}_${chiTietId}_${Date.now()}_${idx}`,
          khuonId: item.id,
          chiTietId,
        }));
        return {
          ...prev,
          khuon: isNew ? [updatedMold, ...prev.khuon] : prev.khuon.map((k) => (k.id === item.id ? updatedMold : k)),
          khuonChiTiet: [...otherLinks, ...newLinks],
          activities: appendActivity(prev, 'Khuôn', item.maKhuon, item.tenKhuon, isNew ? 'Thêm mới' : 'Cập nhật'),
        };
      });

      return { ok: true };
    },
    [db]
  );

  const deleteKhuon = useCallback(
    (id: string) => {
      const mold = db.khuon.find((k) => k.id === id);
      if (!mold) return { ok: false, error: 'Không tìm thấy khuôn.' };

      const usedInSteps = db.buocGiaCong.filter((b) => b.khuonId === id);
      if (usedInSteps.length > 0) {
        return {
          ok: false,
          error: `Không thể xóa khuôn ${mold.maKhuon} vì đang được sử dụng trong ${usedInSteps.length} bước gia công.`,
        };
      }
      const usedInParts = db.khuonChiTiet.filter((kc) => kc.khuonId === id);
      if (usedInParts.length > 0) {
        return {
          ok: false,
          error: `Không thể xóa khuôn ${mold.maKhuon} vì đang liên kết với ${usedInParts.length} chi tiết. Vui lòng gỡ liên kết trước.`,
        };
      }

      setDb((prev) => ({
        ...prev,
        khuon: prev.khuon.filter((k) => k.id !== id),
        activities: appendActivity(prev, 'Khuôn', mold.maKhuon, mold.tenKhuon, 'Xóa'),
      }));
      return { ok: true };
    },
    [db]
  );

  // Parts CRUD
  const saveChiTiet = useCallback(
    (
      item: Omit<ChiTiet, 'updatedAt'>,
      childLinks: { chiTietConId: string; soLuong: number }[],
      steps: Omit<BuocGiaCong, 'chiTietId'>[],
      isNew: boolean
    ) => {
      const dup = db.chiTiet.some((c) => c.maChiTiet.trim().toLowerCase() === item.maChiTiet.trim().toLowerCase() && c.id !== item.id);
      if (dup) return { ok: false, error: `Mã số chi tiết "${item.maChiTiet}" đã tồn tại.` };

      const updatedPart: ChiTiet = { ...item, updatedAt: new Date().toISOString() };

      setDb((prev) => {
        const otherChildLinks = prev.chiTietChaCon.filter((l) => l.chiTietChaId !== item.id);
        const newChildLinks = childLinks.map((cl, idx) => ({
          id: `cc_${item.id}_${cl.chiTietConId}_${Date.now()}_${idx}`,
          chiTietChaId: item.id,
          chiTietConId: cl.chiTietConId,
          soLuong: cl.soLuong,
        }));

        const otherSteps = prev.buocGiaCong.filter((b) => b.chiTietId !== item.id);
        const newSteps: BuocGiaCong[] = steps.map((st, idx) => ({
          id: st.id || `b_${item.id}_${Date.now()}_${idx}`,
          chiTietId: item.id,
          thuTu: idx + 1,
          tenBuoc: st.tenBuoc.trim(),
          khuonId: st.khuonId || null,
        }));

        return {
          ...prev,
          chiTiet: isNew ? [updatedPart, ...prev.chiTiet] : prev.chiTiet.map((c) => (c.id === item.id ? updatedPart : c)),
          chiTietChaCon: [...otherChildLinks, ...newChildLinks],
          buocGiaCong: [...otherSteps, ...newSteps],
          activities: appendActivity(prev, 'Chi tiết', item.maChiTiet, item.tenChiTiet, isNew ? 'Thêm mới' : 'Cập nhật'),
        };
      });

      return { ok: true };
    },
    [db]
  );

  const deleteChiTiet = useCallback(
    (id: string) => {
      const part = db.chiTiet.find((c) => c.id === id);
      if (!part) return { ok: false, error: 'Không tìm thấy chi tiết.' };

      const asChild = db.chiTietChaCon.filter((l) => l.chiTietConId === id).length;
      const inCum = db.cumChiTiet.filter((l) => l.chiTietId === id).length;
      const inSp = db.sanPhamChiTiet.filter((l) => l.chiTietId === id).length;
      const linkedMolds = db.khuonChiTiet.filter((l) => l.chiTietId === id).length;

      if (asChild > 0 || inCum > 0 || inSp > 0 || linkedMolds > 0) {
        const reasons: string[] = [];
        if (asChild > 0) reasons.push(`${asChild} chi tiết cha`);
        if (inCum > 0) reasons.push(`${inCum} cụm`);
        if (inSp > 0) reasons.push(`${inSp} sản phẩm`);
        if (linkedMolds > 0) reasons.push(`${linkedMolds} khuôn`);
        return {
          ok: false,
          error: `Không thể xóa chi tiết ${part.maChiTiet} vì đang được sử dụng trong ${reasons.join(', ')}.`,
        };
      }

      setDb((prev) => ({
        ...prev,
        chiTiet: prev.chiTiet.filter((c) => c.id !== id),
        chiTietChaCon: prev.chiTietChaCon.filter((l) => l.chiTietChaId !== id),
        buocGiaCong: prev.buocGiaCong.filter((b) => b.chiTietId !== id),
        activities: appendActivity(prev, 'Chi tiết', part.maChiTiet, part.tenChiTiet, 'Xóa'),
      }));
      return { ok: true };
    },
    [db]
  );

  // Assemblies CRUD
  const saveCum = useCallback(
    (
      item: Omit<Cum, 'updatedAt'>,
      partLinks: { chiTietId: string; soLuong: number }[],
      subAssemblyLinks: { cumConId: string; soLuong: number }[],
      isNew: boolean
    ) => {
      const dup = db.cum.some((c) => c.maCum.trim().toLowerCase() === item.maCum.trim().toLowerCase() && c.id !== item.id);
      if (dup) return { ok: false, error: `Mã cụm "${item.maCum}" đã tồn tại.` };

      const updatedCum: Cum = { ...item, updatedAt: new Date().toISOString() };
      setDb((prev) => {
        const otherPartLinks = prev.cumChiTiet.filter((l) => l.cumId !== item.id);
        const newPartLinks = partLinks.map((pl, idx) => ({
          id: `cct_${item.id}_${pl.chiTietId}_${Date.now()}_${idx}`,
          cumId: item.id,
          chiTietId: pl.chiTietId,
          soLuong: pl.soLuong,
        }));

        const otherSubLinks = prev.cumChaCon.filter((l) => l.cumChaId !== item.id);
        const newSubLinks = subAssemblyLinks.map((sl, idx) => ({
          id: `ccc_${item.id}_${sl.cumConId}_${Date.now()}_${idx}`,
          cumChaId: item.id,
          cumConId: sl.cumConId,
          soLuong: sl.soLuong,
        }));

        return {
          ...prev,
          cum: isNew ? [updatedCum, ...prev.cum] : prev.cum.map((c) => (c.id === item.id ? updatedCum : c)),
          cumChiTiet: [...otherPartLinks, ...newPartLinks],
          cumChaCon: [...otherSubLinks, ...newSubLinks],
          activities: appendActivity(prev, 'Cụm', item.maCum, item.tenCum, isNew ? 'Thêm mới' : 'Cập nhật'),
        };
      });
      return { ok: true };
    },
    [db]
  );

  const deleteCum = useCallback(
    (id: string) => {
      const assembly = db.cum.find((c) => c.id === id);
      if (!assembly) return { ok: false, error: 'Không tìm thấy cụm.' };

      const usedAsChild = db.cumChaCon.filter((l) => l.cumConId === id).length;
      const usedInProduct = db.sanPhamCum.filter((l) => l.cumId === id).length;
      if (usedAsChild > 0 || usedInProduct > 0) {
        return {
          ok: false,
          error: `Không thể xóa cụm ${assembly.maCum} vì đang được sử dụng trong ${usedAsChild} cụm cha và ${usedInProduct} sản phẩm.`,
        };
      }

      setDb((prev) => ({
        ...prev,
        cum: prev.cum.filter((c) => c.id !== id),
        cumChiTiet: prev.cumChiTiet.filter((l) => l.cumId !== id),
        cumChaCon: prev.cumChaCon.filter((l) => l.cumChaId !== id),
        activities: appendActivity(prev, 'Cụm', assembly.maCum, assembly.tenCum, 'Xóa'),
      }));
      return { ok: true };
    },
    [db]
  );

  // Products CRUD
  const saveSanPham = useCallback(
    (
      item: Omit<SanPham, 'updatedAt'>,
      cumLinks: { cumId: string; soLuong: number }[],
      partLinks: { chiTietId: string; soLuong: number }[],
      isNew: boolean
    ) => {
      const dup = db.sanPham.some((s) => s.maSanPham.trim().toLowerCase() === item.maSanPham.trim().toLowerCase() && s.id !== item.id);
      if (dup) return { ok: false, error: `Mã sản phẩm "${item.maSanPham}" đã tồn tại.` };

      const updatedSp: SanPham = { ...item, updatedAt: new Date().toISOString() };
      setDb((prev) => {
        const otherCumLinks = prev.sanPhamCum.filter((l) => l.sanPhamId !== item.id);
        const newCumLinks = cumLinks.map((cl, idx) => ({
          id: `spc_${item.id}_${cl.cumId}_${Date.now()}_${idx}`,
          sanPhamId: item.id,
          cumId: cl.cumId,
          soLuong: cl.soLuong,
        }));

        const otherPartLinks = prev.sanPhamChiTiet.filter((l) => l.sanPhamId !== item.id);
        const newPartLinks = partLinks.map((pl, idx) => ({
          id: `spct_${item.id}_${pl.chiTietId}_${Date.now()}_${idx}`,
          sanPhamId: item.id,
          chiTietId: pl.chiTietId,
          soLuong: pl.soLuong,
        }));

        return {
          ...prev,
          sanPham: isNew ? [updatedSp, ...prev.sanPham] : prev.sanPham.map((s) => (s.id === item.id ? updatedSp : s)),
          sanPhamCum: [...otherCumLinks, ...newCumLinks],
          sanPhamChiTiet: [...otherPartLinks, ...newPartLinks],
          activities: appendActivity(prev, 'Sản phẩm', item.maSanPham, item.tenSanPham, isNew ? 'Thêm mới' : 'Cập nhật'),
        };
      });
      return { ok: true };
    },
    [db]
  );

  const deleteSanPham = useCallback(
    (id: string) => {
      const sp = db.sanPham.find((s) => s.id === id);
      if (!sp) return { ok: false, error: 'Không tìm thấy sản phẩm.' };

      setDb((prev) => ({
        ...prev,
        sanPham: prev.sanPham.filter((s) => s.id !== id),
        sanPhamCum: prev.sanPhamCum.filter((l) => l.sanPhamId !== id),
        sanPhamChiTiet: prev.sanPhamChiTiet.filter((l) => l.sanPhamId !== id),
        activities: appendActivity(prev, 'Sản phẩm', sp.maSanPham, sp.tenSanPham, 'Xóa'),
      }));
      return { ok: true };
    },
    [db]
  );

  return (
    <QtsxContext.Provider
      value={{
        db,
        activeMenu,
        setActiveMenu,
        lookupRequest,
        setLookupRequest,
        openStructureLookup,
        modalDeepLink,
        setModalDeepLink,
        navigateToEntityModal,
        toasts,
        showToast,
        dismissToast,
        confirmDialog,
        requestConfirm,
        closeConfirm,
        resetDatabase,
        saveSharedCatalogItem,
        deleteSharedCatalogItem,
        saveCongDoan,
        deleteCongDoan,
        saveMay,
        deleteMay,
        saveKhuon,
        deleteKhuon,
        saveChiTiet,
        deleteChiTiet,
        saveCum,
        deleteCum,
        saveSanPham,
        deleteSanPham,
      }}
    >
      {children}
    </QtsxContext.Provider>
  );
};

export function useQtsx(): QtsxContextValue {
  const ctx = useContext(QtsxContext);
  if (!ctx) throw new Error('useQtsx must be used within QtsxProvider');
  return ctx;
}
