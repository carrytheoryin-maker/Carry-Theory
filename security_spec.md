# Security Specification & Payload-First Verification (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every path not explicitly matched is denied (`allow read, write: if false`).
2. **Allowlisted Inventory Keys Only**: `/inventory/{itemId}` accepts `create` only for the exact 18 Carry Theory product/variant document IDs (`isValidInventoryKey(itemId)`) at `catalogVersion == 28` with integer `stock` bounded in `[0, 500]`.
3. **Monotonic Stock Decrement on Checkout**: Public `update` on `/inventory/{itemId}` may ONLY mutate `['stock', 'updatedAt', 'lastOrderRef']`, must satisfy `0 <= incoming().stock < existing().stock` and `existing().stock - incoming().stock <= 100`, must preserve `catalogVersion`, `productId`, `variantId`, `sku`, and `createdAt`, and must prove an atomic checkout record via `existsAfter(/databases/$(database)/documents/stockDeductions/$(incoming().lastOrderRef))`.
4. **Restocking / Admin Privilege Isolation**: Increasing `stock` or altering `/admins/{uid}` is restricted strictly to `isAdmin()` (requiring `request.auth != null && request.auth.token.email_verified == true` and either explicit admin doc or verified bootstrapped email `carrytheoryin@gmail.com`).
5. **Immutable Audit Trail & Zero PII**: `/stockDeductions/{deductionId}` stores zero customer PII (`orderRef`, `itemCount`, `totalUnits`, `createdAt == request.time`), rejects updates and deletes (`allow update, delete: if false`), and restricts reads (`get`, `list`) to `isAdmin()`.
6. **Temporal & Length Enforcement**: Every string checks `size()`, IDs match `^[a-zA-Z0-9_\-]+$`, and `createdAt` / `updatedAt` require `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected Result: `PERMISSION_DENIED`)
1. **Shadow Field Injection on Inventory Create**: `{ productId, variantId, sku, stock: 5, catalogVersion: 28, lastOrderRef: "seed", createdAt: request.time, updatedAt: request.time, isAdmin: true }` -> Rejected (`keys().hasOnly(...)`).
2. **Stock Increase by Non-Admin**: Update `/inventory/prod-tumbler-900__var-t900-white` with `stock: 999` -> Rejected (`incoming().stock < existing().stock`).
3. **Negative Stock Underflow**: Update `/inventory/prod-tumbler-900__var-t900-white` with `stock: -1` -> Rejected (`incoming().stock >= 0`).
4. **No-Op / Zero-Quantity Stock Update**: Update `/inventory/prod-tumbler-900__var-t900-white` with `stock: existing().stock` -> Rejected (`incoming().stock < existing().stock`).
5. **Bulk Wipe (> 100 units in single checkout)**: Update stock from `150` to `0` -> Rejected (`existing().stock - incoming().stock <= 100`).
6. **Orphaned Update Without Atomic Deduction Doc**: Update `/inventory/{itemId}` with `lastOrderRef: "fake-ref"` without creating `/stockDeductions/fake-ref` in the same transaction -> Rejected (`existsAfter(...)`).
7. **Arbitrary Unknown Inventory Doc Creation**: Create `/inventory/fake_poison_item` -> Rejected (`isValidInventoryKey(itemId)`).
8. **Resource Poisoning via Oversized ID**: Create `/stockDeductions/<150-char-string>` -> Rejected (`isValidId(deductionId)`).
9. **Spoofed Timestamp**: Create `/stockDeductions/ded-1` with client clock `createdAt: "2020-01-01T00:00:00Z"` -> Rejected (`incoming().createdAt == request.time`).
10. **Audit Log Tampering / Deletion**: Update or Delete `/stockDeductions/ded-1` -> Rejected (`allow update, delete: if false`).
11. **Unverified Email Admin Escalation**: Sign in with `email: "carrytheoryin@gmail.com"`, `email_verified: false` -> Rejected (`request.auth.token.email_verified == true`).
12. **Self-Assigned Admin Record**: Unprivileged user attempts to create `/admins/{uid}` with `{ role: "admin" }` -> Rejected (`isAdmin()`).
