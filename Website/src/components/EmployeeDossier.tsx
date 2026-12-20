import { useRef, useState } from 'react'
import { dateKey } from '../services/trainers'
import {
  employeeDocumentUrl, openEmployeeDocument, type EmployeeProfile,
} from '../services/employees'
import './EmployeeDossier.css'

type Field = {
  name: keyof EmployeeProfile
  label: string
  type?: 'date' | 'textarea' | 'email' | 'tel' | 'number' | 'gender'
  maxLength?: number
  required?: boolean
}
type Group = { category: string; title: string; fields: Field[] }
const groups: Group[] = [
  { category: 'personal', title: 'Thông tin cá nhân', fields: [
    { name: 'HoTen', label: 'Họ tên', maxLength: 100, required: true },
    { name: 'NgaySinh', label: 'Ngày sinh', type: 'date' },
    { name: 'GioiTinh', label: 'Giới tính', type: 'gender' },
    { name: 'CCCD', label: 'Số CCCD', maxLength: 12 },
    { name: 'DiaChiThuongTru', label: 'Địa chỉ thường trú', maxLength: 255 },
  ] },
  { category: 'contact', title: 'Thông tin liên hệ', fields: [
    { name: 'SoDienThoai', label: 'Số điện thoại', type: 'tel', maxLength: 20 },
    { name: 'Email', label: 'Email liên hệ', type: 'email', maxLength: 100 },
    { name: 'DiaChiCuTru', label: 'Địa chỉ cư trú', maxLength: 255 },
  ] },
  { category: 'emergency', title: 'Người liên hệ khẩn cấp', fields: [
    { name: 'LienHeKhanCapHoTen', label: 'Họ tên người liên hệ', maxLength: 100 },
    { name: 'LienHeKhanCapQuanHe', label: 'Quan hệ với nhân viên', maxLength: 100 },
    { name: 'LienHeKhanCapSDT', label: 'Điện thoại khẩn cấp', type: 'tel', maxLength: 20 },
  ] },
  { category: 'resume', title: 'Sơ yếu lý lịch / Thông tin ứng tuyển', fields: [
    { name: 'QuaTrinhHocTap', label: 'Quá trình học tập', type: 'textarea' },
    { name: 'KinhNghiemLamViec', label: 'Kinh nghiệm làm việc', type: 'textarea' },
  ] },
  { category: 'contract', title: 'Hợp đồng lao động', fields: [
    { name: 'ChucVu', label: 'Vị trí / Chức vụ', maxLength: 100 },
    { name: 'NgayVaoLam', label: 'Ngày vào làm', type: 'date' },
    { name: 'SoHopDong', label: 'Số hợp đồng', maxLength: 100 },
    { name: 'LoaiHopDong', label: 'Loại hợp đồng', maxLength: 100 },
    { name: 'HopDongTuNgay', label: 'Ngày bắt đầu hợp đồng', type: 'date' },
    { name: 'HopDongDenNgay', label: 'Ngày kết thúc hợp đồng', type: 'date' },
    { name: 'MucLuong', label: 'Mức lương (VNĐ)', type: 'number' },
    { name: 'ThoiGianLamViec', label: 'Thời gian làm việc', maxLength: 255 },
    { name: 'NhiemVu', label: 'Nhiệm vụ', type: 'textarea' },
  ] },
  { category: 'qualification', title: 'Bằng cấp, chứng chỉ', fields: [
    { name: 'BangCapChungChi', label: 'Bằng cấp và chứng chỉ chuyên môn', type: 'textarea' },
  ] },
  { category: 'health', title: 'Hồ sơ sức khỏe', fields: [
    { name: 'NgayKhamSucKhoe', label: 'Ngày khám sức khỏe', type: 'date' },
    { name: 'HoSoSucKhoe', label: 'Thông tin giấy khám sức khỏe', type: 'textarea' },
  ] },
  { category: 'rules', title: 'Cam kết nội quy', fields: [
    { name: 'NgayCamKet', label: 'Ngày ký cam kết', type: 'date' },
    { name: 'CamKetNoiQuy', label: 'Nội dung cam kết và quy trình an toàn', type: 'textarea' },
  ] },
  { category: 'handover', title: 'Biên bản bàn giao', fields: [
    { name: 'NgayBanGiao', label: 'Ngày bàn giao', type: 'date' },
    { name: 'BienBanBanGiao', label: 'Chìa khóa, tài sản, thiết bị, dụng cụ', type: 'textarea' },
  ] },
  { category: 'training', title: 'Hồ sơ đào tạo', fields: [
    { name: 'NgayDaoTao', label: 'Ngày đào tạo', type: 'date' },
    { name: 'HoSoDaoTao', label: 'PCCC, sơ cứu và xử lý tình huống khẩn cấp', type: 'textarea' },
  ] },
]

