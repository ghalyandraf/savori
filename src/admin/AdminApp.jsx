
import { useEffect, useMemo, useState } from 'react'
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from 'firebase/auth'
import {
  onValue,
  ref,
  update
} from 'firebase/database'
import {
  LayoutDashboard,
  ShoppingBag,
  Clock,
  CheckCircle2,
  ChefHat,
  LogOut,
  Search,
  RefreshCw,
  Utensils,
  X,
  Eye,
  LockKeyhole,
  AlertCircle
} from 'lucide-react'

import { auth, database } from '../firebase/config'

const ADMIN_UID = '5oEijtnZoQeWutJAQkDfMx6u6Si1'

const STATUSES = [
  'Menunggu',
  'Dikonfirmasi',
  'Diproses',
  'Siap Diambil',
  'Selesai',
  'Dibatalkan'
]

const STATUS_COLORS = {
  Menunggu: 'bg-amber-100 text-amber-800',
  Dikonfirmasi: 'bg-blue-100 text-blue-800',
  Diproses: 'bg-purple-100 text-purple-800',
  'Siap Diambil': 'bg-emerald-100 text-emerald-800',
  Selesai: 'bg-green-100 text-green-800',
  Dibatalkan: 'bg-red-100 text-red-800'
}

const formatRupiah = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(value || 0))

