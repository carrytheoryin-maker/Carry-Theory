import type { OrderItem, Product } from '../types';

export const FREE_GIFT_PRODUCT_ID = 'prod-travel-mug-380';
export const FREE_GIFT_VARIANT_ID = 'var-tmg380-white';
export const FREE_GIFT_SKU = 'CT-TMG-380-WHT';
export const FREE_GIFT_NAME = 'Travel Mug (380ml)';
export const FREE_GIFT_VARIANT_LABEL = '380ml - White (Free Gift)';
export const FREE_GIFT_VALUE_INR = 399;
export const FREE_GIFT_COMPARE_AT_INR = 699;
export const FREE_GIFT_PRODUCT_IMAGE = '/assets/aistudio/DSC_4915_727213e2.JPG';
export const FREE_GIFT_SHOWCASE_IMAGE = '/src/assets/images/free_gift_travel_mug_1798616130974.jpg';

export interface GiftEligibilityItem {
  productId: string;
  variantId?: string;
  quantity: number;
  isFreeGift?: boolean;
}

export function getFreeGiftStock(products: Product[]): number {
  const product = products.find((p) => p.id === FREE_GIFT_PRODUCT_ID && p.published);
  if (!product) return 0;
  if (product.variants.length > 0) {
    const variant = product.variants.find((v) => v.id === FREE_GIFT_VARIANT_ID);
    if (!variant || !variant.available) return 0;
    return Math.max(0, Math.floor(variant.stock));
  }
  return Math.max(0, Math.floor(product.stock));
}

export function getPaidGiftQuantity(items: GiftEligibilityItem[]): number {
  return items.reduce((sum, item) => {
    if (item.isFreeGift) return sum;
    if (
      item.productId === FREE_GIFT_PRODUCT_ID &&
      (!item.variantId || item.variantId === FREE_GIFT_VARIANT_ID)
    ) {
      return sum + Math.max(0, Math.floor(item.quantity));
    }
    return sum;
  }, 0);
}

export function isOrderEligibleForFreeGift(
  products: Product[],
  items: GiftEligibilityItem[]
): boolean {
  const hasPaidItem = items.some((item) => !item.isFreeGift && item.quantity > 0);
  if (!hasPaidItem) return false;
  const availableStock = getFreeGiftStock(products);
  const paidGiftQty = getPaidGiftQuantity(items);
  return availableStock - paidGiftQty >= 1;
}

export function buildFreeGiftOrderItem(imageOverride?: string): OrderItem {
  return {
    productId: FREE_GIFT_PRODUCT_ID,
    productName: FREE_GIFT_NAME,
    variantId: FREE_GIFT_VARIANT_ID,
    variantLabel: FREE_GIFT_VARIANT_LABEL,
    sku: FREE_GIFT_SKU,
    price: 0,
    quantity: 1,
    image: imageOverride || FREE_GIFT_PRODUCT_IMAGE,
    isFreeGift: true,
  };
}
