const { shims } = require('./native-shims.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { initializeApp } = require('firebase/app');
const firestore = require('firebase/firestore');
const projectId = 'demo-employee-activation';
const db = firestore.getFirestore(initializeApp({ projectId, apiKey: 'demo-key' }, 'shared-coupons'));
firestore.connectFirestoreEmulator(db, '127.0.0.1', 8189, { mockUserToken: { sub: 'operator', user_id: 'operator' } });
const root = `http://127.0.0.1:8189/v1/projects/${projectId}/databases/(default)/documents`;
const config = { db, auth: { currentUser: { uid: 'operator' } } };
function load(file) {
  const full = path.resolve(__dirname, '../..', file);
  const output = ts.transpileModule(fs.readFileSync(full, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => {
    if (name in shims) return shims[name];
    if (name === '@/src/config/firebase') return config;
    if (name.startsWith('@/')) return load(name.slice(2) + '.ts');
    if (name.startsWith('.')) return load(path.relative(path.resolve(__dirname, '../..'), path.resolve(path.dirname(full), name + '.ts')));
    return require(name);
  }, module, module.exports);
  return module.exports;
}
function value(input) {
  if (input === null) return { nullValue: null };
  if (input instanceof Date) return { timestampValue: input.toISOString() };
  if (typeof input === 'boolean') return { booleanValue: input };
  if (typeof input === 'number') return Number.isInteger(input) ? { integerValue: String(input) } : { doubleValue: input };
  if (typeof input === 'string') return { stringValue: input };
  if (Array.isArray(input)) return { arrayValue: { values: input.map(value) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(input).map(([key, item]) => [key, value(item)])) } };
}
async function seed(location, data) {
  const result = await fetch(`${root}/${location}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: value(data).mapValue.fields }) });
  assert.ok(result.ok, await result.text());
}

process.env.EXPO_PUBLIC_CUSTOMER_APP_URL = 'https://customer.example.test';
const now = new Date();
const future = new Date(Date.now() + 86400000);
const primary = 'flore-damore', branch = 'branch-two';
const clients = [db];
function customerDb(uid) {
  const other = firestore.getFirestore(initializeApp({ projectId, apiKey: 'demo-key' }, uid));
  firestore.connectFirestoreEmulator(other, '127.0.0.1', 8189, { mockUserToken: { sub: uid, user_id: uid } });
  clients.push(other); return other;
}
const denied = promise => assert.rejects(promise, error => error.code === 'permission-denied');
(async () => {
  assert.ok((await fetch(`http://127.0.0.1:8189/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' })).ok);
  await seed(`organizations/flore-damore/branches/${branch}`, { businessId: branch, active: true, name: 'Branch Two' });
  await seed(`businesses/${branch}/members/operator`, { businessId: branch, uid: 'operator', role: 'manager', active: true });
  await firestore.setDoc(firestore.doc(db, 'organizations/flore-damore/staffAccess/operator'), { businessId: branch });
  for (const id of ['alice', 'bob']) await seed(`customers/${id}`, { businessId: primary, firstName: id, lastName: 'Customer', email: `${id}@example.com`, status: 'active' });
  const campaigns = load('src/features/campaigns/campaign.service.ts');
  const draft = { businessId: branch, name: 'Shared reward', offerTitle: '10 percent off', offerDescription: 'Across all branches', audience: 'private', discountType: 'percentage', discountValue: 10, minimumOrder: 0, validFrom: new Date(Date.now() - 1000), validUntil: future, createdBy: 'operator' };
  await assert.rejects(campaigns.createCampaign({...draft, validUntil: new Date('invalid')}), /valid start and end/);
  await assert.rejects(campaigns.createCampaign({...draft, validUntil: draft.validFrom}), /after the start/);
  const campaignId = await campaigns.createCampaign(draft);
  const offerId = await campaigns.createCampaign({ ...draft, audience: 'public', name: 'Public Offer' });
  assert.equal((await campaigns.getCampaigns(branch)).length, 2);
  assert.equal((await firestore.getDoc(firestore.doc(db, 'businesses', primary, 'campaigns', campaignId))).get('businessId'), primary);
  const personal = load('src/features/coupons/personal-coupon.service.ts');
  assert.equal((await personal.getCouponRecipients()).length, 2);
  assert.deepEqual(await personal.sendPersonalCoupons({ campaignId, customerIds: ['alice'], createdBy: 'operator' }), { sent: 1, alreadyAssigned: 0 });
  assert.deepEqual(await personal.sendPersonalCoupons({ campaignId, customerIds: ['alice', 'bob'], createdBy: 'operator' }), { sent: 1, alreadyAssigned: 1 });
  const batches = load('src/features/coupons/coupon-batch.service.ts');
  await assert.rejects(batches.generateCouponBatch({ businessId: branch, campaignId: offerId, quantity: 1, createdBy: 'operator' }), /Only Coupons/);
  await assert.rejects(personal.sendPersonalCoupons({ campaignId: offerId, customerIds: ['alice'], createdBy: 'operator' }), /Only active Coupons/);
  const concurrentId = await campaigns.createCampaign({...draft,name:'Concurrent issue'});
  const concurrent = await Promise.all([1,2].map(() => personal.sendPersonalCoupons({campaignId:concurrentId,customerIds:['bob'],createdBy:'operator'})));
  assert.equal(concurrent.reduce((total,result)=>total+result.sent,0),1);
  assert.equal(concurrent.reduce((total,result)=>total+result.alreadyAssigned,0),1);
  const printed = await batches.generateCouponBatch({ businessId: branch, campaignId, quantity: 2, createdBy: 'operator' });
  assert.equal(printed.tokens.length, 2);
  const printedData=(await firestore.getDoc(firestore.doc(db,'coupons',printed.tokens[0]))).data();
  await denied(firestore.setDoc(firestore.doc(db,'coupons','forged-public'),{...printedData,campaignId:offerId}));
  const alice = customerDb('alice'), bob = customerDb('bob');
  const ownQuery = firestore.query(firestore.collection(alice, 'coupons'), firestore.where('businessId','==',primary), firestore.where('customerId','==','alice'), firestore.orderBy('expiresAt','desc'));
  const assigned = await firestore.getDocs(ownQuery);
  assert.equal(assigned.size, 1);
  const token = assigned.docs[0].id;
  await denied(firestore.getDoc(firestore.doc(bob, 'coupons', token)));
  await denied(firestore.getDocs(firestore.query(firestore.collection(bob,'coupons'), firestore.where('businessId','==',primary),firestore.where('customerId','==','alice'))));
  await denied(firestore.getDoc(firestore.doc(alice,'businesses',primary,'campaigns',campaignId)));
  assert.equal((await firestore.getDocs(firestore.query(firestore.collection(alice,'businesses',primary,'campaigns'),firestore.where('audience','==','public'),firestore.where('status','in',['active','scheduled']),firestore.orderBy('validFrom')))).size,1);
  await denied(firestore.setDoc(firestore.doc(bob,'organizations/flore-damore/staffAccess/bob'),{businessId:branch}));
  // Ordinary branch staff can redeem, but cannot generate shared coupons.
  await seed(`businesses/${branch}/members/operator`, {businessId:branch,uid:'operator',role:'staff',active:true});
  await denied(campaigns.createCampaign(draft));
  await load('src/features/coupons/coupon.service.ts').redeemCoupon({couponToken:printed.tokens[0],businessId:branch,member:{uid:'operator',businessId:branch,role:'staff',active:true,name:'Staff'}});
  assert.equal((await firestore.getDoc(firestore.doc(db,'coupons',printed.tokens[0]))).get('redeemedBusinessId'),branch);
  // Redeem an account coupon at another branch using the real POS/payment services.
  const order = { id: 'order', businessId: branch, orderNumber: 1, type: 'takeaway', tableId: null, tableName: null, status: 'billing', items: [{ id:'coffee',menuItemId:'coffee', name:'Coffee',quantity:1,sentQuantity:1,unitPrice:100,lineTotal:100,notes:null }],subtotal:100,discountTotal:0,taxTotal:0,grandTotal:100,coupon:null,createdBy:'operator',createdAt:now,updatedAt:now,paidAt:null,paymentId:null,paymentMethod:null };
  await seed(`businesses/${branch}/orders/order`, order);

  await load('src/features/customers/customer.service.ts').saveBillCustomer({businessId:branch,orderId:'order',customerId:'alice',fields:['firstName','email']});
  const pos = load('src/features/coupons/pos-coupon.service.ts');
  await pos.applyCouponToOrder({businessId:branch,orderId:'order',couponToken:assigned.docs[0].get('displayCode')});
  const billing = load('src/features/billing/billing.service.ts');
  await billing.completePayment({ businessId:branch,orderId:'order',userId:'operator',method:'cash' });
  const redeemed = await firestore.getDoc(firestore.doc(alice,'coupons',token));
  assert.equal(redeemed.get('status'),'redeemed');
  assert.equal(redeemed.get('redeemedBusinessId'),branch);
  assert.ok((await firestore.getDoc(firestore.doc(db,'businesses',branch,'redemptions',token))).exists());
  await seed(`businesses/${branch}/orders/second`, {...order,id:'second',orderNumber:2});
  await assert.rejects(pos.applyCouponToOrder({businessId:branch,orderId:'second',couponToken:token}), /no longer active|already/);
  // Updated receipts use proportionally discounted added GST; legacy clients remain valid.
  const taxed = { ...order, id: 'taxed', orderNumber: 3, taxTotal: 5, grandTotal: 105,
    items: [{ ...order.items[0], taxMode: 'exclusive', taxRate: 5, taxName: 'GST' }] };
  await seed(`businesses/${branch}/orders/taxed`, taxed);
  await pos.applyCouponToOrder({ businessId: branch, orderId: 'taxed', couponToken: printed.tokens[1] });
  const afterTax = (await firestore.getDoc(firestore.doc(db, 'businesses', branch, 'orders', 'taxed'))).data();
  assert.equal(afterTax.discountTotal, 10);
  assert.equal(afterTax.taxTotal, 4.5);
  assert.equal(afterTax.grandTotal, 94.5);
  await seed(`businesses/${branch}/orders/forged-tax`, { ...taxed, id: 'forged-tax', orderNumber: 4 });
  await denied(firestore.updateDoc(firestore.doc(db, 'businesses', branch, 'orders', 'forged-tax'), {
    coupon: afterTax.coupon, discountTotal: 10, taxTotal: 1, grandTotal: 91, updatedAt: firestore.serverTimestamp(),
  }));
  await seed(`businesses/${branch}/orders/legacy-tax`, { ...taxed, id: 'legacy-tax', orderNumber: 5 });
  await firestore.updateDoc(firestore.doc(db, 'businesses', branch, 'orders', 'legacy-tax'), {
    coupon: afterTax.coupon, discountTotal: 10, grandTotal: 95, updatedAt: firestore.serverTimestamp(),
  });
  await billing.completePayment({ businessId: branch, orderId: 'taxed', userId: 'operator', method: 'cash' });
  const paidTax = (await firestore.getDoc(firestore.doc(db, 'businesses', branch, 'orders', 'taxed'))).data();
  assert.equal(paidTax.status, 'paid'); assert.equal(paidTax.grandTotal, 94.5);
  const orders = load('src/features/orders/order.service.ts');
  await seed(`businesses/${branch}/orders/tax-snapshot`, { ...order, id: 'tax-snapshot', orderNumber: 6, status: 'open', items: [], subtotal: 0, grandTotal: 0 });
  await orders.saveOrderItems({ businessId: branch, orderId: 'tax-snapshot', items: taxed.items });
  const firstSnapshot = (await firestore.getDoc(firestore.doc(db, 'businesses', branch, 'orders', 'tax-snapshot'))).data();
  assert.equal(firstSnapshot.taxTotal, 5); assert.equal(firstSnapshot.grandTotal, 105);
  await orders.saveOrderItems({ businessId: branch, orderId: 'tax-snapshot', items: [{ ...taxed.items[0], quantity: 2, taxRate: 18, unitPrice: 200, lineTotal: 400 }] });
  const preserved = (await firestore.getDoc(firestore.doc(db, 'businesses', branch, 'orders', 'tax-snapshot'))).data();
  assert.equal(preserved.items[0].taxRate, 5); assert.equal(preserved.items[0].unitPrice, 100);
  assert.equal(preserved.taxTotal, 10); assert.equal(preserved.grandTotal, 210);
  console.log('PASS: discounted GST, forged tax rejection, and legacy coupon compatibility.');
  // A revoked member cannot retain shared catalog access through the pointer.
  await seed(`businesses/${branch}/members/operator`, {businessId:branch,uid:'operator',role:'manager',active:false});
  await denied(campaigns.getCampaigns(branch));
  console.log('PASS: shared campaign creation, private-only generation, individual/all personal delivery, retry deduplication, customer-app queries, privacy, cross-branch POS redemption, reuse rejection, revoked staff access.');
})().catch(error => { console.error(error); process.exitCode=1; }).finally(() => Promise.all(clients.map(client=>firestore.terminate(client))));
