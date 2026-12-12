import React, { useState, useRef, useEffect } from 'react';
import {
  Cpu,
  Hammer,
  Component,
  GitBranch,
  Layers,
  ClipboardList,
  CalendarRange,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ChevronDown,
  Warehouse,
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
    id: 'operations',
    title: 'Điều hành sản xuất',
    items: [
      { key: 'giao-viec', label: 'Giao việc', icon: <ClipboardList className="w-4 h-4 shrink-0" /> },
      { key: 'lich-phan-bo', label: 'Lịch phân bổ', icon: <CalendarRange className="w-4 h-4 shrink-0" /> },
    ],
  },
  {
    id: 'master',
    title: 'Quản lý danh mục',
    items: [
      { key: 'may', label: 'Quản lý máy', icon: <Cpu className="w-4 h-4 shrink-0" /> },
      { key: 'khuon', label: 'Quản lý khuôn', icon: <Hammer className="w-4 h-4 shrink-0" /> },
      { key: 'chi-tiet', label: 'Quản lý chi tiết', icon: <Component className="w-4 h-4 shrink-0" /> },
      { key: 'cong-doan', label: 'Quản lý công đoạn', icon: <GitBranch className="w-4 h-4 shrink-0" /> },
      { key: 'nhom-gia-cong', label: 'Quản lý nhóm gia công', icon: <Layers className="w-4 h-4 shrink-0" /> },
      { key: 'kho', label: 'Quản lý kho', icon: <Warehouse className="w-4 h-4 shrink-0" /> },
    ],
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeMenu, setActiveMenu, resetSimulation, requestConfirm } = useQtsx();
  const [collapsed, setCollapsed] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-13 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0">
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
            <div className="w-7 h-7 rounded bg-[#3265B4] text-white flex items-center justify-center font-bold text-[12px] shrink-0">
              QT
            </div>
            <h1 className="text-[15px] font-bold tracking-tight text-[#1B3A6B] whitespace-nowrap truncate">
              HỆ THỐNG QUẢN LÝ GIAO VIỆC MÁY
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Quick Switcher between Giao việc & Lịch phân bổ */}
          <div className="hidden md:flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveMenu('giao-viec')}
              className={`px-3 py-1 text-[12.5px] font-semibold rounded transition-colors whitespace-nowrap ${
                activeMenu === 'giao-viec'
                  ? 'bg-[#3265B4] text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Giao việc
            </button>
            <button
              type="button"
              onClick={() => setActiveMenu('lich-phan-bo')}
              className={`px-3 py-1 text-[12.5px] font-semibold rounded transition-colors whitespace-nowrap ${
                activeMenu === 'lich-phan-bo'
                  ? 'bg-[#3265B4] text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Lịch phân bổ
            </button>
          </div>

          {/* Account Menu */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((o) => !o)}
              className="h-8 pl-1.5 pr-2.5 flex items-center gap-2 rounded border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
            >
              <img
                src={IMG_ASSETS.avatar}
                alt="Điều độ sản xuất"
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded object-cover border border-slate-200"
              />
              <span className="text-[12.5px] font-medium text-slate-800 whitespace-nowrap hidden sm:inline">
                Nguyễn Minh Anh
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 mt-1.5 w-[250px] bg-white border border-slate-200 rounded-md shadow-lg z-40 overflow-hidden">
                <div className="p-3 bg-[#F3F6FA] border-b border-slate-200 flex items-center gap-2.5">
                  <img
                    src={IMG_ASSETS.avatar}
                    alt="Nguyễn Minh Anh"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded object-cover border border-slate-300"
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-slate-900 truncate">Nguyễn Minh Anh</p>
                    <p className="text-[11.5px] text-slate-600 truncate">Điều độ sản xuất QTSX</p>
                  </div>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      requestConfirm({
                        title: 'Khôi phục dữ liệu mô phỏng mặc định',
                        message:
                          'Thao tác này sẽ đặt lại toàn bộ danh mục và lịch phân bổ về dữ liệu mẫu ban đầu. Tiếp tục?',
                        confirmLabel: 'Khôi phục mặc định',
                        onConfirm: resetSimulation,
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

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0">
        <aside
          className={`bg-white border-r border-slate-200 shrink-0 transition-all duration-200 flex flex-col ${
            collapsed ? 'w-[58px]' : 'w-[228px]'
          }`}
        >
          <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4" aria-label="Menu hệ thống">
            {SIDEBAR_GROUPS.map((group) => (
              <div key={group.id}>
                {!collapsed && (
                  <div className="px-2.5 pb-1.5 text-[11.5px] font-bold text-slate-500">
                    {group.title}
                  </div>
                )}
                <div className="space-y-0.5">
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
              </div>
            ))}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 p-3.5 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
};