const formatDate = (timestamp) => {
  if (!timestamp) return '-'

  return new Date(timestamp).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      )

      if (result.user.uid !== ADMIN_UID) {
        await signOut(auth)
        setError('Akun ini tidak memiliki akses administrator.')
      }
    } catch (err) {
      setError(
        err.code === 'auth/invalid-credential'
          ? 'Email atau password tidak sesuai.'
          : 'Login gagal. Periksa koneksi dan konfigurasi Firebase.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F2] flex items-center justify-center p-5">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-[#263D30] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Utensils className="text-white" size={30} />
          </div>

          <h1 className="text-3xl font-serif font-bold text-[#263D30]">
            SAVORI
          </h1>

          <p className="text-sm text-gray-500 mt-2">
            Administrator Dashboard
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          className="bg-white rounded-3xl p-7 shadow-sm border border-gray-100"
        >
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-[#263D30]">
              Selamat Datang
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Masuk untuk mengelola pesanan SAVORI.
            </p>
          </div>

          <label className="block text-sm font-medium text-gray-700 mb-2">
            Email Administrator
          </label>

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@email.com"
            className="w-full rounded-xl border border-gray-200 px-4 py-3 mb-5 outline-none focus:border-[#263D30]"
          />

          <label className="block text-sm font-medium text-gray-700 mb-2">
            Password
          </label>

          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password"
            className="w-full rounded-xl border border-gray-200 px-4 py-3 mb-5 outline-none focus:border-[#263D30]"
          />

          {error && (
            <div className="flex gap-2 items-start bg-red-50 text-red-700 text-sm p-3 rounded-xl mb-4">
              <AlertCircle size={18} className="shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#263D30] text-white py-3 rounded-xl font-semibold hover:bg-[#354F40] transition disabled:opacity-60"
          >
            {loading ? 'Memproses...' : 'Masuk Dashboard'}
          </button>

          <div className="flex justify-center items-center gap-2 mt-6 text-xs text-gray-400">
            <LockKeyhole size={14} />
            Secure Administrator Access
          </div>
        </form>

        <p className="text-center text-xs text-gray-400 mt-6">
          SAVORI Web · Administrator Panel
        </p>
      </div>
    </div>
  )
}

function AdminDashboard({ user }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Semua')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)

  useEffect(() => {
    const ordersRef = ref(database, 'orders')

    const unsubscribe = onValue(
      ordersRef,
      (snapshot) => {
        const data = snapshot.val() || {}

        const orderList = Object.entries(data).map(([id, order]) => ({
          id,
          ...order
        }))

        orderList.sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
        )

        setOrders(orderList)
        setLoading(false)
        setError('')
      },
      (err) => {
        console.error(err)
        setError('Tidak dapat mengambil data pesanan. Periksa akses database.')
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const keyword = search.toLowerCase()

      const matchesSearch =
        (order.orderNumber || '').toLowerCase().includes(keyword) ||
        (order.customer?.name || '').toLowerCase().includes(keyword) ||
        (order.customer?.tableNumber || '').toLowerCase().includes(keyword)

      const matchesFilter =
        filter === 'Semua' || order.status === filter

      return matchesSearch && matchesFilter
    })
  }, [orders, search, filter])

  const stats = useMemo(() => ({
    total: orders.length,
    waiting: orders.filter((o) => o.status === 'Menunggu').length,
    processing: orders.filter((o) =>
      ['Dikonfirmasi', 'Diproses'].includes(o.status)
    ).length,
    completed: orders.filter((o) => o.status === 'Selesai').length
  }), [orders])

  const handleStatusChange = async (orderId, newStatus) => {
    setUpdatingId(orderId)
    setError('')

    try {
      await update(ref(database, `orders/${orderId}`), {
        status: newStatus
      })

      setSelectedOrder((current) =>
        current?.id === orderId
          ? { ...current, status: newStatus }
          : current
      )
    } catch (err) {
      console.error(err)
      setError('Gagal mengubah status pesanan. Periksa Firebase Rules.')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleLogout = async () => {
    await signOut(auth)
  }

  const getItemCount = (items) =>
    Object.values(items || {}).reduce(
      (total, item) => total + Number(item.quantity || 0),
      0
    )

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#263D30]">
      <header className="bg-[#263D30] text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-5 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Utensils size={21} />
            </div>

            <div>
              <h1 className="font-serif text-xl font-bold tracking-wide">
                SAVORI
              </h1>
              <p className="text-xs text-white/60">
                Administrator Dashboard
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl transition"
          >
            <LogOut size={17} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 py-8">
        <div className="mb-8">
          <p className="text-sm text-gray-500 mb-1">
            Dashboard / Overview
          </p>
          <h2 className="text-3xl font-serif font-bold">
            Ringkasan Pesanan
          </h2>
          <p className="text-sm text-gray-500 mt-2">
            Selamat datang, Administrator.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            {
              title: 'Total Pesanan',
              value: stats.total,
              icon: ShoppingBag,
              color: 'bg-blue-50 text-blue-700'
            },
            {
              title: 'Menunggu',
              value: stats.waiting,
              icon: Clock,
              color: 'bg-amber-50 text-amber-700'
            },
            {
              title: 'Diproses',
              value: stats.processing,
              icon: ChefHat,
              color: 'bg-purple-50 text-purple-700'
            },
            {
              title: 'Selesai',
              value: stats.completed,
              icon: CheckCircle2,
              color: 'bg-green-50 text-green-700'
            }
          ].map((item) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.color}`}>
                  <Icon size={21} />
                </div>

                <p className="text-sm text-gray-500 mt-4">
                  {item.title}
                </p>

                <p className="text-3xl font-bold mt-1">
                  {item.value}
                </p>
              </div>
            )
          })}
        </div>

        {error && (
          <div className="mb-5 bg-red-50 text-red-700 rounded-xl p-4 text-sm flex items-center gap-2">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-5 md:p-6 border-b border-gray-100">
            <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
              <div>
                <h3 className="text-xl font-semibold">
                  Daftar Pesanan
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  Pesanan diperbarui secara realtime.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari pesanan..."
                    className="w-full sm:w-56 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#263D30]"
                  />
                </div>

                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none"
                >
                  <option value="Semua">Semua Status</option>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center text-gray-400">
              <RefreshCw className="animate-spin mx-auto mb-3" size={25} />
              Memuat pesanan...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-20 text-center">
              <ShoppingBag
                size={40}
                className="mx-auto text-gray-300 mb-3"
              />
              <p className="font-medium text-gray-600">
                Belum ada pesanan ditemukan
              </p>
              <p className="text-sm text-gray-400 mt-1">
                Pesanan baru akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8F7F2] text-gray-500">
                  <tr>
                    <th className="px-5 py-4 font-medium">Pesanan</th>
                    <th className="px-5 py-4 font-medium">Pelanggan</th>
                    <th className="px-5 py-4 font-medium">Meja</th>
                    <th className="px-5 py-4 font-medium">Total</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                    <th className="px-5 py-4 font-medium">Detail</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="font-semibold">
                          {order.orderNumber || '-'}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDate(order.createdAt)}
                        </p>
                      </td>

                      <td className="px-5 py-4 font-medium">
                        {order.customer?.name || '-'}
                      </td>

                      <td className="px-5 py-4">
                        Meja {order.customer?.tableNumber || '-'}
                      </td>

                      <td className="px-5 py-4 font-semibold whitespace-nowrap">
                        {formatRupiah(order.totalPrice)}
                      </td>

                      <td className="px-5 py-4">
                        <select
                          value={order.status || 'Menunggu'}
                          disabled={updatingId === order.id}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value)
                          }
                          className={`text-xs font-semibold px-3 py-2 rounded-full border-0 outline-none cursor-pointer disabled:opacity-50 ${STATUS_COLORS[order.status] || 'bg-gray-100 text-gray-700'}`}
                        >
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-5 py-4">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-2 rounded-lg bg-[#F1F2EB] hover:bg-[#E5E8DC] transition"
                          title="Lihat detail"
                        >
                          <Eye size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="px-5 py-4 border-t border-gray-100 text-xs text-gray-400">
            Menampilkan {filteredOrders.length} dari {orders.length} pesanan
          </div>
        </section>

        <p className="text-xs text-gray-400 text-center mt-8">
          SAVORI Web · Realtime Order Management
        </p>
      </main>

      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-3xl max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-gray-100 flex justify-between items-start">
              <div>
                <p className="text-xs text-gray-400">Detail Pesanan</p>
                <h3 className="text-2xl font-bold mt-1">
                  {selectedOrder.orderNumber}
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  {formatDate(selectedOrder.createdAt)}
                </p>
              </div>

              <button
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-xl hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#F8F7F2] rounded-xl p-4">
                  <p className="text-xs text-gray-500">Pelanggan</p>
                  <p className="font-semibold mt-1">
                    {selectedOrder.customer?.name || '-'}
                  </p>
                </div>

                <div className="bg-[#F8F7F2] rounded-xl p-4">
                  <p className="text-xs text-gray-500">Nomor Meja</p>
                  <p className="font-semibold mt-1">
                    {selectedOrder.customer?.tableNumber || '-'}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-3">Daftar Menu</h4>

                <div className="space-y-3">
                  {Object.entries(selectedOrder.items || {}).map(
                    ([id, item]) => (
                      <div key={id} className="flex justify-between gap-4">
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-xs text-gray-400">
                            {item.quantity} × {formatRupiah(item.price)}
                          </p>
                        </div>

                        <p className="font-semibold whitespace-nowrap">
                          {formatRupiah(item.price * item.quantity)}
                        </p>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 flex justify-between items-center">
                <span className="font-semibold">Total Pembayaran</span>
                <span className="text-xl font-bold text-[#263D30]">
                  {formatRupiah(selectedOrder.totalPrice)}
                </span>
              </div>

              <div className="bg-[#F8F7F2] rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">
                  Catatan Pelanggan
                </p>
                <p className="text-sm">
                  {selectedOrder.customer?.notes || 'Tidak ada catatan.'}
                </p>
              </div>

              <div>
                <label className="text-sm font-semibold block mb-2">
                  Ubah Status Pesanan
                </label>

                <select
                  value={selectedOrder.status || 'Menunggu'}
                  disabled={updatingId === selectedOrder.id}
                  onChange={(e) =>
                    handleStatusChange(selectedOrder.id, e.target.value)
                  }
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-[#263D30]"
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdminApp() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser && currentUser.uid === ADMIN_UID) {
        setUser(currentUser)
      } else {
        setUser(null)

        if (currentUser) {
          await signOut(auth)
        }
      }

      setChecking(false)
    })

    return () => unsubscribe()
  }, [])

  if (checking) {
    return (
      <div className="min-h-screen bg-[#F8F7F2] flex items-center justify-center">
        <RefreshCw className="animate-spin text-[#263D30]" size={30} />
      </div>
    )
  }

  return user ? <AdminDashboard user={user} /> : <LoginPage />
}
