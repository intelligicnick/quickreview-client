import assert from 'node:assert/strict';
import {
  isMerchantPathVisible,
  isMerchantProductLive,
  productKeyForMerchantPath,
} from './merchant-product-visibility';

const live = { unlocked: true, status: 'ACTIVE', endDate: '2099-01-01' };
const none = { unlocked: false, status: 'NONE', endDate: null };
const pending = { unlocked: false, status: 'PENDING_PAYMENT', endDate: null, pendingPaymentId: 'p' };
const expired = { unlocked: false, status: 'EXPIRED', endDate: '2020-01-01' };
const trial = { unlocked: true, status: 'TRIAL', endDate: '2099-01-01' };

const products = {
  quickReview: live,
  quickMenu: none,
  quickConnect: expired,
  quickDesign: pending,
  quickScan: trial,
  quickCrm: live,
};

assert.equal(productKeyForMerchantPath('/app/quickreview'), 'quickReview');
assert.equal(productKeyForMerchantPath('/app/quickcommerce/revisit'), 'quickMenu');
assert.equal(productKeyForMerchantPath('/app/subscription'), null);

assert.ok(isMerchantProductLive(products, 'quickReview'));
assert.ok(isMerchantProductLive(products, 'quickScan'));
assert.ok(!isMerchantProductLive(products, 'quickMenu'));
assert.ok(!isMerchantProductLive(products, 'quickConnect'));
assert.ok(!isMerchantProductLive(products, 'quickDesign'));

assert.ok(!isMerchantPathVisible('/app/quickreview', products, false));
assert.ok(isMerchantPathVisible('/app/quickreview', products, true));
assert.ok(!isMerchantPathVisible('/app/quickconnect', products, true));
assert.ok(isMerchantPathVisible('/app/qr', products, true));

console.log('merchant-product-visibility self-check ok');