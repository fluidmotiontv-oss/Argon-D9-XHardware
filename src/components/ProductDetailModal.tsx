import React, { useState } from 'react';
import { Minus, Plus, X, Check } from 'lucide-react';
import type { Product } from '../types';
import { ResilientImage } from './ResilientImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToCart,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  if (!product) return null;

  const handleAdd = () => {
    onAddToCart(product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1200);
  };

  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(product.price);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-xs md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-t-2xl md:rounded-2xl bg-white border border-slate-200 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/90 border border-slate-200 text-slate-700 hover:text-slate-950 hover:bg-slate-50 transition-colors cursor-pointer"
          aria-label="Close product details"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 bg-slate-100 flex items-center justify-center">
            <ResilientImage
              src={product.image}
              alt={product.name}
              title={product.name}
              className="w-full aspect-[4/3] lg:h-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 p-6 md:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span>{product.sku}</span>
                <span aria-hidden="true">·</span>
                <span>{product.tag}</span>
              </div>

              <h2
                id="pdp-title"
                className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 text-balance"
              >
                {product.name}
              </h2>

              <div className="mt-3 flex items-baseline gap-4">
                <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                  {formattedPrice}
                </span>
                <span className="text-sm text-slate-500 tabular-nums">
                  {product.stock} units allocated
                </span>
              </div>

              <p className="mt-4 text-sm text-slate-600 leading-relaxed">{product.summary}</p>

              <div className="mt-6 border-t border-slate-200 pt-5">
                <h3 className="text-xs font-medium text-slate-500 mb-3">
                  Hardware Specifications
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  {Object.entries(product.specs).map(([label, value]) => (
                    <div key={label} className="border-b border-slate-100 pb-2">
                      <dt className="text-xs text-slate-500">{label}</dt>
                      <dd className="mt-0.5 text-sm font-medium text-slate-900 font-mono tabular-nums">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center justify-between border border-slate-300 rounded-lg bg-slate-50 px-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-700 hover:text-slate-950 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-mono font-medium text-slate-900 tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-700 hover:text-slate-950 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 min-h-[44px] px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    Added to Bag
                  </>
                ) : (
                  'Add to Bag'
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
