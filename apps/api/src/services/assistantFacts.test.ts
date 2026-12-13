import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAssistantFacts, buildShipmentScope } from './assistantFacts.js';

test('every assistant scope includes its authenticated company', () => {
  const companyId = 'company-a';
  for (const role of ['admin', 'staff', 'driver', 'customer'] as const) {
    assert.equal(buildShipmentScope({ id: 'user-a', companyId, role }).companyId, companyId);
  }
});

test('customers can only scope assistant shipment facts to their own records', () => {
  assert.deepEqual(buildShipmentScope({ id: 'customer-a', companyId: 'company-a', role: 'customer' }), { companyId: 'company-a', customerId: 'customer-a' });
});

test('drivers can only scope assistant shipment facts to assigned records', () => {
  assert.deepEqual(buildShipmentScope({ id: 'driver-a', companyId: 'company-a', role: 'driver' }), { companyId: 'company-a', assignedDriverId: 'driver-a' });
});

test('staff and administrators remain inside their company scope', () => {
  assert.deepEqual(buildShipmentScope({ id: 'staff-a', companyId: 'company-a', role: 'staff' }), { companyId: 'company-a' });
  assert.deepEqual(buildShipmentScope({ id: 'admin-a', companyId: 'company-a', role: 'admin' }), { companyId: 'company-a' });
});

test('assistant facts expose only approved shipment fields', () => {
  const fact = buildAssistantFacts('staff', [{ _id: 'In Transit', count: 3 }], [{
    trackingNumber: 'ZVQ-random-token',
    status: 'In Transit',
    sender: { phone: '+10000000000', email: 'private@example.com', addressLine: 'secret' },
    recipient: { phone: '+10000000001', addressLine: 'private address' },
    internalNote: 'confidential',
    proofOfDelivery: { fileId: 'private-file' },
    history: [{ status: 'Picked Up', occurredAt: new Date('2026-01-02T03:04:05.000Z'), city: 'Pune', country: 'India', internalNote: 'private event note', actorId: 'private-user' }],
  } as never], new Date('2026-01-03T00:00:00.000Z'));

  const serialized = JSON.stringify(fact);
  assert.equal(fact.statusCounts.find((item) => item.status === 'In Transit')?.count, 3);
  const firstShipment = fact.recentShipments[0];
  assert.ok(firstShipment);
  assert.equal(firstShipment.events[0]?.city, 'Pune');
  assert.doesNotMatch(serialized, /private@example|\+1000000000|private address|confidential|private-file|private-user|event note/);
});
