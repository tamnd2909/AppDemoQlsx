import React, { useMemo } from 'react';
import { Hammer, Component, Layers, GitBranch, Box, Cpu, ArrowRight } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { MenuKey } from '../../types/qtsx';

export const DashboardPage: React.FC = () => {
  const { db, setActiveMenu, navigateToEntityModal } = useQtsx();

  const stats: Array<{
    label: string;
    value: number;
    targetMenu: MenuKey;
    subtext: string;
    icon: React.ReactNode;
  }> = [
    {
      label: 'Tổng số khuôn',
      value: db.khuon.length,
      targetMenu: 'khuon',
      subtext: `${db.khuon.filter((k) => k.tinhTrang === 'Sẵn sàng' || k.tinhTrang === 'Đang sử dụng').length} đang hoạt động`,
      icon: <Hammer className="w-5 h-5 text-[#3265B4]" />,
    },
    {
      label: 'Tổng số chi tiết',
      value: db.chiTiet.length,
      targetMenu: 'chi-tiet',
      subtext: `${db.buocGiaCong.length} bước gia công đã khai báo`,
      icon: <Component className="w-5 h-5 text-[#3265B4]" />,
    },
    {
      label: 'Tổng số cụm',
      value: db.cum.length,
      targetMenu: 'cum',
      subtext: `${db.cumChaCon.length} liên kết cụm cha con`,
      icon: <Layers className="w-5 h-5 text-[#3265B4]" />,
    },
    {
      label: 'Tổng số công đoạn',
      value: db.congDoan.length,
      targetMenu: 'cong-doan',
      subtext: `${db.congDoan.filter((c) => c.trangThai === 'active').length} công đoạn kích hoạt`,
      icon: <GitBranch className="w-5 h-5 text-[#3265B4]" />,
    },
    {
      label: 'Tổng số sản phẩm',
      value: db.sanPham.length,
      targetMenu: 'san-pham',
      subtext: `${db.sanPhamCum.length} liên kết cụm thành phần`,
      icon: <Box className="w-5 h-5 text-[#3265B4]" />,
    },
    {
      label: 'Tổng số máy',
      value: db.may.length,
      targetMenu: 'may',
      subtext: `${db.may.filter((m) => m.tinhTrang !== 'Bảo trì' && m.tinhTrang !== 'Ngừng hoạt động').length} máy sẵn sàng`,
      icon: <Cpu className="w-5 h-5 text-[#3265B4]" />,
    },
  ];

  const partsByStage = useMemo(() => {
    const total = Math.max(1, db.chiTiet.length);
    return db.congDoan.map((cd) => {
      const count = db.chiTiet.filter((ct) => ct.congDoanId === cd.id).length;
      return {
        id: cd.id,
        ma: cd.ma,
        ten: cd.ten,
        count,
        percent: Math.round((count / total) * 100),
      };
    });
  }, [db.congDoan, db.chiTiet]);

  const moldsByType = useMemo(() => {
    const total = Math.max(1, db.khuon.length);
    return db.loaiKhuon.map((lk) => {
      const count = db.khuon.filter((k) => k.loaiKhuonId === lk.id).length;
      return {
        id: lk.id,
        ma: lk.ma,
        ten: lk.ten,
        count,
        percent: Math.round((count / total) * 100),
      };
    });
  }, [db.loaiKhuon, db.khuon]);

  const partsWithoutSteps = useMemo(
    () => db.chiTiet.filter((ct) => !db.buocGiaCong.some((b) => b.chiTietId === ct.id)),
    [db.chiTiet, db.buocGiaCong]
  );

  const moldsWithoutParts = useMemo(
    () => db.khuon.filter((k) => !db.khuonChiTiet.some((kc) => kc.khuonId === k.id)),
    [db.khuon, db.khuonChiTiet]
  );

  const emptyAssemblies = useMemo(
    () =>
      db.cum.filter(
        (c) =>
          !db.cumChiTiet.some((l) => l.cumId === c.id) &&
          !db.cumChaCon.some((l) => l.cumChaId === c.id)
      ),
    [db.cum, db.cumChiTiet, db.cumChaCon]
  );

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold text-slate-900">Tổng quan dữ liệu sản xuất QTSX</h2>
          <p className="text-[13px] text-slate-600 mt-0.5">
            Theo dõi đồng bộ danh mục khuôn, chi tiết, cụm, công đoạn, sản phẩm và thiết bị máy
          </p>
        </div>
      </div>

      {/* 6 Clickable KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {stats.map((st) => (
          <button
            key={st.targetMenu}
            type="button"
            onClick={() => setActiveMenu(st.targetMenu)}
            className="text-left bg-white border border-slate-200 rounded-md p-4 hover:border-[#3265B4] hover:bg-[#F8FBFF] transition-colors group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-slate-600 group-hover:text-[#3265B4]">
                {st.label}
              </span>
              {st.icon}
            </div>
            <div className="mt-2.5 text-[26px] font-bold text-slate-900 tabular-nums leading-none">
              {st.value}
            </div>
            <div className="mt-2 flex items-center justify-between text-[12px] text-slate-500">
              <span className="truncate">{st.subtext}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#3265B4] shrink-0" />
            </div>
          </button>
        ))}
      </div>

      {/* Two Statistics Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Parts by Process Stage */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F3F6FA] border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Thống kê chi tiết theo công đoạn sản xuất
            </h3>
            <button
              type="button"
              onClick={() => setActiveMenu('cong-doan')}
              className="text-[12.5px] font-medium text-[#3265B4] hover:underline whitespace-nowrap"
            >
              Xem công đoạn
            </button>
          </div>
          <div className="p-4 space-y-3">
            {partsByStage.map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-slate-800">
                    <span className="font-mono-code text-[12px] text-slate-500 mr-1.5">{row.ma}</span>
                    {row.ten}
                  </span>
                  <span className="tabular-nums text-slate-700 font-semibold">
                    {row.count} chi tiết{' '}
                    <span className="text-slate-400 font-normal">({row.percent}%)</span>
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-[#3265B4] transition-all duration-300"
                    style={{ width: `${Math.max(row.count > 0 ? 4 : 0, row.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Molds by Mold Type */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F3F6FA] border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Thống kê khuôn theo loại khuôn
            </h3>
            <button
              type="button"
              onClick={() => setActiveMenu('khuon')}
              className="text-[12.5px] font-medium text-[#3265B4] hover:underline whitespace-nowrap"
            >
              Xem danh sách khuôn
            </button>
          </div>
          <div className="p-4 space-y-3">
            {moldsByType.map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-slate-800">
                    <span className="font-mono-code text-[12px] text-slate-500 mr-1.5">{row.ma}</span>
                    {row.ten}
                  </span>
                  <span className="tabular-nums text-slate-700 font-semibold">
                    {row.count} khuôn{' '}
                    <span className="text-slate-400 font-normal">({row.percent}%)</span>
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-[#5B8AD4] transition-all duration-300"
                    style={{ width: `${Math.max(row.count > 0 ? 4 : 0, row.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Actionable Incomplete Data Lists + Recent Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Parts without machining steps */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F3F6FA] border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Chi tiết chưa khai báo bước gia công ({partsWithoutSteps.length})
            </h3>
            <button
              type="button"
              onClick={() => setActiveMenu('chi-tiet')}
              className="text-[12.5px] font-medium text-[#3265B4] hover:underline"
            >
              Quản lý chi tiết
            </button>
          </div>
          <div className="divide-y divide-slate-200 max-h-[260px] overflow-y-auto">
            {partsWithoutSteps.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-slate-500">
                Tất cả chi tiết đều đã được khai báo bước gia công.
              </div>
            ) : (
              partsWithoutSteps.map((pt) => {
                const cd = db.congDoan.find((c) => c.id === pt.congDoanId);
                return (
                  <div
                    key={pt.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-[12.5px] font-semibold text-[#3265B4]">
                          {pt.maChiTiet}
                        </span>
                        <span className="text-[13px] font-medium text-slate-800 truncate">
                          {pt.tenChiTiet}
                        </span>
                      </div>
                      <p className="text-[12px] text-slate-500 mt-0.5">
                        Công đoạn: {cd?.ten || 'Chưa chọn'} · Khối lượng: {pt.khoiLuong} kg
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigateToEntityModal({
                          entity: 'chi-tiet',
                          id: pt.id,
                          mode: 'edit',
                          tab: 'buoc-gia-cong',
                        })
                      }
                      className="px-3 py-1 text-[12px] font-medium text-[#3265B4] bg-[#EBF3FC] border border-[#C8DDF3] rounded hover:bg-[#dceafb] whitespace-nowrap shrink-0"
                    >
                      Khai báo bước
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Molds without linked parts */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F3F6FA] border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Khuôn chưa liên kết chi tiết ({moldsWithoutParts.length})
            </h3>
            <button
              type="button"
              onClick={() => setActiveMenu('khuon')}
              className="text-[12.5px] font-medium text-[#3265B4] hover:underline"
            >
              Quản lý khuôn
            </button>
          </div>
          <div className="divide-y divide-slate-200 max-h-[260px] overflow-y-auto">
            {moldsWithoutParts.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-slate-500">
                Tất cả khuôn đều đã liên kết chi tiết áp dụng.
              </div>
            ) : (
              moldsWithoutParts.map((k) => {
                const lk = db.loaiKhuon.find((x) => x.id === k.loaiKhuonId);
                return (
                  <div
                    key={k.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-[12.5px] font-semibold text-[#3265B4]">
                          {k.maKhuon}
                        </span>
                        <span className="text-[13px] font-medium text-slate-800 truncate">
                          {k.tenKhuon}
                        </span>
                      </div>
                      <p className="text-[12px] text-slate-500 mt-0.5">
                        {lk?.ten || ''} · Tình trạng: {k.tinhTrang}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigateToEntityModal({
                          entity: 'khuon',
                          id: k.id,
                          mode: 'edit',
                          tab: 'chi-tiet-ap-dung',
                        })
                      }
                      className="px-3 py-1 text-[12px] font-medium text-[#3265B4] bg-[#EBF3FC] border border-[#C8DDF3] rounded hover:bg-[#dceafb] whitespace-nowrap shrink-0"
                    >
                      Liên kết chi tiết
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Assemblies without components */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F3F6FA] border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Cụm chưa khai báo thành phần ({emptyAssemblies.length})
            </h3>
            <button
              type="button"
              onClick={() => setActiveMenu('cum')}
              className="text-[12.5px] font-medium text-[#3265B4] hover:underline"
            >
              Quản lý cụm
            </button>
          </div>
          <div className="divide-y divide-slate-200 max-h-[260px] overflow-y-auto">
            {emptyAssemblies.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-slate-500">
                Tất cả cụm đều đã được khai báo chi tiết hoặc cụm con thành phần.
              </div>
            ) : (
              emptyAssemblies.map((c) => (
                <div
                  key={c.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-[12.5px] font-semibold text-[#3265B4]">
                        {c.maCum}
                      </span>
                      <span className="text-[13px] font-medium text-slate-800 truncate">
                        {c.tenCum}
                      </span>
                    </div>
                    <p className="text-[12px] text-slate-500 mt-0.5 truncate">{c.moTa}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigateToEntityModal({
                        entity: 'cum',
                        id: c.id,
                        mode: 'edit',
                        tab: 'chi-tiet-thanh-phan',
                      })
                    }
                    className="px-3 py-1 text-[12px] font-medium text-[#3265B4] bg-[#EBF3FC] border border-[#C8DDF3] rounded hover:bg-[#dceafb] whitespace-nowrap shrink-0"
                  >
                    Khai báo BOM
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recently Updated Master Data */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F3F6FA] border-b border-slate-200">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Các danh mục được cập nhật gần đây
            </h3>
          </div>
          <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="bg-[#3265B4] text-white sticky top-0">
                <tr>
                  <th className="px-3.5 py-2 font-semibold text-[12px]">Loại</th>
                  <th className="px-3.5 py-2 font-semibold text-[12px]">Mã / Tên đối tượng</th>
                  <th className="px-3.5 py-2 font-semibold text-[12px]">Thao tác</th>
                  <th className="px-3.5 py-2 font-semibold text-[12px] text-right">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {db.activities.slice(0, 8).map((act) => (
                  <tr key={act.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2 text-slate-600 whitespace-nowrap">{act.loai}</td>
                    <td className="px-3.5 py-2">
                      <span className="font-mono-code text-[12px] font-semibold text-[#3265B4] mr-1.5">
                        {act.ma}
                      </span>
                      <span className="text-slate-800">{act.ten}</span>
                    </td>
                    <td className="px-3.5 py-2 text-slate-700 whitespace-nowrap">{act.hanhDong}</td>
                    <td className="px-3.5 py-2 text-right font-mono-code text-[12px] text-slate-500 whitespace-nowrap">
                      {act.thoiGian}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
