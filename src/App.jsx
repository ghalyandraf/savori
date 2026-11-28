
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Search, ShoppingBag, Plus, Minus, X, ArrowRight,
  Utensils, Clock3, Star, Leaf, Coffee,
  ChefHat, CheckCircle2, Trash2
} from 'lucide-react'

import { customerAuth, customerDatabase } from './firebase/config'
import {
  get,
  onValue,
  push,
  ref,
  update,
} from 'firebase/database'
import {
  onAuthStateChanged,
  signInAnonymously,
} from 'firebase/auth'

const categories = [
  { id: 'all', name: 'Semua', icon: Utensils },
  { id: 'main', name: 'Makanan', icon: ChefHat },
  { id: 'snack', name: 'Camilan', icon: Leaf },
  { id: 'drink', name: 'Minuman', icon: Coffee },
]

const foods = [
  {
    id: 1,
    name: 'Nasi Goreng Spesial',
    description: 'Nasi goreng dengan telur, ayam, dan kerupuk.',
    price: 18000,
    category: 'main',
    rating: 4.9,
    time: '15-20 min',
    image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=700&q=85',
    tag: 'Best Seller',
  },
  {
    id: 2,
    name: 'Chicken Teriyaki',
    description: 'Ayam panggang saus teriyaki dengan nasi hangat.',
    price: 25000,
    category: 'main',
    rating: 4.8,
    time: '20 min',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=700&q=85',
    tag: 'Popular',
  },
  {
    id: 3,
    name: 'Beef Rice Bowl',
    description: 'Irisan daging sapi dengan saus gurih spesial.',
    price: 28000,
    category: 'main',
    rating: 4.9,
    time: '20 min',
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=700&q=85',
    tag: null,
  },
  {
    id: 4,
    name: 'Crispy Chicken',
    description: 'Ayam crispy renyah dengan saus pilihan.',
    price: 22000,
    category: 'main',
    rating: 4.7,
    time: '15 min',
    image: 'https://images.unsplash.com/photo-1562967914-608f82629710?w=700&q=85',
    tag: null,
  },
  {
    id: 5,
    name: 'French Fries',
    description: 'Kentang goreng renyah dengan taburan bumbu.',
    price: 12000,
    category: 'snack',
    rating: 4.8,
    time: '10 min',
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=700&q=85',
    tag: 'Favorite',
  },
  {
    id: 6,
    name: 'Chicken Wings',
    description: 'Sayap ayam dengan saus BBQ pilihan.',
    price: 20000,
    category: 'snack',
    rating: 4.9,
    time: '15 min',
    image: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=700&q=85',
    tag: null,
  },
  {
    id: 7,
    name: 'Iced Matcha Latte',
    description: 'Matcha premium dengan susu creamy.',
    price: 18000,
    category: 'drink',
    rating: 4.9,
    time: '5 min',
    image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=700&q=85',
    tag: 'Popular',
  },
  {
    id: 8,
    name: 'Iced Coffee',
    description: 'Kopi susu dingin dengan rasa seimbang.',
    price: 15000,
    category: 'drink',
    rating: 4.8,
    time: '5 min',
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=700&q=85',
    tag: null,
  },
]

