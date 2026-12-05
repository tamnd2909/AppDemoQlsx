import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Hammer,
  Component,
  Layers,
  GitBranch,
  Box,
  Cpu,
  Cog,
  Database,
  Network,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { MenuKey } from '../../types/qtsx';
import { IMG_ASSETS } from '../../data/seedData';

interface SidebarGroup {
  id: string;
  title: string;
  items: { key: MenuKey; label: string; icon: React.ReactNode }[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'overview',
    title: 'Tổng quan',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    ],
  },
  {
    id: 'master',
    title: 'Quản lý danh mục',
    items: [
      { key: 'khuon', label: 'Quản lý khuôn', icon: <Hammer className="w-4 h-4 shrink-0" /> },
      { key: 'chi-tiet', label: 'Quản lý chi tiết', icon: <Component className="w-4 h-4 shrink-0" /> },
      { key: 'cum', label: 'Quản lý cụm', icon: <Layers className="w-4 h-4 shrink-0" /> },
      { key: 'cong-doan', label: 'Quản lý công đoạn', icon: <GitBranch className="w-4 h-4 shrink-0" /> },
      { key: 'san-pham', label: 'Quản lý sản phẩm', icon: <Box className="w-4 h-4 shrink-0" /> },
    ],
  },
  {
    id: 'equipment',
    title: 'Danh mục thiết bị',
    items: [
      { key: 'loai-may', label: 'Quản lý loại máy', icon: <Cog className="w-4 h-4 shrink-0" /> },
      { key: 'may', label: 'Quản lý máy', icon: <Cpu className="w-4 h-4 shrink-0" /> },
    ],
  },
  {
    id: 'shared',
    title: 'Danh mục dùng chung',
    items: [
      { key: 'loai-khuon', label: 'Loại khuôn', icon: <Database className="w-4 h-4 shrink-0" /> },
      { key: 'vat-lieu', label: 'Vật liệu', icon: <Database className="w-4 h-4 shrink-0" /> },
      { key: 'vat-lieu-long-khuon', label: 'Vật liệu lòng khuôn', icon: <Database className="w-4 h-4 shrink-0" /> },
      { key: 'luc-dap', label: 'Lực dập', icon: <Database className="w-4 h-4 shrink-0" /> },
      { key: 'loai-phoi', label: 'Loại phôi', icon: <Database className="w-4 h-4 shrink-0" /> },
      { key: 'don-vi-tinh', label: 'Đơn vị tính', icon: <Database className="w-4 h-4 shrink-0" /> },
      { key: 'vi-tri-luu-khuon', label: 'Vị trí lưu khuôn', icon: <Database className="w-4 h-4 shrink-0" /> },
    ],
  },
  {
    id: 'lookup',
    title: 'Tra cứu cấu trúc',
    items: [
      { key: 'tra-cuu-chi-tiet', label: 'Cấu trúc chi tiết cha con', icon: <Network className="w-4 h-4 shrink-0" /> },
      { key: 'tra-cuu-cum', label: 'Cấu trúc cụm', icon: <Network className="w-4 h-4 shrink-0" /> },
      { key: 'tra-cuu-san-pham', label: 'Cấu trúc sản phẩm', icon: <Network className="w-4 h-4 shrink-0" /> },
      { key: 'tra-cuu-quy-trinh', label: 'Quy trình gia công chi tiết', icon: <Network className="w-4 h-4 shrink-0" /> },
    ],
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { db, activeMenu, setActiveMenu, resetDatabase, requestConfirm, navigateToEntityModal } = useQtsx();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    master: true,
    equipment: true,
    shared: true,
    lookup: true,
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const alerts = useMemo(() => {
    const partsNoSteps = db.chiTiet.filter(
      (ct) => !db.buocGiaCong.some((b) => b.chiTietId === ct.id)
    );
    const moldsNoParts = db.khuon.filter(
      (k) => !db.khuonChiTiet.some((kc) => kc.khuonId === k.id)
    );
    const emptyAssemblies = db.cum.filter(
      (c) =>
        !db.cumChiTiet.some((l) => l.cumId === c.id) &&
        !db.cumChaCon.some((l) => l.cumChaId === c.id)
    );
    return { partsNoSteps, moldsNoParts, emptyAssemblies };
  }, [db]);

  const totalAlerts =
    alerts.partsNoSteps.length + alerts.moldsNoParts.length + alerts.emptyAssemblies.length;

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      {/* Top Application Header */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-8 h-8 flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
            title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            aria-label={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded bg-[#3265B4] text-white flex items-center justify-center font-bold text-[12px] tracking-tight shrink-0">
              QT
            </div>
            <h1 className="text-[15px] font-bold tracking-tight text-[#1B3A6B] whitespace-nowrap truncate">
              HỆ THỐNG QUẢN LÝ GIAO VIỆC MÁY
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Notifications Popover */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((o) => !o);
                setAccountOpen(false);
              }}
              className="relative h-9 px-2.5 flex items-center gap-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
              aria-label="Thông báo"
            >
              <Bell className="w-4 h-4 text-slate-600" />
              <span className="text-[12.5px] font-medium hidden sm:inline whitespace-nowrap">
                Thông báo
              </span>
              {totalAlerts > 0 && (
                <span className="font-mono-code text-[11px] font-semibold text-[#3265B4] tabular-nums">
                  ({totalAlerts})
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-1.5 w-[360px] bg-white border border-slate-200 rounded-md shadow-lg z-40 overflow-hidden">
                <div className="px-4 py-2.5 bg-[#E6F0FA] border-b border-[#C8DDF3] flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#1B3A6B]">
                    Cảnh báo dữ liệu & Cập nhật
                  </span>
                  <span className="text-[12px] text-slate-600 tabular-nums">
                    {totalAlerts} mục cần bổ sung
                  </span>
                </div>
                <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100">
                  {alerts.partsNoSteps.slice(0, 3).map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigateToEntityModal({
                          entity: 'chi-tiet',
                          id: pt.id,
                          mode: 'edit',
                          tab: 'buoc-gia-cong',
                        });
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#F3F6FA] transition-colors"
                    >
                      <p className="text-[12.5px] font-medium text-slate-800">
                        Chi tiết <span className="font-mono-code text-[#3265B4]">{pt.maChiTiet}</span> chưa có bước gia công
                      </p>
                      <p className="text-[11.5px] text-slate-500 truncate">{pt.tenChiTiet}</p>
                    </button>
                  ))}
                  {alerts.moldsNoParts.slice(0, 3).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigateToEntityModal({
                          entity: 'khuon',
                          id: m.id,
                          mode: 'edit',
                          tab: 'chi-tiet-ap-dung',
                        });
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#F3F6FA] transition-colors"
                    >
                      <p className="text-[12.5px] font-medium text-slate-800">
                        Khuôn <span className="font-mono-code text-[#3265B4]">{m.maKhuon}</span> chưa liên kết chi tiết
                      </p>
                      <p className="text-[11.5px] text-slate-500 truncate">{m.tenKhuon}</p>
                    </button>
                  ))}
                  {alerts.emptyAssemblies.slice(0, 2).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigateToEntityModal({
                          entity: 'cum',
                          id: c.id,
                          mode: 'edit',
                          tab: 'chi-tiet-thanh-phan',
                        });
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#F3F6FA] transition-colors"
                    >
                      <p className="text-[12.5px] font-medium text-slate-800">
                        Cụm <span className="font-mono-code text-[#3265B4]">{c.maCum}</span> chưa khai báo thành phần
                      </p>
                      <p className="text-[11.5px] text-slate-500 truncate">{c.tenCum}</p>
                    </button>
                  ))}
                  {totalAlerts === 0 && (
                    <div className="px-4 py-5 text-center text-[12.5px] text-slate-500">
                      Tất cả danh mục đều đã được khai báo đầy đủ liên kết.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account Profile Popover */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => {
                setAccountOpen((o) => !o);
                setNotifOpen(false);
              }}
              className="h-9 pl-1.5 pr-2.5 flex items-center gap-2 rounded border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
            >
              <img
                src={IMG_ASSETS.avatar}
                alt="Kỹ sư QTSX"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded object-cover border border-slate-200"
              />
              <span className="text-[12.5px] font-medium text-slate-800 whitespace-nowrap hidden sm:inline">
                Nguyễn Minh Anh
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 mt-1.5 w-[260px] bg-white border border-slate-200 rounded-md shadow-lg z-40 overflow-hidden">
                <div className="p-3.5 bg-[#F3F6FA] border-b border-slate-200 flex items-center gap-3">
                  <img
                    src={IMG_ASSETS.avatar}
                    alt="Nguyễn Minh Anh"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded object-cover border border-slate-300"
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-slate-900 truncate">Nguyễn Minh Anh</p>
                    <p className="text-[12px] text-slate-600 truncate">Kỹ sư Công nghệ QTSX</p>
                  </div>
                </div>
                <div className="p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      requestConfirm({
                        title: 'Khôi phục dữ liệu mô phỏng mặc định',
                        message:
                          'Thao tác này sẽ xóa toàn bộ thay đổi bạn đã lưu trong trình duyệt và nạp lại bộ dữ liệu mẫu ban đầu (50 chi tiết, 25 khuôn, 10 cụm, 5 sản phẩm, 8 công đoạn, 15 máy). Tiếp tục?',
                        confirmLabel: 'Khôi phục mặc định',
                        onConfirm: resetDatabase,
                      });
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] font-medium text-slate-700 hover:bg-slate-100 rounded transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Khôi phục dữ liệu mẫu</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace: Sidebar + Content */}
      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <aside
          className={`bg-white border-r border-slate-200 shrink-0 transition-all duration-200 flex flex-col ${
            collapsed ? 'w-[62px]' : 'w-[252px]'
          }`}
        >
          <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-3" aria-label="Menu điều hướng chính">
            {SIDEBAR_GROUPS.map((group) => {
              const isOpen = openGroups[group.id] ?? true;
              return (
                <div key={group.id}>
                  {!collapsed && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      className="w-full px-2.5 py-1 flex items-center justify-between text-[11.5px] font-semibold text-slate-500 hover:text-slate-800 transition-colors"
                    >
                      <span>{group.title}</span>
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  {(collapsed || isOpen) && (
                    <div className="mt-1 space-y-0.5">
                      {group.items.map((item) => {
                        const isActive = activeMenu === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            title={collapsed ? item.label : undefined}
                            onClick={() => setActiveMenu(item.key)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-[13px] transition-colors whitespace-nowrap ${
                              isActive
                                ? 'bg-[#E6F0FA] text-[#3265B4] font-semibold'
                                : 'text-slate-700 hover:bg-slate-100 font-medium'
                            } ${collapsed ? 'justify-center' : ''}`}
                          >
                            <span className={isActive ? 'text-[#3265B4]' : 'text-slate-500'}>
                              {item.icon}
                            </span>
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-5 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
};
