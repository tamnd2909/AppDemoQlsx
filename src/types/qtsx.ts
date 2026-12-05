export type MenuKey =
  | 'dashboard'
  | 'khuon'
  | 'chi-tiet'
  | 'cum'
  | 'cong-doan'
  | 'san-pham'
  | 'loai-may'
  | 'may'
  | 'loai-khuon'
  | 'vat-lieu'
  | 'vat-lieu-long-khuon'
  | 'luc-dap'
  | 'loai-phoi'
  | 'don-vi-tinh'
  | 'vi-tri-luu-khuon'
  | 'tra-cuu-chi-tiet'
  | 'tra-cuu-cum'
  | 'tra-cuu-san-pham'
  | 'tra-cuu-quy-trinh';

export type SharedCatalogType =
  | 'loaiMay'
  | 'loaiKhuon'
  | 'vatLieu'
  | 'vatLieuLongKhuon'
  | 'lucDap'
  | 'loaiPhoi'
  | 'donViTinh'
  | 'viTriLuuKhuon';

export interface SharedCatalogItem {
  id: string;
  ma: string;
  ten: string;
  moTa: string;
  giaTriSo?: number;
  kyHieu?: string;
  khuVuc?: string;
  updatedAt: string;
}

export interface CongDoan {
  id: string;
  ma: string;
  ten: string;
  moTa: string;
  trangThai: 'active' | 'inactive';
  updatedAt: string;
}

export type TinhTrangMay = 'Sẵn sàng' | 'Đang vận hành' | 'Bảo trì' | 'Ngừng hoạt động';

export interface May {
  id: string;
  maMay: string;
  tenMay: string;
  maTaiSan: string;
  loaiMayId: string;
  congDoanId: string;
  lucDapId: string;
  hangSanXuat: string;
  nguonGoc: string;
  viTri: string;
  tinhTrang: TinhTrangMay;
  updatedAt: string;
}

export type TinhTrangKhuon = 'Sẵn sàng' | 'Đang sử dụng' | 'Bảo trì' | 'Chờ kiểm tra' | 'Ngừng sử dụng';

export interface Khuon {
  id: string;
  maKhuon: string;
  tenKhuon: string;
  loaiKhuonId: string;
  loaiMayId: string;
  hinhAnh: string;
  thoiGianSetup: number; // phút
  thoiGianDap: number; // giây
  soLanDapHienTai: number;
  soLanDapToiDa: number;
  tinhTrang: TinhTrangKhuon;
  viTriLuuKhuonId: string;
  maFolderHoSo: string;
  nguonGoc: string;
  ngayDuaVaoSuDung: string;
  // Thông số kỹ thuật
  chieuDai: number;
  chieuRong: number;
  chieuCao: number;
  lucDapId: string;
  soLongKhuon: number;
  vatLieuLongKhuonId: string;
  loaiPhoiId: string;
  updatedAt: string;
}

export interface KhuonChiTiet {
  id: string;
  khuonId: string;
  chiTietId: string;
}

export interface ChiTiet {
  id: string;
  maChiTiet: string;
  tenChiTiet: string;
  lanSuaDoi: string;
  lanBanHanh: string;
  vatLieuId: string;
  chieuDai: number;
  chieuRong: number;
  chieuDay: number;
  duongKinhNgoai: number;
  duongKinhTrong: number;
  quyCachTietDien: string;
  khoiLuong: number;
  hinhAnh: string;
  congDoanId: string;
  duongDanHoSo: string;
  updatedAt: string;
}

export interface ChiTietChaCon {
  id: string;
  chiTietChaId: string;
  chiTietConId: string;
  soLuong: number;
}

export interface BuocGiaCong {
  id: string;
  chiTietId: string;
  thuTu: number;
  tenBuoc: string;
  khuonId: string | null;
}

export interface Cum {
  id: string;
  maCum: string;
  tenCum: string;
  lanSuaDoi: string;
  lanBanHanh: string;
  hinhAnh: string;
  chieuDai: number;
  chieuRong: number;
  chieuCao: number;
  khoiLuong: number;
  duongDanHoSo: string;
  moTa: string;
  updatedAt: string;
}

export interface CumChiTiet {
  id: string;
  cumId: string;
  chiTietId: string;
  soLuong: number;
}

export interface CumChaCon {
  id: string;
  cumChaId: string;
  cumConId: string;
  soLuong: number;
}

export interface SanPham {
  id: string;
  maSanPham: string;
  tenSanPham: string;
  model: string;
  kdn: string;
  nhomSanPham: string;
  phienBan: string;
  duongDanHoSo: string;
  hinhAnh: string;
  moTa: string;
  updatedAt: string;
}

export interface SanPhamCum {
  id: string;
  sanPhamId: string;
  cumId: string;
  soLuong: number;
}

export interface SanPhamChiTiet {
  id: string;
  sanPhamId: string;
  chiTietId: string;
  soLuong: number;
}

export interface RecentActivity {
  id: string;
  loai: 'Khuôn' | 'Chi tiết' | 'Cụm' | 'Công đoạn' | 'Sản phẩm' | 'Máy' | 'Danh mục';
  ma: string;
  ten: string;
  hanhDong: 'Thêm mới' | 'Cập nhật' | 'Xóa' | 'Liên kết';
  thoiGian: string;
}

export interface QtsxDatabase {
  loaiMay: SharedCatalogItem[];
  loaiKhuon: SharedCatalogItem[];
  vatLieu: SharedCatalogItem[];
  vatLieuLongKhuon: SharedCatalogItem[];
  lucDap: SharedCatalogItem[];
  loaiPhoi: SharedCatalogItem[];
  donViTinh: SharedCatalogItem[];
  viTriLuuKhuon: SharedCatalogItem[];
  congDoan: CongDoan[];
  may: May[];
  khuon: Khuon[];
  chiTiet: ChiTiet[];
  khuonChiTiet: KhuonChiTiet[];
  chiTietChaCon: ChiTietChaCon[];
  buocGiaCong: BuocGiaCong[];
  cum: Cum[];
  cumChiTiet: CumChiTiet[];
  cumChaCon: CumChaCon[];
  sanPham: SanPham[];
  sanPhamCum: SanPhamCum[];
  sanPhamChiTiet: SanPhamChiTiet[];
  activities: RecentActivity[];
}

export interface BomTreeNode {
  key: string;
  nodeType: 'san-pham' | 'cum' | 'chi-tiet';
  id: string;
  ma: string;
  ten: string;
  soLuong: number;
  congDoanTen?: string;
  soBuocGiaCong?: number;
  vatLieuTen?: string;
  children: BomTreeNode[];
}

export interface FlattenedPartRequirement {
  chiTietId: string;
  maChiTiet: string;
  tenChiTiet: string;
  congDoanTen: string;
  vatLieuTen: string;
  soBuocGiaCong: number;
  tongSoLuong: number;
  nguonGoc: string[];
}

export interface WhereUsedItem {
  id: string;
  loaiDoiTuong: 'Chi tiết cha' | 'Cụm' | 'Sản phẩm';
  ma: string;
  ten: string;
  soLuong: number;
  quanHe: 'Trực tiếp' | 'Gián tiếp';
  targetType: 'chi-tiet' | 'cum' | 'san-pham';
  targetId: string;
}
