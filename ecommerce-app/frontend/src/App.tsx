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
  Activity,
  AlertTriangle,
  Bell,
  Heart,
  Home,
  LayoutDashboard,
  LogIn,
  Menu,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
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

  // Sentinel Monitoring & Auto-Recovery State
  const [preCrashWarning, setPreCrashWarning] = useState<string | null>(null);
  const [outageError, setOutageError] = useState<{ code: number; msg: string } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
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
          "Service Unavailable — Storefront Memory/Worker Pool Exhausted",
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

  // Real-time Sentinel auto-recovery polling (1.2s during 503 outage, 2.5s normally)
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
      showToast(exists ? "Removed from Wishlist" : "Saved to Wishlist");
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
    showToast(`Added ${product.title} to Cart`);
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
      showToast(`Order ${res.orderId} confirmed!`);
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
    ...(preCrashWarning ? [{ id: "warn", title: "Performance Alert", desc: preCrashWarning }] : []),
    ...(orders.slice(0, 2).map((o) => ({
      id: o.orderId,
      title: `Order ${o.orderId} · ${o.trackingStage || o.status}`,
      desc: `${o.items.length} item(s) · $${o.totalAmount}`,
    }))),
    { id: "promo", title: "Code SAVE20 Active", desc: "Enjoy 20% off your marketplace order." },
  ];

  // HTTP 503 Sentinel Crash Screen
  if (outageError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#5b21b6] via-[#6d28d9] to-[#4f46e5] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-rose-200 p-8 shadow-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-extrabold border border-rose-200">
            HTTP {outageError.code} · SERVICE INTERRUPTED
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#111827]">Storefront Temporarily Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{outageError.msg}</p>
          <div className="mt-6 bg-[#f4f5f8] rounded-2xl border border-slate-200 p-4 text-xs text-slate-600 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 text-violet-600 animate-spin" />
            <span>Trivora Sentinel is diagnosing and repairing automatically. Store will resume on recovery...</span>
          </div>
          <button
            onClick={fetchProductsAndHealth}
            className="mt-5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-bold shadow-sm hover:from-violet-700 hover:to-indigo-700"
          >
            Retry Connection Now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#5b21b6] via-[#6d28d9] to-[#4f46e5] p-2 sm:p-4 lg:p-6">
      {/* Main Marketplace Frame */}
      <div className="max-w-[1440px] mx-auto bg-[#f4f5f8] rounded-3xl shadow-2xl border border-white/25 overflow-hidden flex flex-col min-h-[calc(100vh-3rem)]">
        {/* Sentinel Pre-Crash Degraded Warning Banner */}
        {preCrashWarning && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-semibold">
              <Activity className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />
              <span>{preCrashWarning}</span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5" /> Sentinel Telemetry Active
            </span>
          </div>
        )}

        {/* White Top Navigation Bar */}
        <header className="bg-white border-b border-[#e4e7ec] sticky top-0 z-30">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            {/* Brand Logo + Primary Nav */}
            <div className="flex items-center gap-6">
              <button
                onClick={() => {
                  setActiveTab("home");
                  setSelectedCategory("all");
                }}
                className="flex items-center gap-2.5 text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center font-extrabold text-lg shadow-sm">
                  N
                </div>
                <div>
                  <div className="text-sm font-extrabold tracking-tight text-[#111827] leading-none">NUVÉ MARKET</div>
                  <div className="text-[10px] font-semibold text-violet-600 tracking-wider uppercase mt-0.5">Curated Commerce</div>
                </div>
              </button>

              <nav className="hidden md:flex items-center gap-1">
                {[
                  { id: "home", label: "Home", icon: Home },
                  { id: "shop", label: "Shop", icon: Store },
                  { id: "orders", label: "Orders", icon: Package },
                  { id: "account", label: "Account", icon: UserIcon },
                  { id: "admin", label: "Admin", icon: LayoutDashboard },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id as AppTab)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                        active ? "bg-violet-50 text-violet-700" : "text-slate-600 hover:bg-slate-50 hover:text-[#111827]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Global Search */}
            <div className="hidden lg:flex flex-1 max-w-md relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (activeTab !== "shop" && e.target.value.trim()) setActiveTab("shop");
                }}
                placeholder="Search products, luxury brands, categories..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#f4f5f8] border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            {/* Right Actions: Notifications, Wishlist, Cart, Profile */}
            <div className="flex items-center gap-2">
              <div className="relative">
                <button
                  onClick={() => setNotificationsOpen((v) => !v)}
                  title="Notifications"
                  className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 relative"
                >
                  <Bell className="w-4 h-4" />
                  <span className="w-2 h-2 rounded-full bg-violet-600 absolute top-1.5 right-1.5" />
                </button>
                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 z-40">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-xs font-extrabold text-[#111827]">Notifications</span>
                      <button onClick={() => setNotificationsOpen(false)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 space-y-2">
                      {notifications.map((n) => (
                        <div key={n.id} className="p-2 rounded-xl bg-[#f4f5f8] text-xs">
                          <div className="font-bold text-[#111827]">{n.title}</div>
                          <div className="text-slate-500 mt-0.5">{n.desc}</div>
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
                title="Wishlist"
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 relative"
              >
                <Heart className="w-4 h-4" />
                {wishlistIds.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {wishlistIds.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("cart")}
                className="px-3 py-2 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-bold flex items-center gap-1.5 relative"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Cart</span>
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              </button>

              {user ? (
                <button
                  onClick={() => setActiveTab("account")}
                  className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-violet-300"
                >
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                    {user.name[0]?.toUpperCase()}
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold text-[#111827] leading-none">{user.name.split(" ")[0]}</div>
                    <div className="text-[10px] text-slate-500 uppercase">{user.role}</div>
                  </div>
                </button>
              ) : (
                <button
                  onClick={() => setAuthModalMode("login")}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </button>
              )}

              <button
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-600"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Drawer Menu */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t border-slate-100 px-4 py-3 bg-white space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    if (activeTab !== "shop" && e.target.value.trim()) setActiveTab("shop");
                  }}
                  placeholder="Search catalog..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4f5f8] border border-slate-200 text-xs"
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
                    className={`py-2 px-2 rounded-xl text-xs font-bold capitalize ${
                      activeTab === tab ? "bg-violet-600 text-white" : "bg-[#f4f5f8] text-slate-700"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Category Quick Navigation Strip */}
          {(activeTab === "home" || activeTab === "shop") && (
            <div className="px-4 sm:px-6 py-2 bg-[#fafbfc] border-t border-slate-100 flex items-center gap-2 overflow-x-auto">
              <button
                onClick={() => {
                  setSelectedCategory("all");
                  setActiveTab("shop");
                }}
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold transition ${
                  selectedCategory === "all" && activeTab === "shop"
                    ? "bg-violet-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:border-violet-300"
                }`}
              >
                All Products
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.name);
                    setActiveTab("shop");
                  }}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold transition ${
                    selectedCategory === cat.name && activeTab === "shop"
                      ? "bg-violet-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:border-violet-300"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 p-4 sm:p-6">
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
              <div className="bg-white rounded-2xl border border-[#e4e7ec] p-10 text-center max-w-lg mx-auto shadow-sm">
                <UserIcon className="w-10 h-10 text-violet-600 mx-auto" />
                <h2 className="mt-3 text-lg font-extrabold text-[#111827]">Sign in to access your Account</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Manage saved addresses, view order history, edit profile settings, and sync your wishlist.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <button
                    onClick={() => setAuthModalMode("login")}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-bold shadow-sm"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => setAuthModalMode("register")}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
                  >
                    Create Account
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

        {/* Footer */}
        <footer className="bg-white border-t border-[#e4e7ec] px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>Nuvé Marketplace · Luxury Retail & Order Tracking Platform</div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Telemetry Protected by Trivora Sentinel
            </span>
          </div>
        </footer>
      </div>

      {/* Product Details Modal */}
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
            showToast(`Welcome back, ${loggedInUser.name}`);
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#111827] text-white text-xs font-bold shadow-xl border border-white/10">
          {toast}
        </div>
      )}
    </div>
  );
}
