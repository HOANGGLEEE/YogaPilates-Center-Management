type NavigationItem = {
  label: string
  icon: string
}

type NavigationProps = {
  activeItem: string
  onNavigate: (item: string) => void
  onLogout: () => void
}

const navigation: { group: string; items: NavigationItem[] }[] = [
  {
    group: 'Không gian studio',
    items: [
      { label: 'Dashboard', icon: '◌' },
      { label: 'Lớp học', icon: '▦' },
      { label: 'Hướng dẫn viên', icon: '❧' },
      { label: 'Gói tập', icon: '◇' },
      { label: 'Hội viên', icon: '♙' },
      { label: 'Check-In', icon: '✓' },
    ],
  },
  {
    group: 'Kinh doanh & thương mại',
    items: [
      { label: 'Sản phẩm', icon: '▣' },
      { label: 'Danh mục', icon: '☷' },
      { label: 'Đơn hàng', icon: '▤' },
      { label: 'Kho hàng', icon: '□' },
      { label: 'Thanh toán', icon: '▧' },
      { label: 'Khuyến mãi', icon: '%' },
    ],
  },
  {
    group: 'Hệ thống',
    items: [
      { label: 'Báo cáo thống kê', icon: '◔' },
      { label: 'Nhân viên', icon: '♙' },
    ],
  },
]

export default function Navigation({
  activeItem,
  onNavigate,
  onLogout,
}: NavigationProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">❧</span>
        <div>
          <b>YOGA & PILATES</b>
          <small>MINDFUL MOVEMENT</small>
        </div>
      </div>
      <nav aria-label="Điều hướng chính">
        {navigation.map(({ group, items }) => (
          <section className="nav-group" key={group}>
            <p>{group}</p>
            {items.map(({ label, icon }) => (
              <button
                key={label}
                title={label === 'Dashboard' ? 'Tổng quan' : label}
                aria-current={activeItem === label ? 'page' : undefined}
                className={`nav-item ${activeItem === label ? 'active' : ''}`}
                onClick={() => onNavigate(label)}
              >
                <span className="nav-icon">{icon}</span>
                {label === 'Dashboard' ? 'Tổng quan' : label}
              </button>
            ))}
          </section>
        ))}
      </nav>
      <button className="logout-button" type="button" onClick={onLogout}>
        <span className="nav-icon">↪</span>
        Đăng xuất
      </button>
    </aside>
  )
}
