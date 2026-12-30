import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  FREE_GIFT_COMPARE_AT_INR,
  FREE_GIFT_SHOWCASE_IMAGE,
  FREE_GIFT_VALUE_INR,
  getFreeGiftStock,
} from '../utils/freeGift';
import { formatINR } from '../utils/format';
import { SafeImage } from './SafeImage';

const HIGHLIGHTS = [
  { label: 'Insulated Build', detail: 'Keeps coffee & tea hot or cold on the move' },
  { label: 'Ergonomic Grip', detail: 'Ribbed white band for steady, comfortable carry' },
  { label: '380 ml Form', detail: 'Sized cleanly for car cupholders & work desks' },
  { label: 'Auto-Added', detail: 'No minimum spend or coupon code required' },
];

const STEPS = [
  { num: '01', text: 'Pick any Carry Theory essential' },
  { num: '02', text: 'Free 380ml White Mug added automatically' },
  { num: '03', text: 'Pay ₹0 for the mug at checkout' },
];

export function FreeGiftOfferSection() {
  const { products } = useStore();
  const remainingStock = getFreeGiftStock(products);
  const giftInStock = remainingStock > 0;

  return (
    <section
      id="free-gift-offer"
      aria-labelledby="free-gift-heading"
      className="border-t border-[#C6A77A]/25 bg-[#0E0C0A] py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="border border-[#C6A77A]/28 bg-[#12100E] p-6 sm:p-10 lg:p-12">
          {/* Header Row with Small Corner Product Thumbnail */}
          <div className="flex items-start justify-between gap-5 sm:gap-8">
            <div className="min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C6A77A]">
                <span>Complimentary With Any Order</span>
                <span aria-hidden="true">·</span>
                <span>{giftInStock ? 'Limited Period Offer' : 'Restocking Soon'}</span>
              </div>

              <h2
                id="free-gift-heading"
                className="mt-3 sm:mt-4 font-display text-2xl sm:text-4xl xl:text-[2.5rem] font-semibold uppercase tracking-[-0.02em] leading-[1.08] text-[#F5F3EF]"
              >
                Get a Free 380ml Travel Mug on Your Purchase.
              </h2>

              <p className="mt-3 sm:mt-4 text-sm sm:text-base leading-relaxed text-[#F5F3EF]/76">
                Order any tumbler, wallet, mug, or focus clock today and we will include our bestselling{' '}
                <strong className="font-semibold text-[#F5F3EF]">White 380ml Insulated Travel Mug</strong>{' '}
                worth <span className="tabular-nums text-[#F5F3EF]">{formatINR(FREE_GIFT_VALUE_INR)}</span>{' '}
                completely free. Added automatically at checkout—no minimum cart value, no code to enter.{' '}
                <span className="text-[#F5E6C8]">Offer is valid for a limited period of time.</span>
              </p>
            </div>

            {/* Small Corner Mug Thumbnail */}
            <Link
              to="/products/travel-mug-380ml"
              aria-label="View complimentary 380ml White Travel Mug details"
              className="group shrink-0 w-20 sm:w-24 md:w-28 border border-[#C6A77A]/35 bg-[#0B0B0B] overflow-hidden transition-colors hover:border-[#C6A77A]"
            >
              <div className="aspect-[4/3] w-full overflow-hidden">
                <SafeImage
                  src={FREE_GIFT_SHOWCASE_IMAGE}
                  alt="Carry Theory White 380ml Travel Mug free gift"
                  loading="eager"
                  fetchPriority="high"
                  className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="border-t border-[#C6A77A]/20 px-2 py-1.5 text-center">
                <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-[#F5F3EF]/75 truncate">
                  380ml White
                </p>
                <p className="tabular-nums text-[9px] font-semibold uppercase tracking-[0.12em] text-[#C6A77A]">
                  Free Gift
                </p>
              </div>
            </Link>
          </div>

          {/* Price Anchor */}
          <div className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-y border-[#F5F3EF]/10 py-4">
            <span className="font-display text-2xl sm:text-3xl font-semibold text-[#C6A77A] tabular-nums">
              {formatINR(0)}
            </span>
            <span className="tabular-nums text-sm text-[#F5F3EF]/45 line-through">
              {formatINR(FREE_GIFT_VALUE_INR)}
            </span>
            <span className="tabular-nums text-xs text-[#F5F3EF]/50 line-through">
              MRP {formatINR(FREE_GIFT_COMPARE_AT_INR)}
            </span>
            <span aria-hidden="true" className="text-[#F5F3EF]/25">·</span>
            <span className="text-xs font-medium text-[#F5E6C8]">
              {giftInStock
                ? `Only ${remainingStock} complimentary ${remainingStock === 1 ? 'mug' : 'mugs'} remaining · Limited period`
                : 'Complimentary gift stock is currently exhausted'}
            </span>
          </div>

          {/* Clean Product Benefit Grid */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-4">
            {HIGHLIGHTS.map((item) => (
              <div key={item.label} className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-[#C6A77A] mt-0.5 shrink-0" strokeWidth={2} />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F5F3EF]">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#F5F3EF]/62">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 3-Step Flow & CTAs */}
          <div className="mt-7 border-t border-[#F5F3EF]/10 pt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-8">
              {STEPS.map((step) => (
                <div key={step.num} className="space-y-1">
                  <span className="tabular-nums text-[10px] font-semibold tracking-[0.2em] text-[#C6A77A]">
                    {step.num}
                  </span>
                  <p className="text-xs leading-snug text-[#F5F3EF]/78">{step.text}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 shrink-0">
              <Link
                to="/shop"
                className="inline-flex items-center justify-center gap-2.5 bg-[#F5F3EF] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#0B0B0B] hover:bg-[#C6A77A] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Shop &amp; Claim Free Mug</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/products/travel-mug-380ml"
                className="text-xs font-medium uppercase tracking-[0.18em] text-[#C6A77A] hover:text-[#F5F3EF] transition-colors whitespace-nowrap shrink-0"
              >
                View Mug Details
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
