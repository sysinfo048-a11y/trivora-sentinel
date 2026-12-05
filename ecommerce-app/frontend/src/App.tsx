import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  ChevronDown,
  Heart,
  Minus,
  Package,
  Play,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from "lucide-react";

interface Product {
  id: string;
  title: string;
  brand: string;
  category: string;
  price: number;
  mrp: number;
  rating: number;
  reviews: number;
  tag: string;
  image: string;
  specs: string[];
}

interface CartEntry {
  product: Product;
  qty: number;
}

interface OrderRecord {
  orderId: string;
  customerName: string;
  address: string;
  paymentMethod: string;
  totalAmount: number;
  items: { id: string; title: string; qty: number; price: number }[];
  status: string;
  createdAt: string;
}

const NAV_LINKS = ["Trending", "Accessories", "Men", "Craft & Quality", "Women"];

const StudioArtwork: React.FC<{ product: Product }> = ({ product }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (
    !imgFailed &&
    (product.id === "nuve-unstructured-blazer" ||
      product.id === "nuve-camel-fedora" ||
      product.id === "nuve-suede-overalls")
  ) {
    return (
      <img
        src={product.image}
        alt={product.title}
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover object-top"
      />
    );
  }

  if (imgFailed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#F7F2EC] to-[#E8DDD0] flex flex-col items-center justify-center p-4 text-center">
        <span className="font-display text-[36px] text-[#3B2314]">
          {product.title.slice(0, 1).toUpperCase()}
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6C62] mt-1">
          {product.brand}
        </span>
      </div>
    );
  }

  if (product.id === "nuve-deep-brown-blazer") {
    return (
      <svg viewBox="0 0 240 260" className="w-48 h-52">
        <rect width="240" height="260" fill="none" />
        {/* Warm knitted turtleneck base */}
        <path d="M92 52 Q120 44 148 52 L152 84 L88 84 Z" fill="#D7C4AE" />
        {/* Deep brown corduroy tailored blazer */}
        <path
          d="M84 68 L48 92 L34 198 L64 202 L72 132 L74 226 L166 226 L168 132 L176 202 L206 198 L192 92 L156 68 L138 78 L120 124 L102 78 Z"
          fill="#6E4B37"
        />
        <path d="M102 78 L120 124 L94 118 Z" fill="#533626" />
        <path d="M138 78 L120 124 L146 118 Z" fill="#533626" />
        <line x1="120" y1="124" x2="120" y2="226" stroke="#3F271B" strokeWidth="2" />
        <circle cx="114" cy="148" r="3.5" fill="#2B1A11" />
        <circle cx="114" cy="176" r="3.5" fill="#2B1A11" />
      </svg>
    );
  }

  if (product.id === "nuve-camel-cropped-jacket") {
    return (
      <svg viewBox="0 0 240 260" className="w-48 h-52">
        <path d="M94 56 Q120 48 146 56 L150 86 L90 86 Z" fill="#E8DDD0" />
        <path
          d="M84 72 L46 96 L36 184 L68 188 L76 130 L78 188 L162 188 L164 130 L172 188 L204 184 L194 96 L156 72 L138 82 L120 112 L102 82 Z"
          fill="#C59B6D"
        />
        <rect x="88" y="132" width="22" height="24" rx="2" fill="#B28759" />
        <rect x="130" y="132" width="22" height="24" rx="2" fill="#B28759" />
        <line x1="120" y1="112" x2="120" y2="188" stroke="#9B7044" strokeWidth="2" />
      </svg>
    );
  }

  if (product.id === "nuve-cashmere-crewneck") {
    return (
      <svg viewBox="0 0 240 260" className="w-48 h-52">
        <path
          d="M84 72 Q120 92 156 72 L192 94 L204 196 L172 200 L164 130 L164 218 L76 218 L76 130 L68 200 L36 196 L48 94 Z"
          fill="#8E796B"
        />
        <path d="M84 72 Q120 98 156 72" fill="none" stroke="#6E5B4F" strokeWidth="6" />
        <rect x="76" y="208" width="88" height="10" fill="#776458" />
      </svg>
    );
  }

  if (product.id === "nuve-gold-watch-ring") {
    return (
      <svg viewBox="0 0 200 180" className="w-40 h-36">
        <defs>
          <linearGradient id="goldCoil" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="45%" stopColor="#D4A449" />
            <stop offset="100%" stopColor="#8F6722" />
          </linearGradient>
        </defs>
        <ellipse cx="100" cy="112" rx="48" ry="18" fill="none" stroke="url(#goldCoil)" strokeWidth="14" />
        <ellipse cx="100" cy="92" rx="46" ry="17" fill="none" stroke="url(#goldCoil)" strokeWidth="14" />
        <ellipse cx="100" cy="64" rx="28" ry="20" fill="url(#goldCoil)" stroke="#7A571A" strokeWidth="2" />
        <ellipse cx="100" cy="64" rx="18" ry="12" fill="#166534" />
        <circle cx="94" cy="60" r="2" fill="#FEF08A" />
        <circle cx="106" cy="60" r="2" fill="#FEF08A" />
      </svg>
    );
  }

  if (product.id === "nuve-saddle-tote") {
    return (
      <svg viewBox="0 0 220 200" className="w-44 h-40">
        <path d="M74 72 C74 34 146 34 146 72" fill="none" stroke="#2D1D14" strokeWidth="8" strokeLinecap="round" />
        <rect x="46" y="70" width="128" height="102" rx="16" fill="#B76D3C" />
        <rect x="46" y="70" width="22" height="102" rx="10" fill="#2D1D14" />
        <rect x="152" y="70" width="22" height="102" rx="10" fill="#2D1D14" />
        <rect x="96" y="70" width="28" height="58" rx="6" fill="#2D1D14" />
        <circle cx="110" cy="116" r="6" fill="#E5B96F" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 140" className="w-44 h-28">
      <ellipse cx="110" cy="74" rx="66" ry="30" fill="none" stroke="#8C4E27" strokeWidth="18" />
      <rect x="78" y="88" width="64" height="10" rx="4" fill="#D4A449" />
    </svg>
  );
};

