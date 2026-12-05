import React, { useMemo, useState } from "react";
import { Category, Product } from "../types";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  LayoutGrid,
  List,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Truck,
  X,
  Zap,
} from "lucide-react";

interface ShopListingViewProps {
  mode: "home" | "shop";
  products: Product[];
  categories: Category[];
  wishlistIds: string[];
  recentlyViewed: Product[];
  globalSearch: string;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, qty?: number) => void;
  onBuyNow: (product: Product, qty?: number) => void;
  onOpenProduct: (product: Product) => void;
  onNavigateShop: (cat?: string) => void;
}

const PAGE_SIZE = 6;

function discountPercent(p: Product): number {
  if (typeof p.discountPct === "number" && p.discountPct > 0) return p.discountPct;
  if (p.mrp > p.price) return Math.round(((p.mrp - p.price) / p.mrp) * 100);
  return 0;
}

export const ShopListingView: React.FC<ShopListingViewProps> = ({
  mode,
  products,
  categories,
  wishlistIds,
  recentlyViewed,
  globalSearch,
  selectedCategory,
  onSelectCategory,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onOpenProduct,
  onNavigateShop,
}) => {
  const [localSearch, setLocalSearch] = useState("");
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedSpec, setSelectedSpec] = useState<string>("all");
  const [minRating, setMinRating] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "rating">("featured");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState<number>(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const catalogMaxPrice = useMemo(() => {
    const highest = Math.max(500, ...products.map((p) => p.price));
    return Math.ceil(highest / 50) * 50;
  }, [products]);

  const brands = useMemo(() => Array.from(new Set(products.map((p) => p.brand).filter(Boolean))).sort(), [products]);

  const topSpecs = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) =>
      (p.specs || []).forEach((s) => {
        counts.set(s, (counts.get(s) || 0) + 1);
      })
    );
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([spec]) => spec);
  }, [products]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: products.length };
    products.forEach((p) => {
      map[p.category] = (map[p.category] || 0) + 1;
    });
    return map;
  }, [products]);

  const clearAllFilters = () => {
    setLocalSearch("");
    onSelectCategory("all");
    setSelectedBrands([]);
    setSelectedSpec("all");
    setMinRating(0);
    setInStockOnly(false);
    setMaxPrice(catalogMaxPrice);
    setSortBy("featured");
    setPage(1);
  };

  const toggleBrand = (brand: string) => {
    setPage(1);
    setSelectedBrands((prev) => (prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]));
  };

  const filteredProducts = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      if (selectedBrands.length > 0 && !selectedBrands.includes(p.brand)) return false;
      if (selectedSpec !== "all" && !(p.specs || []).includes(selectedSpec)) return false;
      if (p.rating < minRating) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (p.price > maxPrice) return false;
      if (q) {
        const hay = `${p.title} ${p.brand} ${p.category} ${p.tag} ${(p.specs || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === "rating") sorted.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    else sorted.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || b.rating - a.rating);
    return sorted;
  }, [products, localSearch, globalSearch, selectedCategory, selectedBrands, selectedSpec, minRating, inStockOnly, maxPrice, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const featuredProducts = useMemo(() => {
    const picks = products.filter((p) => p.featured);
    return (picks.length >= 4 ? picks : products).slice(0, 4);
  }, [products]);

  const recommendedProducts = useMemo(() => {
    const viewedCats = new Set(recentlyViewed.map((p) => p.category));
    const viewedIds = new Set(recentlyViewed.map((p) => p.id));
    const scored = [...products]
      .filter((p) => !viewedIds.has(p.id))
      .sort((a, b) => {
        const aBoost = viewedCats.has(a.category) ? 1 : 0;
        const bBoost = viewedCats.has(b.category) ? 1 : 0;
        return bBoost - aBoost || b.rating - a.rating;
      });
    return scored.slice(0, 4);
  }, [products, recentlyViewed]);

  const renderProductCard = (p: Product, forceGrid = false) => {
    const disc = discountPercent(p);
    const wished = wishlistIds.includes(p.id);
    const isList = !forceGrid && viewMode === "list";

    if (isList) {
      return (
        <div
          key={p.id}
          className="group bg-white rounded-2xl border border-[#e4e7ec] p-4 shadow-sm hover:shadow-md hover:border-violet-300 transition-all flex flex-col sm:flex-row gap-5"
        >
          <div
            onClick={() => onOpenProduct(p)}
            className="relative w-full sm:w-48 h-48 shrink-0 rounded-xl overflow-hidden bg-[#f4f5f8] cursor-pointer"
          >
            <img src={p.image} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            {disc > 0 && (
              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-violet-600 text-white text-[11px] font-bold">
                -{disc}%
              </span>
            )}
          </div>
          <div className="flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-violet-600">
                    {p.brand} · {p.category}
                  </div>
                  <h3
                    onClick={() => onOpenProduct(p)}
                    className="text-base font-bold text-[#111827] hover:text-violet-700 cursor-pointer mt-0.5"
                  >
                    {p.title}
                  </h3>
                </div>
                <button
                  onClick={() => onToggleWishlist(p.id)}
                  title={wished ? "Remove from Wishlist" : "Save to Wishlist"}
                  className={`p-2 rounded-full border transition ${
                    wished ? "bg-rose-50 border-rose-200 text-rose-600" : "bg-white border-slate-200 text-slate-400 hover:text-rose-500"
                  }`}
                >
                  <Heart className={`w-4 h-4 ${wished ? "fill-rose-500" : ""}`} />
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{p.description}</p>
              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {p.rating.toFixed(1)}
                </span>
                <span className="text-xs text-slate-500">({p.reviews} reviews)</span>
                {p.specs.slice(0, 2).map((s) => (
                  <span key={s} className="text-[11px] px-2 py-0.5 rounded-full bg-[#f4f5f8] text-slate-600 border border-slate-200">
                    {s}
                  </span>
                ))}
                <span className={`text-[11px] font-semibold ${p.stock > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-[#111827]">${p.price}</span>
                {p.mrp > p.price && <span className="text-sm text-slate-400 line-through">${p.mrp}</span>}
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={p.stock <= 0}
                  onClick={() => onAddToCart(p, 1)}
                  className="px-4 py-2 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-bold transition disabled:opacity-40 flex items-center gap-1.5"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Add to Cart
                </button>
                <button
                  disabled={p.stock <= 0}
                  onClick={() => onBuyNow(p, 1)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-40 flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" /> Buy Now
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        key={p.id}
        className="group bg-white rounded-2xl border border-[#e4e7ec] overflow-hidden shadow-sm hover:shadow-lg hover:border-violet-300 transition-all flex flex-col"
      >
        <div className="relative aspect-[4/3] bg-[#f4f5f8] overflow-hidden cursor-pointer" onClick={() => onOpenProduct(p)}>
          <img
            src={p.image}
            alt={p.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            {disc > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-violet-600 text-white text-[11px] font-bold shadow-sm">
                -{disc}%
              </span>
            )}
            {p.tag && (
              <span className="px-2 py-0.5 rounded-md bg-white/95 text-[#111827] border border-slate-200 text-[10px] font-bold uppercase tracking-wide">
                {p.tag}
              </span>
            )}
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(p.id);
            }}
            title={wished ? "Remove from Wishlist" : "Save to Wishlist"}
            className={`absolute top-3 right-3 p-2 rounded-full border shadow-sm transition ${
              wished ? "bg-rose-50 border-rose-200 text-rose-600" : "bg-white/95 border-slate-200 text-slate-400 hover:text-rose-500"
            }`}
          >
            <Heart className={`w-4 h-4 ${wished ? "fill-rose-500" : ""}`} />
          </button>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span className="text-violet-600 font-bold uppercase tracking-wider">{p.brand}</span>
              <span className={p.stock > 0 ? "text-emerald-600" : "text-rose-600"}>
                {p.stock > 0 ? `${p.stock} left` : "Sold out"}
              </span>
            </div>
            <h3
              onClick={() => onOpenProduct(p)}
              className="mt-1 text-sm font-bold text-[#111827] hover:text-violet-700 cursor-pointer line-clamp-1"
            >
              {p.title}
            </h3>
            <div className="mt-1.5 flex items-center gap-1.5">
              <div className="flex items-center gap-0.5 text-amber-400">
                <Star className="w-3.5 h-3.5 fill-amber-400" />
                <span className="text-xs font-bold text-[#111827]">{p.rating.toFixed(1)}</span>
              </div>
              <span className="text-xs text-slate-400">({p.reviews} reviews)</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-[#111827]">${p.price}</span>
              {p.mrp > p.price && <span className="text-xs text-slate-400 line-through">${p.mrp}</span>}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              disabled={p.stock <= 0}
              onClick={() => onAddToCart(p, 1)}
              className="py-2 px-2.5 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-bold transition disabled:opacity-40 flex items-center justify-center gap-1"
            >
              <ShoppingBag className="w-3.5 h-3.5" /> Add
            </button>
            <button
              disabled={p.stock <= 0}
              onClick={() => onBuyNow(p, 1)}
              className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-40 flex items-center justify-center gap-1"
            >
              <Zap className="w-3.5 h-3.5" /> Buy Now
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (mode === "home") {
    return (
      <div className="space-y-6">
        {/* Promotional Hero + Side Promo Stack */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#4c1d95] via-[#6d28d9] to-[#4f46e5] text-white p-6 sm:p-8 shadow-md flex flex-col justify-between min-h-[280px]">
            <div className="relative z-10 max-w-lg">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-bold tracking-wide uppercase">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Autumn / Winter Curated Release
              </span>
              <h1 className="mt-4 text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Precision Craftsmanship, Tailored Marketplace Experience
              </h1>
              <p className="mt-2.5 text-sm text-violet-100/90 leading-relaxed">
                Explore verified luxury outerwear, watches, leather goods, and footwear with express insured delivery and live order tracking.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onNavigateShop("all")}
                  className="px-5 py-2.5 rounded-xl bg-white text-violet-800 hover:bg-violet-50 text-sm font-extrabold shadow-sm transition"
                >
                  Browse Full Catalog ({products.length})
                </button>
                <button
                  onClick={() => onNavigateShop("Outerwear")}
                  className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition"
                >
                  Shop Outerwear
                </button>
              </div>
            </div>
            <img
              src="/images/hero-model.jpg"
              alt="Nuve Featured Collection"
              className="hidden sm:block absolute right-0 top-0 h-full w-64 object-cover opacity-35 lg:opacity-85 [mask-image:linear-gradient(to_left,black_60%,transparent)]"
            />
          </div>

          <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div className="bg-white rounded-2xl border border-[#e4e7ec] p-5 shadow-sm flex items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700 text-[11px] font-bold">
                  <Tag className="w-3 h-3" /> SEASONAL OFFER
                </span>
                <div className="mt-2 text-lg font-extrabold text-[#111827]">Extra 20% Off Orders</div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Use code <span className="font-mono font-bold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded">SAVE20</span> at checkout.
                </p>
              </div>
              <button
                onClick={() => onNavigateShop("all")}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
              >
                Shop Now
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-[#e4e7ec] p-5 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#111827]">Complimentary Priority Shipping</div>
                <p className="text-xs text-slate-500 mt-0.5">Free on orders over $400 with real-time 6-stage milestone tracking.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Category Quick Cards */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-extrabold text-[#111827]">Shop by Category</h2>
            <button onClick={() => onNavigateShop("all")} className="text-xs font-bold text-violet-700 hover:underline">
              View All Categories →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => onNavigateShop(cat.name)}
                className="bg-white rounded-2xl border border-[#e4e7ec] p-4 text-left hover:border-violet-400 hover:shadow-md transition group"
              >
                <div className="text-xs font-bold text-violet-600 uppercase tracking-wider">
                  {categoryCounts[cat.name] || 0} items
                </div>
                <div className="mt-1 text-sm font-extrabold text-[#111827] group-hover:text-violet-700">{cat.name}</div>
                <div className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">{cat.description}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Featured Products */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#111827]">Featured Products</h2>
              <p className="text-xs text-slate-500">Editor-selected pieces with top customer ratings</p>
            </div>
            <button
              onClick={() => onNavigateShop("all")}
              className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-violet-300 text-xs font-bold text-slate-700"
            >
              Open Full Catalog
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredProducts.map((p) => renderProductCard(p, true))}
          </div>
        </section>

        {/* Recently Viewed Products */}
        {recentlyViewed.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#111827]">Recently Viewed</h2>
                <p className="text-xs text-slate-500">Pick up right where you left off</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentlyViewed.slice(0, 4).map((p) => renderProductCard(p, true))}
            </div>
          </section>
        )}

        {/* Recommended For You */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#111827]">Recommended for You</h2>
              <p className="text-xs text-slate-500">Curated from your browsing preferences and highest ratings</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommendedProducts.map((p) => renderProductCard(p, true))}
          </div>
        </section>
      </div>
    );
  }

  // SHOP / PRODUCT LISTING MODE
  const FilterSidebarContent = (
    <div className="space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2 font-extrabold text-sm text-[#111827]">
          <SlidersHorizontal className="w-4 h-4 text-violet-600" /> Filters
        </div>
        <button onClick={clearAllFilters} className="text-xs font-bold text-violet-600 hover:text-violet-800">
          Clear All
        </button>
      </div>

      {/* Price Range Slider */}
      <div>
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
          <span>Max Price</span>
          <span className="text-violet-700 font-extrabold">${maxPrice}</span>
        </div>
        <input
          type="range"
          min={50}
          max={catalogMaxPrice}
          step={25}
          value={Math.min(maxPrice, catalogMaxPrice)}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
          }}
          className="w-full accent-violet-600 cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-slate-400 mt-1">
          <span>$50</span>
          <span>${catalogMaxPrice}</span>
        </div>
      </div>

      {/* Categories */}
      <div>
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Categories</div>
        <div className="space-y-1">
          <button
            onClick={() => {
              onSelectCategory("all");
              setPage(1);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              selectedCategory === "all" ? "bg-violet-50 text-violet-700 font-bold" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <span>All Categories</span>
            <span className="text-[11px] text-slate-400">{categoryCounts.all}</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                onSelectCategory(cat.name);
                setPage(1);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                selectedCategory === cat.name ? "bg-violet-50 text-violet-700 font-bold" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-[11px] text-slate-400">{categoryCounts[cat.name] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Brands */}
      <div>
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Brands</div>
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {brands.map((brand) => (
            <label key={brand} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedBrands.includes(brand)}
                onChange={() => toggleBrand(brand)}
                className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
              />
              <span>{brand}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Customer Ratings */}
      <div>
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Customer Ratings</div>
        <div className="space-y-1">
          {[
            { label: "All Ratings", val: 0 },
            { label: "4.0+ Stars", val: 4.0 },
            { label: "4.5+ Stars", val: 4.5 },
            { label: "4.8+ Stars", val: 4.8 },
          ].map((opt) => (
            <button
              key={opt.val}
              onClick={() => {
                setMinRating(opt.val);
                setPage(1);
              }}
              className={`w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                minRating === opt.val ? "bg-violet-50 text-violet-700 font-bold" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Availability */}
      <div>
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Availability</div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
            className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
          />
          <span>In Stock Only</span>
        </label>
      </div>

      {/* Specifications */}
      <div>
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Specifications</div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => {
              setSelectedSpec("all");
              setPage(1);
            }}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
              selectedSpec === "all"
                ? "bg-violet-600 text-white border-violet-600"
                : "bg-[#f4f5f8] text-slate-600 border-slate-200 hover:border-violet-300"
            }`}
          >
            Any
          </button>
          {topSpecs.map((spec) => (
            <button
              key={spec}
              onClick={() => {
                setSelectedSpec(spec === selectedSpec ? "all" : spec);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                selectedSpec === spec
                  ? "bg-violet-600 text-white border-violet-600"
                  : "bg-[#f4f5f8] text-slate-600 border-slate-200 hover:border-violet-300"
              }`}
            >
              {spec}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Desktop Left Filter Sidebar */}
      <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-[#e4e7ec] p-5 shadow-sm sticky top-4">
        {FilterSidebarContent}
      </aside>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex lg:hidden">
          <div className="w-80 max-w-full bg-white h-full overflow-y-auto p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <span className="font-extrabold text-sm">Filter Catalog</span>
              <button onClick={() => setMobileFiltersOpen(false)} className="p-1.5 rounded-lg bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            {FilterSidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="lg:col-span-9 space-y-4">
        {/* Search, Count, Sort, Grid/List Bar */}
        <div className="bg-white rounded-2xl border border-[#e4e7ec] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1">
            <button
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden px-3 py-2 rounded-xl border border-slate-200 bg-[#f4f5f8] text-xs font-bold flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-violet-600" /> Filters
            </button>
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search within products, brands, specs..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4f5f8] border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
            <span className="text-xs font-semibold text-slate-500">
              Showing <span className="font-bold text-[#111827]">{filteredProducts.length}</span> products
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-[#f4f5f8] border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>

            <div className="inline-flex rounded-xl border border-slate-200 bg-[#f4f5f8] p-0.5">
              <button
                onClick={() => setViewMode("grid")}
                title="Grid View"
                className={`p-1.5 rounded-lg transition ${
                  viewMode === "grid" ? "bg-white text-violet-700 shadow-sm" : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                title="List View"
                className={`p-1.5 rounded-lg transition ${
                  viewMode === "list" ? "bg-white text-violet-700 shadow-sm" : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Product Grid / List */}
        {paginatedProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e4e7ec] p-12 text-center shadow-sm">
            <div className="text-base font-bold text-[#111827]">No matching products found</div>
            <p className="text-xs text-slate-500 mt-1">Try adjusting your price range, category, or specification filters.</p>
            <button
              onClick={clearAllFilters}
              className="mt-4 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className={viewMode === "list" ? "space-y-4" : "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"}>
            {paginatedProducts.map((p) => renderProductCard(p))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white rounded-2xl border border-[#e4e7ec] px-4 py-3 shadow-sm flex items-center justify-between">
            <div className="text-xs text-slate-500">
              Page <span className="font-bold text-[#111827]">{safePage}</span> of {totalPages}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  onClick={() => setPage(num)}
                  className={`w-8 h-8 rounded-xl text-xs font-bold transition ${
                    num === safePage
                      ? "bg-violet-600 text-white shadow-sm"
                      : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {num}
                </button>
              ))}
              <button
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
