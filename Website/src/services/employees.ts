import { catalogRequest } from './catalog'
import { adminFetch } from './auth'
export type Employee = {
  NhanVienID: number
  TaiKhoanID: number
  HoTen: string
  NgaySinh: string | null
  GioiTinh: string | null
  SoDienThoai: string | null
  Email: string | null
  ChucVu: string | null
  NgayVaoLam: string | null
  TrangThai: string
  EmailDangNhap: string
  VaiTro: string
  TrangThaiTaiKhoan: string
}
export type EmployeeDocument = {
  TaiLieuID: number
  NhomHoSo: string
  TenTep: string
  LoaiTep: string
  KichThuoc: number
  NgayTaiLen?: string
}
export type EmployeeProfile = Employee & {
  CCCD: string | null
  DiaChiThuongTru: string | null
  DiaChiCuTru: string | null
  LienHeKhanCapHoTen: string | null
  LienHeKhanCapQuanHe: string | null
  LienHeKhanCapSDT: string | null
  QuaTrinhHocTap: string | null
  KinhNghiemLamViec: string | null
  SoHopDong: string | null
  LoaiHopDong: string | null
  NhiemVu: string | null
  MucLuong: string | number | null
  HopDongTuNgay: string | null
  HopDongDenNgay: string | null
  ThoiGianLamViec: string | null
  BangCapChungChi: string | null
  HoSoSucKhoe: string | null
  NgayKhamSucKhoe: string | null
  CamKetNoiQuy: string | null
  NgayCamKet: string | null
  BienBanBanGiao: string | null
  NgayBanGiao: string | null
  HoSoDaoTao: string | null
  NgayDaoTao: string | null
  documents: EmployeeDocument[]
}
export async function loadEmployeeProfile(id: number, signal?: AbortSignal) {
  const profile = await employeeRequest<EmployeeProfile>(`/${id}`, { signal })
  if (Number(profile?.NhanVienID) !== Number(id) || !Array.isArray(profile.documents))
    throw new Error('Hồ sơ nhân viên trả về không hợp lệ.')
  return profile
}
export function employeeDocumentUrl(id: number, file: EmployeeDocument) {
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
  return `${base}/auth/admin/employees/${id}/documents/${file.TaiLieuID}`
}
export async function loadEmployeeDocument(id: number, file: EmployeeDocument, signal?: AbortSignal) {
  const response = await adminFetch(employeeDocumentUrl(id, file), {
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(error?.message || 'Không thể tải tệp hồ sơ.')
  }
  const blob = await response.blob()
  if (!['application/pdf', 'image/png', 'image/jpeg'].includes(blob.type))
    throw new Error('Định dạng tệp không hỗ trợ xem trực tiếp.')
  return blob
}
export async function openEmployeeDocument(id: number, file: EmployeeDocument) {
  const tab = window.open('', '_blank')
  if (!tab) throw new Error('Trình duyệt đang chặn tab mới. Hãy cho phép cửa sổ bật lên để mở hồ sơ.')
  tab.opener = null
  try {
    const blob = await loadEmployeeDocument(id, file)
    if (tab.closed) return
    const url = URL.createObjectURL(blob)
    try {
      tab.location.replace(url)
    } catch (error) {
      URL.revokeObjectURL(url)
      throw error
    }
    const timer = window.setInterval(() => {
      if (tab.closed) {
        window.clearInterval(timer)
        URL.revokeObjectURL(url)
      }
    }, 1000)
  } catch (error) {
    tab.close()
    throw error
  }
}
export function employeeSession() {
  try {
    return JSON.parse(
      localStorage.getItem('qa-admin-session') ||
        sessionStorage.getItem('qa-admin-session') ||
        'null'
    ) as { token: string; account: { TaiKhoanID: number } } | null
  } catch {
    return null
  }
}
export async function employeeRequest<T>(
  path = '',
  options: RequestInit = {}
): Promise<T> {
  const session = employeeSession()
  if (!session?.token)
    throw new Error('Vui lòng đăng nhập lại bằng tài khoản Admin.')
  return catalogRequest<T>(`auth/admin/employees${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${session.token}` },
  })
}
export const loadEmployees = async (signal: AbortSignal) => {
  const data = await employeeRequest<Employee[]>('', { signal })
  if (!Array.isArray(data)) throw new Error('Dữ liệu nhân viên không hợp lệ.')
  return data
}
export const employeeStatus = (status: string) =>
  ({
    ACTIVE: 'Hoạt động',
    INACTIVE: 'Ngừng hoạt động',
    BLOCKED: 'Bị khóa',
    LOCKED: 'Đã khóa',
  })[status] || status
