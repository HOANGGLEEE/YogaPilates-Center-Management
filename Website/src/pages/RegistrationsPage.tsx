import { useEffect, useMemo, useRef, useState } from 'react'
import { MetricCard } from '../components/AdminLayout'
import { Pagination } from '../components/MemberUi'
import { money } from '../data/admin-utils'
import { dashboardDate } from '../data/dashboard'
import { searchText } from '../services/catalog'
import {
  confirmPayment,
  cancelPayment,
  getRegistrations,
  paymentMethod,
  paymentStatus,
  registrationStatus,
  renewRegistration,
  type Contract,
  type ContractStatus,
} from '../services/registrations'

const PAGE_SIZE = 5
const statusFilters = [
  ['ALL', 'Tất cả đăng ký'],
  ['PENDING', 'Chờ thanh toán'],
  ['ACTIVE', 'Đang hiệu lực'],
  ['EXPIRING', 'Sắp hết hạn'],
  ['EXPIRED', 'Hết hạn'],
  ['CANCELLED', 'Đã hủy'],
] as const
const expiringSoon = (c: Contract) => c.status === 'ACTIVE' && (c.daysLeft ?? 0) <= 30
const matchesStatus = (c: Contract, filter: string) =>
  filter === 'ALL' || c.status === filter || (filter === 'EXPIRING' && expiringSoon(c))

