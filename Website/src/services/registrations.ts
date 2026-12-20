import { catalogRequest } from './catalog'

export type ContractStatus = string
export type Contract = {
  id: number
  code: string
  time: string
  member: string
  memberId: string
  phone: string
  packageName: string
  duration: string
  value: number
  paymentId?: number
  paymentMethod?: string
  paymentStatus: string
  paymentAmount: number
  status: ContractStatus
  term: string
  transaction: string
  daysLeft?: number
}

type ApiRegistration = {
  DangKyID: number
  HoiVienID: number
  HoTen: string
  SoDienThoai?: string
  TenGoi: string
  SoThang: number
  ThangTang: number
  NgayDangKy: string
  NgayBatDau: string
  NgayKetThuc: string
  GiaThanhToan: number
  TrangThaiDangKy: string
  TrangThaiThanhToan: string
  PhuongThucThanhToan?: string
  ThanhToanID?: number
  SoTien?: number
  SoNgayConLai: number
}

export const registrationStatus = (status: string) =>
  ({
    PENDING: 'Chờ thanh toán',
    ACTIVE: 'Đang hiệu lực',
    EXPIRED: 'Hết hạn',
    CANCELLED: 'Đã hủy',
  })[status] || status
export const paymentStatus = (status: string) =>
  ({
    PENDING: 'Chờ xác nhận',
    SUCCESS: 'Đã thanh toán',
    FAILED: 'Thất bại',
    CANCELLED: 'Đã hủy',
  })[status] || status
export const paymentMethod = (method?: string) =>
  (method && ({ CHUYEN_KHOAN: 'Chuyển khoản', THE: 'Thẻ', TIEN_MAT: 'Tiền mặt' })[method]) || method || '—'

export const getRegistrations = async (): Promise<Contract[]> =>
  (await catalogRequest<ApiRegistration[]>('dangkygoitap/admin')).map((r) => ({
    id: r.DangKyID,
    code: `#DK-${r.DangKyID}`,
    time: r.NgayDangKy,
    member: r.HoTen,
    memberId: `HV-${r.HoiVienID}`,
    phone: r.SoDienThoai || '',
    packageName: r.TenGoi,
    duration: `${r.SoThang}${r.ThangTang ? ` + ${r.ThangTang}` : ''} tháng · còn ${r.SoNgayConLai} ngày`,
    value: Number(r.GiaThanhToan),
    paymentId: r.ThanhToanID,
    paymentMethod: r.PhuongThucThanhToan,
    paymentStatus: r.TrangThaiThanhToan,
    paymentAmount: Number(r.SoTien ?? r.GiaThanhToan),
    status: r.TrangThaiDangKy as ContractStatus,
    term: `${r.NgayBatDau} → ${r.NgayKetThuc}`,
    transaction: r.ThanhToanID ? `PAY-${r.ThanhToanID}` : 'Chưa thanh toán',
    daysLeft: Number(r.SoNgayConLai),
  }))
export const renewRegistration = (id: number) =>
  catalogRequest<{ message: string }>(`dangkygoitap/${id}/renew`, {
    method: 'POST',
  })
export const confirmPayment = (id: number) =>
  catalogRequest<{ message: string }>(`thanhtoan/${id}/confirm`, {
    method: 'POST',
  })
export const cancelPayment = (paymentId: number) =>
  catalogRequest<{ message: string }>(`thanhtoan/${paymentId}/cancel`, {
    method: 'POST',
  })
