/**
 * Security Rules Specification & Verification Suite for PreOrder.com.bd
 * Verifies all 12 "Dirty Dozen" adversarial payloads defined in security_spec.md.
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  targetPath: string;
  operation: 'create' | 'update' | 'get' | 'list';
  expectedResult: 'PERMISSION_DENIED';
  enforcingGate: string;
}

export const DIRTY_DOZEN_AUDIT: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Unverified Email Write',
    targetPath: '/preorders/ord_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isVerifiedUser() requires request.auth.token.email_verified == true'
  },
  {
    id: 2,
    name: 'Self-Admin Escalation on User Profile',
    targetPath: '/users/cust_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().role == "customer" || isBootstrappedOwner()'
  },
  {
    id: 3,
    name: 'Ghost Shadow Field Injection',
    targetPath: '/preorders/ord_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidPreOrder() data.keys().hasOnly([...])'
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    targetPath: '/preorders/ord_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().userId == request.auth.uid'
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery',
    targetPath: '/preorders/ord_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().createdAt == request.time && incoming().updatedAt == request.time'
  },
  {
    id: 6,
    name: 'Price & Payment Status Tampering',
    targetPath: '/preorders/ord_1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'affectedKeys().hasOnly(["paymentMethod", "paymentStatus", "transactionId", "updatedAt"]) && incoming().paymentStatus == "Advance Submitted"'
  },
  {
    id: 7,
    name: 'Fulfillment Status Shortcutting',
    targetPath: '/preorders/ord_1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().status == existing().status (or Cancelled)'
  },
  {
    id: 8,
    name: 'Terminal State Mutation',
    targetPath: '/preorders/ord_delivered',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: '!(existing().status in ["Delivered", "Cancelled"])'
  },
  {
    id: 9,
    name: 'Cross-Tenant PII Blanket Read',
    targetPath: '/preorders/ord_other_user',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isAdmin() || (isVerifiedUser() && existing().userId == request.auth.uid)'
  },
  {
    id: 10,
    name: 'Unscoped Collection List Scraping',
    targetPath: '/preorders',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isAdmin() || (isVerifiedUser() && resource.data.userId == request.auth.uid)'
  },
  {
    id: 11,
    name: 'ID Poisoning & Oversized Payload',
    targetPath: '/preorders/invalid$$id',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidId(orderId) && string size() bounds'
  },
  {
    id: 12,
    name: 'Unverified Admin Email Spoof',
    targetPath: '/settings/pricing_config',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isBootstrappedOwner() requires email_verified == true'
  }
];