export default function RegistrationsPage() {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [selected, setSelected] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [payment, setPayment] = useState('all')
  const [page, setPage] = useState(1)
  const [toast, setToast] = useState('')
  const [confirmingPaymentId, setConfirmingPaymentId] = useState<number | null>(
    null
  )
  const paymentBusy = useRef(false)
  const notify = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(''), 2200)
  }
  const load = async () => {
    try {
      const rows = await getRegistrations()
      setContracts(rows)
      setSelected((current) => current || rows[0]?.id || 0)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải đăng ký')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch result initializes server state
    void load()
  }, [])
  const filtered = useMemo(
    () =>
      contracts.filter(
        (c) =>
          matchesStatus(c, filter) &&
          (!search ||
            searchText(`${c.code} ${c.member} ${c.phone} ${c.packageName}`).includes(searchText(search))) &&
          (payment === 'all' || c.paymentMethod === payment)
      ),
    [contracts, filter, search, payment]
  )
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)))
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  // The detail panel follows the current filter so it never shows a hidden registration.
  const detail = filtered.find((c) => c.id === selected) || filtered[0]
  const today = dashboardDate(new Date())
  return (
    <div className="admin-page registrations-page">
      <header className="page-heading">
        <div>
          <p>
            GÓI TẬP　›　<b>QUẢN LÝ ĐĂNG KÝ</b>
          </p>
          <h1>Quản lý đăng ký gói tập</h1>
          <span className="pending-badge">
            ● {contracts.filter((c) => c.status === 'PENDING').length} đăng ký chờ
            thanh toán
          </span>
        </div>
        <div className="heading-actions">
          <button disabled={loading} onClick={() => { setLoading(true); void load() }}>
            ↻ Làm mới
          </button>
        </div>
      </header>
      <section className="metrics-grid">
        <MetricCard
          label="ĐĂNG KÝ MỚI HÔM NAY"
          value={String(contracts.filter((c) => dashboardDate(c.time) === today).length)}
          note="Theo giờ Việt Nam"
        />
        <MetricCard
          label="ĐANG CHỜ THANH TOÁN"
          value={String(contracts.filter((c) => c.status === 'PENDING').length)}
          note="Gói được kích hoạt sau khi xác nhận thanh toán"
          tone="error"
        />
        <MetricCard
          label="ĐANG HIỆU LỰC"
          value={String(contracts.filter((c) => c.status === 'ACTIVE').length)}
          note={`${contracts.filter(expiringSoon).length} gói hết hạn trong 30 ngày`}
          tone="mint"
        />
      </section>
      <section className="filter-panel contract-filters">
        <div className="chips">
          {statusFilters.map(([key, label]) => (
            <button
              className={filter === key ? 'selected' : ''}
              onClick={() => {
                setFilter(key)
                setPage(1)
              }}
              key={key}
            >
              {label} <small>{contracts.filter((c) => matchesStatus(c, key)).length}</small>
            </button>
          ))}
        </div>
        <div className="filter-row">
          <label>
            ⌕
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Tìm theo mã đăng ký, họ tên, số điện thoại hoặc gói tập..."
            />
          </label>
          <select
            aria-label="Phương thức thanh toán"
            value={payment}
            onChange={(e) => {
              setPayment(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">Mọi phương thức thanh toán</option>
            <option value="CHUYEN_KHOAN">Chuyển khoản</option>
            <option value="THE">Thẻ</option>
            <option value="TIEN_MAT">Tiền mặt</option>
          </select>
        </div>
      </section>
      {loading && <div className="empty-state">Đang tải dữ liệu...</div>}
      {error && <div className="empty-state">{error}</div>}
      <div className="contracts-layout">
        <section>
          <div className="table-caption">
            <b>DANH SÁCH ĐĂNG KÝ GẦN NHẤT</b>
          </div>
          <div className="contract-table-wrap">
            <table className="contract-table">
              <thead>
                <tr>
                  <th>MÃ ĐĂNG KÝ & THỜI GIAN</th>
                  <th>HỘI VIÊN</th>
                  <th>GÓI TẬP</th>
                  <th>GIÁ TRỊ</th>
                  <th>THANH TOÁN</th>
                  <th>TRẠNG THÁI</th>
                  <th>THAO TÁC</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((c) => (
                  <tr
                    className={detail?.id === c.id ? 'selected-row' : ''}
                    onClick={() => setSelected(c.id)}
                    key={c.id}
                  >
                    <td>
                      <b className="contract-code">{c.code}</b>
                      <small>{c.time}</small>
                    </td>
                    <td>
                      <div className="member-cell">
                        <i>{c.member.charAt(0)}</i>
                        <span>
                          <b>{c.member}</b>
                          <small>
                            {c.memberId} · {c.phone}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <b>{c.packageName}</b>
                      <small>{c.duration}</small>
                    </td>
                    <td>
                      <strong>{money(c.value)}</strong>
                    </td>
                    <td>
                      {c.paymentId
                        ? `${paymentMethod(c.paymentMethod)} · ${paymentStatus(c.paymentStatus)}`
                        : 'Chưa có yêu cầu thanh toán'}
                    </td>
                    <td>
                      <span className={`status ${statusClass(c.status)}`}>
                        ● {registrationStatus(c.status)}
                      </span>
                    </td>
                    <td>
                      <button aria-label={`Xem đăng ký ${c.code}`} onClick={() => setSelected(c.id)}>◉</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && !filtered.length && (
              <div className="empty-state">Không có đăng ký phù hợp.</div>
            )}
            <Pagination page={currentPage} total={filtered.length} size={PAGE_SIZE} onChange={setPage} />
          </div>
        </section>
        {detail && (
          <ContractDetail
            contract={detail}
            confirming={confirmingPaymentId !== null}
            onConfirm={async () => {
              if (!detail.paymentId || paymentBusy.current) return
              paymentBusy.current = true
              try {
                setConfirmingPaymentId(detail.paymentId)
                const result = await confirmPayment(detail.paymentId)
                await load()
                notify(result.message)
              } catch (e) {
                notify(
                  e instanceof Error
                    ? e.message
                    : 'Không thể xác nhận thanh toán'
                )
              } finally {
                paymentBusy.current = false
                setConfirmingPaymentId(null)
              }
            }}
            onRenew={async () => {
              try {
                const result = await renewRegistration(detail.id)
                await load()
                notify(result.message)
              } catch (e) {
                notify(e instanceof Error ? e.message : 'Không thể gia hạn')
              }
            }}
            onReject={async () => {
              if (detail.status !== 'PENDING' || detail.paymentStatus !== 'PENDING' || !detail.paymentId || paymentBusy.current) return
              if (!window.confirm('Bạn chắc chắn muốn từ chối đăng ký này?')) return
              paymentBusy.current = true
              setConfirmingPaymentId(detail.paymentId)
              try {
                await cancelPayment(detail.paymentId)
                await load()
                notify('Đã từ chối đăng ký')
              } catch (e) {
                notify(e instanceof Error ? e.message : 'Không thể từ chối đăng ký')
              } finally {
                paymentBusy.current = false
                setConfirmingPaymentId(null)
              }
            }}
          />
        )}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
const statusClass = (s: ContractStatus) =>
  s === 'ACTIVE'
    ? 'ok'
    : s === 'PENDING'
      ? 'pending'
      : s === 'CANCELLED' || s === 'EXPIRED'
        ? 'bad'
        : 'neutral'
function ContractDetail({
  contract: c,
  confirming,
  onConfirm,
  onRenew,
  onReject,
}: {
  contract: Contract
  confirming: boolean
  onConfirm: () => void
  onRenew: () => void
  onReject: () => void
}) {
  return (
    <aside className="contract-detail">
      <header>
        <h2>♢ CHI TIẾT ĐĂNG KÝ {c.code}</h2>
        <span>
          {c.paymentId
            ? `${paymentMethod(c.paymentMethod)} · ${paymentStatus(c.paymentStatus)}`
            : 'Chưa có yêu cầu thanh toán'}
        </span>
      </header>
      <div className="detail-member">
        <i>{c.member.charAt(0)}</i>
        <div>
          <b>{c.member}</b>
          <small>
            {c.memberId}
            {c.phone ? ` · ${c.phone}` : ''}
          </small>
        </div>
      </div>
      <dl>
        <div>
          <dt>Gói hội viên:</dt>
          <dd>{c.packageName}</dd>
        </div>
        <div>
          <dt>Thời hạn:</dt>
          <dd className="mint">{c.duration}</dd>
        </div>
        <div>
          <dt>Hiệu lực:</dt>
          <dd>{c.term}</dd>
        </div>
        <div>
          <dt>Mã giao dịch:</dt>
          <dd>
            <code>{c.transaction}</code>
          </dd>
        </div>
      </dl>
      <div className="receipt">
        <p>
          <strong>Tổng thanh toán:</strong>
          <strong>{money(c.paymentAmount)}</strong>
        </p>
      </div>
      {c.status === 'PENDING' &&
      c.paymentStatus === 'PENDING' &&
      c.paymentId ? (
        <button className="approve" disabled={confirming} onClick={onConfirm}>
          {confirming
            ? 'ĐANG XÁC NHẬN...'
            : '✓ XÁC NHẬN THANH TOÁN & KÍCH HOẠT'}
        </button>
      ) : c.status === 'ACTIVE' && c.paymentStatus === 'SUCCESS' ? (
        <button className="approve" disabled>
          ✓ ĐÃ THANH TOÁN & KÍCH HOẠT
        </button>
      ) : !c.paymentId ? (
        <button className="approve" disabled>
          CHƯA CÓ YÊU CẦU THANH TOÁN
        </button>
      ) : (
        <button className="approve" disabled>
          THANH TOÁN: {paymentStatus(c.paymentStatus).toUpperCase()}
        </button>
      )}
      <div className="detail-actions">
        {c.status === 'ACTIVE' && c.paymentStatus === 'SUCCESS' && (
          <button onClick={onRenew}>↻ GIA HẠN GÓI</button>
        )}
        {c.status === 'PENDING' && c.paymentStatus === 'PENDING' && c.paymentId && (
          <button disabled={confirming} onClick={onReject}>⊗ TỪ CHỐI ĐĂNG KÝ</button>
        )}
      </div>
    </aside>
  )
}