const rupiah = (number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(number)

export default function App() {
  // MENU
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')

  // KERANJANG
  const [cart, setCart] = useState([])
  const [cartOpen, setCartOpen] = useState(false)

  // CHECKOUT
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [tableNumber, setTableNumber] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  // AUTENTIKASI PELANGGAN
  const [customerUid, setCustomerUid] = useState('')
  const [authReady, setAuthReady] = useState(false)

  // TRACKING PESANAN
  const [trackingOpen, setTrackingOpen] = useState(false)
  const [trackingLookupInput, setTrackingLookupInput] = useState('')
  const [trackingOrderId, setTrackingOrderId] = useState('')
  const [trackingOrder, setTrackingOrder] = useState(null)
  const [trackingLoading, setTrackingLoading] = useState(false)
  const [trackingError, setTrackingError] = useState('')

  // REFERENSI ANIMASI
  const desktopCartRef = useRef(null)
  const mobileCartRef = useRef(null)
  const animationTimeouts = useRef([])
  const anonymousSignInStarted = useRef(false)

  // AUTENTIKASI ANONIM FIREBASE KHUSUS PELANGGAN
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(customerAuth, async (user) => {
      if (user?.isAnonymous) {
        setCustomerUid(user.uid)
        setAuthReady(true)
        return
      }

      setAuthReady(false)
      setCustomerUid('')

      if (!anonymousSignInStarted.current) {
        anonymousSignInStarted.current = true

        try {
          await signInAnonymously(customerAuth)
        } catch (error) {
          console.error('Anonymous authentication error:', error)
          setSubmitError(
            'Gagal membuat sesi pelanggan. Silakan muat ulang halaman.'
          )
          anonymousSignInStarted.current = false
        }
      }
    })

    return () => unsubscribe()
  }, [])

  // REALTIME TRACKING LISTENER
  useEffect(() => {
    if (!trackingOrderId || !customerUid) return

    const orderRef = ref(
      customerDatabase,
      `orders/${trackingOrderId}`
    )

    const unsubscribe = onValue(
      orderRef,
      (snapshot) => {
        const data = snapshot.val()

        if (!data || data.ownerUid !== customerUid) {
          setTrackingOrder(null)
          setTrackingError(
            'Pesanan tidak ditemukan atau tidak dapat diakses.'
          )
          return
        }

        setTrackingOrder(data)
        setTrackingError('')
      },
      (error) => {
        console.error('Tracking error:', error)
        setTrackingError('Tidak dapat mengambil status pesanan.')
      }
    )

    return () => unsubscribe()
  }, [trackingOrderId, customerUid])

  // BERSIHKAN ANIMASI SAAT KOMPONEN DITUTUP
  useEffect(() => {
    return () => {
      animationTimeouts.current.forEach(clearTimeout)
    }
  }, [])

  // FILTER MENU
  const filteredFoods = useMemo(() => {
    return foods.filter((food) => {
      const categoryMatch =
        activeCategory === 'all' || food.category === activeCategory

      const searchMatch =
        food.name.toLowerCase().includes(search.toLowerCase())

      return categoryMatch && searchMatch
    })
  }, [activeCategory, search])

  // TOTAL ITEM
  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  )

  // TOTAL HARGA
  const totalPrice = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  )

  // TAMBAH KE KERANJANG
  const addToCart = (food) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === food.id)

      if (existing) {
        return current.map((item) =>
          item.id === food.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }

      return [...current, { ...food, quantity: 1 }]
    })
  }

  // ANIMASI GAMBAR MAKANAN MENUJU KERANJANG
  const handleAddToCart = (food, event) => {
    const button = event.currentTarget
    const foodCard = button.closest('.menu-card')
    const foodImage = foodCard?.querySelector('.food-image')

    const isMobile = window.matchMedia('(max-width: 767px)').matches

    const cartTarget = isMobile
      ? mobileCartRef.current
      : desktopCartRef.current

    if (
      foodImage &&
      cartTarget &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const start = foodImage.getBoundingClientRect()
      const end = cartTarget.getBoundingClientRect()

      const flyingImage = foodImage.cloneNode(true)

      const startX = start.left + start.width / 2
      const startY = start.top + start.height / 2
      const endX = end.left + end.width / 2
      const endY = end.top + end.height / 2

      Object.assign(flyingImage.style, {
        position: 'fixed',
        left: `${startX - 35}px`,
        top: `${startY - 35}px`,
        width: '70px',
        height: '70px',
        objectFit: 'cover',
        borderRadius: '16px',
        zIndex: '99999',
        pointerEvents: 'none',
        margin: '0',
        opacity: '1',
        transform: 'rotate(0deg) scale(1)',
        boxShadow: '0 12px 30px rgba(0,0,0,0.25)',
        transition: 'none',
      })

      document.body.appendChild(flyingImage)
      flyingImage.getBoundingClientRect()

      requestAnimationFrame(() => {
        Object.assign(flyingImage.style, {
          left: `${endX - 18}px`,
          top: `${endY - 18}px`,
          width: '36px',
          height: '36px',
          opacity: '0.25',
          borderRadius: '50%',
          transform: 'rotate(360deg) scale(0.25)',
          transition: [
            'left 700ms cubic-bezier(0.22, 1, 0.36, 1)',
            'top 700ms cubic-bezier(0.22, 1, 0.36, 1)',
            'width 700ms ease',
            'height 700ms ease',
            'opacity 700ms ease',
            'transform 700ms ease',
            'border-radius 700ms ease',
          ].join(', '),
        })
      })

      cartTarget.animate(
        [
          { transform: 'scale(1) rotate(0deg)' },
          { transform: 'scale(1.22) rotate(-8deg)' },
          { transform: 'scale(0.95) rotate(5deg)' },
          { transform: 'scale(1.08) rotate(-3deg)' },
          { transform: 'scale(1) rotate(0deg)' },
        ],
        {
          duration: 550,
          easing: 'ease-out',
        }
      )

      const timeoutId = setTimeout(() => {
        flyingImage.remove()
      }, 800)

      animationTimeouts.current.push(timeoutId)
    }

    addToCart(food)
  }

  // UBAH JUMLAH ITEM
  const changeQuantity = (id, amount) => {
    setCart((current) =>
      current
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity + amount }
            : item
        )
        .filter((item) => item.quantity > 0)
    )
  }

  // CARI PESANAN BERDASARKAN NOMOR
  const findOrderByNumber = async (event) => {
    event.preventDefault()

    const code = trackingLookupInput.trim().toUpperCase()

    if (!code || !customerUid) return

    setTrackingLoading(true)
    setTrackingError('')
    setTrackingOrder(null)
    setTrackingOrderId('')

    try {
      const snapshot = await get(
        ref(customerDatabase, `orderLookup/${code}`)
      )

      const lookup = snapshot.val()

      if (!lookup || lookup.ownerUid !== customerUid) {
        setTrackingError(
          'Pesanan tidak ditemukan atau dibuat dari perangkat lain.'
        )
        return
      }

      setTrackingOrderId(lookup.orderId)
    } catch (error) {
      console.error('Order lookup error:', error)

      setTrackingError(
        'Pesanan tidak ditemukan atau tidak dapat diakses dari perangkat ini.'
      )
    } finally {
      setTrackingLoading(false)
    }
  }

  // BUKA TRACKING DAN AMBIL PESANAN TERAKHIR
  const openTracking = () => {
    setTrackingError('')
    setTrackingOpen(true)

    const savedOrder = localStorage.getItem('savoriLastOrder')

    if (savedOrder) {
      try {
        const parsed = JSON.parse(savedOrder)

        setTrackingLookupInput(parsed.orderNumber || '')
        setTrackingOrderId(parsed.orderId || '')
      } catch {
        localStorage.removeItem('savoriLastOrder')
      }
    } else {
      setTrackingLookupInput('')
      setTrackingOrderId('')
      setTrackingOrder(null)
    }
  }

  // SIMPAN PESANAN KE FIREBASE
  const submitOrder = async (event) => {
    event.preventDefault()

    if (
      !customerName.trim() ||
      customerName.trim().length < 2 ||
      !tableNumber ||
      cart.length === 0 ||
      isSubmitting
    ) {
      return
    }

    if (!authReady || !customerUid) {
      setSubmitError(
        'Identitas pelanggan belum siap. Coba beberapa saat lagi.'
      )
      return
    }

    setIsSubmitting(true)
    setSubmitError('')

    try {
      const orderRef = push(ref(customerDatabase, 'orders'))

      const generatedOrder =
        `SV-${Math.random().toString(36).slice(2, 8).padEnd(6, '0').toUpperCase()}`

      const orderItems = Object.fromEntries(
        cart.map((item) => [
          String(item.id),
          {
            name: item.name,
            price: item.price,
            quantity: item.quantity,
          },
        ])
      )

      const orderData = {
        orderNumber: generatedOrder,
        ownerUid: customerUid,
        customer: {
          name: customerName.trim(),
          tableNumber,
          notes: notes.trim(),
        },
        items: orderItems,
        totalPrice,
        status: 'Menunggu',
        createdAt: Date.now(),
      }

      // SIMPAN ORDER DAN INDEX PENCARIAN SECARA BERSAMAAN
      await update(ref(customerDatabase), {
        [`orders/${orderRef.key}`]: orderData,
        [`orderLookup/${generatedOrder}`]: {
          orderId: orderRef.key,
          ownerUid: customerUid,
        },
      })

      // SIMPAN PESANAN TERAKHIR DI BROWSER
      localStorage.setItem(
        'savoriLastOrder',
        JSON.stringify({
          orderNumber: generatedOrder,
          orderId: orderRef.key,
        })
      )

      // BUKA TRACKING OTOMATIS SETELAH CHECKOUT
      setTrackingLookupInput(generatedOrder)
      setTrackingOrderId(orderRef.key)
      setTrackingOrder(null)
      setTrackingError('')
      setTrackingOpen(true)

      // RESET CHECKOUT DAN KERANJANG
      setCart([])
      setCheckoutOpen(false)
      setCartOpen(false)
      setCustomerName('')
      setTableNumber('')
      setNotes('')
    } catch (error) {
      console.error('Firebase order error:', error)

      setSubmitError(
        `Pesanan gagal dikirim. ${error.code || error.message}`
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // BUKA CHECKOUT
  const openCheckout = () => {
    setCartOpen(false)
    setSubmitError('')
    setCheckoutOpen(true)
  }

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#263D30]">

      {/* NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-[#263D30]/10 bg-[#F8F7F2]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 lg:px-8">

          <a href="#" className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#263D30] text-[#E9D7AD]">
              <Utensils size={21} />
            </div>
            <div>
              <h1 className="serif text-2xl font-bold tracking-[2px]">
                SAVORI
              </h1>
              <p className="-mt-1 text-[9px] tracking-[2px] text-[#8B8C7F]">
                A TASTE WORTH REMEMBERING
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-8 text-sm font-medium md:flex">
            <a href="#home" className="transition hover:text-[#B28A4C]">Home</a>
            <a href="#menu" className="transition hover:text-[#B28A4C]">Our Menu</a>
            <a href="#about" className="transition hover:text-[#B28A4C]">About</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={openTracking}
              className="rounded-full border border-[#263D30]/20 px-3 py-3 text-xs font-bold transition hover:bg-[#EDEDE4] sm:px-4 sm:text-sm"
            >
              Lacak Pesanan
            </button>

            <button
              ref={desktopCartRef}
              data-cart-target="true"
              onClick={() => setCartOpen(true)}
              className="relative flex h-11 items-center gap-2 rounded-full bg-[#263D30] px-4 text-white transition hover:bg-[#354E3E]"
            >
              <ShoppingBag size={18} />
              <span className="hidden text-sm font-medium sm:inline">My Cart</span>
              {totalItems > 0 && (
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D5A45A] px-1 text-xs font-bold text-[#263D30]">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <main id="home" className="mx-auto max-w-7xl px-5 pb-20 pt-8 lg:px-8">

        <section className="relative overflow-hidden rounded-[28px] bg-[#263D30]">
          <div className="grid min-h-[390px] items-center md:grid-cols-2">

            <div className="relative z-10 px-7 py-12 md:px-12 lg:px-16">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs tracking-wide text-[#E9D7AD]">
                <span className="h-2 w-2 rounded-full bg-[#D5A45A]" />
                GOOD FOOD, BETTER MOMENTS
              </div>

              <h2 className="serif max-w-lg text-4xl leading-tight text-[#F7F2E8] md:text-5xl lg:text-[58px]">
                Every bite tells a <span className="italic text-[#D5A45A]">story.</span>
              </h2>

              <p className="mt-5 max-w-md text-sm leading-7 text-white/65 md:text-base">
                Temukan makanan favoritmu dan nikmati pengalaman bersantap
                yang lebih mudah bersama SAVORI.
              </p>

              <a
                href="#menu"
                className="mt-8 inline-flex items-center gap-3 rounded-full bg-[#D5A45A] px-7 py-4 text-sm font-bold text-[#263D30] transition hover:bg-[#E4BB78]"
              >
                Explore Our Menu <ArrowRight size={17} />
              </a>
            </div>

            <div className="relative h-[260px] md:h-full">
              <div className="absolute inset-0 bg-gradient-to-r from-[#263D30] via-transparent to-transparent md:z-10" />
              <img
                src="https://images.unsplash.com/photo-1547592180-85f173990554?w=1100&q=90"
                alt="Hidangan spesial SAVORI"
                className="h-full w-full object-cover"
              />
              <div className="absolute bottom-6 right-6 z-20 rounded-2xl border border-white/30 bg-white/90 p-4 shadow-xl backdrop-blur">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Star size={16} fill="#D5A45A" color="#D5A45A" />
                  4.9 / 5.0
                </div>
                <p className="mt-1 text-xs text-gray-500">Customer favorites</p>
              </div>
            </div>
          </div>
        </section>

        {/* INFO STRIP */}
        <section className="my-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { icon: Clock3, title: 'Freshly Prepared', desc: 'Dibuat setelah dipesan' },
            { icon: ChefHat, title: 'Quality Ingredients', desc: 'Bahan pilihan berkualitas' },
            { icon: Leaf, title: 'Made With Care', desc: 'Disajikan dengan sepenuh hati' },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-4 rounded-2xl border border-[#263D30]/10 bg-white p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF0E8] text-[#526B4F]">
                <item.icon size={21} />
              </div>
              <div>
                <h3 className="text-sm font-bold">{item.title}</h3>
                <p className="mt-1 text-xs text-[#929489]">{item.desc}</p>
              </div>
            </div>
          ))}
        </section>

        {/* MENU HEADER */}
        <section id="menu" className="scroll-mt-28 pt-8">

          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[3px] text-[#B28A4C]">
                Discover Our Menu
              </p>
              <h2 className="serif text-4xl font-bold md:text-5xl">
                Made for your <span className="italic text-[#B28A4C]">cravings.</span>
              </h2>
              <p className="mt-3 text-sm text-[#929489]">
                Pilih hidangan favoritmu hari ini.
              </p>
            </div>

            <div className="flex h-12 w-full items-center gap-3 rounded-full border border-[#263D30]/10 bg-white px-5 md:max-w-[300px]">
              <Search size={18} className="text-[#929489]" />
              <input
                type="text"
                placeholder="Cari makanan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#B1B1A7]"
              />
              {search && (
                <button onClick={() => setSearch('')}>
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* CATEGORY */}
          <div className="mt-8 flex gap-3 overflow-x-auto pb-3">
            {categories.map((category) => {
              const Icon = category.icon
              const active = activeCategory === category.id

              return (
                <button
                  key={category.id}
                  onClick={() => setActiveCategory(category.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#263D30] text-white shadow-lg'
                      : 'border border-[#263D30]/10 bg-white text-[#657064] hover:border-[#263D30]/40'
                  }`}
                >
                  <Icon size={16} />
                  {category.name}
                </button>
              )
            })}
          </div>

          {/* FOOD GRID */}
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredFoods.map((food) => (
              <article
                key={food.id}
                className="menu-card fade-in overflow-hidden rounded-[22px] border border-[#263D30]/5 bg-white"
              >
                <div className="group relative h-52 overflow-hidden">
                  <img
                    src={food.image}
                    alt={food.name}
                    loading="lazy"
                    className="food-image h-full w-full object-cover transition duration-500 group-hover:scale-110"
                  />

                  {food.tag && (
                    <span className="absolute left-4 top-4 rounded-full bg-[#263D30] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[#F1D8A8]">
                      {food.tag}
                    </span>
                  )}

                  <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold">
                    <Star size={13} fill="#D5A45A" color="#D5A45A" />
                    {food.rating}
                  </div>
                </div>

                <div className="p-5">
                  <h3 className="serif text-xl font-bold">{food.name}</h3>
                  <p className="mt-2 min-h-10 text-xs leading-5 text-[#929489]">
                    {food.description}
                  </p>

                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-[#929489]">Price</p>
                      <p className="mt-1 text-base font-bold">
                        {rupiah(food.price)}
                      </p>
                    </div>

                    <button
                      onClick={(event) => handleAddToCart(food, event)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-[#263D30] text-white transition hover:bg-[#D5A45A] hover:text-[#263D30] active:scale-90"
                      aria-label={`Tambah ${food.name} ke keranjang`}
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {filteredFoods.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#263D30]/20 py-16 text-center">
              <Search size={32} className="mx-auto text-[#929489]" />
              <h3 className="mt-4 font-bold">Menu tidak ditemukan</h3>
              <p className="mt-2 text-sm text-[#929489]">
                Coba gunakan kata pencarian lainnya.
              </p>
            </div>
          )}
        </section>

        {/* ABOUT */}
        <section id="about" className="mt-24 rounded-[28px] bg-[#EDEDE4] px-7 py-12 text-center md:px-20">
          <p className="text-xs font-bold uppercase tracking-[3px] text-[#B28A4C]">
            Our Philosophy
          </p>
          <h2 className="serif mt-4 text-3xl font-bold md:text-4xl">
            More than just a meal.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#7D8275]">
            Kami percaya bahwa makanan bukan hanya tentang rasa,
            tetapi juga tentang pengalaman, kebersamaan, dan momen
            yang layak dikenang.
          </p>
          <p className="serif mt-7 text-xl italic text-[#526B4F]">
            SAVORI — A taste worth remembering.
          </p>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#263D30]/10 px-5 py-8 text-center">
        <h2 className="serif text-2xl font-bold tracking-[3px]">SAVORI</h2>
        <p className="mt-2 text-xs text-[#929489]">
          © 2026 SAVORI. All rights reserved.
        </p>
      </footer>

      {/* FLOATING CART MOBILE */}
      {totalItems > 0 && (
        <button
          ref={mobileCartRef}
          data-cart-target="true"
          onClick={() => setCartOpen(true)}
          className="fixed bottom-5 left-5 right-5 z-30 flex items-center justify-between rounded-2xl bg-[#263D30] px-5 py-4 text-white shadow-2xl md:hidden"
        >
          <span className="flex items-center gap-3 text-sm font-semibold">
            <ShoppingBag size={19} />
            {totalItems} item dalam keranjang
          </span>
          <span className="font-bold">{rupiah(totalPrice)}</span>
        </button>
      )}

      {/* CART DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setCartOpen(false)}
            aria-label="Tutup keranjang"
          />

          <aside className="relative flex h-full w-full max-w-md flex-col bg-[#F8F7F2] shadow-2xl fade-in">
            <div className="flex items-center justify-between border-b border-[#263D30]/10 p-6">
              <div>
                <h2 className="serif text-2xl font-bold">Your Cart</h2>
                <p className="mt-1 text-xs text-[#929489]">
                  {totalItems} item dipilih
                </p>
              </div>
              <button onClick={() => setCartOpen(false)} className="rounded-full p-2 hover:bg-black/5">
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag size={42} className="text-[#A7AA9C]" />
                  <h3 className="mt-4 font-bold">Keranjang masih kosong</h3>
                  <p className="mt-2 text-sm text-[#929489]">
                    Yuk, pilih makanan favoritmu.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div key={item.id} className="flex gap-4 rounded-2xl bg-white p-3">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-20 w-20 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold">{item.name}</h3>
                        <p className="mt-1 text-sm font-semibold text-[#B28A4C]">
                          {rupiah(item.price)}
                        </p>
                        <div className="mt-3 flex items-center gap-3">
                          <button
                            onClick={() => changeQuantity(item.id, -1)}
                            className="rounded-full border border-[#263D30]/10 p-1.5"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="text-sm font-bold">{item.quantity}</span>
                          <button
                            onClick={() => changeQuantity(item.id, 1)}
                            className="rounded-full border border-[#263D30]/10 p-1.5"
                          >
                            <Plus size={13} />
                          </button>
                          <button
                            onClick={() => changeQuantity(item.id, -item.quantity)}
                            className="ml-auto p-1.5 text-red-400"
                            aria-label={`Hapus ${item.name}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-[#263D30]/10 bg-white p-6">
                <div className="mb-5 flex justify-between">
                  <span className="text-sm text-[#929489]">Total pembayaran</span>
                  <span className="text-xl font-bold">{rupiah(totalPrice)}</span>
                </div>
                <button
                  onClick={openCheckout}
                  className="flex w-full items-center justify-center gap-3 rounded-full bg-[#263D30] py-4 text-sm font-bold text-white transition hover:bg-[#354E3E]"
                >
                  Lanjut Checkout <ArrowRight size={17} />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* CHECKOUT */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-md rounded-[25px] bg-[#F8F7F2] p-6 shadow-2xl fade-in">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[2px] text-[#B28A4C]">
                  Almost there
                </p>
                <h2 className="serif mt-1 text-2xl font-bold">Checkout</h2>
              </div>
              <button
                onClick={() => setCheckoutOpen(false)}
                disabled={isSubmitting}
                className="rounded-full p-2 hover:bg-black/5 disabled:opacity-50"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={submitOrder} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Nama pelanggan <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={60}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Masukkan nama kamu"
                  className="w-full rounded-xl border border-[#263D30]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#526B4F]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Nomor meja <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  className="w-full rounded-xl border border-[#263D30]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#526B4F]"
                >
                  <option value="">Pilih nomor meja</option>
                  {Array.from({ length: 20 }, (_, i) => (
                    <option key={i + 1} value={String(i + 1).padStart(2, '0')}>
                      Meja {String(i + 1).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Catatan pesanan
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={300}
                  placeholder="Contoh: Tidak pedas, tanpa bawang..."
                  rows={3}
                  className="w-full resize-none rounded-xl border border-[#263D30]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#526B4F]"
                />
              </div>

              <div className="rounded-xl bg-[#EDEDE4] p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-[#777D70]">Jumlah item</span>
                  <span className="font-bold">{totalItems} item</span>
                </div>
                <div className="mt-3 flex justify-between">
                  <span className="text-sm font-semibold">Total</span>
                  <span className="text-lg font-bold">{rupiah(totalPrice)}</span>
                </div>
              </div>

              {!authReady && (
                <p className="text-xs text-[#929489]">
                  Menyiapkan sesi pelanggan...
                </p>
              )}

              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !authReady}
                className="w-full rounded-full bg-[#263D30] py-4 text-sm font-bold text-white transition hover:bg-[#354E3E] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? 'Mengirim Pesanan...'
                  : !authReady
                    ? 'Menyiapkan...'
                    : `Konfirmasi Pesanan · ${rupiah(totalPrice)}`}
              </button>

              <p className="text-center text-[11px] text-[#929489]">
                Nama dan nomor meja wajib diisi.
              </p>
            </form>
          </div>
        </div>
      )}

      {/* LIVE ORDER TRACKING */}
      {trackingOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-md rounded-[25px] bg-[#F8F7F2] p-6 shadow-2xl fade-in">

            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[2px] text-[#B28A4C]">
                  SAVORI ORDER
                </p>
                <h2 className="serif mt-1 text-2xl font-bold">
                  Lacak Pesanan
                </h2>
              </div>

              <button
                onClick={() => setTrackingOpen(false)}
                className="rounded-full p-2 hover:bg-black/5"
                aria-label="Tutup tracking"
              >
                <X size={21} />
              </button>
            </div>

            {/* FORM PENCARIAN */}
            <form onSubmit={findOrderByNumber} className="flex gap-2">
              <input
                value={trackingLookupInput}
                onChange={(e) =>
                  setTrackingLookupInput(e.target.value.toUpperCase())
                }
                placeholder="Contoh: SV-5HUZ4T"
                maxLength={9}
                className="min-w-0 flex-1 rounded-xl border border-[#263D30]/15 bg-white px-4 py-3 text-sm font-semibold tracking-wider outline-none focus:border-[#526B4F]"
              />

              <button
                type="submit"
                disabled={trackingLoading || !authReady}
                className="rounded-xl bg-[#263D30] px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                {trackingLoading ? '...' : 'Cari'}
              </button>
            </form>

            {trackingError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                {trackingError}
              </div>
            )}

            {/* DETAIL PESANAN */}
            {trackingOrder && (
              <div className="mt-6">

                <div className="rounded-2xl bg-[#263D30] p-5 text-white">
                  <p className="text-xs text-white/60">NOMOR PESANAN</p>

                  <h3 className="mt-1 text-2xl font-bold tracking-wider">
                    {trackingOrder.orderNumber}
                  </h3>

                  <div className="mt-4 flex justify-between border-t border-white/15 pt-4 text-sm">
                    <span className="text-white/70">
                      {trackingOrder.customer?.name}
                    </span>
                    <span>
                      Meja {trackingOrder.customer?.tableNumber}
                    </span>
                  </div>
                </div>

                {/* STATUS PESANAN */}
                <div className="mt-6">
                  <h3 className="text-lg font-bold">Status Pesanan</h3>

                  <p className="mt-1 text-xs text-[#929489]">
                    Status diperbarui otomatis oleh restoran.
                  </p>

                  {trackingOrder.status === 'Dibatalkan' ? (
                    <div className="mt-5 rounded-xl bg-red-50 p-4 text-red-700">
                      <p className="font-bold">Pesanan dibatalkan</p>
                      <p className="mt-1 text-sm">
                        Silakan hubungi pihak restoran untuk informasi lebih lanjut.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-6 space-y-5">
                      {[
                        {
                          status: 'Menunggu',
                          title: 'Pesanan diterima',
                          description: 'Pesanan berhasil dikirim ke restoran.',
                        },
                        {
                          status: 'Dikonfirmasi',
                          title: 'Pesanan dikonfirmasi',
                          description: 'Restoran telah mengonfirmasi pesananmu.',
                        },
                        {
                          status: 'Diproses',
                          title: 'Sedang disiapkan',
                          description: 'Dapur sedang menyiapkan makananmu.',
                        },
                        {
                          status: 'Siap Diambil',
                          title: 'Pesanan siap diambil',
                          description: 'Makananmu sudah siap disajikan.',
                        },
                        {
                          status: 'Selesai',
                          title: 'Pesanan selesai',
                          description: 'Selamat menikmati makananmu!',
                        },
                      ].map((step, index, steps) => {
                        const currentIndex = steps.findIndex(
                          (item) => item.status === trackingOrder.status
                        )

                        const completed = index <= currentIndex
                        const active = index === currentIndex

                        return (
                          <div key={step.status} className="flex gap-4">
                            <div className="flex flex-col items-center">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                  completed
                                    ? 'bg-[#263D30] text-white'
                                    : 'border-2 border-[#D8D9CE] text-[#A5A79B]'
                                }`}
                              >
                                {completed ? (
                                  <CheckCircle2 size={19} />
                                ) : (
                                  <span className="text-xs font-bold">
                                    {index + 1}
                                  </span>
                                )}
                              </div>

                              {index !== steps.length - 1 && (
                                <div
                                  className={`mt-1 min-h-8 w-[2px] ${
                                    index < currentIndex
                                      ? 'bg-[#263D30]'
                                      : 'bg-[#D8D9CE]'
                                  }`}
                                />
                              )}
                            </div>

                            <div className="pb-3">
                              <p
                                className={`text-sm font-bold ${
                                  active
                                    ? 'text-[#263D30]'
                                    : completed
                                      ? 'text-[#526B4F]'
                                      : 'text-[#A5A79B]'
                                }`}
                              >
                                {step.title}
                              </p>

                              <p className="mt-1 text-xs leading-5 text-[#929489]">
                                {step.description}
                              </p>

                              {active && (
                                <span className="mt-2 inline-block rounded-full bg-[#E5EBDD] px-3 py-1 text-[10px] font-bold text-[#526B4F]">
                                  STATUS SAAT INI
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* TOTAL PEMBAYARAN */}
                <div className="mt-5 rounded-xl bg-[#EDEDE4] p-4">
                  <p className="text-xs text-[#929489]">
                    Total pembayaran
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    {rupiah(trackingOrder.totalPrice)}
                  </p>
                </div>
              </div>
            )}

            {/* EMPTY STATE */}
            {!trackingOrder && !trackingError && (
              <div className="py-10 text-center">
                <ShoppingBag size={36} className="mx-auto text-[#A7AA9C]" />

                <p className="mt-3 text-sm font-semibold">
                  Masukkan nomor pesanan
                </p>

                <p className="mt-1 text-xs text-[#929489]">
                  Kami akan menampilkan perkembangan pesananmu.
                </p>
              </div>
            )}

            <button
              onClick={() => setTrackingOpen(false)}
              className="mt-6 w-full rounded-full border border-[#263D30]/20 py-3 text-sm font-bold text-[#263D30] transition hover:bg-[#EDEDE4]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

    </div>
  )
}
