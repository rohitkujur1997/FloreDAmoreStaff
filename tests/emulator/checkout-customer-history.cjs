const { shims } = require('./native-shims.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { initializeApp } = require('firebase/app');
const firestore = require('firebase/firestore');
const projectId = 'demo-employee-activation';
const emulatorPort = Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':').at(-1) || 8189);
const db = firestore.getFirestore(initializeApp({ projectId, apiKey: 'demo-key' }, 'shared-coupons'));
firestore.connectFirestoreEmulator(db, '127.0.0.1', emulatorPort, { mockUserToken: { sub: 'operator', user_id: 'operator' } });
const root = `http://127.0.0.1:${emulatorPort}/v1/projects/${projectId}/databases/(default)/documents`;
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


const branch = 'branch-two', primary = 'flore-damore';
const now = new Date(), future = new Date(Date.now()+86400000);
const clients=[db];
function customerDb(uid) {
 const other=firestore.getFirestore(initializeApp({projectId,apiKey:'demo-key'},uid));
 firestore.connectFirestoreEmulator(other,'127.0.0.1',emulatorPort,{mockUserToken:{sub:uid,user_id:uid}});
 clients.push(other);return other;
}
const denied = promise => assert.rejects(promise, error => error.code === 'permission-denied');
(async()=>{
 await fetch(`http://127.0.0.1:${emulatorPort}/emulator/v1/projects/${projectId}/databases/(default)/documents`,{method:'DELETE'});
 await seed(`organizations/flore-damore/branches/${branch}`,{businessId:branch,active:true});
 await seed(`businesses/${branch}/members/operator`,{businessId:branch,uid:'operator',role:'staff',active:true});
 await seed('organizations/flore-damore/staffAccess/operator',{businessId:branch});
 for(const id of ['alice','bob']) await seed(`customers/${id}`,{businessId:primary,status:'active',firstName:id,lastName:'Customer',email:`${id}@example.com`});
 await seed(`businesses/${primary}/campaigns/campaign`,{businessId:primary,status:'active',audience:'private',discountType:'percentage',discountValue:10,minimumOrder:0,offerTitle:'10 percent'});
 const coupon={businessId:primary,campaignId:'campaign',displayCode:'FDA-PERSONAL',offerLabel:'10 percent',minimumOrderAmount:0,status:'active',redemptionCount:0,maximumRedemptions:1,validFrom:new Date(Date.now()-60000),expiresAt:future};
 const item={id:'coffee',menuItemId:'coffee',name:'Coffee',quantity:1,sentQuantity:1,unitPrice:100,lineTotal:100,notes:null,taxMode:'exclusive',taxRate:5,taxName:'GST'};
 const order={businessId:branch,orderNumber:1,type:'takeaway',tableId:null,tableName:null,status:'billing',items:[item],subtotal:100,discountTotal:0,taxTotal:5,grandTotal:105,coupon:null,createdBy:'operator',createdAt:now,updatedAt:now,paidAt:null,paymentId:null,paymentMethod:null};
 const alice=customerDb('alice'),bob=customerDb('bob');
 const pos=load('src/features/coupons/pos-coupon.service.ts');
 const billing=load('src/features/billing/billing.service.ts');
 const customers=load('src/features/customers/customer.service.ts');
 for(const mode of ['linked-only','personal','removed-personal','anonymous','guest']) {
  console.log('CHECKOUT', mode);
  const token = mode.replace(/-/g,'') + '01234567890123456789';
  await seed(`businesses/${branch}/orders/${mode}`,{...order,id:mode});
  const ref=firestore.doc(db,'businesses',branch,'orders',mode);
  if(['linked-only','anonymous'].includes(mode)) await customers.saveBillCustomer({businessId:branch,orderId:mode,customerId:'alice',fields:['firstName','email']});
  if(['personal','removed-personal','anonymous'].includes(mode)) {
   await seed(`coupons/${token}`,{...coupon,token,displayCode:`FDA-${mode}`,...(mode==='anonymous'?{}:{customerId:'alice'})});
   console.log("APPLY",mode);
   await pos.applyCouponToOrder({businessId:branch,orderId:mode,couponToken:token});
   const applied=(await firestore.getDoc(ref)).data();
   assert.equal(applied.customerId,'alice');assert.equal(applied.taxTotal,4.5);assert.equal(applied.grandTotal,94.5);
   if(mode!=='anonymous') assert.deepEqual(applied.customerDisplayFields,['firstName','lastName','email']);
   if(mode==='removed-personal') {
    await denied(firestore.updateDoc(ref,{coupon:null,discountTotal:0,taxTotal:0,grandTotal:100,updatedAt:firestore.serverTimestamp()}));
    console.log("REMOVE",mode);
    await pos.removeCouponFromOrder({businessId:branch,orderId:mode});
    const restored=(await firestore.getDoc(ref)).data();
    assert.equal(restored.customerId,'alice');assert.equal(restored.taxTotal,5);assert.equal(restored.grandTotal,105);
    assert.equal((await firestore.getDoc(firestore.doc(alice,'coupons',token))).get('status'),'active');
   }
  }
  console.log("PAY",mode);
  await billing.completePayment({businessId:branch,orderId:mode,userId:'operator',method:'cash'});
  await assert.rejects(billing.completePayment({businessId:branch,orderId:mode,userId:'operator',method:'cash'}),/not ready/);
  await assert.rejects(pos.removeCouponFromOrder({businessId:branch,orderId:mode}),/before payment/);
  if(mode==='guest') continue;
  const receiptId=mode==='personal'?token:`order_${branch}_${mode}`;
  const receipt=(await firestore.getDoc(firestore.doc(alice,'customerOrders',receiptId))).data();
  assert.equal(receipt.customerId,'alice');assert.equal(receipt.status,'completed');assert.equal(receipt.source,'counter');
  assert.equal(receipt.items[0].totalPrice,100);
  assert.equal(receipt.totalAmount,['personal','anonymous'].includes(mode)?94.5:105);
  assert.equal(receipt.couponId,['personal','anonymous'].includes(mode)?token:undefined);
  for(const key of ['paymentId','createdBy','notes']) assert.equal(receipt[key],undefined);
  await denied(firestore.getDoc(firestore.doc(bob,'customerOrders',receiptId)));
 }
 const page=await firestore.getDocs(firestore.query(firestore.collection(alice,'customerOrders'),firestore.where('customerId','==','alice'),firestore.orderBy('createdAt','desc'),firestore.orderBy(firestore.documentId(),'desc'),firestore.limit(11)));
 assert.equal(page.size,4);
 // Conflicting identities must fail before any coupon/order write.
 await seed('coupons/conflict01234567890123456789',{...coupon,token:'conflict01234567890123456789',customerId:'bob'});
 await seed(`businesses/${branch}/orders/conflict`,{...order,id:'conflict',customerId:'alice',customerDisplayFields:['email']});
 await assert.rejects(pos.applyCouponToOrder({businessId:branch,orderId:'conflict',couponToken:'conflict01234567890123456789'}),/different customer/);
 assert.equal((await firestore.getDoc(firestore.doc(db,'businesses',branch,'orders','conflict'))).get('coupon'),null);
 console.log('PASS: five checkout paths, coupon autofill/removal, GST restoration, customer-app query, receipt privacy, conflict and duplicate-payment protection.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>Promise.all(clients.map(client=>firestore.terminate(client))));
