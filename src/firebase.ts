import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { DEFAULT_PRODUCTS } from './data/catalog';
import type { Product } from './types';

export const CURRENT_INVENTORY_VERSION = 28;

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export class InventoryStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InventoryStockError';
  }
}

export function toInventoryDocId(productId: string, variantId?: string): string {
  const resolvedVariantId = variantId?.trim() || productId;
  return `${productId}__${resolvedVariantId}`;
}

export function applyInventoryMapToProducts(
  productsList: Product[],
  inventoryMap: Record<string, number>
): Product[] {
  if (Object.keys(inventoryMap).length === 0) return productsList;

  return productsList.map((product) => {
    if (product.variants.length > 0) {
      const updatedVariants = product.variants.map((variant) => {
        const docId = toInventoryDocId(product.id, variant.id);
        const liveStock = inventoryMap[docId];
        if (typeof liveStock === 'number' && Number.isFinite(liveStock)) {
          const clamped = Math.max(0, Math.floor(liveStock));
          return {
            ...variant,
            stock: clamped,
            available: clamped > 0,
          };
        }
        return variant;
      });
      return {
        ...product,
        variants: updatedVariants,
        stock: updatedVariants.reduce((sum, v) => sum + v.stock, 0),
      };
    }

    const docId = toInventoryDocId(product.id);
    const liveProductStock = inventoryMap[docId];
    if (typeof liveProductStock === 'number' && Number.isFinite(liveProductStock)) {
      return {
        ...product,
        stock: Math.max(0, Math.floor(liveProductStock)),
      };
    }
    return product;
  });
}

export function subscribeLiveInventory(
  onUpdate: (inventoryMap: Record<string, number>) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const inventoryPath = 'inventory';
  const inventoryQuery = query(
    collection(db, inventoryPath),
    where('catalogVersion', '==', CURRENT_INVENTORY_VERSION),
    limit(50)
  );

  return onSnapshot(
    inventoryQuery,
    (snapshot) => {
      const map: Record<string, number> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data?.stock === 'number' && Number.isFinite(data.stock)) {
          map[docSnap.id] = Math.max(0, Math.floor(data.stock));
        }
      });
      onUpdate(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, inventoryPath);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export interface OrderStockLine {
  productId: string;
  variantId?: string;
  quantity: number;
}

export async function commitInventoryOrderToFirestore(
  items: OrderStockLine[]
): Promise<{ deductionId: string; updatedStockMap: Record<string, number> }> {
  if (items.length === 0) {
    throw new InventoryStockError('Your cart is empty.');
  }

  // Aggregate duplicate lines cleanly so each Firestore document is read & written once
  const groupedMap = new Map<
    string,
    {
      docId: string;
      productId: string;
      variantId: string;
      quantity: number;
      sku: string;
      label: string;
      fallbackStock: number;
    }
  >();

  for (const item of items) {
    const qty = Math.floor(Number(item.quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 100) {
      throw new InventoryStockError('Invalid item quantity in cart.');
    }

    const product = DEFAULT_PRODUCTS.find((p) => p.id === item.productId && p.published);
    if (!product) {
      throw new InventoryStockError('One or more selected products are no longer available.');
    }

    const variant =
      product.variants.length > 0
        ? product.variants.find((v) => v.id === item.variantId) || product.variants[0]
        : undefined;

    const resolvedVariantId = variant?.id || product.id;
    const docId = toInventoryDocId(product.id, resolvedVariantId);
    const label = variant ? `${product.name} (${variant.label})` : product.name;
    const sku = variant?.sku || product.sku;
    const fallbackStock = variant ? (variant.available ? variant.stock : 0) : product.stock;

    const existingGroup = groupedMap.get(docId);
    if (existingGroup) {
      existingGroup.quantity += qty;
    } else {
      groupedMap.set(docId, {
        docId,
        productId: product.id,
        variantId: resolvedVariantId,
        quantity: qty,
        sku,
        label,
        fallbackStock,
      });
    }
  }

  const lines = Array.from(groupedMap.values());
  const totalUnits = lines.reduce((sum, line) => sum + line.quantity, 0);
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const deductionId = `ded-${Date.now()}-${randomSuffix}`;
  const updatedStockMap: Record<string, number> = {};

  try {
    await runTransaction(db, async (transaction) => {
      const snapshots = await Promise.all(
        lines.map((line) => transaction.get(doc(db, 'inventory', line.docId)))
      );

      const pendingWrites: Array<{
        line: (typeof lines)[number];
        exists: boolean;
        nextStock: number;
      }> = [];

      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const snap = snapshots[i];
        const currentStock = snap.exists()
          ? Math.max(0, Math.floor(Number(snap.data().stock ?? 0)))
          : line.fallbackStock;

        if (currentStock < line.quantity) {
          throw new InventoryStockError(
            currentStock <= 0
              ? `Sorry, ${line.label} just sold out.`
              : `Insufficient stock for ${line.label}. Only ${currentStock} ${
                  currentStock === 1 ? 'piece' : 'pieces'
                } left.`
          );
        }

        const nextStock = currentStock - line.quantity;
        updatedStockMap[line.docId] = nextStock;
        pendingWrites.push({
          line,
          exists: snap.exists(),
          nextStock,
        });
      }

      const deductionRef = doc(db, 'stockDeductions', deductionId);
      transaction.set(deductionRef, {
        orderRef: deductionId,
        itemCount: lines.length,
        totalUnits,
        createdAt: serverTimestamp(),
      });

      for (const writeOp of pendingWrites) {
        const invRef = doc(db, 'inventory', writeOp.line.docId);
        if (writeOp.exists) {
          transaction.update(invRef, {
            stock: writeOp.nextStock,
            lastOrderRef: deductionId,
            updatedAt: serverTimestamp(),
          });
        } else {
          transaction.set(invRef, {
            productId: writeOp.line.productId,
            variantId: writeOp.line.variantId,
            sku: writeOp.line.sku,
            stock: writeOp.nextStock,
            catalogVersion: CURRENT_INVENTORY_VERSION,
            lastOrderRef: deductionId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    });

    return { deductionId, updatedStockMap };
  } catch (error) {
    if (error instanceof InventoryStockError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'inventory');
  }
}
