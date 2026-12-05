import React, { useEffect, useState } from "react";
import { Check, Minus, Plus, ShoppingCart, Star, X, Zap } from "lucide-react";
import { marketApi } from "../api";
import type { Product } from "../types";

interface Props {
  productId: string;
  userName?: string;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onSelectRelated: (product: Product) => void;
}

export const ProductDetailModal: React.FC<Props> = ({
  productId,
  userName,
  onClose,
  onAddToCart,
  onBuyNow,
  onSelectRelated,
}) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [activeImage, setActiveImage] = useState<string>("");
  const [qty, setQty] = useState<number>(1);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [reviewAuthor, setReviewAuthor] = useState<string>(userName || "Elena Vance");
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);

  const load = async () => {
    const data = await marketApi.getProduct(productId);
    setProduct(data);
    setActiveImage(data.gallery?.[0] || data.image);
  };

  useEffect(() => {
    load();
  }, [productId]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await marketApi.postReview(productId, {
        author: reviewAuthor || "Verified Shopper",
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment("");
      await load();
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!product) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 text-sm text-slate-600">Loading product details...</div>
      </div>
    );
  }

  const gallery = product.gallery?.length ? product.gallery : [product.image];
  const discount = product.mrp > product.price ? Math.round(((product.mrp - product.price) / product.mrp) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6D28D9]">
            {product.brand} · {product.category}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Gallery */}
            <div className="md:col-span-5 space-y-3">
              <div className="aspect-[4/5] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                <img src={activeImage || product.image} alt={product.title} className="w-full h-full object-cover" />
              </div>
              <div className="flex gap-2">
                {gallery.map((g, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(g)}
                    className={`w-16 h-20 rounded-lg overflow-hidden border-2 cursor-pointer ${
                      activeImage === g ? "border-[#6D28D9]" : "border-slate-200"
                    }`}
                  >
                    <img src={g} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Info */}
            <div className="md:col-span-7 space-y-4">
              <h2 className="text-2xl font-bold text-slate-900">{product.title}</h2>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {product.rating.toFixed(1)}
                </span>
                <span className="text-slate-500">{product.reviews} verified reviews</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    product.stock > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                  }`}
                >
                  {product.stock > 0 ? `In Stock (${product.stock} units)` : "Out of Stock"}
                </span>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-slate-900">${product.price.toFixed(2)}</span>
                {discount > 0 && (
                  <>
                    <span className="text-base text-slate-400 line-through">${product.mrp.toFixed(2)}</span>
                    <span className="px-2 py-0.5 rounded-md bg-violet-100 text-[#6D28D9] text-xs font-bold">
                      Save {discount}%
                    </span>
                  </>
                )}
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

              <div className="p-4 rounded-xl bg-[#F4F5F8] border border-slate-200 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Technical Specifications
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {product.specs.map((s) => (
                    <div key={s} className="flex items-center gap-1.5 text-xs text-slate-700">
                      <Check className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" />
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <div className="flex items-center border border-slate-200 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 hover:bg-slate-100 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-bold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    className="p-2.5 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock === 0}
                  onClick={() => onAddToCart(product, qty)}
                  className="flex-1 py-3 px-4 rounded-xl border border-[#6D28D9] text-[#6D28D9] hover:bg-violet-50 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Add to Cart</span>
                </button>

                <button
                  type="button"
                  disabled={product.stock === 0}
                  onClick={() => onBuyNow(product, qty)}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] hover:from-[#5B21B6] hover:to-[#4338CA] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" />
                  <span>Buy Now</span>
                </button>
              </div>
            </div>
          </div>

          {/* Customer Reviews */}
          <div className="border-t border-slate-200 pt-6 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-7 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Customer Reviews ({product.customerReviews?.length || 0})
              </h3>
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {(product.customerReviews || []).map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-[#F4F5F8] border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{r.author}</span>
                      <span className="text-slate-400">{r.created_at}</span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <p className="text-xs text-slate-600">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleReviewSubmit} className="md:col-span-5 p-4 rounded-xl bg-[#F4F5F8] border border-slate-200 space-y-3">
              <div className="text-sm font-bold text-slate-800">Write a Review</div>
              <input
                type="text"
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
                required
              />
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
              >
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Poor</option>
              </select>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your feedback on fit, fabric, and delivery..."
                rows={3}
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
                required
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
              >
                {submittingReview ? "Posting..." : "Post Review"}
              </button>
            </form>
          </div>

          {/* Related Products */}
          {(product.related?.length || 0) > 0 && (
            <div className="border-t border-slate-200 pt-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">Related Products</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {product.related!.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectRelated(rel)}
                    className="text-left p-3 rounded-xl border border-slate-200 hover:border-[#6D28D9] flex items-center gap-3 cursor-pointer"
                  >
                    <img src={rel.image} alt={rel.title} className="w-14 h-16 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{rel.title}</div>
                      <div className="text-xs font-bold text-[#6D28D9] mt-0.5">${rel.price.toFixed(2)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