export default function EmployeeDossier({ profile, onBusyChange }: {
  profile: EmployeeProfile | null
  onBusyChange: (busy: boolean) => void
}) {
  const documents = profile?.documents || []
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  async function documentAction(work: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    onBusyChange(true)
    setError('')
    try { await work() }
    catch (error) { setError(error instanceof Error ? error.message : 'Không thể xử lý tệp hồ sơ.') }
    finally { lock.current = false; setBusy(false); onBusyChange(false) }
  }
  return <div className="employee-dossier catalog-full">
    {profile?.SoHopDong?.startsWith('DEMO-') && <p className="catalog-notice">
      Hồ sơ DEMO phục vụ đồ án. Số CCCD, mức lương và các giấy tờ là dữ liệu giả lập, chưa xác minh.
    </p>}
    {error && <p className="catalog-error" role="alert">{error}</p>}
    {groups.map(group => <fieldset key={group.category} className="employee-dossier-group">
      <legend>{group.title}</legend>
      {group.fields.map(field => {
        const raw = profile?.[field.name]
        const value = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : ''
        return <label key={field.name} className={field.type === 'textarea' ? 'catalog-full' : undefined}>
          {field.label}{field.required ? ' *' : ''}
          {field.type === 'textarea' ? <textarea name={field.name} maxLength={5000} defaultValue={value} />
            : field.type === 'gender' ? <select name={field.name} defaultValue={value}>
              <option value="">Chưa cập nhật</option><option value="NAM">Nam</option><option value="NU">Nữ</option><option value="KHAC">Khác</option>
            </select> : <input name={field.name} type={field.type || 'text'} required={field.required}
              maxLength={field.maxLength} defaultValue={field.type === 'date' ? dateKey(value) : value}
              min={field.type === 'number' ? 0 : undefined} max={field.type === 'number' ? '9999999999999.99' : undefined}
              step={field.type === 'number' ? '0.01' : undefined}
              pattern={field.name === 'CCCD' ? '[0-9]{12}' : undefined}
              inputMode={field.name === 'CCCD' ? 'numeric' : undefined} />}
        </label>
      })}
      {profile && <div className="employee-documents catalog-full">
        {documents.filter(file => file.NhomHoSo === group.category).map(file => <label key={file.TaiLieuID}>
          {group.category === 'qualification' ? 'Đường dẫn chứng chỉ' : `Đường dẫn ${group.title.toLowerCase()}`} {file.LoaiTep === 'application/pdf' ? 'PDF' : 'ảnh'}
          <input type="text" readOnly value={employeeDocumentUrl(profile.NhanVienID, file)} title={file.TenTep} />
          <a href={employeeDocumentUrl(profile.NhanVienID, file)} target="_blank" rel="noreferrer" aria-disabled={busy}
            onClick={event => {
              event.preventDefault()
              void documentAction(() => openEmployeeDocument(profile.NhanVienID, file))
            }}>
            {group.category === 'qualification' ? 'Mở chứng chỉ' : 'Mở hồ sơ'}
          </a>
        </label>)}
      </div>}
    </fieldset>)}
  </div>
}
