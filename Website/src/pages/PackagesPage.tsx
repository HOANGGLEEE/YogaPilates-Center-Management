import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { MetricCard, Modal } from '../components/AdminLayout'
import { Pagination } from '../components/MemberUi'
import { money } from '../data/admin-utils'
import { searchText } from '../services/catalog'
import {
  deletePackage,
  getPackageAdminDetail,
  getPackages,
  savePackage,
  setPackageStatus,
  type GymPackage,
  type PackageDurationAdmin,
} from '../services/packages'

const emptyPackage: GymPackage = {
  id: 0,
  name: '',
  durations: [1, 3, 6, 12].map((months) => ({
    months,
    bonusMonths: 0,
    originalPrice: 0,
    salePrice: 0,
    active: true,
  })),
  active: true,
  description: '',
  features: [],
  members: 0,
}

export default function PackagesPage() {
  const [packages, setPackages] = useState<GymPackage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [duration, setDuration] = useState('all')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(6)
  const [editing, setEditing] = useState<GymPackage | null>(null)
  const [toast, setToast] = useState('')
  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2200)
  }
  const filtered = useMemo(
    () =>
      packages.filter(
        (p) =>
          (!search ||
            searchText(`${p.name} ${p.features.map((f) => `${f.name} ${f.description}`).join(' ')}`)
              .includes(searchText(search))) &&
          (duration === 'all' || p.durations.some((d) => d.active && d.months === +duration)) &&
          (status === 'all' || p.active === (status === 'active'))
      ),
    [packages, search, duration, status]
  )
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pages)
  const shown = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )
  const durationOptions = [...new Set(packages.flatMap((p) => p.durations.filter((d) => d.active).map((d) => d.months)))].sort((a, b) => a - b)
  const load = async () => {
    try {
      setPackages(await getPackages())
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải gói tập')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch result initializes server state
    void load()
  }, [])
  const save = async (value: GymPackage) => {
    try {
      await savePackage(value)
      await load()
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Không thể lưu gói tập')
      return
    }
    setEditing(null)
    notify(value.id ? 'Đã cập nhật gói tập' : 'Đã thêm gói tập mới')
  }
  return (
    <div className="admin-page packages-page">
      <PageHeader
        onCreate={() => setEditing(emptyPackage)}
      />
      <section className="metrics-grid">
        <MetricCard
          label="TỔNG GÓI ĐANG KÍCH HOẠT"
          value={`${packages.filter((p) => p.active).length} Gói`}
          note={`${packages.filter((p) => !p.active).length} gói ngừng hoạt động`}
        />
        <MetricCard
          label="GÓI BÁN CHẠY NHẤT"
          value={
            packages.reduce(
              (best, p) => (p.members > (best?.members ?? -1) ? p : best),
              packages[0]
            )?.name || '—'
          }
          note="Theo số hội viên ACTIVE thực tế"
          tone="mint"
        />
      </section>
      <section className="filter-panel">
        <div className="filter-row">
          <label>
            ⌕
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Tìm tên gói, tiện ích..."
            />
          </label>
          <select
            aria-label="Thời hạn"
            value={duration}
            onChange={(e) => {
              setDuration(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">Thời hạn: Tất cả thời hạn</option>
            {durationOptions.map((months) => (
              <option value={months} key={months}>{months} tháng</option>
            ))}
          </select>
          <select
            aria-label="Trạng thái"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="active">Đang kích hoạt</option>
            <option value="paused">Đã tạm dừng</option>
          </select>
        </div>
      </section>
      {loading && <div className="empty-state">Đang tải dữ liệu...</div>}
      {error && <div className="empty-state">{error}</div>}
      <section className="package-grid">
        {shown.map((item) => (
          <PackageCard
            key={item.id}
            item={item}
            onEdit={() => {
              void getPackageAdminDetail(item.id, item.members)
                .then(setEditing)
                .catch((e) => notify(e.message))
            }}
            onDelete={() => {
              if (!window.confirm(`Xóa gói "${item.name}"? Nếu gói đã có lịch sử đăng ký, hệ thống sẽ chuyển gói sang ngừng hoạt động thay vì xóa.`)) return
              void deletePackage(item.id)
                .then((result) => load().then(() => notify(result.message)))
                .catch((e) => notify(e.message))
            }}
            onToggle={() => {
              void setPackageStatus(item.id, !item.active)
                .then(load)
                .catch((e) => notify(e.message))
            }}
          />
        ))}
      </section>
      {!shown.length && (
        <div className="empty-state">Không tìm thấy gói tập phù hợp.</div>
      )}
      <BenefitMatrix packages={shown} />
      <div className="pagination">
        <span>
          Hiển thị{' '}
          <select
            aria-label="Số gói mỗi trang"
            value={pageSize}
            onChange={(e) => {
              setPageSize(+e.target.value)
              setPage(1)
            }}
          >
            <option>6</option>
            <option>12</option>
            <option>24</option>
          </select>{' '}
          gói mỗi trang
        </span>
      </div>
      <Pagination page={currentPage} total={filtered.length} size={pageSize} onChange={setPage} />
      {editing && (
        <PackageForm
          value={editing}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function PageHeader({
  onCreate,
}: {
  onCreate: () => void
}) {
  return (
    <header className="page-heading">
      <div>
        <p>
          GÓI TẬP　›　<b>DANH SÁCH GÓI TẬP</b>
        </p>
        <h1>
          Gói tập &<br />
          dịch vụ studio
        </h1>
      </div>
      <div className="heading-actions">
        <button className="primary" onClick={onCreate}>
          ＋ Tạo gói tập mới
        </button>
      </div>
    </header>
  )
}
function PackageCard({
  item,
  onEdit,
  onDelete,
  onToggle,
}: {
  item: GymPackage
  onEdit: () => void
  onDelete: () => void
  onToggle: () => void
}) {
  const activeDurations = item.durations.filter((d) => d.active).sort((a, b) => a.months - b.months)
  const fromPrice = activeDurations.length ? Math.min(...activeDurations.map((d) => d.salePrice)) : 0
  return (
    <article className={`package-card ${item.active ? '' : 'paused'}`}>
      <header>
        <div>
          <span className="tag">{item.active ? 'Đang mở bán' : 'Tạm dừng'}</span>
          <h2>{item.name}</h2>
        </div>
      </header>
      <div className="price">
        <strong>{activeDurations.length ? money(fromPrice).replace(' đ', '') : 'Chưa có giá'}</strong>
        <span>VNĐ<br />Giá từ</span>
        <small>{activeDurations.length} mốc thời hạn</small>
        <small>{activeDurations.map((d) => d.months).join(' · ')} tháng</small>
        <small>{item.description}</small>
      </div>
      <ul>
        {item.features.map((f, i) => (
          <li key={f.id ?? i}>
            <b>{['◉', '♧', '▣', '♙'][i]}</b>
            {f.name}
          </li>
        ))}
      </ul>
      <footer>
        <div>
          <span>
            ♙ {item.members.toLocaleString('vi-VN')}{' '}
            <small>Hội viên đang kích hoạt</small>
          </span>
        </div>
        <nav>
          <button title="Chỉnh sửa" onClick={onEdit}>
            Chỉnh sửa
          </button>
          <button title="Xóa hoặc ngừng hoạt động" onClick={onDelete}>
            Xóa
          </button>
          <button
            title={item.active ? 'Tạm dừng' : 'Kích hoạt'}
            onClick={onToggle}
          >
            {item.active ? 'Tạm dừng' : 'Kích hoạt'}
          </button>
        </nav>
      </footer>
    </article>
  )
}
function BenefitMatrix({ packages }: { packages: GymPackage[] }) {
  return <section className="benefit"><header><div><h2>Quyền lợi theo gói hội viên</h2><p>Thông tin của các gói đang hiển thị, lấy từ cấu hình hiện tại của studio.</p></div></header><div className="table-scroll"><table><thead><tr><th>Gói tập</th><th>Thời hạn đang mở</th><th>Quyền lợi đã cấu hình</th></tr></thead><tbody>{packages.map(item => <tr key={item.id}><th>{item.name}</th><td>{item.durations.filter(d => d.active).map(d => `${d.months} tháng`).join(' · ') || 'Chưa có thời hạn'}</td><td>{item.features.map(f => f.name).join(' · ') || 'Chưa có quyền lợi'}</td></tr>)}</tbody></table></div></section>
}
function PackageForm({
  value,
  onClose,
  onSave,
}: {
  value: GymPackage
  onClose: () => void
  onSave: (v: GymPackage) => void
}) {
  const [form, setForm] = useState(value)
  const [formError, setFormError] = useState('')
  const field = (
    key: keyof GymPackage,
    val: string | number | boolean
  ) => setForm({ ...form, [key]: val })
  const durationField = (index: number, patch: Partial<PackageDurationAdmin>) =>
    setForm({ ...form, durations: form.durations.map((row, i) => i === index ? { ...row, ...patch } : row) })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form.durations.length || form.durations.some((row) => !Number.isInteger(row.months) || row.months <= 0 || !Number.isInteger(row.bonusMonths) || row.bonusMonths < 0 || !Number.isFinite(row.originalPrice) || row.originalPrice < 0 || !Number.isFinite(row.salePrice) || row.salePrice < 0)) return setFormError('Mỗi mốc phải có số tháng nguyên > 0, tháng tặng và giá >= 0.')
    if (new Set(form.durations.map((row) => row.months)).size !== form.durations.length) return setFormError('Không được trùng số tháng.')
    if (form.active && !form.durations.some((row) => row.active)) return setFormError('Gói ACTIVE phải có ít nhất một mốc ACTIVE.')
    setFormError('')
    if (form.features.some((feature) => !feature.name.trim())) return setFormError('Vui lòng nhập tên quyền lợi hoặc xóa dòng trống.')
    onSave({ ...form, features: form.features.map((feature) => ({ ...feature, name: feature.name.trim(), description: feature.description.trim() })) })
  }
  return (
    <Modal
      title={value.id ? 'CHỈNH SỬA GÓI TẬP' : 'TẠO GÓI TẬP MỚI'}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>
            Tên gói
            <input
              required
              value={form.name}
              onChange={(e) => field('name', e.target.value)}
            />
          </label>
          <div className="full package-duration-section">
            <b>CÁC MỐC THỜI HẠN</b>

            {form.durations.map((row, index) => (
              <div
                className="package-duration-row"
                key={row.durationId ?? `new-${index}`}
              >
                <label>
                  Số tháng
                  <input
                    required
                    min="1"
                    step="1"
                    type="number"
                    value={row.months}
                    onChange={(e) =>
                      durationField(index, { months: +e.target.value })
                    }
                  />
                </label>

                <label>
                  Tháng tặng
                  <input
                    required
                    min="0"
                    step="1"
                    type="number"
                    value={row.bonusMonths}
                    onChange={(e) =>
                      durationField(index, { bonusMonths: +e.target.value })
                    }
                  />
                </label>

                <label>
                  Giá gốc
                  <input
                    required
                    min="0"
                    type="number"
                    value={row.originalPrice}
                    onChange={(e) =>
                      durationField(index, { originalPrice: +e.target.value })
                    }
                  />
                </label>

                <label>
                  Giá bán
                  <input
                    required
                    min="0"
                    type="number"
                    value={row.salePrice}
                    onChange={(e) =>
                      durationField(index, { salePrice: +e.target.value })
                    }
                  />
                </label>

                <label>
                  Trạng thái
                  <select
                    value={String(row.active)}
                    onChange={(e) =>
                      durationField(index, {
                        active: e.target.value === 'true',
                      })
                    }
                  >
                    <option value="true">Đang mở</option>
                    <option value="false">Tạm dừng</option>
                  </select>
                </label>

                <button
                  className="duration-delete"
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      durations: form.durations.filter((_, i) => i !== index),
                    })
                  }
                >
                  Xóa mốc
                </button>
              </div>
            ))}

            <button
              className="duration-add"
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  durations: [
                    ...form.durations,
                    {
                      months: 1,
                      bonusMonths: 0,
                      originalPrice: 0,
                      salePrice: 0,
                      active: true,
                    },
                  ],
                })
              }
            >
              + THÊM MỐC THỜI HẠN
            </button>
          </div>
          <label>
            Trạng thái
            <select
              value={String(form.active)}
              onChange={(e) => field('active', e.target.value === 'true')}
            >
              <option value="true">Đang kích hoạt</option>
              <option value="false">Tạm dừng</option>
            </select>
          </label>
          <label className="full">
            Mô tả
            <textarea
              value={form.description}
              onChange={(e) => field('description', e.target.value)}
            />
          </label>
          <div className="full package-benefit-section">
            <b>QUYỀN LỢI GÓI TẬP</b>
            <p>Thêm, chỉnh sửa hoặc xóa quyền lợi, sau đó bấm Lưu gói.</p>
            {!form.features.length && <p>Chưa có quyền lợi. Bấm Thêm quyền lợi để bổ sung.</p>}
            {form.features.map((feature, index) => (
              <div className="package-benefit-row" key={feature.id ?? `new-${index}`}>
                <label>
                  Quyền lợi {index + 1}
                  <input
                    required
                    placeholder="Nhập tên quyền lợi"
                    value={feature.name}
                    onChange={(e) => setForm((current) => ({
                      ...current,
                      features: current.features.map((row, i) => i === index ? { ...row, name: e.target.value } : row),
                    }))}
                  />
                </label>
                <label>
                  Mô tả quyền lợi
                  <textarea
                    placeholder="Nhập mô tả chi tiết quyền lợi"
                    value={feature.description}
                    onChange={(e) => setForm((current) => ({
                      ...current,
                      features: current.features.map((row, i) => i === index ? { ...row, description: e.target.value } : row),
                    }))}
                  />
                </label>
                <button
                  type="button"
                  className="duration-delete"
                  aria-label={`Xóa quyền lợi ${index + 1}`}
                  onClick={() => setForm((current) => ({
                    ...current,
                    features: current.features.filter((_, i) => i !== index),
                  }))}
                >
                  Xóa quyền lợi
                </button>
              </div>
            ))}
            <button
              type="button"
              className="duration-add"
              onClick={() => setForm((current) => ({ ...current, features: [...current.features, { name: '', description: '' }] }))}
            >
              + THÊM QUYỀN LỢI
            </button>
          </div>
        </div>
        {formError && <div className="empty-state">{formError}</div>}
        <footer className="modal-actions">
          <button type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="primary">Lưu gói</button>
        </footer>
      </form>
    </Modal>
  )
}
