# Security Specification — PreOrder.com.bd & Offshore CRM

## 1. Data Invariants
1. A `users/{userId}` profile can only be read/written by the matching authenticated user (`request.auth.uid == userId`) or a verified admin. Users can never self-assign `role: "admin"` on create or escalate `role` on update.
2. `admins/{userId}` is readable only by the matching user (`uid == userId`) or an existing admin, and writable only by the bootstrapped owner (`aminulislam2025.skz@gmail.com` with `email_verified == true`) or an existing admin.
3. `catalog_products/{productId}` and `settings/pricing_config` are publicly readable (contain zero PII) and writable exclusively by verified admins.
4. `preorders/{orderId}` contains customer PII (`customerPhone`, `customerEmail`, `deliveryAddress`) and financial/CRM fields.
   - `get` and `list` are restricted strictly to `resource.data.userId == request.auth.uid` or `isAdmin()`.
   - On `create`, `userId` MUST match `request.auth.uid`, `status` MUST start at `"Quote Requested"`, `paymentStatus` MUST start at `"Unpaid"` or `"Advance Submitted"`, `createdAt == request.time`, `updatedAt == request.time`, and an atomic `order_tracking/{trackingCode}` document MUST exist after the batch (`existsAfter`).
   - On `update`, non-admin owners can ONLY perform two strict actions:
     a) Submit advance payment (`status in ['Quote Requested', 'Quote Approved']` -> updating `paymentMethod`, `transactionId`, `paymentStatus: 'Advance Submitted'`, `updatedAt`).
     b) Request 48-hour cancellation (`status in ['Quote Requested', 'Quote Approved']` -> updating `status: 'Cancelled'`, `customerNote`, `updatedAt`).
     Owners can NEVER alter `totalBdt`, `exchangeRate`, `paymentStatus: '50% Verified'`, `crmInternalNote`, `supplierOrderRef`, `userId`, or `createdAt`.
   - Terminal states (`Delivered`, `Cancelled`) are locked against non-admin updates.
5. `order_tracking/{trackingCode}` contains ZERO PII and permits single-document `get` by `trackingCode` (`list` is forbidden to prevent scraping). Creation/sync requires matching `userId == request.auth.uid` or `isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Write**: Signed-in user with `email_verified: false` creating `/preorders/ord1` -> `PERMISSION_DENIED`.
2. **Self-Admin Escalation**: Normal customer creating `/users/uid1` with `role: "admin"` -> `PERMISSION_DENIED`.
3. **Ghost Shadow Field**: Customer creating `/preorders/ord1` with extra `isVerified: true` field -> `PERMISSION_DENIED`.
4. **Identity Spoofing**: Customer `uidA` creating `/preorders/ord1` with `userId: "uidB"` -> `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: Creating `/preorders/ord1` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
6. **Price / Payment Tampering**: Customer updating `/preorders/ord1` to set `paymentStatus: "100% Paid"` or `totalBdt: 1` -> `PERMISSION_DENIED`.
7. **Status Shortcutting**: Customer updating `/preorders/ord1` from `"Quote Requested"` directly to `"Delivered"` -> `PERMISSION_DENIED`.
8. **Terminal State Mutation**: Customer attempting to update `/preorders/ord1` when `status == "Delivered"` -> `PERMISSION_DENIED`.
9. **PII Blanket Read**: Customer `uidA` reading `uidB`'s `/preorders/ordB` or `/users/uidB` -> `PERMISSION_DENIED`.
10. **Query Scraping (`list`)**: Unauthenticated or non-admin querying `/preorders` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
11. **ID Poisoning / Resource Exhaustion**: Writing `/preorders/{1500-char-id}` or injecting 50KB strings in `productName` -> `PERMISSION_DENIED`.
12. **Email Spoof Admin**: Token with `email: "aminulislam2025.skz@gmail.com"` and `email_verified: false` attempting admin write -> `PERMISSION_DENIED`.
