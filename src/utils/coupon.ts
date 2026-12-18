import { sanitizeText } from './sanitize';

export interface VerifiedCoupon {
  code: string;
  discountType: 'percent' | 'flat';
  discountPercent?: number;
  discountAmount?: number;
}

interface OfflineCouponRule {
  sha256Hex: string;
  discountPercent: number;
}

const OFFLINE_PRIVATE_COUPON_RULES: OfflineCouponRule[] = [
  {
    sha256Hex: '0193159e9397ce0c0512797672907d4fcaebb58eb60736c5bbaab002486958dd',
    discountPercent: 20,
  },
];

const OFFLINE_SPECIAL_PREFIX_RULES = [
  {
    sha256Hex: '355065c2b74afb962431b2aab99b53e27b67bbf462b696b60ef0d5d6ee58f6d3',
  },
];

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function normalizeCouponInput(rawCode: string): string {
  return sanitizeText(rawCode, 64).replace(/\s+/g, '').toUpperCase();
}

export function computeCouponDiscount(
  preDiscountTotal: number,
  coupon: VerifiedCoupon | null | undefined
): number {
  if (!coupon || preDiscountTotal <= 0) return 0;
  if (coupon.discountType === 'flat') {
    const rawAmount = Number(coupon.discountAmount) || 0;
    return Math.min(preDiscountTotal, Math.max(0, Math.round(rawAmount)));
  }
  const pct = Number(coupon.discountPercent) || 0;
  return Math.min(preDiscountTotal, Math.max(0, Math.round((preDiscountTotal * pct) / 100)));
}

export function validatePrivateCouponOffline(rawCode: string): VerifiedCoupon | null {
  const normalized = normalizeCouponInput(rawCode);
  if (!normalized || !/^[A-Z0-9_@-]{2,64}$/.test(normalized)) {
    return null;
  }

  const atIdx = normalized.indexOf('@');
  if (atIdx !== -1) {
    const prefix = normalized.slice(0, atIdx + 1);
    const suffix = normalized.slice(atIdx + 1);
    if (!/^[1-9]\d{0,5}$/.test(suffix)) {
      return null;
    }
    const prefixHashHex = sha256HexSync(prefix);
    const prefixMatch = OFFLINE_SPECIAL_PREFIX_RULES.find(
      (rule) => rule.sha256Hex === prefixHashHex
    );
    return prefixMatch
      ? {
          code: normalized,
          discountType: 'flat',
          discountAmount: Number(suffix),
        }
      : null;
  }

  const hashHex = sha256HexSync(normalized);
  const match = OFFLINE_PRIVATE_COUPON_RULES.find((rule) => rule.sha256Hex === hashHex);
  return match
    ? { code: normalized, discountType: 'percent', discountPercent: match.discountPercent }
    : null;
}
