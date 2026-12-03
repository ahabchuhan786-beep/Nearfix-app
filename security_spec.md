# NearFix Firestore Security Specification (Phase 0)

## Data Invariants
1. A user profile at `/users/{userId}` can only be read or written by the verified owner (`request.auth.uid == userId`), keeping live coordinates, email, and phone isolated from non-owners.
2. A storefront at `/shops/{shopId}` can only be created or updated by its verified `ownerUid == request.auth.uid`; only approved shops (`approved == true`) or the owner's own shops may be listed/read by verified users.
3. A product or service at `/products/{productId}` can only be created by the verified `ownerUid` of the referenced `/shops/{shopId}` (verified via `exists()` and `get()`), and updated only by that `ownerUid`.
4. An order at `/orders/{orderId}` cannot be created without a verified `customerUid == request.auth.uid`, valid geographic pickup/dropoff coordinates, `riderUid == null`, and server `createdAt == request.time`.
5. Only an unassigned active order (`riderUid == null`) may be claimed by a signed-in verified rider setting `riderUid == request.auth.uid` and `status == 'rider_assigned'`, OR assigned by the order's `customerUid` atomically when accepting a verified rider offer in `/orders/{orderId}/offers/{riderUid}`.
6. Only the order's `shopOwnerUid == request.auth.uid` may perform merchant fulfillment updates (`placed -> accepted -> ready_for_pickup`, and `picked_up -> delivered` when `fleetMode == 'shop_own'`).
7. Once an order reaches a terminal state (`delivered` or `cancelled`), NO further updates are permitted on `/orders/{orderId}`.
8. Live GPS telemetry at `/orders/{orderId}/tracking/live` can ONLY be written by the assigned rider (`parentOrder.riderUid == request.auth.uid`) while the parent order is in an active delivery state (`rider_assigned`, `picked_up`, `on_the_way`, `arriving_soon`), and can only be read by the order's customer or assigned rider.
9. Rider Flex bids at `/orders/{orderId}/offers/{offerId}` MUST have `offerId == request.auth.uid`, `riderUid == request.auth.uid`, `customerUid == parentOrder.customerUid`, valid fee bounds (`50 <= offeredFeePkr <= 50000`), and `status == 'pending'` when created or counter-updated by the rider; only `parentOrder.customerUid` can accept/decline an offer, and accepting an offer MUST atomically assign `riderUid` and `deliveryFeePkr` on the parent `/orders/{orderId}` document.
10. Custom quotes at `/orders/{orderId}/quotes/{quoteId}` can only be created by a verified merchant (`incoming().merchantUid == request.auth.uid`) for an active `anything_request` parent order, and can only be read or acted on by the parent order's `customerUid` or the quote's `merchantUid`.
11. Real-time chat messages at `/orders/{orderId}/messages/{messageId}` can ONLY be read or created by the parent order's `customerUid` or assigned `riderUid`, MUST set `senderUid == request.auth.uid`, MUST match `senderRole` to the caller's role on the parent order, and are immutable once created (`update, delete: false`).
12. Wallet state at `/users/{userId}/wallet/main` and transactions at `/users/{userId}/walletTransactions/{txnId}` belong exclusively to the verified parent `/users/{userId}` owner (`request.auth.uid == userId`), enforce `totalBalancePkr == withdrawablePkr + refundCreditPkr + cashbackPkr + promoCreditPkr`, disallow negative balances, require atomic updates to `wallet/main` via `existsAfter`/`getAfter` when logging a transaction, and lock `completed` transactions against modification or deletion.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write on `/shops/{shopId}`, `/products/{productId}`, `/orders/{orderId}`, `/orders/{orderId}/quotes/{quoteId}`, `/orders/{orderId}/offers/{offerId}`, `/orders/{orderId}/messages/{messageId}`, `/orders/{orderId}/tracking/live`, `/users/{userId}/wallet/main`, or `/users/{userId}/walletTransactions/{txnId}`.
2. Unverified email user (`email_verified: false`) attempting write to `/shops/{shopId}`, `/products/{productId}`, `/orders/{orderId}`, `/orders/{orderId}/offers/{offerId}`, or `/users/{userId}/wallet/main`.
3. Creating a `/products/{productId}` referencing a non-existent or another merchant's `/shops/{shopId}`.
4. Updating another merchant's `/shops/{shopId}` or `/products/{productId}` by spoofing `ownerUid`.
5. Rider B attempting to write GPS coordinates to `/orders/{orderId}/tracking/live` when `riderUid == Rider A`.
6. Customer attempting to write fake rider GPS coordinates to `/orders/{orderId}/tracking/live` when `riderUid != customerUid`.
7. Assigned rider attempting to continue pushing GPS coordinates to `/orders/{orderId}/tracking/live` after order `status == 'delivered'` or `'cancelled'`.
8. Attacker attempting to hijack an already-claimed order by overwriting `riderUid` or `shopOwnerUid`.
9. Shadow-field injection (`extraAdminFlag: true`) on `/shops/{shopId}`, `/products/{productId}`, `/orders/{orderId}`, `/orders/{orderId}/quotes/{quoteId}`, `/orders/{orderId}/offers/{offerId}`, `/orders/{orderId}/messages/{messageId}`, `/orders/{orderId}/tracking/live`, `/users/{userId}/wallet/main`, or `/users/{userId}/walletTransactions/{txnId}`.
10. Invalid coordinate injection (`lat: 999, lng: -400`) into `/users/{userId}`, `/orders/{orderId}`, or `/orders/{orderId}/tracking/live`.
11. Customer attempting to accept an offer without atomically updating `orders/{orderId}` with `riderUid == offerId` and `deliveryFeePkr == offer.offeredFeePkr`.
12. Blanket query scraping (`list` of `/shops`, `/products`, `/orders`, `/quotes`, `/offers`, `/messages`, or `/walletTransactions`) without matching ownership/public flags on `resource.data`.
13. Creating a `walletTransactions` entry without atomically updating `/users/{userId}/wallet/main` in the same transaction/batch (`updatedAt == request.time`).
14. Setting negative `withdrawablePkr` or mismatched `totalBalancePkr` on `/users/{userId}/wallet/main`.
15. Rolling back or modifying a `completed` `walletTransactions` entry.
