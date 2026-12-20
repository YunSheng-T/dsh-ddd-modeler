
import { rm, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initModel, upsertEntries, loadModel, validateModel } from '../lib/model.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../examples/ordering');
await rm(path.join(root, '.ddd'), { recursive: true, force: true });
await mkdir(path.join(root, 'src'), { recursive: true });
await writeFile(path.join(root, 'src', 'order.ts'), ['export class Order {}','export class OrderRepository {}','export enum OrderStatus { Pending, Paid, Cancelled }'].join('\n'));
await initModel(root, { name: '订单示例', description: '一个用于演示 DDD 建模台的小例子：下单、支付与取消。', sourceRoots: ['src'] });
const res = await upsertEntries(root, { items: [
  { kind: 'context', id: 'ordering', data: { name: '订单', subdomain: 'core', description: '接收订单、计算金额、管理订单生命周期。', owner: 'domain-team', status: 'active', codeRoots: ['src'], evidence: [{path:'src/order.ts'}] } },
  { kind: 'context', id: 'inventory', data: { name: '库存', subdomain: 'supporting', description: '处理可售库存与预占。', status: 'draft' } },
  { kind: 'relationship', id: 'ordering-inventory', data: { from: 'ordering', to: 'inventory', pattern: 'customer-supplier', description: '下单前向库存预占；库存是上游。' } },
  { kind: 'glossary', context: 'ordering', id: 'order', data: { term: '订单', definition: '客户确认购买后形成的交易承诺，包含至少一个订单行。', aliases: ['Order'], antiExamples: ['购物车'], status: 'accepted', evidence: [{path:'src/order.ts', symbol:'Order', line:1}] } },
  { kind: 'glossary', context: 'ordering', id: 'order-item', data: { term: '订单行', definition: '订单中的一个商品规格及其数量、价格。', aliases: ['OrderLine'], status: 'accepted' } },
  { kind: 'glossary', context: 'ordering', id: 'money', data: { term: '金额', definition: '以最小货币单位表示的非负整数金额。', status: 'accepted' } },
  { kind: 'aggregate', context: 'ordering', id: 'order', data: { name: '订单', description: '订单聚合，一致性边界。', root: 'order-entity', invariants: ['order-total','order-non-empty'], stateMachine: 'order-lifecycle', commands: ['place-order','cancel-order'], events: ['order-placed','order-cancelled'], services: ['inventory-reservation'], repository: 'order-repository' } },
  { kind: 'entity', context: 'ordering', id: 'order-entity', data: { name: 'Order', aggregate: 'order', isRoot: true, identity: ['orderNo'], attributes: [{name:'orderNo',type:'string',required:true,description:'订单号'}, {name:'status',type:'OrderStatus',required:true}] } },
  { kind: 'entity', context: 'ordering', id: 'order-item-entity', data: { name: 'OrderItem', aggregate: 'order', identity: ['lineNo'], attributes: [{name:'skuId',type:'string',required:true}, {name:'quantity',type:'integer',required:true}] } },
  { kind: 'valueObject', context: 'ordering', id: 'money', data: { name: 'Money', aggregate: 'order', attributes: [{name:'amount',type:'integer',required:true}, {name:'currency',type:'string',required:true}] } },
  { kind: 'valueObject', context: 'ordering', id: 'shipping-address', data: { name: 'ShippingAddress', aggregate: 'order', attributes: [{name:'recipient',type:'string',required:true}, {name:'phone',type:'string',required:true}, {name:'detail',type:'string',required:true}] } },
  { kind: 'invariant', context: 'ordering', id: 'order-total', data: { statement: '订单总额必须等于所有订单行金额之和。', scope: 'order', severity: 'must', status: 'accepted' } },
  { kind: 'invariant', context: 'ordering', id: 'order-non-empty', data: { statement: '订单必须包含至少一个订单行。', scope: 'order', severity: 'must', status: 'accepted' } },
  { kind: 'stateMachine', context: 'ordering', id: 'order-lifecycle', data: { name: '订单生命周期', aggregate: 'order', initialState: 'pending', terminalStates: ['cancelled','paid'], states: [{id:'pending',name:'待支付'},{id:'paid',name:'已支付'},{id:'cancelled',name:'已取消'}], transitions: [{from:'pending',to:'paid',on:'pay'},{from:'pending',to:'cancelled',on:'cancel-order',guard:'尚未支付'}] } },
  { kind: 'domainEvent', context: 'ordering', id: 'order-placed', data: { name: 'OrderPlaced', aggregate: 'order', description: '订单已创建。', payload: [{name:'orderId',type:'string'}] } },
  { kind: 'domainEvent', context: 'ordering', id: 'order-cancelled', data: { name: 'OrderCancelled', aggregate: 'order', description: '订单已取消。' } },
  { kind: 'command', context: 'ordering', id: 'place-order', data: { name: 'PlaceOrder', aggregate: 'order', actor: '客户', description: '创建订单。' } },
  { kind: 'command', context: 'ordering', id: 'cancel-order', data: { name: 'CancelOrder', aggregate: 'order', actor: '客户', description: '取消未支付订单。' } },
  { kind: 'service', context: 'ordering', id: 'inventory-reservation', data: { name: '库存预占', description: '在下单时跨上下文调用库存预占。', operations: ['reserve'] } },
  { kind: 'policy', context: 'ordering', id: 'reserve-on-placed', data: { name: '下单后预占库存', when: 'order-placed', then: 'place-order', condition: '库存充足', description: '领域事件触发后续命令。' } },
  { kind: 'repository', context: 'ordering', id: 'order-repository', data: { name: 'OrderRepository', aggregate: 'order', methods: ['findById','save'] } },
  { kind: 'factory', context: 'ordering', id: 'order-factory', data: { name: 'OrderFactory', creates: 'order', description: '从 PlaceOrder 命令创建订单聚合。' } },
  { kind: 'useCase', context: 'ordering', id: 'place-order-uc', data: { name: '下单', actor: '客户', description: '选择商品并提交订单。', steps: ['校验商品', '计算金额', '创建订单', '预占库存'], involves: ['order','money'] } },
  { kind: 'decision', id: 'd-001', data: { title: '金额使用最小货币单位整数', context: 'ordering', decision: '金额统一用整数分为单位，不用浮点数。', status: 'accepted', date: '2026-12-19' } },
]});
console.log(JSON.stringify(res).slice(0,1000));
const model = await loadModel(root);
const v = validateModel(model);
console.log('validation', v.ok, v.errorCount, v.warningCount, JSON.stringify(v.issues.slice(0,5)));
console.log('validated', v.ok);
