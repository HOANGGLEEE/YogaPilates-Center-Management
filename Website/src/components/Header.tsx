import type { AdminSession } from '../services/auth'

export default function Header({
  account,
}: {
  account: AdminSession['account']
}) {
  return (
    <header className="topbar">
      <div className="studio-header-copy"><span>KHÔNG GIAN QUẢN TRỊ</span><strong>Yoga & Pilates Studio</strong></div>
      <div className="system-status">Hội viên · Lớp học · Chuyển động</div>
      <div className="user">
        <span>
          {account.Email}
          <small>Quản trị viên</small>
        </span>
        <b aria-label="Tài khoản">♙</b>
      </div>
    </header>
  )
}
