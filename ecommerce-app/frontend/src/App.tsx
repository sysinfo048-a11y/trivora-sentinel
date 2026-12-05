import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ArrowRight,
  Heart,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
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
  size: string;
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

const CATEGORIES = ["ALL", "Women", "Men", "Accessories", "Craft & Quality"];
const SIZES = ["XS", "S", "M", "L", "XL"];

export function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [outageError, setOutageError] = useState<string | null>(null);
  const [preCrashWarning, setPreCrashWarning] = useState<string | null>(null);

  const [category, setCategory] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc">("featured");
  const [search, setSearch] = useState<string>("");
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({});
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [wishlistOpen, setWishlistOpen] = useState<boolean>(false);
  const [ordersOpen, setOrdersOpen] = useState<boolean>(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>("M");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customerName, setCustomerName] = useState<string>("Elena Vance");
  const [address, setAddress] = useState<string>("742 Mercer St, SoHo, New York");
  const [promoCode, setPromoCode] = useState<string>("");
  const [promoApplied, setPromoApplied] = useState<boolean>(false);
  const [orderBanner, setOrderBanner] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);
  const [newsletterEmail, setNewsletterEmail] = useState<string>("");
  const [newsletterSubscribed, setNewsletterSubscribed] = useState<boolean>(false);

  const fetchProducts = async (cat = category, q = search) => {
    try {
      const res = await axios.get<{
        ok: boolean;
        items: Product[];
        degraded?: boolean;
        warning?: string | null;
      }>("/api/products", {
        params: { category: cat, q },
        timeout: 5000,
      });
      setProducts(res.data.items);
      setOutageError(null);
      setPreCrashWarning(
        res.data.degraded
          ? res.data.warning || "High server load detected — performance degrading"
          : null
      );
    } catch (err: unknown) {
      setPreCrashWarning(null);
      const status =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { status?: number } }).response?.status
          : null;
      setOutageError(
        status === 503
          ? "503 Service Unavailable — Nuvé. storefront is temporarily offline."
          : status === 504
          ? "504 Gateway Timeout — Nuvé. storefront took too long to respond."
          : "Connection Refused — Nuvé. storefront server is currently unreachable."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(category, search);
    const intervalMs = outageError ? 1200 : 2500;
    const t = window.setInterval(() => fetchProducts(category, search), intervalMs);
    return () => window.clearInterval(t);
  }, [category, search, Boolean(outageError)]);

  const sortedProducts = useMemo(() => {
    const list = [...products];
    if (sortBy === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sortBy === "price-desc") list.sort((a, b) => b.price - a.price);
    return list;
  }, [products, sortBy]);

  const addToCart = (product: Product, size = "M") => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id && c.size === size);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id && c.size === size ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { product, size, qty: 1 }];
    });
  };

  const updateQty = (id: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.product.id === id && c.size === size ? { ...c, qty: c.qty + delta } : c
        )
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
        paymentMethod: "Atelier Direct Reservation",
        promoCode: promoApplied ? "NUVE20" : "",
        items: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
      });
      setCart([]);
      setCartOpen(false);
      setOrderBanner(
        `Reservation ${res.data.orderId} confirmed ($${res.data.totalAmount.toFixed(2)}). Express courier scheduled.`
      );
      await loadOrders();
    } catch {
      setOutageError("503 Service Unavailable — Order reservation could not complete.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const scrollToSection = (id: string, cat?: string) => {
    if (cat) setCategory(cat);
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#141210] flex flex-col selection:bg-[#141210] selection:text-white">
      {/* Minimalist Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EAE6DF]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-[64px] flex items-center justify-between gap-4">
          {/* Left Wordmark + Mobile Menu Trigger */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-[#141210] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory("ALL");
                setSearch("");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="font-serif-editorial text-[26px] font-semibold tracking-[0.22em] text-[#141210] cursor-pointer"
            >
              NUVÉ
            </button>
          </div>

          {/* Center Editorial Navigation */}
          <nav className="hidden lg:flex items-center gap-9 text-[11.5px] uppercase tracking-[0.16em] text-[#4C4742]">
            {[
              { label: "New Season", id: "nuve-collection", cat: "ALL" },
              { label: "Women", id: "nuve-collection", cat: "Women" },
              { label: "Men", id: "nuve-collection", cat: "Men" },
              { label: "Objects", id: "nuve-collection", cat: "Accessories" },
              { label: "Editorial", id: "nuve-lookbook" },
              { label: "Maison", id: "nuve-maison" },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => scrollToSection(item.id, item.cat)}
                className="hover:text-[#141210] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-4 sm:gap-5 text-[11.5px] uppercase tracking-[0.14em] text-[#141210]">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="flex items-center gap-1.5 hover:opacity-65 transition-opacity cursor-pointer"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">Search</span>
            </button>
            <button
              type="button"
              onClick={() => {
                loadOrders();
                setOrdersOpen(true);
              }}
              className="hidden sm:inline hover:opacity-65 transition-opacity cursor-pointer"
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              className="relative hover:opacity-65 transition-opacity cursor-pointer flex items-center gap-1"
              aria-label="Saved"
            >
              <Heart className="w-4 h-4" />
              {wishlistItems.length > 0 && (
                <span className="text-[10px] font-semibold">({wishlistItems.length})</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-1.5 hover:opacity-65 transition-opacity cursor-pointer font-medium"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Bag ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Inline Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#EAE6DF] bg-[#FAF9F6] px-5 sm:px-8 py-3">
            <div className="max-w-[680px] mx-auto flex items-center gap-3">
              <Search className="w-4 h-4 text-[#807971]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search coats, cashmere, leather..."
                className="flex-1 bg-transparent text-[13px] text-[#141210] placeholder:text-[#968F86] focus:outline-none"
                autoFocus
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="text-[11px] uppercase tracking-widest text-[#6E675F] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Order Confirmation */}
      {orderBanner && (
        <div className="bg-[#141210] text-white px-5 sm:px-8 py-2.5 text-[12px] tracking-wide">
          <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-4">
            <span>{orderBanner}</span>
            <button
              type="button"
              onClick={() => setOrderBanner(null)}
              className="underline text-white/75 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Pre-Crash Warning Notification Banner */}
      {!outageError && preCrashWarning && (
        <div className="bg-amber-50 border-b border-amber-300 px-5 sm:px-8 py-2.5 text-[12px] text-amber-950">
          <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-3">
            <span className="font-medium flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-600 animate-ping inline-block" />
              PRE-CRASH WARNING: {preCrashWarning}
            </span>
            <span className="text-[10.5px] uppercase tracking-[0.14em] text-amber-800 shrink-0">
              Alert Sent
            </span>
          </div>
        </div>
      )}

      {/* Outage Screen (503 / 504) */}
      {outageError ? (
        <main className="flex-1 px-6 py-24 flex items-center justify-center bg-[#FAF8F5]">
          <div className="max-w-lg w-full border border-[#DFD7CC] bg-white p-10 sm:p-14 text-center space-y-5">
            <div className="text-[10.5px] uppercase tracking-[0.22em] text-red-700 font-semibold">
              503 Service Unavailable
            </div>
            <h1 className="font-serif-editorial text-[40px] sm:text-[48px] text-[#141210] leading-none">
              Nuvé. is Temporarily Offline
            </h1>
            <p className="text-[13.5px] text-[#6B645C] leading-relaxed">{outageError}</p>
            <button
              type="button"
              onClick={() => fetchProducts(category, search)}
              className="px-7 py-3 bg-[#141210] text-white text-[11px] uppercase tracking-[0.18em] cursor-pointer"
            >
              Retry
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1">
          {/* Full-Bleed Asymmetric Campaign Hero */}
          <section className="grid grid-cols-1 lg:grid-cols-12 border-b border-[#EAE6DF]">
            <div className="lg:col-span-7 bg-[#EDE9E2] h-[460px] sm:h-[580px] lg:h-[640px] overflow-hidden">
              <img
                src="/images/hero-model.jpg"
                alt="Nuvé. Autumn Winter 2026 Campaign"
                className="w-full h-full object-cover object-[50%_18%]"
              />
            </div>

            <div className="lg:col-span-5 bg-[#F6F3EE] px-7 sm:px-12 lg:px-14 py-12 lg:py-16 flex flex-col justify-between">
              <div className="text-[10.5px] uppercase tracking-[0.24em] text-[#7D746A]">
                Collection 04 · Autumn / Winter
              </div>

              <div className="my-8 space-y-5">
                <h1 className="font-serif-editorial text-[44px] sm:text-[54px] lg:text-[60px] font-normal text-[#141210] leading-[0.98] tracking-[-0.01em]">
                  Form, Texture,
                  <br />
                  <span className="italic">Permanence.</span>
                </h1>
                <p className="text-[13.5px] text-[#5C554E] max-w-sm leading-relaxed">
                  Unstructured Italian corduroy, raw camel wool, and bridle leather crafted in
                  limited seasonal editions.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToSection("nuve-collection", "ALL")}
                    className="px-7 py-3.5 bg-[#141210] hover:bg-[#2F2A26] text-white text-[11px] uppercase tracking-[0.18em] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <span>Shop Collection</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E3DDD3] flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[#736B62]">
                <span>Milan · New York</span>
                <button
                  type="button"
                  onClick={() => scrollToSection("nuve-lookbook")}
                  className="underline underline-offset-4 hover:text-[#141210] cursor-pointer"
                >
                  Campaign Film &amp; Looks
                </button>
              </div>
            </div>
          </section>

          {/* Clean Archive Grid */}
          <section id="nuve-collection" className="max-w-[1360px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#EAE6DF]">
              <div>
                <h2 className="font-serif-editorial text-[34px] sm:text-[40px] font-normal text-[#141210] leading-none">
                  The Archive
                </h2>
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4">
                <div className="flex flex-wrap items-center gap-4 text-[11.5px] uppercase tracking-[0.14em]">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`pb-1 transition-colors cursor-pointer ${
                        category === cat
                          ? "text-[#141210] border-b border-[#141210] font-medium"
                          : "text-[#847C73] hover:text-[#141210]"
                      }`}
                    >
                      {cat === "ALL" ? "All" : cat}
                    </button>
                  ))}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "featured" | "price-asc" | "price-desc")
                  }
                  className="bg-transparent border-b border-[#CFC8BE] py-1 text-[11.5px] uppercase tracking-[0.1em] text-[#4C4742] focus:outline-none cursor-pointer"
                >
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price Low–High</option>
                  <option value="price-desc">Price High–Low</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10 pt-8">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="space-y-3 animate-pulse">
                    <div className="aspect-[3/4] bg-[#F2EFEA]" />
                    <div className="h-3.5 bg-[#F2EFEA] w-2/3" />
                    <div className="h-3 bg-[#F2EFEA] w-1/4" />
                  </div>
                ))}
              </div>
            ) : sortedProducts.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <p className="font-serif-editorial text-2xl text-[#5C554E]">
                  No pieces found for "{search || category}".
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("ALL");
                    setSearch("");
                  }}
                  className="text-[11px] uppercase tracking-[0.16em] underline cursor-pointer"
                >
                  Show All Pieces
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 sm:gap-x-7 gap-y-10 pt-8">
                {sortedProducts.map((product) => {
                  const wished = Boolean(wishlist[product.id]);
                  return (
                    <article key={product.id} className="group flex flex-col">
                      <div className="relative aspect-[3/4] bg-[#F3F0EA] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSize("M");
                            setSelectedProduct(product);
                          }}
                          className="w-full h-full block cursor-pointer"
                        >
                          <img
                            src={product.image}
                            alt={product.title}
                            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-700"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setWishlist((prev) => ({ ...prev, [product.id]: !prev[product.id] }))
                          }
                          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center bg-white/80 backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                          aria-label="Save piece"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              wished ? "fill-[#141210] text-[#141210]" : "text-[#141210]"
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            addToCart(product, "M");
                            setCartOpen(true);
                          }}
                          className="hidden sm:block absolute bottom-3 left-3 right-3 py-2.5 bg-white/95 hover:bg-[#141210] text-[#141210] hover:text-white text-[10.5px] uppercase tracking-[0.18em] font-medium opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                        >
                          + Add to Bag
                        </button>
                      </div>

                      <div className="pt-3 flex items-baseline justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSize("M");
                            setSelectedProduct(product);
                          }}
                          className="text-left text-[13px] sm:text-[14px] text-[#141210] hover:underline underline-offset-4 leading-snug cursor-pointer"
                        >
                          {product.title}
                        </button>
                        <span className="text-[13px] text-[#5C554E] tabular-nums shrink-0">
                          ${product.price.toFixed(0)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Editorial Lookbook Pair */}
          <section id="nuve-lookbook" className="border-t border-[#EAE6DF] bg-[#F6F3EE] py-16 sm:py-20">
            <div className="max-w-[1360px] mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10">
              <div className="space-y-4">
                <div className="aspect-[4/5] bg-[#EAE4DA] overflow-hidden">
                  <img
                    src="/images/prod-men-blazer.jpg"
                    alt="Menswear Corduroy Study"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="font-serif-editorial text-[24px] text-[#141210]">
                    Relaxed Menswear Tailoring
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToSection("nuve-collection", "Men")}
                    className="text-[11px] uppercase tracking-[0.16em] underline underline-offset-4 cursor-pointer"
                  >
                    Explore Men
                  </button>
                </div>
              </div>

              <div className="space-y-4 md:mt-16">
                <div className="aspect-[4/5] bg-[#EAE4DA] overflow-hidden">
                  <img
                    src="/images/editorial-hat.jpg"
                    alt="Millinery & Accessories"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="font-serif-editorial text-[24px] text-[#141210]">
                    Brushed Felt &amp; Leather Objects
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToSection("nuve-collection", "Accessories")}
                    className="text-[11px] uppercase tracking-[0.16em] underline underline-offset-4 cursor-pointer"
                  >
                    Explore Objects
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Typographic Maison Notes (No Cliché Icon Grid) */}
          <section id="nuve-maison" className="max-w-[1360px] mx-auto px-5 sm:px-8 py-16 sm:py-20 border-t border-[#EAE6DF]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12">
              {[
                {
                  num: "01",
                  title: "Provenance",
                  copy: "Woven from long-staple Italian cotton corduroy, Australian merino felt, and Inner Mongolian Grade-A cashmere.",
                },
                {
                  num: "02",
                  title: "Construction",
                  copy: "Unstructured shoulders, horn buttons, and hand-finished cupro linings built to drape naturally over years of wear.",
                },
                {
                  num: "03",
                  title: "Atelier Reservation",
                  copy: "Every piece is reserved directly through our atelier dispatch with complimentary courier delivery and no online payment friction.",
                },
              ].map((note) => (
                <div key={note.num} className="border-t border-[#141210] pt-5 space-y-2.5">
                  <div className="text-[10.5px] uppercase tracking-[0.22em] text-[#847C73]">
                    {note.num}
                  </div>
                  <h3 className="font-serif-editorial text-[26px] text-[#141210]">
                    {note.title}
                  </h3>
                  <p className="text-[13px] text-[#5C554E] leading-relaxed">{note.copy}</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* Understated Classic Footer */}
      <footer className="border-t border-[#EAE6DF] bg-[#FAF9F6] text-[#141210]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4 space-y-3">
            <div className="font-serif-editorial text-[24px] tracking-[0.22em]">NUVÉ</div>
            <p className="text-[12.5px] text-[#6E675F] max-w-xs leading-relaxed">
              Seasonal tailoring and enduring accessories. New York · Milan.
            </p>
          </div>

          <div className="md:col-span-4 flex gap-12 text-[11.5px] uppercase tracking-[0.14em] text-[#5C554E]">
            <div className="space-y-2.5">
              {["Women", "Men", "Accessories"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => scrollToSection("nuve-collection", c)}
                  className="block hover:text-[#141210] cursor-pointer"
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  loadOrders();
                  setOrdersOpen(true);
                }}
                className="block hover:text-[#141210] cursor-pointer"
              >
                Reservations
              </button>
              <button
                type="button"
                onClick={() => setWishlistOpen(true)}
                className="block hover:text-[#141210] cursor-pointer"
              >
                Saved ({wishlistItems.length})
              </button>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="block hover:text-[#141210] cursor-pointer"
              >
                Bag ({cartCount})
              </button>
            </div>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="text-[11px] uppercase tracking-[0.16em] text-[#6E675F]">
              Private Correspondence
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newsletterEmail.trim()) {
                  setNewsletterSubscribed(true);
                  setNewsletterEmail("");
                }
              }}
              className="flex border-b border-[#141210] pb-1.5"
            >
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Email address"
                className="flex-1 bg-transparent text-[12.5px] focus:outline-none"
                required
              />
              <button
                type="submit"
                className="text-[11px] uppercase tracking-[0.16em] font-medium cursor-pointer"
              >
                Subscribe
              </button>
            </form>
            {newsletterSubscribed && (
              <div className="text-[11.5px] text-[#5C554E]">Added to private dispatch.</div>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex">
          <div className="bg-white w-72 h-full p-6 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-serif-editorial text-[22px] tracking-[0.2em]">NUVÉ</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-4 text-[13px] uppercase tracking-[0.16em] text-[#3D3834]">
                {[
                  { label: "New Season", id: "nuve-collection", cat: "ALL" },
                  { label: "Women", id: "nuve-collection", cat: "Women" },
                  { label: "Men", id: "nuve-collection", cat: "Men" },
                  { label: "Objects", id: "nuve-collection", cat: "Accessories" },
                  { label: "Editorial", id: "nuve-lookbook" },
                  { label: "Maison", id: "nuve-maison" },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => scrollToSection(item.id, item.cat)}
                    className="block w-full text-left py-1 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                loadOrders();
                setOrdersOpen(true);
              }}
              className="text-[11.5px] uppercase tracking-[0.16em] underline text-left cursor-pointer"
            >
              Order Reservations
            </button>
          </div>
        </div>
      )}

      {/* Product Detail Sheet */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white max-w-3xl w-full max-h-[90vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2 relative">
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              className="absolute top-4 right-4 z-10 w-8 h-8 bg-white/90 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="aspect-[3/4] bg-[#F3F0EA]">
              <img
                src={selectedProduct.image}
                alt={selectedProduct.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="text-[10.5px] uppercase tracking-[0.2em] text-[#847C73]">
                  {selectedProduct.category}
                </div>
                <h3 className="font-serif-editorial text-[30px] text-[#141210] leading-tight">
                  {selectedProduct.title}
                </h3>
                <div className="text-[18px] text-[#141210]">
                  ${selectedProduct.price.toFixed(2)}
                </div>

                <div className="pt-2 space-y-2">
                  <div className="text-[10.5px] uppercase tracking-[0.16em] text-[#6E675F]">
                    Size
                  </div>
                  <div className="flex gap-2">
                    {SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`w-10 h-9 text-[11.5px] border cursor-pointer ${
                          selectedSize === sz
                            ? "bg-[#141210] border-[#141210] text-white"
                            : "border-[#DAD4CA] text-[#4C4742] hover:border-[#141210]"
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="pt-3 border-t border-[#EAE6DF] space-y-1.5 text-[12.5px] text-[#5C554E]">
                  {selectedProduct.specs.map((s) => (
                    <li key={s}>— {s}</li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  addToCart(selectedProduct, selectedSize);
                  setSelectedProduct(null);
                  setCartOpen(true);
                }}
                className="w-full py-3.5 bg-[#141210] hover:bg-[#2F2A26] text-white text-[11px] uppercase tracking-[0.18em] cursor-pointer"
              >
                Add to Bag ({selectedSize})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Bag & Direct Atelier Order Reservation (No Payment Gateway) */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col">
            <div className="px-6 py-5 border-b border-[#EAE6DF] flex items-center justify-between">
              <div>
                <div className="font-serif-editorial text-[22px] text-[#141210]">
                  Shopping Bag ({cartCount})
                </div>
                <div className="text-[10.5px] uppercase tracking-[0.14em] text-[#847C73]">
                  Direct Reservation · No Payment Gateway
                </div>
              </div>
              <button type="button" onClick={() => setCartOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-20 text-[#847C73] text-[13.5px]">
                  Your bag is empty.
                </div>
              ) : (
                cart.map((entry) => (
                  <div
                    key={`${entry.product.id}-${entry.size}`}
                    className="border-b border-[#EFECE6] pb-4 flex items-start justify-between gap-3"
                  >
                    <div className="flex gap-3.5 min-w-0">
                      <img
                        src={entry.product.image}
                        alt={entry.product.title}
                        className="w-16 h-20 object-cover bg-[#F3F0EA] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[13.5px] text-[#141210] truncate">
                          {entry.product.title}
                        </div>
                        <div className="text-[11px] uppercase tracking-wider text-[#847C73]">
                          Size {entry.size}
                        </div>
                        <div className="mt-1 text-[13px] text-[#141210]">
                          ${(entry.product.price * entry.qty).toFixed(2)}
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQty(entry.product.id, entry.size, -1)}
                            className="w-6 h-6 border border-[#DCD6CC] flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-[12px] w-4 text-center">{entry.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(entry.product.id, entry.size, 1)}
                            className="w-6 h-6 border border-[#DCD6CC] flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateQty(entry.product.id, entry.size, -entry.qty)}
                      className="text-[#968F86] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}

              {cart.length > 0 && (
                <form id="nuve-checkout" onSubmit={handleCheckout} className="pt-2 space-y-3">
                  <div className="text-[10.5px] uppercase tracking-[0.18em] text-[#6E675F]">
                    Delivery Details
                  </div>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3 py-2.5 border border-[#DAD4CA] text-[13px] focus:outline-none focus:border-[#141210]"
                    required
                  />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Delivery Address"
                    className="w-full px-3 py-2.5 border border-[#DAD4CA] text-[13px] focus:outline-none focus:border-[#141210]"
                    required
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Code (NUVE20)"
                      className="flex-1 px-3 py-2 border border-[#DAD4CA] text-[12.5px] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setPromoApplied(promoCode.trim().toUpperCase() === "NUVE20")}
                      className="px-4 py-2 bg-[#141210] text-white text-[11px] uppercase tracking-wider cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="pt-2 flex justify-between text-[14px] font-medium">
                    <span>Total</span>
                    <span>${cartTotal.toFixed(2)}</span>
                  </div>
                </form>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-[#EAE6DF]">
                <button
                  type="submit"
                  form="nuve-checkout"
                  disabled={placingOrder}
                  className="w-full py-3.5 bg-[#141210] hover:bg-[#2F2A26] text-white text-[11px] uppercase tracking-[0.18em] cursor-pointer disabled:opacity-50"
                >
                  {placingOrder ? "Confirming..." : `Confirm Reservation · $${cartTotal.toFixed(2)}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Wishlist Drawer */}
      {wishlistOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col">
            <div className="px-6 py-5 border-b border-[#EAE6DF] flex items-center justify-between">
              <div className="font-serif-editorial text-[22px]">
                Saved ({wishlistItems.length})
              </div>
              <button type="button" onClick={() => setWishlistOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {wishlistItems.length === 0 ? (
                <div className="text-center py-20 text-[#847C73] text-[13.5px]">
                  No saved items yet.
                </div>
              ) : (
                wishlistItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 border-b border-[#EFECE6] pb-3">
                    <div className="flex items-center gap-3">
                      <img src={item.image} alt={item.title} className="w-12 h-16 object-cover bg-[#F3F0EA]" />
                      <div>
                        <div className="text-[13.5px] text-[#141210]">{item.title}</div>
                        <div className="text-[12.5px] text-[#6E675F]">${item.price.toFixed(0)}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(item, "M");
                        setWishlistOpen(false);
                        setCartOpen(true);
                      }}
                      className="px-3 py-1.5 bg-[#141210] text-white text-[10.5px] uppercase tracking-wider cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Orders Modal */}
      {ordersOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE6DF] flex items-center justify-between">
              <div className="font-serif-editorial text-[22px]">Order Reservations</div>
              <button type="button" onClick={() => setOrdersOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3">
              {orders.length === 0 ? (
                <div className="text-center py-10 text-[#847C73] text-[13.5px]">
                  No reservations yet.
                </div>
              ) : (
                orders.map((o) => (
                  <div key={o.orderId} className="border-b border-[#EFECE6] pb-3 space-y-1 text-[13px]">
                    <div className="flex justify-between font-medium">
                      <span>{o.orderId}</span>
                      <span className="text-emerald-800 text-[11px] uppercase tracking-wider">{o.status}</span>
                    </div>
                    <div className="text-[12px] text-[#6E675F]">{o.createdAt} · {o.address}</div>
                    <div className="text-[#141210]">${Number(o.totalAmount).toFixed(2)}</div>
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
