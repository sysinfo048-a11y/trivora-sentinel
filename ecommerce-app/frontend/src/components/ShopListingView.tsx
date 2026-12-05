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
  Star,
  X,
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

const CATEGORY_THUMB: Record<string, string> = {
  Outerwear: "/images/prod-camel.jpg",
  Knitwear: "/images/prod-cashmere.jpg",
  Timepieces: "/images/prod-watch.jpg",
  "Leather Goods": "/images/prod-bag.jpg",
  Accessories: "/images/editorial-hat.jpg",
  Tailoring: "/images/prod-men-blazer.jpg",
};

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
      .slice(0, 7)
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
          className="group bg-white rounded-lg border border-gray-200 p-4 hover:border-gray-300 hover:shadow-sm transition flex flex-col sm:flex-row gap-5"
        >
          <div
            onClick={() => onOpenProduct(p)}
            className="relative w-full sm:w-44 aspect-[4/5] shrink-0 rounded-md overflow-hidden bg-gray-100 cursor-pointer"
          >
            <img src={p.image} alt={p.title} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
            {disc > 0 && (
              <span className="absolute top-2 left-2 px-1.5 py-0.5 bg-gray-900 text-white text-[10px] font-semibold tracking-wide rounded">
                -{disc}%
              </span>
            )}
          </div>

          <div className="flex-1 flex flex-col justify-between py-0.5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-gray-500">
                    {p.brand} · {p.category}
                  </div>
                  <h3
                    onClick={() => onOpenProduct(p)}
                    className="text-base font-semibold text-gray-900 hover:text-[#5b21b6] cursor-pointer mt-0.5"
                  >
                    {p.title}
                  </h3>
                </div>
                <button
                  onClick={() => onToggleWishlist(p.id)}
                  title={wished ? "Remove from Saved" : "Save item"}
                  className={`p-2 rounded-md border transition ${
                    wished ? "bg-rose-50 border-rose-200 text-rose-600" : "bg-white border-gray-200 text-gray-400 hover:text-gray-700"
                  }`}
                >
                  <Heart className={`w-4 h-4 ${wished ? "fill-rose-500" : ""}`} />
                </button>
              </div>
              <p className="text-xs text-gray-600 mt-2 line-clamp-2 max-w-2xl">{p.description}</p>
              <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1 font-medium text-gray-800">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="tabular-nums">{p.rating.toFixed(1)}</span>
                  <span className="text-gray-400 font-normal">({p.reviews})</span>
                </span>
                <span className="text-gray-300">|</span>
                <span className={p.stock > 0 ? "text-emerald-700 font-medium" : "text-rose-600 font-medium"}>
                  {p.stock > 0 ? `${p.stock} available` : "Out of stock"}
                </span>
                {p.specs.slice(0, 2).map((s) => (
                  <span key={s} className="hidden sm:inline text-gray-500">
                    · {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-lg font-bold text-gray-900">${p.price.toFixed(2)}</span>
                {p.mrp > p.price && <span className="text-xs text-gray-400 line-through">${p.mrp.toFixed(2)}</span>}
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={p.stock <= 0}
                  onClick={() => onAddToCart(p, 1)}
                  className="px-4 py-2 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold transition disabled:opacity-40"
                >
                  Add to Bag
                </button>
                <button
                  disabled={p.stock <= 0}
                  onClick={() => onBuyNow(p, 1)}
                  className="px-4 py-2 rounded-md bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-xs font-semibold transition disabled:opacity-40"
                >
                  Buy Now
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
        className="group bg-white rounded-lg border border-gray-200 overflow-hidden hover:border-gray-300 hover:shadow-md transition flex flex-col"
      >
        <div className="relative aspect-[4/5] bg-gray-100 overflow-hidden cursor-pointer" onClick={() => onOpenProduct(p)}>
          <img
            src={p.image}
            alt={p.title}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
          {disc > 0 && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-gray-900/90 text-white text-[10px] font-semibold tracking-wide rounded">
              -{disc}%
            </span>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(p.id);
            }}
            title={wished ? "Remove from Saved" : "Save item"}
            className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center border transition ${
              wished ? "bg-white border-rose-200 text-rose-600 shadow-sm" : "bg-white/90 border-gray-200 text-gray-500 hover:text-gray-900"
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${wished ? "fill-rose-500" : ""}`} />
          </button>
        </div>

        <div className="p-3.5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[11px] text-gray-500">
              <span className="uppercase tracking-wider font-medium truncate">{p.brand}</span>
              <span className="inline-flex items-center gap-0.5 tabular-nums text-gray-700 font-medium">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                {p.rating.toFixed(1)}
                <span className="text-gray-400 font-normal">({p.reviews})</span>
              </span>
            </div>
            <h3
              onClick={() => onOpenProduct(p)}
              className="mt-1 text-[13px] font-semibold text-gray-900 hover:text-[#5b21b6] cursor-pointer line-clamp-1"
            >
              {p.title}
            </h3>
            <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
              <span className="text-sm font-bold text-gray-900">${p.price.toFixed(2)}</span>
              {p.mrp > p.price && <span className="text-xs text-gray-400 line-through">${p.mrp.toFixed(2)}</span>}
              {p.stock <= 5 && p.stock > 0 && (
                <span className="ml-auto text-[10px] font-medium text-amber-700">Only {p.stock} left</span>
              )}
              {p.stock <= 0 && <span className="ml-auto text-[10px] font-medium text-rose-600">Out of stock</span>}
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-gray-100 grid grid-cols-2 gap-1.5">
            <button
              disabled={p.stock <= 0}
              onClick={() => onAddToCart(p, 1)}
              className="py-1.5 px-2 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-[11px] font-semibold transition disabled:opacity-40 flex items-center justify-center gap-1"
            >
              <ShoppingBag className="w-3 h-3" /> Add to Bag
            </button>
            <button
              disabled={p.stock <= 0}
              onClick={() => onBuyNow(p, 1)}
              className="py-1.5 px-2 rounded-md bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-[11px] font-semibold transition disabled:opacity-40"
            >
              Buy Now
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (mode === "home") {
    return (
      <div className="space-y-8">
        {/* Real Architectural Split Editorial Hero */}
        <section className="bg-white rounded-xl border border-gray-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5b21b6]">
              Autumn / Winter · Ready to Wear
            </div>
            <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 leading-[1.15]">
              Tailored Outerwear & Natural Fibres
            </h1>
            <p className="mt-3 text-sm text-gray-600 leading-relaxed">
              Italian virgin wool coats, Grade-A Mongolian cashmere, and vegetable-tanned bridle leather accessories. Dispatched daily with complimentary priority shipping over $250.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onNavigateShop("all")}
                className="px-5 py-2.5 rounded-md bg-[#5b21b6] hover:bg-[#4c1d95] text-white text-xs font-semibold transition"
              >
                Shop All Products ({products.length})
              </button>
              <button
                onClick={() => onNavigateShop("Outerwear")}
                className="px-5 py-2.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold transition"
              >
                Explore Outerwear
              </button>
            </div>
          </div>
          <div className="lg:col-span-7 relative min-h-[280px] lg:min-h-[390px] bg-gray-100">
            <img
              src="/images/hero-model.jpg"
              alt="Nuvé Autumn Collection"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </section>

        {/* Secondary Storefront Editorial & Promo Tiles */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => onNavigateShop("Leather Goods")}
            className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-4 text-left hover:border-gray-300 transition"
          >
            <img src="/images/prod-bag.jpg" alt="Leather Goods" className="w-16 h-16 rounded-md object-cover bg-gray-100 shrink-0" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">Leather Goods</div>
              <div className="text-sm font-bold text-gray-900 mt-0.5">Bridle Hide Totes & Holdalls</div>
              <div className="text-xs text-[#5b21b6] font-semibold mt-1">Shop Leather →</div>
            </div>
          </button>

          <div className="bg-white rounded-lg border border-gray-200 p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5b21b6]">Seasonal Offer</div>
              <div className="text-sm font-bold text-gray-900 mt-0.5">Save 20% with code SAVE20</div>
              <div className="text-xs text-gray-500 mt-1">Valid storewide at checkout</div>
            </div>
            <button
              onClick={() => onNavigateShop("all")}
              className="shrink-0 px-3.5 py-2 rounded-md border border-gray-300 hover:bg-gray-50 text-xs font-semibold text-gray-800"
            >
              Browse
            </button>
          </div>

          <button
            onClick={() => onNavigateShop("Knitwear")}
            className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-4 text-left hover:border-gray-300 transition"
          >
            <img src="/images/prod-cashmere.jpg" alt="Knitwear" className="w-16 h-16 rounded-md object-cover bg-gray-100 shrink-0" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">Knitwear</div>
              <div className="text-sm font-bold text-gray-900 mt-0.5">Grade-A Cashmere & Merino</div>
              <div className="text-xs text-[#5b21b6] font-semibold mt-1">Shop Knitwear →</div>
            </div>
          </button>
        </section>

        {/* Shop by Category */}
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-base font-bold text-gray-900">Shop by Department</h2>
            <button onClick={() => onNavigateShop("all")} className="text-xs font-semibold text-[#5b21b6] hover:underline">
              View All
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => onNavigateShop(cat.name)}
                className="group bg-white rounded-lg border border-gray-200 overflow-hidden text-left hover:border-gray-300 hover:shadow-sm transition"
              >
                <div className="aspect-[4/3] bg-gray-100 overflow-hidden">
                  <img
                    src={CATEGORY_THUMB[cat.name] || "/images/prod-blazer.jpg"}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3">
                  <div className="text-xs font-semibold text-gray-900 group-hover:text-[#5b21b6]">{cat.name}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5 tabular-nums">{categoryCounts[cat.name] || 0} styles</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Featured Products */}
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <h2 className="text-base font-bold text-gray-900">Featured Arrivals</h2>
              <p className="text-xs text-gray-500">Current season pieces in highest demand</p>
            </div>
            <button
              onClick={() => onNavigateShop("all")}
              className="px-3.5 py-1.5 rounded-md bg-white border border-gray-300 hover:bg-gray-50 text-xs font-semibold text-gray-800"
            >
              See Full Catalog
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredProducts.map((p) => renderProductCard(p, true))}
          </div>
        </section>

        {/* Recently Viewed */}
        {recentlyViewed.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-base font-bold text-gray-900">Recently Viewed</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentlyViewed.slice(0, 4).map((p) => renderProductCard(p, true))}
            </div>
          </section>
        )}

        {/* Recommended */}
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <h2 className="text-base font-bold text-gray-900">Recommended For You</h2>
              <p className="text-xs text-gray-500">Selected based on top customer ratings and department interest</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommendedProducts.map((p) => renderProductCard(p, true))}
          </div>
        </section>
      </div>
    );
  }

  // SHOP CATALOG LISTING
  const FilterSidebarContent = (
    <div className="space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-gray-200">
        <span className="text-xs font-bold uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
        </span>
        <button onClick={clearAllFilters} className="text-xs font-semibold text-[#5b21b6] hover:underline">
          Reset all
        </button>
      </div>

      {/* Price Range */}
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-gray-800 mb-2">
          <span>Max Price</span>
          <span className="tabular-nums text-[#5b21b6]">${maxPrice}</span>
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
          className="w-full accent-[#5b21b6] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-gray-400 tabular-nums mt-1">
          <span>$50</span>
          <span>${catalogMaxPrice}</span>
        </div>
      </div>

      {/* Categories */}
      <div className="pt-2 border-t border-gray-100">
        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">Category</div>
        <div className="space-y-1">
          <button
            onClick={() => {
              onSelectCategory("all");
              setPage(1);
            }}
            className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs transition ${
              selectedCategory === "all" ? "bg-violet-50 text-[#5b21b6] font-semibold" : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            <span>All Departments</span>
            <span className="text-[11px] text-gray-400 tabular-nums">{categoryCounts.all}</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                onSelectCategory(cat.name);
                setPage(1);
              }}
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs transition ${
                selectedCategory === cat.name ? "bg-violet-50 text-[#5b21b6] font-semibold" : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-[11px] text-gray-400 tabular-nums">{categoryCounts[cat.name] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Brands */}
      <div className="pt-2 border-t border-gray-100">
        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">Brand</div>
        <div className="space-y-1.5">
          {brands.map((brand) => (
            <label key={brand} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedBrands.includes(brand)}
                onChange={() => toggleBrand(brand)}
                className="rounded border-gray-300 text-[#5b21b6] focus:ring-[#5b21b6]"
              />
              <span>{brand}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Customer Ratings */}
      <div className="pt-2 border-t border-gray-100">
        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">Customer Rating</div>
        <div className="space-y-1">
          {[
            { label: "All Ratings", val: 0 },
            { label: "4.0 stars & above", val: 4.0 },
            { label: "4.5 stars & above", val: 4.5 },
            { label: "4.8 stars & above", val: 4.8 },
          ].map((opt) => (
            <button
              key={opt.val}
              onClick={() => {
                setMinRating(opt.val);
                setPage(1);
              }}
              className={`w-full flex items-center gap-1.5 px-2 py-1.5 rounded text-xs transition ${
                minRating === opt.val ? "bg-violet-50 text-[#5b21b6] font-semibold" : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Availability */}
      <div className="pt-2 border-t border-gray-100">
        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">Availability</div>
        <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
            className="rounded border-gray-300 text-[#5b21b6] focus:ring-[#5b21b6]"
          />
          <span>In Stock Only</span>
        </label>
      </div>

      {/* Material / Specifications */}
      <div className="pt-2 border-t border-gray-100">
        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">Specification</div>
        <div className="space-y-1">
          <button
            onClick={() => {
              setSelectedSpec("all");
              setPage(1);
            }}
            className={`w-full text-left px-2 py-1 rounded text-xs ${
              selectedSpec === "all" ? "bg-violet-50 text-[#5b21b6] font-semibold" : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            All Specifications
          </button>
          {topSpecs.map((spec) => (
            <button
              key={spec}
              onClick={() => {
                setSelectedSpec(spec === selectedSpec ? "all" : spec);
                setPage(1);
              }}
              className={`w-full text-left px-2 py-1 rounded text-xs truncate ${
                selectedSpec === spec ? "bg-violet-50 text-[#5b21b6] font-semibold" : "text-gray-600 hover:bg-gray-50"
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
      <aside className="hidden lg:block lg:col-span-3 bg-white rounded-lg border border-gray-200 p-5 sticky top-24">
        {FilterSidebarContent}
      </aside>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex lg:hidden">
          <div className="w-80 max-w-full bg-white h-full overflow-y-auto p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="font-bold text-sm">Filter Products</span>
              <button onClick={() => setMobileFiltersOpen(false)} className="p-1.5 rounded bg-gray-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            {FilterSidebarContent}
          </div>
        </div>
      )}

      <div className="lg:col-span-9 space-y-4">
        {/* Catalog Header Bar */}
        <div className="bg-white rounded-lg border border-gray-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1">
            <button
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden px-3 py-1.5 rounded-md border border-gray-300 bg-gray-50 text-xs font-semibold flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
            </button>
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter this catalog..."
                className="w-full pl-8 pr-3 py-1.5 rounded-md bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:border-[#5b21b6]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
            <span className="text-xs text-gray-500 tabular-nums">
              <strong className="text-gray-900 font-semibold">{filteredProducts.length}</strong> items
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-md bg-gray-50 border border-gray-200 text-xs font-medium text-gray-700 focus:outline-none focus:border-[#5b21b6]"
            >
              <option value="featured">Sort: Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Customer Rating</option>
            </select>

            <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5">
              <button
                onClick={() => setViewMode("grid")}
                title="Grid View"
                className={`p-1.5 rounded transition ${
                  viewMode === "grid" ? "bg-white text-gray-900 shadow-xs" : "text-gray-400 hover:text-gray-700"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                title="List View"
                className={`p-1.5 rounded transition ${
                  viewMode === "list" ? "bg-white text-gray-900 shadow-xs" : "text-gray-400 hover:text-gray-700"
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Products */}
        {paginatedProducts.length === 0 ? (
          <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
            <div className="text-sm font-semibold text-gray-900">No items match your active filters</div>
            <p className="text-xs text-gray-500 mt-1">Try widening your price limit or clearing selected departments.</p>
            <button
              onClick={clearAllFilters}
              className="mt-4 px-4 py-2 rounded-md bg-[#5b21b6] text-white text-xs font-semibold hover:bg-[#4c1d95]"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className={viewMode === "list" ? "space-y-3" : "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"}>
            {paginatedProducts.map((p) => renderProductCard(p))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white rounded-lg border border-gray-200 px-4 py-2.5 flex items-center justify-between">
            <div className="text-xs text-gray-500 tabular-nums">
              Page {safePage} of {totalPages}
            </div>
            <div className="flex items-center gap-1">
              <button
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  onClick={() => setPage(num)}
                  className={`w-7 h-7 rounded text-xs font-semibold tabular-nums transition ${
                    num === safePage ? "bg-[#5b21b6] text-white" : "border border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {num}
                </button>
              ))}
              <button
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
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
