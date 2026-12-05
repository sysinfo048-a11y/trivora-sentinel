import React, { useCallback, useEffect, useMemo, useState } from "react";
import { marketApi, getAuthToken, setAuthToken } from "./api";
import { Address, CartEntry, Category, OrderRecord, Product, User } from "./types";
import { AuthMode, AuthViews } from "./components/AuthViews";
import { ShopListingView } from "./components/ShopListingView";
import { ProductDetailModal } from "./components/ProductDetailModal";
import { CartCheckoutView, OrdersTrackingView } from "./components/CartCheckoutViews";
import { AccountView } from "./components/AccountView";
import { AdminDashboardView } from "./components/AdminDashboardView";
import {
  AlertTriangle,
  Bell,
  Heart,
  Menu,
  RefreshCw,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from "lucide-react";

type AppTab = "home" | "shop" | "cart" | "orders" | "account" | "admin";

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [globalSearch, setGlobalSearch] = useState<string>("");

  const [user, setUser] = useState<User | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [authModalMode, setAuthModalMode] = useState<AuthMode | null>(null);

  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const saved = localStorage.getItem("nuve_cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("nuve_wishlist");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("nuve_recent");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [preCrashWarning, setPreCrashWarning] = useState<string | null>(null);
  const [outageError, setOutageError] = useState<{ code: number; msg: string } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  useEffect(() => {
    try {
      localStorage.setItem("nuve_cart", JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem("nuve_wishlist", JSON.stringify(wishlistIds));
    } catch {}
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem("nuve_recent", JSON.stringify(recentIds));
    } catch {}
  }, [recentIds]);

  const fetchProductsAndHealth = useCallback(async () => {
    try {
      const data = await marketApi.getProducts();
      if (data?.degraded && data?.warning) {
        setPreCrashWarning(data.warning);
      } else {
        setPreCrashWarning(null);
      }
      setProducts(data.items || []);
      setOutageError(null);
    } catch (err: any) {
      setOutageError({
        code: err?.response?.status || err?.status || 503,
        msg:
          err?.response?.data?.detail ||
          err?.message ||
          "Service temporarily unavailable while capacity is being restored.",
      });
    }
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await marketApi.getCategories();
      setCategories(cats || []);
    } catch {}
  }, []);

  const loadUserContext = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setAddresses([]);
      try {
        const res = await marketApi.getOrders();
        setOrders(res.orders || []);
      } catch {}
      return;
    }
    try {
      const meUser = await marketApi.me();
      setUser(meUser);
      const [addrList, ordRes] = await Promise.all([marketApi.getAddresses(), marketApi.getOrders()]);
      setAddresses(addrList || []);
      setOrders(ordRes.orders || []);
    } catch {
      setAuthToken("");
      setUser(null);
    }
  }, []);

  useEffect(() => {
    fetchProductsAndHealth();
    loadCategories();
    loadUserContext();
  }, [fetchProductsAndHealth, loadCategories, loadUserContext]);

  useEffect(() => {
    const ms = outageError ? 1200 : 2500;
    const timer = setInterval(fetchProductsAndHealth, ms);
    return () => clearInterval(timer);
  }, [outageError, fetchProductsAndHealth]);

  const handleOpenProduct = (p: Product) => {
    setDetailProductId(p.id);
    setRecentIds((prev) => [p.id, ...prev.filter((id) => id !== p.id)].slice(0, 8));
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? "Removed from saved items" : "Saved to wishlist");
      return exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
    });
  };

  const handleAddToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((e) => e.product.id === product.id);
      if (existing) {
        return prev.map((e) => (e.product.id === product.id ? { ...e, qty: Math.min(product.stock, e.qty + qty) } : e));
      }
      return [...prev, { product, qty: Math.min(product.stock, qty) }];
    });
    showToast(`Added "${product.title}" to bag`);
  };

  const handleBuyNow = (product: Product, qty = 1) => {
    handleAddToCart(product, qty);
    setDetailProductId(null);
    setActiveTab("cart");
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) => (e.product.id === productId ? { ...e, qty: e.qty + delta } : e))
        .filter((e) => e.qty > 0)
    );
  };

  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerEmail: string;
    address: string;
    shippingMethod: string;
    paymentMethod: string;
    promoCode: string;
  }) => {
    const res = await marketApi.checkout({
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      address: payload.address,
      shippingMethod: payload.shippingMethod,
      paymentMethod: payload.paymentMethod,
      promoCode: payload.promoCode,
      items: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
    });
    if (res?.ok) {
      setCart([]);
      showToast(`Order ${res.orderId} placed`);
      await loadUserContext();
      await fetchProductsAndHealth();
      setActiveTab("orders");
    }
  };

  const handleLogout = () => {
    setAuthToken("");
    setUser(null);
    setAddresses([]);
    showToast("Signed out");
    if (activeTab === "account" || activeTab === "admin") {
      setActiveTab("home");
    }
  };

  const wishlistProducts = useMemo(() => products.filter((p) => wishlistIds.includes(p.id)), [products, wishlistIds]);
  const recentlyViewedProducts = useMemo(
    () => recentIds.map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[],
    [recentIds, products]
  );
  const cartCount = cart.reduce((acc, c) => acc + c.qty, 0);

  const notifications = [
    ...(preCrashWarning ? [{ id: "warn", title: "Notice", desc: preCrashWarning }] : []),
    ...orders.slice(0, 2).map((o) => ({
      id: o.orderId,
      title: `Order ${o.orderId} · ${o.trackingStage || o.status}`,
      desc: `${o.items.length} item(s) · $${o.totalAmount.toFixed(2)}`,
    })),
    { id: "promo", title: "Seasonal Event", desc: "Apply code SAVE20 at checkout for 20% off." },
  ];

  // HTTP 503 Maintenance / Recovery View
  if (outageError) {
    return (
      <div className="min-h-screen bg-[#f4f5f8] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg border border-gray-200 p-8 shadow-sm text-center">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="mt-4 text-xs font-semibold uppercase tracking-wider text-rose-600">HTTP {outageError.code}</div>
          <h1 className="mt-1.5 text-xl font-bold text-gray-900">Storefront Temporarily Unavailable</h1>
          <p className="mt-2 text-sm text-gray-600">{outageError.msg}</p>
          <div className="mt-5 bg-gray-50 rounded-md border border-gray-200 px-3 py-2.5 text-xs text-gray-600 flex items-center justify-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 text-[#5b21b6] animate-spin" />
            <span>Checking availability automatically...</span>
          </div>
          <button
            onClick={fetchProductsAndHealth}
            className="mt-4 w-full py-2.5 rounded-md bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-xs font-semibold transition"
          >
            Retry Now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f8] flex flex-col">
      {/* Top Announcement Strip */}
      <div className="bg-[#4c1d95] text-white text-[11px] font-medium px-4 py-1.5 text-center tracking-wide">
        Complimentary express shipping over $250 &nbsp;·&nbsp; Code <span className="font-bold">SAVE20</span> for 20% off &nbsp;·&nbsp; 30-day complimentary returns
      </div>

      {/* Pre-Crash Warning Banner (Visible only during active degradation) */}
      {preCrashWarning && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900">
          <div className="max-w-[1380px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{preCrashWarning}</span>
            </div>
            <span className="text-[11px] font-semibold text-amber-800">High Traffic Advisory</span>
          </div>
        </div>
      )}

      {/* Edge-to-Edge Store Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-7">
            <button
              onClick={() => {
                setActiveTab("home");
                setSelectedCategory("all");
              }}
              className="text-left"
            >
              <span className="text-xl font-extrabold tracking-[0.18em] text-gray-900">NUVÉ</span>
            </button>

            <nav className="hidden md:flex items-center gap-5">
              {(
                [
                  { id: "home", label: "Home" },
                  { id: "shop", label: "Shop" },
                  { id: "orders", label: "Orders" },
                  { id: "account", label: "Account" },
                  { id: "admin", label: "Admin" },
                ] as { id: AppTab; label: string }[]
              ).map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`py-5 text-xs font-semibold border-b-2 transition ${
                      active
                        ? "border-[#5b21b6] text-[#5b21b6]"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Search Input */}
          <div className="hidden lg:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                if (activeTab !== "shop" && e.target.value.trim()) setActiveTab("shop");
              }}
              placeholder="Search coats, cashmere, watches, bags..."
              className="w-full pl-9 pr-8 py-2 rounded-md bg-gray-100 border border-transparent focus:bg-white focus:border-gray-300 text-xs text-gray-900 placeholder:text-gray-500 focus:outline-none transition"
            />
            {globalSearch && (
              <button
                onClick={() => setGlobalSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative">
              <button
                onClick={() => setNotificationsOpen((v) => !v)}
                title="Notifications"
                className="p-2 rounded-md text-gray-600 hover:bg-gray-100 relative"
              >
                <Bell className="w-4 h-4" />
                {orders.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#5b21b6] absolute top-2 right-2" />}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg border border-gray-200 shadow-lg p-3 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                    <span className="text-xs font-bold text-gray-900">Notifications</span>
                    <button onClick={() => setNotificationsOpen(false)} className="text-gray-400 hover:text-gray-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 space-y-2">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-2 rounded bg-gray-50 text-xs">
                        <div className="font-semibold text-gray-900">{n.title}</div>
                        <div className="text-gray-500 mt-0.5">{n.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                if (user) setActiveTab("account");
                else setAuthModalMode("login");
              }}
              title="Saved Items"
              className="p-2 rounded-md text-gray-600 hover:bg-gray-100 relative"
            >
              <Heart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-gray-900 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("cart")}
              className="px-3 py-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-gray-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bag</span>
              <span className="tabular-nums text-[#5b21b6] font-bold">({cartCount})</span>
            </button>

            {user ? (
              <button
                onClick={() => setActiveTab("account")}
                className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-800"
              >
                <UserIcon className="w-3.5 h-3.5 text-gray-500" />
                <span>{user.name.split(" ")[0]}</span>
              </button>
            ) : (
              <button
                onClick={() => setAuthModalMode("login")}
                className="px-3.5 py-1.5 rounded-md bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-xs font-semibold transition"
              >
                Sign In
              </button>
            )}

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-md border border-gray-200 text-gray-700"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200 px-4 py-3 bg-white space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (activeTab !== "shop" && e.target.value.trim()) setActiveTab("shop");
                }}
                placeholder="Search products..."
                className="w-full pl-9 pr-3 py-2 rounded-md bg-gray-100 text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(["home", "shop", "cart", "orders", "account", "admin"] as AppTab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setMobileMenuOpen(false);
                  }}
                  className={`py-2 px-2 rounded-md text-xs font-semibold capitalize ${
                    activeTab === tab ? "bg-[#5b21b6] text-white" : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Secondary Category Navigation Strip */}
        {(activeTab === "home" || activeTab === "shop") && (
          <div className="border-t border-gray-100 bg-white">
            <div className="max-w-[1380px] mx-auto px-4 sm:px-6 flex items-center gap-6 overflow-x-auto text-xs">
              <button
                onClick={() => {
                  setSelectedCategory("all");
                  setActiveTab("shop");
                }}
                className={`shrink-0 py-2.5 border-b-2 font-medium transition ${
                  selectedCategory === "all" && activeTab === "shop"
                    ? "border-[#5b21b6] text-[#5b21b6] font-semibold"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                All Departments
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.name);
                    setActiveTab("shop");
                  }}
                  className={`shrink-0 py-2.5 border-b-2 font-medium transition ${
                    selectedCategory === cat.name && activeTab === "shop"
                      ? "border-[#5b21b6] text-[#5b21b6] font-semibold"
                      : "border-transparent text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {(activeTab === "home" || activeTab === "shop") && (
          <ShopListingView
            mode={activeTab}
            products={products}
            categories={categories}
            wishlistIds={wishlistIds}
            recentlyViewed={recentlyViewedProducts}
            globalSearch={globalSearch}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onOpenProduct={handleOpenProduct}
            onNavigateShop={(cat) => {
              if (cat) setSelectedCategory(cat);
              setActiveTab("shop");
            }}
          />
        )}

        {activeTab === "cart" && (
          <CartCheckoutView
            cart={cart}
            user={user}
            addresses={addresses}
            onUpdateQty={handleUpdateQty}
            onPlaceOrder={handlePlaceOrder}
            onContinueShopping={() => setActiveTab("shop")}
          />
        )}

        {activeTab === "orders" && <OrdersTrackingView orders={orders} />}

        {activeTab === "account" &&
          (user ? (
            <AccountView
              user={user}
              addresses={addresses}
              orders={orders}
              wishlist={wishlistProducts}
              recentlyViewed={recentlyViewedProducts}
              onUserUpdated={(u) => setUser(u)}
              onRefreshAddresses={loadUserContext}
              onAddToCart={(p) => handleAddToCart(p, 1)}
              onOpenProduct={handleOpenProduct}
              onLogout={handleLogout}
            />
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-10 text-center max-w-md mx-auto">
              <UserIcon className="w-8 h-8 text-gray-400 mx-auto" />
              <h2 className="mt-3 text-base font-bold text-gray-900">Sign in to your account</h2>
              <p className="mt-1 text-xs text-gray-500">
                Access saved delivery addresses, order history, saved items, and account details.
              </p>
              <div className="mt-5 flex justify-center gap-2.5">
                <button
                  onClick={() => setAuthModalMode("login")}
                  className="px-5 py-2 rounded-md bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-xs font-semibold"
                >
                  Sign In
                </button>
                <button
                  onClick={() => setAuthModalMode("register")}
                  className="px-5 py-2 rounded-md border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50"
                >
                  Register
                </button>
              </div>
            </div>
          ))}

        {activeTab === "admin" && (
          <AdminDashboardView
            products={products}
            categories={categories}
            user={user}
            onRefreshCatalog={async () => {
              await fetchProductsAndHealth();
              await loadCategories();
            }}
            onSignInAdmin={() => setAuthModalMode("login")}
          />
        )}
      </main>

      {/* Authentic Retail Multi-Column Footer */}
      <footer className="bg-white border-t border-gray-200 mt-10">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
          <div>
            <div className="text-sm font-extrabold tracking-[0.18em] text-gray-900">NUVÉ</div>
            <p className="mt-2.5 text-gray-500 leading-relaxed">
              Modern tailoring, natural knitwear, and everyday leather essentials. Based in New York & London.
            </p>
          </div>
          <div>
            <div className="font-bold text-gray-900 uppercase tracking-wider text-[11px]">Departments</div>
            <ul className="mt-2.5 space-y-1.5 text-gray-600">
              {categories.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => {
                      setSelectedCategory(c.name);
                      setActiveTab("shop");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="hover:text-[#5b21b6]"
                  >
                    {c.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="font-bold text-gray-900 uppercase tracking-wider text-[11px]">Customer Service</div>
            <ul className="mt-2.5 space-y-1.5 text-gray-600">
              <li>
                <button onClick={() => setActiveTab("orders")} className="hover:text-[#5b21b6]">
                  Track Your Order
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab("account")} className="hover:text-[#5b21b6]">
                  Returns & Exchanges
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab("shop")} className="hover:text-[#5b21b6]">
                  Shipping Information
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab("admin")} className="hover:text-[#5b21b6]">
                  Store Operations
                </button>
              </li>
            </ul>
          </div>
          <div>
            <div className="font-bold text-gray-900 uppercase tracking-wider text-[11px]">Customer Support</div>
            <div className="mt-2.5 space-y-1 text-gray-600">
              <div>support@nuve.shop</div>
              <div>Mon – Sat · 09:00 – 19:00 EST</div>
              <div className="pt-2 text-[11px] text-gray-400">Free Priority Courier over $250</div>
            </div>
          </div>
        </div>
        <div className="border-t border-gray-100">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-gray-500">
            <div>© 2026 Nuvé Store. All rights reserved.</div>
            <div>Express Courier · Pay on Delivery · Corporate Invoice · Bank Transfer</div>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {detailProductId && (
        <ProductDetailModal
          productId={detailProductId}
          userName={user?.name}
          onClose={() => setDetailProductId(null)}
          onAddToCart={handleAddToCart}
          onBuyNow={handleBuyNow}
          onSelectRelated={(p) => handleOpenProduct(p)}
        />
      )}

      {/* Auth Modal */}
      {authModalMode && (
        <AuthViews
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={async (loggedInUser) => {
            setUser(loggedInUser);
            setAuthModalMode(null);
            await loadUserContext();
            showToast(`Signed in as ${loggedInUser.name}`);
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-gray-900 text-white text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
