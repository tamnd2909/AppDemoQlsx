import {
  QtsxDatabase,
  ChiTiet,
  Khuon,
  KhuonChiTiet,
  BuocGiaCong,
  ChiTietChaCon,
  Cum,
  CumChiTiet,
  CumChaCon,
  SanPham,
  SanPhamCum,
  SanPhamChiTiet,
  May,
} from '../types/qtsx';

export const IMG_ASSETS = {
  mold: '/src/assets/images/stamping_die_mold_1796457798273.jpg',
  part: '/src/assets/images/sheet_metal_bracket_1796457796721.jpg',
  assembly: '/src/assets/images/welded_frame_assembly_1796457797373.jpg',
  product: '/src/assets/images/industrial_cabinet_product_1796457797806.jpg',
  avatar: '/src/assets/images/engineer_avatar_1796457797783.jpg',
};

const NOW = '2026-12-05T08:30:00';

export function createInitialDatabase(): QtsxDatabase {
  const loaiMay = [
    { id: 'lm1', ma: 'LM01', ten: 'Máy cắt Laser Fiber', moTa: 'Gia công cắt biên dạng kim loại tấm bằng tia laser công suất cao', updatedAt: NOW },
    { id: 'lm2', ma: 'LM02', ten: 'Máy chấn CNC', moTa: 'Chấn gấp góc chính xác cho phôi tấm kim loại', updatedAt: NOW },
    { id: 'lm3', ma: 'LM03', ten: 'Máy đột dập liên hoàn', moTa: 'Đột dập tốc độ cao sử dụng khuôn liên hoàn và khuôn đơn', updatedAt: NOW },
    { id: 'lm4', ma: 'LM04', ten: 'Máy dập thủy lực', moTa: 'Dập vuốt sâu, tạo gân tăng cứng lực lớn', updatedAt: NOW },
    { id: 'lm5', ma: 'LM05', ten: 'Robot hàn MIG/TIG', moTa: 'Hệ thống hàn tự động đa trục cho cụm khung', updatedAt: NOW },
    { id: 'lm6', ma: 'LM06', ten: 'Máy phay CNC 3 trục', moTa: 'Gia công tinh bề mặt, khoan taro ren chính xác', updatedAt: NOW },
    { id: 'lm7', ma: 'LM07', ten: 'Máy hàn điểm công nghiệp', moTa: 'Hàn bấm tiếp xúc cho chi tiết tôn mỏng', updatedAt: NOW },
    { id: 'lm8', ma: 'LM08', ten: 'Dây chuyền sơn tĩnh điện', moTa: 'Phun sơn bột tĩnh điện và sấy nhiệt', updatedAt: NOW },
  ];

  const loaiKhuon = [
    { id: 'lk1', ma: 'LK01', ten: 'Khuôn cắt biên dạng', moTa: 'Cắt bao ngoài phôi theo biên dạng thiết kế', updatedAt: NOW },
    { id: 'lk2', ma: 'LK02', ten: 'Khuôn dập định hình', moTa: 'Tạo hình 3D, uốn cong và dập nổi chi tiết', updatedAt: NOW },
    { id: 'lk3', ma: 'LK03', ten: 'Khuôn đột lỗ', moTa: 'Đột các lỗ tròn, lỗ oval và khe kỹ thuật', updatedAt: NOW },
    { id: 'lk4', ma: 'LK04', ten: 'Khuôn dập gân', moTa: 'Tạo gân tăng cứng cho kết cấu tấm', updatedAt: NOW },
    { id: 'lk5', ma: 'LK05', ten: 'Khuôn chấn', moTa: 'Chày cối chấn góc V, Z, U trên máy chấn CNC', updatedAt: NOW },
    { id: 'lk6', ma: 'LK06', ten: 'Khuôn liên hoàn', moTa: 'Tích hợp nhiều bước cắt, đột, định hình liên tiếp', updatedAt: NOW },
    { id: 'lk7', ma: 'LK07', ten: 'Đồ gá hàn', moTa: 'Đồ gá định vị kẹp chặt chi tiết khi hàn tổ hợp', updatedAt: NOW },
  ];

  const vatLieu = [
    { id: 'vl1', ma: 'VL01', ten: 'Thép SS400', moTa: 'Thép kết cấu cacbon thông dụng JIS G3101', giaTriSo: 7.85, updatedAt: NOW },
    { id: 'vl2', ma: 'VL02', ten: 'Thép mạ kẽm SGCC', moTa: 'Thép tấm mạ kẽm nhúng nóng chống gỉ', giaTriSo: 7.85, updatedAt: NOW },
    { id: 'vl3', ma: 'VL03', ten: 'Inox SUS304', moTa: 'Thép không gỉ Austenitic chống ăn mòn cao', giaTriSo: 7.93, updatedAt: NOW },
    { id: 'vl4', ma: 'VL04', ten: 'Inox SUS201', moTa: 'Thép không gỉ kinh tế dùng cho vỏ thiết bị', giaTriSo: 7.93, updatedAt: NOW },
    { id: 'vl5', ma: 'VL05', ten: 'Nhôm hợp kim A5052', moTa: 'Nhôm tấm dễ chấn uốn, nhẹ, chống oxy hóa', giaTriSo: 2.68, updatedAt: NOW },
    { id: 'vl6', ma: 'VL06', ten: 'Thép cán nguội SPCC', moTa: 'Thép tấm bề mặt mịn dùng dập nguội và sơn', giaTriSo: 7.85, updatedAt: NOW },
    { id: 'vl7', ma: 'VL07', ten: 'Thép hợp kim Q345B', moTa: 'Thép cường độ cao cho khung chịu tải', giaTriSo: 7.85, updatedAt: NOW },
  ];

  const vatLieuLongKhuon = [
    { id: 'vll1', ma: 'VLL01', ten: 'Thép SKD11 (60 HRC)', moTa: 'Chịu mài mòn cao, chuyên dùng cho chày cối cắt đột', updatedAt: NOW },
    { id: 'vll2', ma: 'VLL02', ten: 'Thép SKD61 (52 HRC)', moTa: 'Độ dai va đập cao cho khuôn dập định hình', updatedAt: NOW },
    { id: 'vll3', ma: 'VLL03', ten: 'Thép DC53 (62 HRC)', moTa: 'Thép dụng cụ gia công nguội thế hệ mới', updatedAt: NOW },
    { id: 'vll4', ma: 'VLL04', ten: 'Thép S45C tôi bề mặt', moTa: 'Dùng cho áo khuôn và đồ gá chịu lực trung bình', updatedAt: NOW },
    { id: 'vll5', ma: 'VLL05', ten: 'Hợp kim cứng Carbide', moTa: 'Dùng cho chày đột lỗ nhỏ sản lượng cực lớn', updatedAt: NOW },
  ];

  const lucDap = [
    { id: 'ld1', ma: 'LD01', ten: '25 Tấn', giaTriSo: 25, moTa: 'Máy dập hoặc máy chấn lực nhỏ 25 tấn', updatedAt: NOW },
    { id: 'ld2', ma: 'LD02', ten: '45 Tấn', giaTriSo: 45, moTa: 'Lực dập/chấn tiêu chuẩn 45 tấn', updatedAt: NOW },
    { id: 'ld3', ma: 'LD03', ten: '60 Tấn', giaTriSo: 60, moTa: 'Lực dập trung bình 60 tấn', updatedAt: NOW },
    { id: 'ld4', ma: 'LD04', ten: '80 Tấn', giaTriSo: 80, moTa: 'Lực dập và chấn tấm dày 80 tấn', updatedAt: NOW },
    { id: 'ld5', ma: 'LD05', ten: '110 Tấn', giaTriSo: 110, moTa: 'Máy dập trục khuỷu 110 tấn', updatedAt: NOW },
    { id: 'ld6', ma: 'LD06', ten: '160 Tấn', giaTriSo: 160, moTa: 'Máy dập khung C 160 tấn', updatedAt: NOW },
    { id: 'ld7', ma: 'LD07', ten: '200 Tấn', giaTriSo: 200, moTa: 'Máy dập thủy lực / liên hoàn 200 tấn', updatedAt: NOW },
    { id: 'ld8', ma: 'LD08', ten: '250 Tấn', giaTriSo: 250, moTa: 'Máy dập hạng nặng 250 tấn', updatedAt: NOW },
  ];

  const loaiPhoi = [
    { id: 'lp1', ma: 'LP01', ten: 'Phôi tấm cắt Laser', moTa: 'Phôi đã cắt biên dạng sơ bộ từ máy Laser', updatedAt: NOW },
    { id: 'lp2', ma: 'LP02', ten: 'Phôi băng cuộn', moTa: 'Cuộn thép cấp liệu tự động qua máy nắn', updatedAt: NOW },
    { id: 'lp3', ma: 'LP03', ten: 'Phôi dải xẻ', moTa: 'Tôn dải xẻ theo khổ rộng khuôn', updatedAt: NOW },
    { id: 'lp4', ma: 'LP04', ten: 'Phôi thanh định hình', moTa: 'Thép hộp, thép V, thép U cắt đoạn', updatedAt: NOW },
    { id: 'lp5', ma: 'LP05', ten: 'Phôi bán thành phẩm dập', moTa: 'Chi tiết đã qua bước cắt/đột trước đó', updatedAt: NOW },
  ];

  const donViTinh = [
    { id: 'dvt1', ma: 'DVT01', ten: 'Cái', kyHieu: 'Cái', moTa: 'Đơn vị đếm cho từng chi tiết rời', updatedAt: NOW },
    { id: 'dvt2', ma: 'DVT02', ten: 'Bộ', kyHieu: 'Bộ', moTa: 'Đơn vị cho cụm hoặc sản phẩm hoàn chỉnh', updatedAt: NOW },
    { id: 'dvt3', ma: 'DVT03', ten: 'Tấm', kyHieu: 'Tấm', moTa: 'Đơn vị phôi tấm nguyên liệu', updatedAt: NOW },
    { id: 'dvt4', ma: 'DVT04', ten: 'Thanh', kyHieu: 'Thanh', moTa: 'Đơn vị thép hộp hoặc thanh định hình', updatedAt: NOW },
    { id: 'dvt5', ma: 'DVT05', ten: 'Kilôgam', kyHieu: 'kg', moTa: 'Đơn vị khối lượng vật tư', updatedAt: NOW },
    { id: 'dvt6', ma: 'DVT06', ten: 'Mét', kyHieu: 'm', moTa: 'Đơn vị chiều dài', updatedAt: NOW },
  ];

  const viTriLuuKhuon = [
    { id: 'vt1', ma: 'VT01', ten: 'Kệ A1 - Tầng 1', khuVuc: 'Xưởng Dập 1', moTa: 'Khu vực khuôn cắt đột cỡ nhỏ', updatedAt: NOW },
    { id: 'vt2', ma: 'VT02', ten: 'Kệ A1 - Tầng 2', khuVuc: 'Xưởng Dập 1', moTa: 'Khu vực khuôn định hình', updatedAt: NOW },
    { id: 'vt3', ma: 'VT03', ten: 'Kệ A2 - Tầng 1', khuVuc: 'Xưởng Dập 1', moTa: 'Khu vực khuôn đột lỗ & gân', updatedAt: NOW },
    { id: 'vt4', ma: 'VT04', ten: 'Kệ B1 - Tầng 1', khuVuc: 'Xưởng Chấn CNC', moTa: 'Giá treo dao cối chấn CNC', updatedAt: NOW },
    { id: 'vt5', ma: 'VT05', ten: 'Kệ B2 - Tầng 2', khuVuc: 'Xưởng Dập 2', moTa: 'Khuôn dập liên hoàn tải trọng lớn', updatedAt: NOW },
    { id: 'vt6', ma: 'VT06', ten: 'Kho C1 - Đồ gá Hàn', khuVuc: 'Xưởng Hàn', moTa: 'Lưu trữ đồ gá kẹp hàn tổ hợp', updatedAt: NOW },
    { id: 'vt7', ma: 'VT07', ten: 'Khu Bảo Trì M1', khuVuc: 'Phòng Cơ Điện', moTa: 'Khuôn đang bảo dưỡng định kỳ', updatedAt: NOW },
  ];

  const congDoan = [
    { id: 'cd1', ma: 'CD001', ten: 'Laser', moTa: 'Cắt phôi tấm, cắt ống bằng máy Laser Fiber CNC', trangThai: 'active' as const, updatedAt: NOW },
    { id: 'cd2', ma: 'CD002', ten: 'Chấn đột', moTa: 'Đột lỗ, dập định hình, chấn gấp góc trên máy dập và máy chấn CNC', trangThai: 'active' as const, updatedAt: NOW },
    { id: 'cd3', ma: 'CD003', ten: 'Hàn', moTa: 'Hàn MIG/TIG, hàn điểm và hàn robot kết cấu khung cụm', trangThai: 'active' as const, updatedAt: NOW },
    { id: 'cd4', ma: 'CD004', ten: 'Gia công cơ khí', moTa: 'Phay, tiện, khoan, taro ren chính xác sau hàn hoặc dập', trangThai: 'active' as const, updatedAt: NOW },
    { id: 'cd5', ma: 'CD005', ten: 'Xử lý bề mặt', moTa: 'Tẩy dầu, phốt phát hóa, đánh bavia và phun bi làm sạch', trangThai: 'active' as const, updatedAt: NOW },
    { id: 'cd6', ma: 'CD006', ten: 'Sơn', moTa: 'Sơn tĩnh điện, sơn epoxy bảo vệ và thẩm mỹ công nghiệp', trangThai: 'active' as const, updatedAt: NOW },
    { id: 'cd7', ma: 'CD007', ten: 'Lắp ráp', moTa: 'Lắp ghép cơ khí, lắp phụ kiện, kiểm tra tổng thành', trangThai: 'active' as const, updatedAt: NOW },
    { id: 'cd8', ma: 'CD008', ten: 'Đóng gói', moTa: 'Dán tem nhãn, bọc màng bảo vệ và đóng kiện xuất xưởng', trangThai: 'active' as const, updatedAt: NOW },
  ];

  // 15 Machines
  const may: May[] = [
    { id: 'm1', maMay: 'M001', tenMay: 'Máy cắt Laser Fiber Bystronic 6kW', maTaiSan: 'TS-LAS-01', loaiMayId: 'lm1', congDoanId: 'cd1', lucDapId: 'ld1', hangSanXuat: 'Bystronic', nguonGoc: 'Thụy Sĩ', viTri: 'Line Laser 01', tinhTrang: 'Đang vận hành', updatedAt: NOW },
    { id: 'm2', maMay: 'M002', tenMay: 'Máy cắt Laser Fiber Trumpf TruLaser 3030', maTaiSan: 'TS-LAS-02', loaiMayId: 'lm1', congDoanId: 'cd1', lucDapId: 'ld1', hangSanXuat: 'TRUMPF', nguonGoc: 'Đức', viTri: 'Line Laser 02', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm3', maMay: 'M003', tenMay: 'Máy chấn CNC Amada HG-1003', maTaiSan: 'TS-CHA-01', loaiMayId: 'lm2', congDoanId: 'cd2', lucDapId: 'ld5', hangSanXuat: 'Amada', nguonGoc: 'Nhật Bản', viTri: 'Khu Chấn 01', tinhTrang: 'Đang vận hành', updatedAt: NOW },
    { id: 'm4', maMay: 'M004', tenMay: 'Máy chấn CNC Bystronic Xpert 150', maTaiSan: 'TS-CHA-02', loaiMayId: 'lm2', congDoanId: 'cd2', lucDapId: 'ld6', hangSanXuat: 'Bystronic', nguonGoc: 'Thụy Sĩ', viTri: 'Khu Chấn 02', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm5', maMay: 'M005', tenMay: 'Máy chấn CNC Yawei PBH-80', maTaiSan: 'TS-CHA-03', loaiMayId: 'lm2', congDoanId: 'cd2', lucDapId: 'ld4', hangSanXuat: 'Yawei', nguonGoc: 'Trung Quốc', viTri: 'Khu Chấn 03', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm6', maMay: 'M006', tenMay: 'Máy đột dập Komatsu OCP-110', maTaiSan: 'TS-DAP-01', loaiMayId: 'lm3', congDoanId: 'cd2', lucDapId: 'ld5', hangSanXuat: 'Komatsu', nguonGoc: 'Nhật Bản', viTri: 'Line Dập A1', tinhTrang: 'Đang vận hành', updatedAt: NOW },
    { id: 'm7', maMay: 'M007', tenMay: 'Máy đột dập Aida NC1-80', maTaiSan: 'TS-DAP-02', loaiMayId: 'lm3', congDoanId: 'cd2', lucDapId: 'ld4', hangSanXuat: 'AIDA', nguonGoc: 'Nhật Bản', viTri: 'Line Dập A2', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm8', maMay: 'M008', tenMay: 'Máy đột dập Chin Fong GTX-160', maTaiSan: 'TS-DAP-03', loaiMayId: 'lm3', congDoanId: 'cd2', lucDapId: 'ld6', hangSanXuat: 'Chin Fong', nguonGoc: 'Đài Loan', viTri: 'Line Dập B1', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm9', maMay: 'M009', tenMay: 'Máy dập thủy lực Amino 200T', maTaiSan: 'TS-DAP-04', loaiMayId: 'lm4', congDoanId: 'cd2', lucDapId: 'ld7', hangSanXuat: 'Amino', nguonGoc: 'Nhật Bản', viTri: 'Line Dập B2', tinhTrang: 'Bảo trì', updatedAt: NOW },
    { id: 'm10', maMay: 'M010', tenMay: 'Máy đột dập Seyi SN1-60', maTaiSan: 'TS-DAP-05', loaiMayId: 'lm3', congDoanId: 'cd2', lucDapId: 'ld3', hangSanXuat: 'SEYI', nguonGoc: 'Đài Loan', viTri: 'Line Dập A3', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm11', maMay: 'M011', tenMay: 'Robot hàn Fanuc ARC Mate 100iD', maTaiSan: 'TS-HAN-01', loaiMayId: 'lm5', congDoanId: 'cd3', lucDapId: 'ld1', hangSanXuat: 'FANUC', nguonGoc: 'Nhật Bản', viTri: 'Xưởng Hàn 01', tinhTrang: 'Đang vận hành', updatedAt: NOW },
    { id: 'm12', maMay: 'M012', tenMay: 'Robot hàn OTC Daihen FD-V8', maTaiSan: 'TS-HAN-02', loaiMayId: 'lm5', congDoanId: 'cd3', lucDapId: 'ld1', hangSanXuat: 'OTC Daihen', nguonGoc: 'Nhật Bản', viTri: 'Xưởng Hàn 02', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm13', maMay: 'M013', tenMay: 'Máy hàn điểm Dengensha 50kVA', maTaiSan: 'TS-HAN-03', loaiMayId: 'lm7', congDoanId: 'cd3', lucDapId: 'ld1', hangSanXuat: 'Dengensha', nguonGoc: 'Nhật Bản', viTri: 'Xưởng Hàn 03', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm14', maMay: 'M014', tenMay: 'Máy phay CNC Mazak VCN-530C', maTaiSan: 'TS-CK-01', loaiMayId: 'lm6', congDoanId: 'cd4', lucDapId: 'ld2', hangSanXuat: 'Mazak', nguonGoc: 'Nhật Bản', viTri: 'Khu Cơ Khí 01', tinhTrang: 'Sẵn sàng', updatedAt: NOW },
    { id: 'm15', maMay: 'M015', tenMay: 'Dây chuyền sơn tĩnh điện Wagner Line', maTaiSan: 'TS-SON-01', loaiMayId: 'lm8', congDoanId: 'cd6', lucDapId: 'ld1', hangSanXuat: 'Wagner', nguonGoc: 'Đức', viTri: 'Xưởng Sơn', tinhTrang: 'Đang vận hành', updatedAt: NOW },
  ];

  // 25 Molds
  const moldSpecs: Array<{
    id: string;
    maKhuon: string;
    tenKhuon: string;
    loaiKhuonId: string;
    loaiMayId: string;
    lucDapId: string;
    soLongKhuon: number;
    tinhTrang: Khuon['tinhTrang'];
    viTriId: string;
    setup: number;
    dap: number;
    curHits: number;
    maxHits: number;
  }> = [
    { id: 'k1', maKhuon: 'K001', tenKhuon: 'Khuôn cắt biên dạng tổng hợp', loaiKhuonId: 'lk1', loaiMayId: 'lm3', lucDapId: 'ld4', soLongKhuon: 2, tinhTrang: 'Đang sử dụng', viTriId: 'vt1', setup: 25, dap: 2.4, curHits: 42800, maxHits: 150000 },
    { id: 'k2', maKhuon: 'K002', tenKhuon: 'Khuôn dập định hình pát góc', loaiKhuonId: 'lk2', loaiMayId: 'lm3', lucDapId: 'ld5', soLongKhuon: 2, tinhTrang: 'Đang sử dụng', viTriId: 'vt2', setup: 30, dap: 3.1, curHits: 38900, maxHits: 120000 },
    { id: 'k3', maKhuon: 'K003', tenKhuon: 'Khuôn đột lỗ đa điểm M8-M10', loaiKhuonId: 'lk3', loaiMayId: 'lm3', lucDapId: 'ld3', soLongKhuon: 4, tinhTrang: 'Sẵn sàng', viTriId: 'vt3', setup: 20, dap: 1.8, curHits: 65200, maxHits: 200000 },
    { id: 'k4', maKhuon: 'K004', tenKhuon: 'Khuôn dập gân tăng cứng chữ V', loaiKhuonId: 'lk4', loaiMayId: 'lm4', lucDapId: 'ld6', soLongKhuon: 2, tinhTrang: 'Sẵn sàng', viTriId: 'vt3', setup: 35, dap: 3.8, curHits: 21400, maxHits: 100000 },
    { id: 'k5', maKhuon: 'K005', tenKhuon: 'Khuôn chấn lần 1 góc 90 độ', loaiKhuonId: 'lk5', loaiMayId: 'lm2', lucDapId: 'ld4', soLongKhuon: 1, tinhTrang: 'Đang sử dụng', viTriId: 'vt4', setup: 15, dap: 4.5, curHits: 51200, maxHits: 250000 },
    { id: 'k6', maKhuon: 'K006', tenKhuon: 'Khuôn chấn lần 2 mép gấp U', loaiKhuonId: 'lk5', loaiMayId: 'lm2', lucDapId: 'ld4', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt4', setup: 15, dap: 4.8, curHits: 49800, maxHits: 250000 },
    { id: 'k7', maKhuon: 'K007', tenKhuon: 'Khuôn đột lỗ bản mã 4 điểm', loaiKhuonId: 'lk3', loaiMayId: 'lm3', lucDapId: 'ld5', soLongKhuon: 2, tinhTrang: 'Sẵn sàng', viTriId: 'vt1', setup: 22, dap: 2.2, curHits: 19400, maxHits: 150000 },
    { id: 'k8', maKhuon: 'K008', tenKhuon: 'Khuôn cắt góc R10 bản mã', loaiKhuonId: 'lk1', loaiMayId: 'lm3', lucDapId: 'ld3', soLongKhuon: 2, tinhTrang: 'Sẵn sàng', viTriId: 'vt1', setup: 18, dap: 1.9, curHits: 27300, maxHits: 150000 },
    { id: 'k9', maKhuon: 'K009', tenKhuon: 'Khuôn chấn bậc Z 15mm', loaiKhuonId: 'lk5', loaiMayId: 'lm2', lucDapId: 'ld5', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt4', setup: 20, dap: 5.0, curHits: 14500, maxHits: 200000 },
    { id: 'k10', maKhuon: 'K010', tenKhuon: 'Khuôn liên hoàn kẹp giữ cáp', loaiKhuonId: 'lk6', loaiMayId: 'lm3', lucDapId: 'ld6', soLongKhuon: 4, tinhTrang: 'Đang sử dụng', viTriId: 'vt5', setup: 45, dap: 1.2, curHits: 112000, maxHits: 300000 },
    { id: 'k11', maKhuon: 'K011', tenKhuon: 'Khuôn đột khe tản nhiệt Louver', loaiKhuonId: 'lk3', loaiMayId: 'lm3', lucDapId: 'ld5', soLongKhuon: 6, tinhTrang: 'Sẵn sàng', viTriId: 'vt3', setup: 30, dap: 2.6, curHits: 34200, maxHits: 180000 },
    { id: 'k12', maKhuon: 'K012', tenKhuon: 'Khuôn dập nổi gờ cánh tủ', loaiKhuonId: 'lk2', loaiMayId: 'lm4', lucDapId: 'ld7', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt2', setup: 40, dap: 6.2, curHits: 12800, maxHits: 100000 },
    { id: 'k13', maKhuon: 'K013', tenKhuon: 'Khuôn chấn viền cửa chống bụi IP54', loaiKhuonId: 'lk5', loaiMayId: 'lm2', lucDapId: 'ld4', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt4', setup: 20, dap: 5.5, curHits: 29400, maxHits: 200000 },
    { id: 'k14', maKhuon: 'K014', tenKhuon: 'Khuôn đột lỗ khóa cam tủ điện', loaiKhuonId: 'lk3', loaiMayId: 'lm3', lucDapId: 'ld2', soLongKhuon: 2, tinhTrang: 'Sẵn sàng', viTriId: 'vt1', setup: 15, dap: 1.6, curHits: 44100, maxHits: 150000 },
    { id: 'k15', maKhuon: 'K015', tenKhuon: 'Khuôn dập vuốt chén bản lề', loaiKhuonId: 'lk2', loaiMayId: 'lm4', lucDapId: 'ld6', soLongKhuon: 2, tinhTrang: 'Bảo trì', viTriId: 'vt7', setup: 35, dap: 4.0, curHits: 98500, maxHits: 120000 },
    { id: 'k16', maKhuon: 'K016', tenKhuon: 'Khuôn cắt đầu thanh đỡ L600', loaiKhuonId: 'lk1', loaiMayId: 'lm3', lucDapId: 'ld3', soLongKhuon: 2, tinhTrang: 'Sẵn sàng', viTriId: 'vt1', setup: 18, dap: 2.0, curHits: 15600, maxHits: 150000 },
    { id: 'k17', maKhuon: 'K017', tenKhuon: 'Khuôn dập gân tăng cứng đáy tủ', loaiKhuonId: 'lk4', loaiMayId: 'lm4', lucDapId: 'ld7', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt5', setup: 35, dap: 5.4, curHits: 18200, maxHits: 120000 },
    { id: 'k18', maKhuon: 'K018', tenKhuon: 'Đồ gá hàn khung trái chuẩn 01', loaiKhuonId: 'lk7', loaiMayId: 'lm5', lucDapId: 'ld1', soLongKhuon: 1, tinhTrang: 'Đang sử dụng', viTriId: 'vt6', setup: 25, dap: 45.0, curHits: 6400, maxHits: 50000 },
    { id: 'k19', maKhuon: 'K019', tenKhuon: 'Đồ gá hàn khung phải chuẩn 02', loaiKhuonId: 'lk7', loaiMayId: 'lm5', lucDapId: 'ld1', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt6', setup: 25, dap: 45.0, curHits: 6200, maxHits: 50000 },
    { id: 'k20', maKhuon: 'K020', tenKhuon: 'Đồ gá hàn thanh đỡ tổ hợp', loaiKhuonId: 'lk7', loaiMayId: 'lm5', lucDapId: 'ld1', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt6', setup: 20, dap: 35.0, curHits: 4100, maxHits: 50000 },
    { id: 'k21', maKhuon: 'K021', tenKhuon: 'Khuôn đột lỗ oval thanh DIN rail', loaiKhuonId: 'lk3', loaiMayId: 'lm3', lucDapId: 'ld3', soLongKhuon: 4, tinhTrang: 'Sẵn sàng', viTriId: 'vt3', setup: 20, dap: 1.5, curHits: 52300, maxHits: 200000 },
    { id: 'k22', maKhuon: 'K022', tenKhuon: 'Khuôn chấn máng cáp chữ C', loaiKhuonId: 'lk5', loaiMayId: 'lm2', lucDapId: 'ld5', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt4', setup: 20, dap: 4.2, curHits: 23700, maxHits: 200000 },
    // 3 unlinked molds for Dashboard alerts
    { id: 'k23', maKhuon: 'K023', tenKhuon: 'Khuôn đột lỗ chờ cảm biến nhiệt', loaiKhuonId: 'lk3', loaiMayId: 'lm3', lucDapId: 'ld2', soLongKhuon: 2, tinhTrang: 'Chờ kiểm tra', viTriId: 'vt1', setup: 15, dap: 1.9, curHits: 0, maxHits: 150000 },
    { id: 'k24', maKhuon: 'K024', tenKhuon: 'Khuôn dập định hình tai treo AGV', loaiKhuonId: 'lk2', loaiMayId: 'lm4', lucDapId: 'ld6', soLongKhuon: 1, tinhTrang: 'Chờ kiểm tra', viTriId: 'vt2', setup: 30, dap: 3.5, curHits: 0, maxHits: 100000 },
    { id: 'k25', maKhuon: 'K025', tenKhuon: 'Khuôn chấn vát 45 độ nắp bảo vệ', loaiKhuonId: 'lk5', loaiMayId: 'lm2', lucDapId: 'ld4', soLongKhuon: 1, tinhTrang: 'Sẵn sàng', viTriId: 'vt4', setup: 18, dap: 4.0, curHits: 1200, maxHits: 200000 },
  ];

  const khuon: Khuon[] = moldSpecs.map((m, idx) => ({
    id: m.id,
    maKhuon: m.maKhuon,
    tenKhuon: m.tenKhuon,
    loaiKhuonId: m.loaiKhuonId,
    loaiMayId: m.loaiMayId,
    hinhAnh: IMG_ASSETS.mold,
    thoiGianSetup: m.setup,
    thoiGianDap: m.dap,
    soLanDapHienTai: m.curHits,
    soLanDapToiDa: m.maxHits,
    tinhTrang: m.tinhTrang,
    viTriLuuKhuonId: m.viTriId,
    maFolderHoSo: `HS-${m.maKhuon}-2026`,
    nguonGoc: idx % 3 === 0 ? 'Gia công nội bộ' : 'Chế tạo đối tác CNC Việt',
    ngayDuaVaoSuDung: `2025-0${(idx % 9) + 1}-${10 + (idx % 18)}`,
    chieuDai: 420 + (idx % 5) * 80,
    chieuRong: 280 + (idx % 4) * 50,
    chieuCao: 210 + (idx % 3) * 40,
    lucDapId: m.lucDapId,
    soLongKhuon: m.soLongKhuon,
    vatLieuLongKhuonId: idx % 2 === 0 ? 'vll1' : 'vll2',
    loaiPhoiId: idx % 3 === 0 ? 'lp1' : 'lp3',
    updatedAt: NOW,
  }));

  // 50 Parts (CT001..CT047 + CT100, CT200, CT300)
  const namedParts: Array<{
    id: string;
    ma: string;
    ten: string;
    cd: string;
    vl: string;
    l: number;
    w: number;
    t: number;
    mass: number;
  }> = [
    { id: 'ct1', ma: 'CT001', ten: 'Pát liên kết trái', cd: 'cd2', vl: 'vl1', l: 145, w: 65, t: 3.0, mass: 0.22 },
    { id: 'ct2', ma: 'CT002', ten: 'Pát liên kết phải', cd: 'cd2', vl: 'vl1', l: 145, w: 65, t: 3.0, mass: 0.22 },
    { id: 'ct3', ma: 'CT003', ten: 'Thanh đỡ chịu lực', cd: 'cd1', vl: 'vl1', l: 480, w: 50, t: 4.0, mass: 0.75 },
    { id: 'ct4', ma: 'CT004', ten: 'Tấm liên kết mặt bích', cd: 'cd1', vl: 'vl2', l: 240, w: 180, t: 2.5, mass: 0.85 },
    { id: 'ct5', ma: 'CT005', ten: 'Bản mã cố định chân đế', cd: 'cd2', vl: 'vl7', l: 160, w: 160, t: 6.0, mass: 1.21 },
    { id: 'ct100', ma: 'CT100', ten: 'Thanh đỡ tổ hợp', cd: 'cd3', vl: 'vl1', l: 620, w: 140, t: 4.0, mass: 2.45 },
    { id: 'ct200', ma: 'CT200', ten: 'Khung trái hàn tổ hợp', cd: 'cd3', vl: 'vl1', l: 510, w: 120, t: 3.0, mass: 1.32 },
    { id: 'ct300', ma: 'CT300', ten: 'Khung phải hàn tổ hợp', cd: 'cd3', vl: 'vl1', l: 510, w: 120, t: 3.0, mass: 1.32 },
    { id: 'ct6', ma: 'CT006', ten: 'Thanh giằng đứng trái', cd: 'cd1', vl: 'vl2', l: 1180, w: 60, t: 2.0, mass: 1.12 },
    { id: 'ct7', ma: 'CT007', ten: 'Thanh giằng đứng phải', cd: 'cd1', vl: 'vl2', l: 1180, w: 60, t: 2.0, mass: 1.12 },
    { id: 'ct8', ma: 'CT008', ten: 'Cánh cửa tủ điện chính', cd: 'cd2', vl: 'vl6', l: 1150, w: 760, t: 1.5, mass: 10.3 },
    { id: 'ct9', ma: 'CT009', ten: 'Tấm hông trái tủ điện', cd: 'cd2', vl: 'vl6', l: 1180, w: 420, t: 1.5, mass: 5.85 },
    { id: 'ct10', ma: 'CT010', ten: 'Tấm hông phải tủ điện', cd: 'cd2', vl: 'vl6', l: 1180, w: 420, t: 1.5, mass: 5.85 },
    { id: 'ct11', ma: 'CT011', ten: 'Tấm lưng tủ điện 1200', cd: 'cd1', vl: 'vl2', l: 1180, w: 780, t: 1.5, mass: 10.8 },
    { id: 'ct12', ma: 'CT012', ten: 'Tấm nóc tủ chống nước', cd: 'cd2', vl: 'vl6', l: 820, w: 460, t: 2.0, mass: 5.92 },
    { id: 'ct13', ma: 'CT013', ten: 'Tấm đáy tủ có khe cáp', cd: 'cd2', vl: 'vl2', l: 800, w: 440, t: 2.0, mass: 5.45 },
    { id: 'ct14', ma: 'CT014', ten: 'Thanh gắn thiết bị DIN Rail', cd: 'cd2', vl: 'vl2', l: 720, w: 35, t: 1.5, mass: 0.31 },
    { id: 'ct15', ma: 'CT015', ten: 'Tấm lắp thiết bị điện (Mounting Plate)', cd: 'cd1', vl: 'vl2', l: 1080, w: 690, t: 2.0, mass: 11.7 },
    { id: 'ct16', ma: 'CT016', ten: 'Bản lề âm cánh tủ', cd: 'cd4', vl: 'vl3', l: 55, w: 28, t: 3.0, mass: 0.08 },
    { id: 'ct17', ma: 'CT017', ten: 'Kẹp giữ cáp nguồn M20', cd: 'cd2', vl: 'vl3', l: 48, w: 22, t: 1.2, mass: 0.03 },
    { id: 'ct18', ma: 'CT018', ten: 'Máng đi dây chữ C 40x20', cd: 'cd2', vl: 'vl2', l: 980, w: 80, t: 1.2, mass: 0.74 },
    { id: 'ct19', ma: 'CT019', ten: 'Khung chân đế tủ Plinth 100', cd: 'cd3', vl: 'vl1', l: 800, w: 440, t: 2.5, mass: 4.65 },
    { id: 'ct20', ma: 'CT020', ten: 'Thanh ngang đầu khung trước', cd: 'cd1', vl: 'vl1', l: 760, w: 55, t: 2.5, mass: 0.82 },
    { id: 'ct21', ma: 'CT021', ten: 'Thanh ngang đầu khung sau', cd: 'cd1', vl: 'vl1', l: 760, w: 55, t: 2.5, mass: 0.82 },
    { id: 'ct22', ma: 'CT022', ten: 'Tấm che khe quạt tản nhiệt', cd: 'cd2', vl: 'vl6', l: 220, w: 220, t: 1.2, mass: 0.45 },
    { id: 'ct23', ma: 'CT023', ten: 'Nắp che thanh cái đồng', cd: 'cd2', vl: 'vl5', l: 640, w: 120, t: 1.5, mass: 0.31 },
    { id: 'ct24', ma: 'CT024', ten: 'Giá đỡ biến tần 30kW', cd: 'cd3', vl: 'vl1', l: 420, w: 280, t: 3.0, mass: 2.75 },
    { id: 'ct25', ma: 'CT025', ten: 'Bích nối trục mô tơ băng tải', cd: 'cd4', vl: 'vl7', l: 180, w: 180, t: 10.0, mass: 2.54 },
    { id: 'ct26', ma: 'CT026', ten: 'Trục con lăn dẫn hướng Ø32', cd: 'cd4', vl: 'vl1', l: 520, w: 32, t: 32.0, mass: 3.28 },
    { id: 'ct27', ma: 'CT027', ten: 'Thanh dẫn hướng băng tải L1500', cd: 'cd2', vl: 'vl3', l: 1500, w: 85, t: 2.0, mass: 2.02 },
    { id: 'ct28', ma: 'CT028', ten: 'Chân tăng chỉnh chiều cao băng tải', cd: 'cd3', vl: 'vl1', l: 720, w: 110, t: 4.0, mass: 3.45 },
    { id: 'ct29', ma: 'CT029', ten: 'Vách ngăn khoang động cơ máy nén', cd: 'cd1', vl: 'vl2', l: 890, w: 640, t: 2.0, mass: 8.94 },
    { id: 'ct30', ma: 'CT030', ten: 'Cửa thăm bảo dưỡng có lá chớp', cd: 'cd2', vl: 'vl6', l: 780, w: 540, t: 1.5, mass: 4.96 },
    { id: 'ct31', ma: 'CT031', ten: 'Khung bệ máy nén khí 30kW', cd: 'cd3', vl: 'vl7', l: 1350, w: 850, t: 5.0, mass: 34.5 },
    { id: 'ct32', ma: 'CT032', ten: 'Ống góp khí thải làm mát', cd: 'cd3', vl: 'vl3', l: 420, w: 110, t: 2.0, mass: 1.45 },
    { id: 'ct33', ma: 'CT033', ten: 'Tấm mái che mưa trạm biến áp', cd: 'cd2', vl: 'vl3', l: 1420, w: 920, t: 2.0, mass: 20.7 },
    { id: 'ct34', ma: 'CT034', ten: 'Khung cửa đôi trạm ngoài trời', cd: 'cd3', vl: 'vl1', l: 1600, w: 1200, t: 2.5, mass: 14.2 },
    { id: 'ct35', ma: 'CT035', ten: 'Tai cẩu nâng hạ M16', cd: 'cd4', vl: 'vl7', l: 110, w: 75, t: 12.0, mass: 0.78 },
    { id: 'ct36', ma: 'CT036', ten: 'Cột đứng giá kệ AGV H2000', cd: 'cd2', vl: 'vl7', l: 2000, w: 90, t: 2.5, mass: 8.85 },
    { id: 'ct37', ma: 'CT037', ten: 'Thanh dầm ngang kệ hàng L1200', cd: 'cd2', vl: 'vl1', l: 1200, w: 80, t: 2.0, mass: 3.76 },
    { id: 'ct38', ma: 'CT038', ten: 'Mâm sàn thép gân chống trượt', cd: 'cd2', vl: 'vl2', l: 1180, w: 580, t: 1.8, mass: 9.65 },
    { id: 'ct39', ma: 'CT039', ten: 'Thanh giằng chéo kệ AGV', cd: 'cd1', vl: 'vl2', l: 940, w: 35, t: 1.5, mass: 0.41 },
    { id: 'ct40', ma: 'CT040', ten: 'Pát khóa an toàn đầu dầm', cd: 'cd2', vl: 'vl1', l: 85, w: 42, t: 3.0, mass: 0.09 },
    { id: 'ct41', ma: 'CT041', ten: 'Bộ khung cửa sau tẩy dầu phốt phát', cd: 'cd5', vl: 'vl6', l: 1150, w: 760, t: 1.5, mass: 10.1 },
    { id: 'ct42', ma: 'CT042', ten: 'Vỏ tủ điện hoàn thiện sơn RAL7035', cd: 'cd6', vl: 'vl6', l: 1200, w: 800, t: 1.5, mass: 18.4 },
    { id: 'ct43', ma: 'CT043', ten: 'Cánh cửa lắp gioăng & khóa hoàn chỉnh', cd: 'cd7', vl: 'vl6', l: 1150, w: 760, t: 1.5, mass: 11.2 },
    // 4 parts intentionally without machining steps yet
    { id: 'ct44', ma: 'CT044', ten: 'Tem nhôm thông số kỹ thuật máy', cd: 'cd8', vl: 'vl5', l: 120, w: 60, t: 0.8, mass: 0.02 },
    { id: 'ct45', ma: 'CT045', ten: 'Tấm chắn bảo vệ cảm biến quang', cd: 'cd1', vl: 'vl3', l: 95, w: 65, t: 1.5, mass: 0.07 },
    { id: 'ct46', ma: 'CT046', ten: 'Giá treo bộ điều khiển cầm tay', cd: 'cd2', vl: 'vl4', l: 180, w: 90, t: 1.5, mass: 0.19 },
    { id: 'ct47', ma: 'CT047', ten: 'Bộ nẹp giữ kính quan sát tủ', cd: 'cd5', vl: 'vl3', l: 320, w: 25, t: 1.2, mass: 0.08 },
  ];

  const chiTiet: ChiTiet[] = namedParts.map((p, idx) => ({
    id: p.id,
    maChiTiet: p.ma,
    tenChiTiet: p.ten,
    lanSuaDoi: idx % 4 === 0 ? '02' : '01',
    lanBanHanh: '01',
    vatLieuId: p.vl,
    chieuDai: p.l,
    chieuRong: p.w,
    chieuDay: p.t,
    duongKinhNgoai: p.id === 'ct26' ? 32 : 0,
    duongKinhTrong: p.id === 'ct26' ? 16 : 0,
    quyCachTietDien: p.id === 'ct26' ? 'Tròn đặc Ø32' : `Tấm ${p.t}mm`,
    khoiLuong: p.mass,
    hinhAnh: IMG_ASSETS.part,
    congDoanId: p.cd,
    duongDanHoSo: `\\\\server-qtsx\\ban-ve\\${p.ma}_rev01.pdf`,
    updatedAt: NOW,
  }));

  // Mold-Part applicability links (KhuonChiTiet)
  const khuonChiTietLinks: Array<[string, string]> = [
    // CT001 uses K001..K006
    ['k1', 'ct1'], ['k2', 'ct1'], ['k3', 'ct1'], ['k4', 'ct1'], ['k5', 'ct1'], ['k6', 'ct1'],
    // CT002 uses K001, K002, K003, K005, K006
    ['k1', 'ct2'], ['k2', 'ct2'], ['k3', 'ct2'], ['k5', 'ct2'], ['k6', 'ct2'],
    // CT003 uses K016, K003
    ['k16', 'ct3'], ['k3', 'ct3'],
    // CT004 uses K001, K003, K008
    ['k1', 'ct4'], ['k3', 'ct4'], ['k8', 'ct4'],
    // CT005 uses K001, K007, K008, K009
    ['k1', 'ct5'], ['k7', 'ct5'], ['k8', 'ct5'], ['k9', 'ct5'],
    // CT100, CT200, CT300 welding jigs
    ['k20', 'ct100'], ['k18', 'ct200'], ['k19', 'ct300'],
    // Other parts linked to molds
    ['k16', 'ct6'], ['k16', 'ct7'],
    ['k12', 'ct8'], ['k13', 'ct8'], ['k14', 'ct8'],
    ['k5', 'ct9'], ['k6', 'ct9'], ['k5', 'ct10'], ['k6', 'ct10'],
    ['k3', 'ct11'], ['k12', 'ct12'], ['k13', 'ct12'],
    ['k17', 'ct13'], ['k11', 'ct13'],
    ['k21', 'ct14'], ['k1', 'ct15'], ['k3', 'ct15'],
    ['k15', 'ct16'], ['k10', 'ct17'],
    ['k22', 'ct18'], ['k5', 'ct19'], ['k9', 'ct19'],
    ['k5', 'ct20'], ['k5', 'ct21'],
    ['k11', 'ct22'], ['k5', 'ct23'],
    ['k20', 'ct24'], ['k7', 'ct25'],
    ['k5', 'ct27'], ['k6', 'ct27'],
    ['k18', 'ct28'], ['k11', 'ct29'],
    ['k11', 'ct30'], ['k13', 'ct30'], ['k14', 'ct30'],
    ['k20', 'ct31'], ['k19', 'ct32'],
    ['k5', 'ct33'], ['k13', 'ct33'],
    ['k18', 'ct34'], ['k7', 'ct35'],
    ['k21', 'ct36'], ['k5', 'ct37'], ['k6', 'ct37'],
    ['k4', 'ct38'], ['k17', 'ct38'],
    ['k3', 'ct39'], ['k1', 'ct40'], ['k2', 'ct40'], ['k5', 'ct40'],
  ];

  const khuonChiTiet: KhuonChiTiet[] = khuonChiTietLinks.map(([khuonId, chiTietId], idx) => ({
    id: `kc_${idx + 1}`,
    khuonId,
    chiTietId,
  }));

  // Machining Steps (BuocGiaCong)
  const buocGiaCong: BuocGiaCong[] = [
    // CT001: 7 steps matching exact prompt example
    { id: 'b_ct1_1', chiTietId: 'ct1', thuTu: 1, tenBuoc: 'Cắt biên dạng', khuonId: 'k1' },
    { id: 'b_ct1_2', chiTietId: 'ct1', thuTu: 2, tenBuoc: 'Dập định hình', khuonId: 'k2' },
    { id: 'b_ct1_3', chiTietId: 'ct1', thuTu: 3, tenBuoc: 'Đột lỗ', khuonId: 'k3' },
    { id: 'b_ct1_4', chiTietId: 'ct1', thuTu: 4, tenBuoc: 'Dập gân', khuonId: 'k4' },
    { id: 'b_ct1_5', chiTietId: 'ct1', thuTu: 5, tenBuoc: 'Chấn lần 1', khuonId: 'k5' },
    { id: 'b_ct1_6', chiTietId: 'ct1', thuTu: 6, tenBuoc: 'Chấn lần 2', khuonId: 'k6' },
    { id: 'b_ct1_7', chiTietId: 'ct1', thuTu: 7, tenBuoc: 'Kiểm tra', khuonId: null },

    // CT002: 5 steps
    { id: 'b_ct2_1', chiTietId: 'ct2', thuTu: 1, tenBuoc: 'Cắt biên dạng', khuonId: 'k1' },
    { id: 'b_ct2_2', chiTietId: 'ct2', thuTu: 2, tenBuoc: 'Dập định hình', khuonId: 'k2' },
    { id: 'b_ct2_3', chiTietId: 'ct2', thuTu: 3, tenBuoc: 'Đột lỗ', khuonId: 'k3' },
    { id: 'b_ct2_4', chiTietId: 'ct2', thuTu: 4, tenBuoc: 'Chấn định hình', khuonId: 'k5' },
    { id: 'b_ct2_5', chiTietId: 'ct2', thuTu: 5, tenBuoc: 'Kiểm tra kích thước', khuonId: null },

    // CT003: 2 steps (Laser)
    { id: 'b_ct3_1', chiTietId: 'ct3', thuTu: 1, tenBuoc: 'Cắt Laser biên dạng & lỗ', khuonId: null },
    { id: 'b_ct3_2', chiTietId: 'ct3', thuTu: 2, tenBuoc: 'Đột tinh lỗ định vị', khuonId: 'k3' },

    // CT004: 3 steps
    { id: 'b_ct4_1', chiTietId: 'ct4', thuTu: 1, tenBuoc: 'Cắt Laser phôi tấm', khuonId: null },
    { id: 'b_ct4_2', chiTietId: 'ct4', thuTu: 2, tenBuoc: 'Cắt bo góc R10', khuonId: 'k8' },
    { id: 'b_ct4_3', chiTietId: 'ct4', thuTu: 3, tenBuoc: 'Đột 4 lỗ liên kết', khuonId: 'k3' },

    // CT005: 4 steps
    { id: 'b_ct5_1', chiTietId: 'ct5', thuTu: 1, tenBuoc: 'Cắt biên dạng phôi', khuonId: 'k1' },
    { id: 'b_ct5_2', chiTietId: 'ct5', thuTu: 2, tenBuoc: 'Đột lỗ bản mã 4 điểm', khuonId: 'k7' },
    { id: 'b_ct5_3', chiTietId: 'ct5', thuTu: 3, tenBuoc: 'Chấn bậc Z 15mm', khuonId: 'k9' },
    { id: 'b_ct5_4', chiTietId: 'ct5', thuTu: 4, tenBuoc: 'Kiểm tra phẳng', khuonId: null },

    // CT100: 3 steps (Hàn)
    { id: 'b_ct100_1', chiTietId: 'ct100', thuTu: 1, tenBuoc: 'Gá lắp khung trái & phải lên đồ gá', khuonId: 'k20' },
    { id: 'b_ct100_2', chiTietId: 'ct100', thuTu: 2, tenBuoc: 'Hàn MIG đường liên kết chịu lực', khuonId: 'k20' },
    { id: 'b_ct100_3', chiTietId: 'ct100', thuTu: 3, tenBuoc: 'Làm sạch xỉ hàn & kiểm tra độ vuông', khuonId: null },

    // CT200: 2 steps
    { id: 'b_ct200_1', chiTietId: 'ct200', thuTu: 1, tenBuoc: 'Định vị pát trái & thanh đỡ trên đồ gá', khuonId: 'k18' },
    { id: 'b_ct200_2', chiTietId: 'ct200', thuTu: 2, tenBuoc: 'Hàn đính & hàn kín mối ghép', khuonId: 'k18' },

    // CT300: 2 steps
    { id: 'b_ct300_1', chiTietId: 'ct300', thuTu: 1, tenBuoc: 'Định vị pát phải & thanh đỡ trên đồ gá', khuonId: 'k19' },
    { id: 'b_ct300_2', chiTietId: 'ct300', thuTu: 2, tenBuoc: 'Hàn đính & hàn kín mối ghép', khuonId: 'k19' },
  ];

  // Auto-generate realistic steps for CT006..CT043 (leaving CT044..CT047 empty)
  for (let i = 6; i <= 43; i++) {
    const ctId = `ct${i}`;
    const part = chiTiet.find((c) => c.id === ctId);
    if (!part) continue;
    const firstMold = khuonChiTiet.find((kc) => kc.chiTietId === ctId)?.khuonId || null;
    const secondMold = khuonChiTiet.filter((kc) => kc.chiTietId === ctId)[1]?.khuonId || null;

    if (part.congDoanId === 'cd1') {
      buocGiaCong.push(
        { id: `b_${ctId}_1`, chiTietId: ctId, thuTu: 1, tenBuoc: 'Cắt Laser biên dạng', khuonId: null },
        { id: `b_${ctId}_2`, chiTietId: ctId, thuTu: 2, tenBuoc: 'Kiểm tra bavia & kích thước', khuonId: firstMold }
      );
    } else if (part.congDoanId === 'cd2') {
      buocGiaCong.push(
        { id: `b_${ctId}_1`, chiTietId: ctId, thuTu: 1, tenBuoc: 'Đột lỗ & cắt góc', khuonId: firstMold },
        { id: `b_${ctId}_2`, chiTietId: ctId, thuTu: 2, tenBuoc: 'Chấn định hình', khuonId: secondMold || firstMold },
        { id: `b_${ctId}_3`, chiTietId: ctId, thuTu: 3, tenBuoc: 'Kiểm tra dung sai góc', khuonId: null }
      );
    } else if (part.congDoanId === 'cd3') {
      buocGiaCong.push(
        { id: `b_${ctId}_1`, chiTietId: ctId, thuTu: 1, tenBuoc: 'Gá phôi lên đồ gá hàn', khuonId: firstMold },
        { id: `b_${ctId}_2`, chiTietId: ctId, thuTu: 2, tenBuoc: 'Hàn tổ hợp hoàn thiện', khuonId: firstMold }
      );
    } else {
      buocGiaCong.push(
        { id: `b_${ctId}_1`, chiTietId: ctId, thuTu: 1, tenBuoc: 'Gia công / xử lý chính', khuonId: firstMold },
        { id: `b_${ctId}_2`, chiTietId: ctId, thuTu: 2, tenBuoc: 'Kiểm tra chất lượng công đoạn', khuonId: null }
      );
    }
  }

  // Multi-level Parent-Child Part Relationships (ChiTietChaCon)
  // CT100 -> CT200 x1, CT300 x1
  // CT200 -> CT001 x2, CT003 x1
  // CT300 -> CT002 x2, CT003 x1 (CT003 appears in both CT200 and CT300!)
  const chiTietChaCon: ChiTietChaCon[] = [
    { id: 'cc1', chiTietChaId: 'ct100', chiTietConId: 'ct200', soLuong: 1 },
    { id: 'cc2', chiTietChaId: 'ct100', chiTietConId: 'ct300', soLuong: 1 },
    { id: 'cc3', chiTietChaId: 'ct200', chiTietConId: 'ct1', soLuong: 2 },
    { id: 'cc4', chiTietChaId: 'ct200', chiTietConId: 'ct3', soLuong: 1 },
    { id: 'cc5', chiTietChaId: 'ct300', chiTietConId: 'ct2', soLuong: 2 },
    { id: 'cc6', chiTietChaId: 'ct300', chiTietConId: 'ct3', soLuong: 1 },
    // Additional realistic parent-child parts
    { id: 'cc7', chiTietChaId: 'ct43', chiTietConId: 'ct8', soLuong: 1 },
    { id: 'cc8', chiTietChaId: 'ct43', chiTietConId: 'ct16', soLuong: 3 },
    { id: 'cc9', chiTietChaId: 'ct42', chiTietConId: 'ct41', soLuong: 1 },
    { id: 'cc10', chiTietChaId: 'ct41', chiTietConId: 'ct11', soLuong: 1 },
    { id: 'cc11', chiTietChaId: 'ct24', chiTietConId: 'ct4', soLuong: 2 },
    { id: 'cc12', chiTietChaId: 'ct24', chiTietConId: 'ct5', soLuong: 2 },
    { id: 'cc13', chiTietChaId: 'ct31', chiTietConId: 'ct5', soLuong: 4 },
    { id: 'cc14', chiTietChaId: 'ct34', chiTietConId: 'ct16', soLuong: 4 },
  ];

  // 10 Sub-Assemblies (Cụm)
  const cum: Cum[] = [
    { id: 'cum1', maCum: 'CUM001', tenCum: 'Cụm khung máy chính', lanSuaDoi: '02', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 1200, chieuRong: 800, chieuCao: 450, khoiLuong: 24.5, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM001.pdf', moTa: 'Cụm khung kết cấu chính tích hợp khung trái, khung phải và thanh đỡ tổ hợp', updatedAt: NOW },
    { id: 'cum2', maCum: 'CUM002', tenCum: 'Cụm khung trái hoàn chỉnh', lanSuaDoi: '01', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 1180, chieuRong: 420, chieuCao: 120, khoiLuong: 6.4, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM002.pdf', moTa: 'Cụm vách khung bên trái của hệ thống tủ & máy', updatedAt: NOW },
    { id: 'cum3', maCum: 'CUM003', tenCum: 'Cụm khung phải hoàn chỉnh', lanSuaDoi: '01', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 1180, chieuRong: 420, chieuCao: 120, khoiLuong: 6.4, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM003.pdf', moTa: 'Cụm vách khung bên phải của hệ thống tủ & máy', updatedAt: NOW },
    { id: 'cum4', maCum: 'CUM004', tenCum: 'Cụm vỏ bao che tủ điện', lanSuaDoi: '03', lanBanHanh: '02', hinhAnh: IMG_ASSETS.assembly, chieuDai: 1200, chieuRong: 800, chieuCao: 450, khoiLuong: 38.2, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM004.pdf', moTa: 'Bao gồm cánh cửa, tấm hông, tấm lưng, nóc và đáy tủ', updatedAt: NOW },
    { id: 'cum5', maCum: 'CUM005', tenCum: 'Cụm giá lắp thiết bị điện', lanSuaDoi: '01', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 1080, chieuRong: 690, chieuCao: 80, khoiLuong: 14.8, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM005.pdf', moTa: 'Tấm mounting plate, thanh DIN rail, máng đi dây và kẹp cáp', updatedAt: NOW },
    { id: 'cum6', maCum: 'CUM006', tenCum: 'Cụm băng tải con lăn dẫn hướng', lanSuaDoi: '01', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 1500, chieuRong: 600, chieuCao: 750, khoiLuong: 42.0, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM006.pdf', moTa: 'Cụm con lăn, thanh dẫn hướng và chân tăng chỉnh', updatedAt: NOW },
    { id: 'cum7', maCum: 'CUM007', tenCum: 'Cụm khung vỏ máy nén khí 30kW', lanSuaDoi: '02', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 1350, chieuRong: 850, chieuCao: 1100, khoiLuong: 68.5, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM007.pdf', moTa: 'Khung bệ, vách ngăn động cơ, cửa bảo dưỡng và ống góp khí', updatedAt: NOW },
    { id: 'cum8', maCum: 'CUM008', tenCum: 'Cụm khung kệ AGV tiêu chuẩn', lanSuaDoi: '01', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 2000, chieuRong: 1200, chieuCao: 600, khoiLuong: 76.0, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM008.pdf', moTa: 'Cụm cột đứng, thanh dầm ngang, mâm sàn và thanh giằng chéo', updatedAt: NOW },
    // 2 empty assemblies for Dashboard alert
    { id: 'cum9', maCum: 'CUM009', tenCum: 'Cụm che chắn an toàn laser dự phòng', lanSuaDoi: '01', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 900, chieuRong: 500, chieuCao: 400, khoiLuong: 0, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM009.pdf', moTa: 'Cụm mới khởi tạo, chưa khai báo chi tiết thành phần', updatedAt: NOW },
    { id: 'cum10', maCum: 'CUM010', tenCum: 'Cụm tủ điều khiển phụ trợ', lanSuaDoi: '01', lanBanHanh: '01', hinhAnh: IMG_ASSETS.assembly, chieuDai: 600, chieuRong: 400, chieuCao: 250, khoiLuong: 0, duongDanHoSo: '\\\\server-qtsx\\cum\\CUM010.pdf', moTa: 'Cụm mới khởi tạo, chờ bóc tách BOM', updatedAt: NOW },
  ];

  // Sub-Assembly Parent-Child links
  const cumChaCon: CumChaCon[] = [
    { id: 'ccc1', cumChaId: 'cum1', cumConId: 'cum2', soLuong: 1 },
    { id: 'ccc2', cumChaId: 'cum1', cumConId: 'cum3', soLuong: 1 },
    { id: 'ccc3', cumChaId: 'cum6', cumConId: 'cum2', soLuong: 1 },
  ];

  // Sub-Assembly Part links
  const cumChiTiet: CumChiTiet[] = [
    // CUM001 has CT100 x2, CT19 x1
    { id: 'cct1', cumId: 'cum1', chiTietId: 'ct100', soLuong: 2 },
    { id: 'cct2', cumId: 'cum1', chiTietId: 'ct19', soLuong: 1 },
    // CUM002 has CT001 x2, CT003 x1, CT006 x2, CT20 x1
    { id: 'cct3', cumId: 'cum2', chiTietId: 'ct1', soLuong: 2 },
    { id: 'cct4', cumId: 'cum2', chiTietId: 'ct3', soLuong: 1 },
    { id: 'cct5', cumId: 'cum2', chiTietId: 'ct6', soLuong: 2 },
    { id: 'cct6', cumId: 'cum2', chiTietId: 'ct20', soLuong: 1 },
    // CUM003 has CT002 x2, CT003 x1, CT007 x2, CT21 x1
    { id: 'cct7', cumId: 'cum3', chiTietId: 'ct2', soLuong: 2 },
    { id: 'cct8', cumId: 'cum3', chiTietId: 'ct3', soLuong: 1 },
    { id: 'cct9', cumId: 'cum3', chiTietId: 'ct7', soLuong: 2 },
    { id: 'cct10', cumId: 'cum3', chiTietId: 'ct21', soLuong: 1 },
    // CUM004
    { id: 'cct11', cumId: 'cum4', chiTietId: 'ct43', soLuong: 1 },
    { id: 'cct12', cumId: 'cum4', chiTietId: 'ct9', soLuong: 1 },
    { id: 'cct13', cumId: 'cum4', chiTietId: 'ct10', soLuong: 1 },
    { id: 'cct14', cumId: 'cum4', chiTietId: 'ct11', soLuong: 1 },
    { id: 'cct15', cumId: 'cum4', chiTietId: 'ct12', soLuong: 1 },
    { id: 'cct16', cumId: 'cum4', chiTietId: 'ct13', soLuong: 1 },
    // CUM005
    { id: 'cct17', cumId: 'cum5', chiTietId: 'ct15', soLuong: 1 },
    { id: 'cct18', cumId: 'cum5', chiTietId: 'ct14', soLuong: 4 },
    { id: 'cct19', cumId: 'cum5', chiTietId: 'ct18', soLuong: 3 },
    { id: 'cct20', cumId: 'cum5', chiTietId: 'ct17', soLuong: 8 },
    { id: 'cct21', cumId: 'cum5', chiTietId: 'ct23', soLuong: 1 },
    // CUM006
    { id: 'cct22', cumId: 'cum6', chiTietId: 'ct25', soLuong: 2 },
    { id: 'cct23', cumId: 'cum6', chiTietId: 'ct26', soLuong: 12 },
    { id: 'cct24', cumId: 'cum6', chiTietId: 'ct27', soLuong: 2 },
    { id: 'cct25', cumId: 'cum6', chiTietId: 'ct28', soLuong: 4 },
    // CUM007
    { id: 'cct26', cumId: 'cum7', chiTietId: 'ct29', soLuong: 2 },
    { id: 'cct27', cumId: 'cum7', chiTietId: 'ct30', soLuong: 2 },
    { id: 'cct28', cumId: 'cum7', chiTietId: 'ct31', soLuong: 1 },
    { id: 'cct29', cumId: 'cum7', chiTietId: 'ct32', soLuong: 1 },
    // CUM008
    { id: 'cct30', cumId: 'cum8', chiTietId: 'ct36', soLuong: 4 },
    { id: 'cct31', cumId: 'cum8', chiTietId: 'ct37', soLuong: 8 },
    { id: 'cct32', cumId: 'cum8', chiTietId: 'ct38', soLuong: 4 },
    { id: 'cct33', cumId: 'cum8', chiTietId: 'ct39', soLuong: 6 },
    { id: 'cct34', cumId: 'cum8', chiTietId: 'ct40', soLuong: 16 },
  ];

  // 5 Products
  const sanPham: SanPham[] = [
    { id: 'sp1', maSanPham: 'SP001', tenSanPham: 'Tủ điện điều khiển công nghiệp 1200x800', model: 'TD-1200-IP54', kdn: 'KDN-2026-01', nhomSanPham: 'Tủ điện công nghiệp', phienBan: 'v2.1', duongDanHoSo: '\\\\server-qtsx\\san-pham\\SP001.pdf', hinhAnh: IMG_ASSETS.product, moTa: 'Tủ điện phân phối và điều khiển tích hợp khung hàn và vỏ sơn tĩnh điện', updatedAt: NOW },
    { id: 'sp2', maSanPham: 'SP002', tenSanPham: 'Hệ thống băng tải con lăn tự động 1.5m', model: 'BT-CL-1500', kdn: 'KDN-2026-02', nhomSanPham: 'Thiết bị truyền tải', phienBan: 'v1.4', duongDanHoSo: '\\\\server-qtsx\\san-pham\\SP002.pdf', hinhAnh: IMG_ASSETS.product, moTa: 'Băng tải lắp ghép dùng cho dây chuyền lắp ráp tự động', updatedAt: NOW },
    { id: 'sp3', maSanPham: 'SP003', tenSanPham: 'Vỏ máy nén khí trục vít 30kW', model: 'MNK-30KW-HD', kdn: 'KDN-2026-03', nhomSanPham: 'Vỏ máy công nghiệp', phienBan: 'v1.0', duongDanHoSo: '\\\\server-qtsx\\san-pham\\SP003.pdf', hinhAnh: IMG_ASSETS.product, moTa: 'Kết cấu khung bệ và vỏ cách âm máy nén khí công suất 30kW', updatedAt: NOW },
    { id: 'sp4', maSanPham: 'SP004', tenSanPham: 'Tủ trạm biến áp ngoài trời 2 cánh', model: 'TBA-OUT-1600', kdn: 'KDN-2026-04', nhomSanPham: 'Tủ điện ngoài trời', phienBan: 'v3.0', duongDanHoSo: '\\\\server-qtsx\\san-pham\\SP004.pdf', hinhAnh: IMG_ASSETS.product, moTa: 'Tủ trạm biến áp thép Inox chịu thời tiết khắc nghiệt', updatedAt: NOW },
    { id: 'sp5', maSanPham: 'SP005', tenSanPham: 'Hệ thống giá kệ kho thông minh AGV', model: 'AGV-RACK-2000', kdn: 'KDN-2026-05', nhomSanPham: 'Kết cấu giá kệ', phienBan: 'v1.2', duongDanHoSo: '\\\\server-qtsx\\san-pham\\SP005.pdf', hinhAnh: IMG_ASSETS.product, moTa: 'Giá kệ tải trọng trung bình phục vụ xe tự hành AGV', updatedAt: NOW },
  ];

  const sanPhamCum: SanPhamCum[] = [
    { id: 'spc1', sanPhamId: 'sp1', cumId: 'cum1', soLuong: 1 },
    { id: 'spc2', sanPhamId: 'sp1', cumId: 'cum4', soLuong: 1 },
    { id: 'spc3', sanPhamId: 'sp1', cumId: 'cum5', soLuong: 1 },
    { id: 'spc4', sanPhamId: 'sp2', cumId: 'cum6', soLuong: 1 },
    { id: 'spc5', sanPhamId: 'sp2', cumId: 'cum1', soLuong: 1 },
    { id: 'spc6', sanPhamId: 'sp3', cumId: 'cum7', soLuong: 1 },
    { id: 'spc7', sanPhamId: 'sp4', cumId: 'cum1', soLuong: 1 },
    { id: 'spc8', sanPhamId: 'sp4', cumId: 'cum5', soLuong: 2 },
    { id: 'spc9', sanPhamId: 'sp5', cumId: 'cum8', soLuong: 2 },
  ];

  const sanPhamChiTiet: SanPhamChiTiet[] = [
    { id: 'spct1', sanPhamId: 'sp1', chiTietId: 'ct22', soLuong: 2 },
    { id: 'spct2', sanPhamId: 'sp1', chiTietId: 'ct35', soLuong: 4 },
    { id: 'spct3', sanPhamId: 'sp2', chiTietId: 'ct24', soLuong: 1 },
    { id: 'spct4', sanPhamId: 'sp2', chiTietId: 'ct5', soLuong: 4 },
    { id: 'spct5', sanPhamId: 'sp3', chiTietId: 'ct22', soLuong: 4 },
    { id: 'spct6', sanPhamId: 'sp3', chiTietId: 'ct24', soLuong: 1 },
    { id: 'spct7', sanPhamId: 'sp4', chiTietId: 'ct33', soLuong: 1 },
    { id: 'spct8', sanPhamId: 'sp4', chiTietId: 'ct34', soLuong: 1 },
    { id: 'spct9', sanPhamId: 'sp4', chiTietId: 'ct35', soLuong: 4 },
    { id: 'spct10', sanPhamId: 'sp5', chiTietId: 'ct5', soLuong: 8 },
  ];

  const activities = [
    { id: 'act1', loai: 'Chi tiết' as const, ma: 'CT001', ten: 'Pát liên kết trái', hanhDong: 'Cập nhật' as const, thoiGian: '05/12/2026 08:25' },
    { id: 'act2', loai: 'Khuôn' as const, ma: 'K001', ten: 'Khuôn cắt biên dạng tổng hợp', hanhDong: 'Liên kết' as const, thoiGian: '05/12/2026 08:15' },
    { id: 'act3', loai: 'Cụm' as const, ma: 'CUM001', ten: 'Cụm khung máy chính', hanhDong: 'Cập nhật' as const, thoiGian: '05/12/2026 07:50' },
    { id: 'act4', loai: 'Sản phẩm' as const, ma: 'SP001', ten: 'Tủ điện điều khiển công nghiệp 1200x800', hanhDong: 'Cập nhật' as const, thoiGian: '04/12/2026 16:40' },
    { id: 'act5', loai: 'Khuôn' as const, ma: 'K023', ten: 'Khuôn đột lỗ chờ cảm biến nhiệt', hanhDong: 'Thêm mới' as const, thoiGian: '04/12/2026 15:10' },
  ];

  return {
    loaiMay,
    loaiKhuon,
    vatLieu,
    vatLieuLongKhuon,
    lucDap,
    loaiPhoi,
    donViTinh,
    viTriLuuKhuon,
    congDoan,
    may,
    khuon,
    chiTiet,
    khuonChiTiet,
    chiTietChaCon,
    buocGiaCong,
    cum,
    cumChiTiet,
    cumChaCon,
    sanPham,
    sanPhamCum,
    sanPhamChiTiet,
    activities,
  };
}