export function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [outageError, setOutageError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [reelIndex, setReelIndex] = useState<number>(0);
  const [activeTag, setActiveTag] = useState<string>("BESTSELLERS");
  const [openAccordion, setOpenAccordion] = useState<number>(0);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({});
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [wishlistOpen, setWishlistOpen] = useState<boolean>(false);
  const [ordersOpen, setOrdersOpen] = useState<boolean>(false);
  const [promoCode, setPromoCode] = useState<string>("");
  const [promoApplied, setPromoApplied] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customerName, setCustomerName] = useState<string>("Elena Vance");
  const [address, setAddress] = useState<string>("742 Mercer St, SoHo, New York");
  const [orderBanner, setOrderBanner] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);

  const fetchProducts = async (cat = category, q = search) => {
    try {
      const res = await axios.get<{ ok: boolean; items: Product[] }>("/api/products", {
        params: { category: cat, q },
        timeout: 5000,
      });
      setProducts(res.data.items);
      setOutageError(null);
    } catch (err: unknown) {
      const status =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { status?: number } }).response?.status
          : null;
      setOutageError(
        status === 503
          ? "503 Service Unavailable — Nuvé. storefront is temporarily offline."
          : status === 504
          ? "504 Gateway Timeout — Nuvé. website is stuck and taking too long to respond."
          : "Connection Refused — Nuvé. e-commerce server is currently unreachable."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(category, search);
    const t = window.setInterval(() => fetchProducts(category, search), 3500);
    return () => window.clearInterval(t);
  }, [category, search]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) => (c.product.id === product.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.product.id === id ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.qty, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.product.price * c.qty, 0),
    [cart]
  );
  const cartTotal = useMemo(
    () => (promoApplied ? cartSubtotal * 0.8 : cartSubtotal),
    [cartSubtotal, promoApplied]
  );
  const wishlistItems = useMemo(
    () => products.filter((p) => wishlist[p.id]),
    [products, wishlist]
  );

  const featuredWatch = useMemo(
    () => products.find((p) => p.id === "nuve-gold-watch-ring") ?? products[0],
    [products]
  );

  const loadOrders = async () => {
    try {
      const res = await axios.get<{ orders: OrderRecord[] }>("/api/orders");
      setOrders(res.data.orders);
    } catch {
      // ignore if down
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    setPlacingOrder(true);
    try {
      const res = await axios.post<{ orderId: string; totalAmount: number }>("/api/checkout", {
        customerName,
        address,
        paymentMethod: "Apple Pay / Card",
        promoCode: promoApplied ? "NUVE20" : "",
        items: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
      });
      setCart([]);
      setCartOpen(false);
      setOrderBanner(
        `Order ${res.data.orderId} confirmed ($${res.data.totalAmount.toFixed(2)}). Express courier scheduled.`
      );
      await loadOrders();
    } catch {
      setOutageError("503 Service Unavailable — Checkout could not complete.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const scrollToCatalog = (cat: string) => {
    setCategory(cat);
    document.getElementById("nuve-catalog")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-white text-[#231710] flex flex-col">
      {/* Top Nuvé. Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#EFEAE4]">
        <div className="max-w-[1200px] mx-auto px-6 h-[68px] flex items-center justify-between gap-6">
          {/* Logo */}
          <button
            type="button"
            onClick={() => {
              setCategory("ALL");
              setSearch("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-center gap-2 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-md border border-[#3B2314]/30 flex items-center justify-center font-bold text-[12px] text-[#3B2314]">
              N
            </div>
            <span className="text-[17px] font-bold tracking-tight text-[#231710]">Nuvé.</span>
          </button>

          {/* Center Nav */}
          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#54463D]">
            {NAV_LINKS.map((link) => (
              <button
                key={link}
                type="button"
                onClick={() => scrollToCatalog(link)}
                className={`flex items-center gap-1 hover:text-[#E86C2C] transition-colors cursor-pointer ${
                  category === link ? "text-[#E86C2C] font-semibold" : ""
                }`}
              >
                <span>{link}</span>
                {link === "Accessories" && <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-3">
            {searchOpen && (
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pieces..."
                className="w-44 h-8 px-3 rounded-full border border-[#DFD8D0] text-[12.5px] focus:outline-none focus:border-[#E86C2C]"
                autoFocus
              />
            )}
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="w-9 h-9 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center text-[#231710] cursor-pointer"
              title="Search catalog"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              className="w-9 h-9 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center text-[#231710] cursor-pointer relative"
              title="Saved Wishlist"
            >
              <Heart className="w-4 h-4" />
              {wishlistItems.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#E86C2C] text-white text-[9.5px] font-bold flex items-center justify-center">
                  {wishlistItems.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                loadOrders();
                setOrdersOpen(true);
              }}
              className="w-9 h-9 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center text-[#231710] cursor-pointer"
              title="Order history"
            >
              <Package className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="h-9 px-4 rounded-[6px] bg-[#231710] hover:bg-[#3A271C] text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
            >
              Cart [ {cartCount} ]
            </button>
          </div>
        </div>
      </header>

      {orderBanner && (
        <div className="bg-[#FAF5F0] border-b border-[#EADFD4] px-6 py-2.5 text-[13px] text-[#3B2314] flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium max-w-[1200px] mx-auto w-full">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{orderBanner}</span>
            <button
              type="button"
              onClick={() => setOrderBanner(null)}
              className="ml-auto text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Outage Screen if Storefront API is Down */}
      {outageError ? (
        <main className="flex-1 max-w-[900px] mx-auto px-6 py-20 w-full">
          <div className="rounded-2xl border border-red-200 bg-[#FFFDFC] p-12 text-center shadow-sm space-y-4">
            <span className="inline-block px-3 py-1 rounded-full bg-red-100 text-red-700 text-[11px] font-bold tracking-wider uppercase">
              503 Service Unavailable
            </span>
            <h1 className="font-display text-[44px] uppercase text-[#231710]">
              NUVÉ. ATELIER IS TEMPORARILY OFFLINE
            </h1>
            <p className="text-[14px] text-[#6B5D54] max-w-md mx-auto leading-relaxed">
              {outageError}
            </p>
            <button
              type="button"
              onClick={() => fetchProducts(category, search)}
              className="px-6 py-2.5 rounded-full bg-[#E86C2C] hover:bg-[#d65c1d] text-white text-[13px] font-semibold cursor-pointer"
            >
              Retry Storefront
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1">
          {/* 1. HERO SECTION — Exact TURN HEADS / BREAK RULES layout */}
          <section className="max-w-[1200px] mx-auto px-6 pt-8 pb-0 border-b border-[#ECE7E1] relative overflow-hidden">
            <h1 className="font-display text-[52px] sm:text-[78px] lg:text-[96px] font-bold uppercase text-[#3A2214] text-center tracking-tight leading-[0.92] flex flex-wrap items-center justify-between gap-4">
              <span>TURN HEADS</span>
              <span>BREAK RULES</span>
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-12 items-end gap-6 mt-4">
              {/* Left Copy */}
              <div className="md:col-span-4 pb-10 space-y-8">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => scrollToCatalog("ALL")}
                    className="px-5 py-2.5 rounded-[4px] bg-[#E86C2C] hover:bg-[#d65c1d] text-white text-[12.5px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                  >
                    <span>Get Styled</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <p className="text-[12px] text-[#6B5D54] leading-snug max-w-[155px]">
                    Discover curated fashion that speaks your vibe
                  </p>
                </div>

                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center -space-x-2">
                    <img
                      src="/images/prod-men-blazer.jpg"
                      alt="Stylist"
                      className="w-8 h-8 rounded-full object-cover border-2 border-white"
                    />
                    <img
                      src="/images/editorial-hat.jpg"
                      alt="Designer"
                      className="w-8 h-8 rounded-full object-cover border-2 border-white"
                    />
                  </div>
                  <p className="text-[14px] font-medium text-[#231710] max-w-[190px] leading-snug">
                    Well designed and well printed only for you
                  </p>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog("ALL")}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#231710] border-b border-[#231710] pb-0.5 hover:text-[#E86C2C] hover:border-[#E86C2C] cursor-pointer"
                  >
                    <span>Collection</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Center Editorial Portrait */}
              <div className="md:col-span-5 flex justify-center -mt-12 md:-mt-20">
                <img
                  src="/images/hero-model.jpg"
                  alt="Nuvé Editorial Look"
                  className="w-[340px] sm:w-[390px] h-[390px] sm:h-[430px] object-cover object-top"
                />
              </div>

              {/* Right Floating Product Card ("Top of the hour") */}
              <div className="md:col-span-3 pb-8 flex justify-end">
                {featuredWatch && (
                  <div className="w-full max-w-[235px] rounded-[10px] border border-[#EAE4DD] bg-white p-3.5 shadow-[0_12px_32px_rgba(35,23,16,0.06)]">
                    <div className="flex items-center justify-between text-[11px] text-[#7D6E64]">
                      <span>Top of the hour</span>
                      <span className="font-medium text-[#231710]">Gold / Silver</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(featuredWatch)}
                      className="w-full py-2 flex justify-center cursor-pointer"
                    >
                      <StudioArtwork product={featuredWatch} />
                    </button>
                    <div className="flex items-center justify-between pt-2 border-t border-[#F1ECE6]">
                      <span className="text-[15px] font-bold text-[#231710]">
                        ${featuredWatch.price.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(featuredWatch)}
                        className="px-3 py-1.5 rounded-full border border-[#DCD4CC] hover:border-[#231710] text-[11px] font-semibold text-[#231710] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Add to Cart</span>
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 2. 3-COLUMN BORDERED FEATURE STRIP */}
          <section className="max-w-[1200px] mx-auto border-x border-b border-[#ECE7E1] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#ECE7E1]">
            {/* Col 1 */}
            <div className="p-6 flex items-center justify-between gap-4">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF2EC] text-[#E86C2C] text-[10.5px] font-semibold">
                  ↗ Now Trending
                </span>
                <h3 className="text-[19px] font-semibold text-[#231710] leading-tight">
                  Style that speaks
                </h3>
                <p className="text-[12px] text-[#7A6C62] max-w-[165px]">
                  Modern clothes speaking the language of fashion
                </p>
                <button
                  type="button"
                  onClick={() => scrollToCatalog("Accessories")}
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#231710] border-b border-[#231710] pb-0.5 cursor-pointer"
                >
                  <span>Shop Now</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
              <div className="w-28 shrink-0">
                <StudioArtwork
                  product={{
                    id: "nuve-saddle-tote",
                    title: "Saddle Tote",
                    brand: "Nuvé.",
                    category: "Accessories",
                    price: 185,
                    mrp: 230,
                    rating: 4.8,
                    reviews: 64,
                    tag: "Trending",
                    image: "",
                    specs: [],
                  }}
                />
              </div>
            </div>

            {/* Col 2 */}
            <div className="p-6 flex items-center justify-between gap-4">
              <div className="space-y-3">
                <div className="w-7 h-7 rounded border border-[#3B2314]/30 flex items-center justify-center font-bold text-[12px] text-[#3B2314]">
                  N
                </div>
                <p className="text-[14px] font-medium text-[#231710] max-w-[160px] leading-snug">
                  Discover and join new Nuvé app!
                </p>
                <button
                  type="button"
                  onClick={() => scrollToCatalog("ALL")}
                  className="px-4 py-2 rounded-full bg-[#231710] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Download App</span>
                  <ShoppingBag className="w-3 h-3" />
                </button>
              </div>
              <div className="w-24 h-36 rounded-2xl border-2 border-[#231710] bg-[#FAF8F5] p-2 flex flex-col justify-between shadow-sm">
                <div className="text-[8px] font-bold text-center text-[#231710]">Nuvé.</div>
                <img
                  src="/images/hero-model.jpg"
                  alt="App Preview"
                  className="w-full h-16 rounded object-cover object-top"
                />
                <div className="h-3 rounded bg-[#E86C2C] text-[7px] text-white flex items-center justify-center font-bold">
                  SHOP DROP
                </div>
              </div>
            </div>

            {/* Col 3 */}
            <div className="p-6 flex flex-col justify-between gap-4">
              <div className="h-28 rounded-lg overflow-hidden relative bg-[#EFE9E2]">
                <img
                  src={reelIndex % 2 === 0 ? "/images/editorial-hat.jpg" : "/images/prod-men-blazer.jpg"}
                  alt="Editorial Lookbook Reel"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-black/15 flex items-center justify-center">
                  <div className="w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[#231710]">
                    <Play className="w-4 h-4 fill-[#231710] ml-0.5" />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#7A6C62] tabular-nums">
                  0{(reelIndex % 3) + 1} / 03
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReelIndex((i) => (i + 2) % 3)}
                    className="w-7 h-7 rounded border border-[#E2DBD4] flex items-center justify-center hover:bg-[#F7F5F2] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReelIndex((i) => (i + 1) % 3)}
                    className="w-7 h-7 rounded bg-[#231710] text-white flex items-center justify-center cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3. SLEEK ESSENTIALS EDITORIAL SECTION */}
          <section className="max-w-[1200px] mx-auto px-6 py-14 border-b border-[#ECE7E1] grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-3 space-y-3">
              <div className="rounded-lg overflow-hidden bg-[#F7F5F2] h-64">
                <img
                  src="/images/hero-model.jpg"
                  alt="Pure Elegance"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="text-[11px] font-semibold text-[#7A6C62]">— Pure Elegance</div>
              <p className="text-[12px] text-[#54463D] leading-relaxed">
                Ultra-soft Mongolian cashmere crewneck in rich taupe.
              </p>
            </div>

            <div className="md:col-span-6 space-y-5 px-0 md:px-4">
              <h2 className="font-display text-[42px] sm:text-[50px] font-bold uppercase text-[#3A2214] leading-[0.95]">
                SLEEK ESSENTIALS FOR EVERY PRECIOUS MOMENT
              </h2>
              <p className="text-[13px] text-[#6B5D54] max-w-md leading-relaxed">
                Fashion and accessories thoughtfully designed to bring effortless style, comfort, and versatility to your everyday life.
              </p>
              <div className="flex flex-wrap items-center gap-6 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToCatalog("Craft & Quality")}
                  className="px-5 py-2.5 rounded-[4px] bg-[#E86C2C] hover:bg-[#d65c1d] text-white text-[12.5px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>About Us</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center gap-2.5 text-[#3A2214]">
                  <Award className="w-7 h-7 text-[#7A6C62]" />
                  <div className="text-[11px] leading-tight">
                    <div className="font-bold">2026</div>
                    <div className="text-[#7A6C62]">Best fashion design Award</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="md:col-span-3 space-y-4">
              <div className="rounded-lg overflow-hidden bg-[#F7F5F2] h-64">
                <img
                  src="/images/prod-men-blazer.jpg"
                  alt="Menswear Essentials"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <button
                type="button"
                onClick={() => scrollToCatalog("Accessories")}
                className="flex items-center gap-3 text-left group cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full border-4 border-[#3B2314] bg-[#D4A449]/20 flex items-center justify-center shrink-0" />
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#231710] group-hover:text-[#E86C2C]">
                  EXPLORE GOLD RING ↗
                </div>
              </button>
            </div>
          </section>

          {/* 4. EFFORTLESS STYLE, READY TO WEAR — REAL PRODUCT GRID */}
          <section id="nuve-catalog" className="max-w-[1200px] mx-auto px-6 py-14 border-b border-[#ECE7E1] space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-[36px] sm:text-[44px] font-bold uppercase text-[#3A2214]">
                  EFFORTLESS STYLE, READY TO WEAR
                </h2>
                <p className="text-[12.5px] text-[#7A6C62] mt-1">
                  {category === "ALL"
                    ? `Showing ${products.length} curated pieces`
                    : `${category} · ${products.length} pieces`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {["ALL", ...NAV_LINKS].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                      category === cat
                        ? "bg-[#231710] text-white border-[#231710]"
                        : "bg-white text-[#54463D] border-[#E3DDD6] hover:border-[#231710]"
                    }`}
                  >
                    {cat === "ALL" ? "All Pieces" : cat}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#7A6C62]">
                Loading Nuvé. Atelier collection...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((prod) => {
                  const wished = !!wishlist[prod.id];
                  return (
                    <div key={prod.id} className="group flex flex-col">
                      <div className="relative h-[300px] rounded-[6px] bg-[#F7F5F2] overflow-hidden flex items-center justify-center border border-[#EFEAE4]">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(prod)}
                          className="w-full h-full flex items-center justify-center cursor-pointer"
                        >
                          <StudioArtwork product={prod} />
                        </button>
                        <span
                          className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                            prod.tag.includes("%")
                              ? "bg-[#EAF6EC] text-[#2F855A]"
                              : "bg-white text-[#231710] border border-[#E5DFD7]"
                          }`}
                        >
                          {prod.tag}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setWishlist((prev) => ({ ...prev, [prod.id]: !prev[prod.id] }))
                          }
                          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 border border-[#EAE4DD] flex items-center justify-center cursor-pointer"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              wished ? "fill-red-500 text-red-500" : "text-[#7A6C62]"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="pt-3 flex items-start justify-between gap-3">
                        <div>
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(prod)}
                            className="font-display text-[15px] font-bold uppercase tracking-wide text-[#231710] hover:text-[#E86C2C] text-left cursor-pointer"
                          >
                            {prod.title}
                          </button>
                          <div className="mt-1 flex items-center gap-2 text-[12px]">
                            <span className="font-bold text-[#231710]">
                              ${prod.price.toFixed(2)}
                            </span>
                            <span className="text-[#91837A]">({prod.reviews} reviews)</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(prod)}
                          className="shrink-0 px-3 py-1.5 rounded-full border border-[#DCD4CC] hover:bg-[#231710] hover:text-white hover:border-[#231710] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>Add to cart</span>
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5. HANDPICKED STYLES + MINIMAL LOOKS EDITORIAL */}
          <section className="max-w-[1200px] mx-auto px-6 py-14 border-b border-[#ECE7E1] grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-4 space-y-5">
              <p className="text-[12.5px] text-[#6B5D54] leading-relaxed">
                Discover carefully curated pieces created to help you move through daily life with ease, style, and effortless confidence.
              </p>
              <div className="flex gap-2">
                {["BESTSELLERS", "SALE"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActiveTag(t)}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer ${
                      activeTag === t
                        ? "bg-[#231710] text-white border-[#231710]"
                        : "bg-white text-[#231710] border-[#DCD4CC]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {["#Jumpsuits", "#Dresses", "#Shirts", "#Jackets & Sweaters"].map((h) => (
                  <span
                    key={h}
                    className="px-2.5 py-1 rounded-full border border-[#E5DFD7] text-[#54463D]"
                  >
                    {h}
                  </span>
                ))}
              </div>
              <div className="pt-2 space-y-1">
                <div className="flex text-[#E86C2C] gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className="w-3.5 h-3.5 fill-[#E86C2C]" />
                  ))}
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-[28px] font-bold text-[#231710]">7K+</span>
                  <span className="text-[11px] font-semibold text-[#7A6C62] uppercase">
                    5-Star Customer Reviews
                  </span>
                </div>
              </div>
            </div>

            <div className="md:col-span-5 space-y-4">
              <h2 className="font-display text-[38px] font-bold uppercase text-[#3A2214]">
                HANDPICKED STYLES DESIGNED FOR EVERYDAY
              </h2>
              <div className="relative rounded-lg overflow-hidden bg-[#F7F5F2] h-72 flex items-center justify-center">
                <img
                  src="/images/editorial-hat.jpg"
                  alt="Handpicked Style"
                  className="w-full h-full object-cover object-top"
                />
                <button
                  type="button"
                  onClick={() => scrollToCatalog("Men")}
                  className="absolute left-4 bottom-4 px-3.5 py-2 rounded-full bg-[#E86C2C] text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-white" />
                  <span>WATCH REELS</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-3 space-y-4">
              <div className="rounded-lg bg-[#F7F5F2] p-4 border border-[#EFEAE4] space-y-3">
                <img
                  src="/images/hero-model.jpg"
                  alt="Everyday Beanie & Knit"
                  className="w-full h-44 object-cover object-top rounded"
                />
                <div className="pt-2 border-t border-[#E6DFD7] flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#231710]">Leather bar cuff</span>
                  <span className="font-bold text-[#231710]">$30</span>
                </div>
              </div>
            </div>
          </section>

          {/* 6. MINIMAL LOOKS ACCORDION SECTION */}
          <section className="max-w-[1200px] mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-3 space-y-3">
              <div className="rounded-lg overflow-hidden bg-[#F7F5F2] h-56">
                <img
                  src="/images/hero-model.jpg"
                  alt="Minimal Look"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="text-[12px] font-bold text-[#3A2214]">— 30% OFF</div>
              <p className="text-[12px] text-[#6B5D54]">
                Discover top-notch belongings and trendy, fashionable attire crafted for special occasions.
              </p>
              <button
                type="button"
                onClick={() => scrollToCatalog("ALL")}
                className="text-[11.5px] font-semibold underline cursor-pointer"
              >
                Shop Now ↗
              </button>
            </div>

            <div className="md:col-span-4 rounded-lg overflow-hidden bg-[#F7F5F2] h-72">
              <img
                src="/images/editorial-hat.jpg"
                alt="Editorial Duo"
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="md:col-span-5 space-y-4">
              <h2 className="font-display text-[36px] font-bold uppercase text-[#3A2214]">
                MINIMAL LOOKS AND CONFIDENCE EFFORTLESSLY ACHIEVED
              </h2>
              <p className="text-[12.5px] text-[#6B5D54]">
                A curated collection of modern fashion and accessories designed for versatile, effortless everyday wear.
              </p>
              <button
                type="button"
                onClick={() => scrollToCatalog("ALL")}
                className="px-5 py-2 rounded-[4px] bg-[#E86C2C] text-white text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>View Styles</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <div className="pt-2 divide-y divide-[#ECE7E1] border-t border-[#ECE7E1] text-[12.5px]">
                {[
                  { title: "Everyday essentials 2026", detail: "Tailored natural fabrics refined for modern daily living." },
                  { title: "Statement pieces 2026", detail: "Limited-batch Italian corduroy and gold-plated accessories." },
                ].map((row, idx) => (
                  <div key={row.title} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(openAccordion === idx ? -1 : idx)}
                      className="w-full flex items-center justify-between font-medium text-[#231710] cursor-pointer"
                    >
                      <span>{row.title}</span>
                      <span>{openAccordion === idx ? "−" : "+"}</span>
                    </button>
                    {openAccordion === idx && (
                      <p className="mt-1 text-[11.5px] text-[#7A6C62]">{row.detail}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Footer */}
      <footer className="bg-[#FAF8F5] border-t border-[#ECE7E1] py-8 px-6 text-[12px] text-[#6B5D54]">
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-bold text-[#231710]">
            <span>Nuvé.</span>
            <span className="font-normal text-[#7A6C62]">· Sustainable fabrics &amp; Atelier Craft 2026</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E86C2C]" /> Certified natural materials
            </span>
            <span>Nuve.com</span>
          </div>
        </div>
      </footer>

      {/* Product Quick View Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              className="absolute top-4 right-4 text-[#7A6C62] hover:text-[#231710] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="h-60 rounded-lg bg-[#F7F5F2] flex items-center justify-center overflow-hidden">
              <StudioArtwork product={selectedProduct} />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#E86C2C]">
                {selectedProduct.brand}
              </div>
              <h3 className="font-display text-[26px] uppercase text-[#231710] mt-0.5">
                {selectedProduct.title}
              </h3>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-[22px] font-bold text-[#231710]">
                  ${selectedProduct.price.toFixed(2)}
                </span>
                <span className="text-[13px] text-[#91837A] line-through">
                  ${selectedProduct.mrp.toFixed(2)}
                </span>
                <span className="text-[12px] text-[#7A6C62]">
                  ({selectedProduct.reviews} reviews)
                </span>
              </div>
              <ul className="mt-3 space-y-1 text-[12.5px] text-[#54463D] list-disc list-inside">
                {selectedProduct.specs.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => {
                addToCart(selectedProduct);
                setSelectedProduct(null);
                setCartOpen(true);
              }}
              className="w-full py-3 rounded-[6px] bg-[#E86C2C] hover:bg-[#d65c1d] text-white text-[13px] font-semibold cursor-pointer"
            >
              Add to Cart — ${selectedProduct.price.toFixed(2)}
            </button>
          </div>
        </div>
      )}

      {/* Slide-Over Cart & Checkout */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 bg-[#231710] text-white flex items-center justify-between">
              <div className="font-bold text-[15px]">Your Bag [ {cartCount} ]</div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {cart.length === 0 ? (
                <div className="text-center py-16 text-[#7A6C62] text-sm">
                  Your Nuvé. bag is empty.
                </div>
              ) : (
                cart.map((entry) => (
                  <div
                    key={entry.product.id}
                    className="border border-[#EAE4DD] rounded-lg p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#231710]">
                        {entry.product.title}
                      </div>
                      <div className="mt-1 text-[13.5px] font-bold text-[#E86C2C]">
                        ${(entry.product.price * entry.qty).toFixed(2)}
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQty(entry.product.id, -1)}
                          className="w-6 h-6 rounded-full border border-[#DCD4CC] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-[12.5px] font-semibold w-5 text-center">
                          {entry.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(entry.product.id, 1)}
                          className="w-6 h-6 rounded-full border border-[#DCD4CC] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateQty(entry.product.id, -entry.qty)}
                      className="text-[#91837A] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}

              {cart.length > 0 && (
                <form id="nuve-checkout" onSubmit={handleCheckout} className="pt-4 border-t border-[#EAE4DD] space-y-3">
                  <div className="text-[12px] font-bold uppercase tracking-wider text-[#231710]">
                    Shipping Details
                  </div>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 border border-[#DCD4CC] rounded text-[13px]"
                    required
                  />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Delivery Address"
                    className="w-full px-3 py-2 border border-[#DCD4CC] rounded text-[13px]"
                    required
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promo code (try NUVE20)"
                      className="flex-1 px-3 py-2 border border-[#DCD4CC] rounded text-[12.5px]"
                    />
                    <button
                      type="button"
                      onClick={() => setPromoApplied(promoCode.trim().toUpperCase() === "NUVE20")}
                      className="px-3 py-2 rounded bg-[#231710] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {promoApplied && (
                    <div className="text-[12px] text-emerald-700 font-semibold">
                      ✓ Code NUVE20 applied — 20% off!
                    </div>
                  )}
                  <div className="bg-[#FAF8F5] p-3 rounded border border-[#EAE4DD] space-y-1 text-[13px]">
                    {promoApplied && (
                      <div className="flex justify-between text-[#7A6C62]">
                        <span>Subtotal</span>
                        <span>${cartSubtotal.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-[14px]">
                      <span>Order Total</span>
                      <span>${cartTotal.toFixed(2)}</span>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-4 border-t border-[#EAE4DD] bg-white">
                <button
                  type="submit"
                  form="nuve-checkout"
                  disabled={placingOrder}
                  className="w-full py-3 rounded-[6px] bg-[#E86C2C] hover:bg-[#d65c1d] text-white font-semibold text-[13.5px] cursor-pointer disabled:opacity-50"
                >
                  {placingOrder ? "Confirming Order..." : `Complete Purchase · $${cartTotal.toFixed(2)}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Saved Wishlist Drawer */}
      {wishlistOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 bg-[#231710] text-white flex items-center justify-between">
              <div className="font-bold text-[15px]">Saved Wishlist ({wishlistItems.length})</div>
              <button
                type="button"
                onClick={() => setWishlistOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {wishlistItems.length === 0 ? (
                <div className="text-center py-16 text-[#7A6C62] text-sm">
                  Tap the heart icon on any piece to save it here.
                </div>
              ) : (
                wishlistItems.map((item) => (
                  <div key={item.id} className="border border-[#EAE4DD] rounded-lg p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-semibold text-[#231710]">{item.title}</div>
                      <div className="text-[13px] font-bold text-[#E86C2C]">${item.price.toFixed(2)}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(item);
                        setWishlistOpen(false);
                        setCartOpen(true);
                      }}
                      className="px-3 py-1.5 rounded bg-[#E86C2C] text-white text-[11.5px] font-semibold cursor-pointer"
                    >
                      Move to Bag
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Orders History Modal */}
      {ordersOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#231710] text-white flex items-center justify-between">
              <div className="font-bold text-[15px]">Nuvé. Orders</div>
              <button
                type="button"
                onClick={() => setOrdersOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              {orders.length === 0 ? (
                <div className="text-center py-10 text-[#7A6C62] text-sm">
                  No orders placed yet.
                </div>
              ) : (
                orders.map((o) => (
                  <div key={o.orderId} className="border border-[#EAE4DD] rounded-lg p-3 space-y-1 text-[13px]">
                    <div className="flex justify-between font-bold text-[#231710]">
                      <span>{o.orderId}</span>
                      <span className="text-emerald-700">{o.status}</span>
                    </div>
                    <div className="text-[12px] text-[#7A6C62]">
                      {o.createdAt} · {o.address}
                    </div>
                    <div className="font-semibold text-[#E86C2C]">
                      ${Number(o.totalAmount).toFixed(2)} ({o.items.length} item(s))
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
