import { shipmentStatuses } from '../models/Shipment.js';

export type AssistantIdentity = {
  id: unknown;
  companyId: unknown;
  role: 'admin' | 'staff' | 'driver' | 'customer';
};

export function buildShipmentScope(identity: AssistantIdentity) {
  const scope: Record<string, unknown> = { companyId: identity.companyId };
  if (identity.role === 'customer') scope.customerId = identity.id;
  if (identity.role === 'driver') scope.assignedDriverId = identity.id;
  return scope;
}

type ShipmentEvent = { status: string; occurredAt: Date; city?: string; country?: string };
type ShipmentFact = { trackingNumber: string; status: string; history?: ShipmentEvent[] };

export function buildAssistantFacts(role: AssistantIdentity['role'], counts: Array<{ _id?: string; count?: number }>, shipments: ShipmentFact[], generatedAt = new Date()) {
  return {
    generatedAt: generatedAt.toISOString(),
    viewerRole: role,
    statusCounts: shipmentStatuses.map((status) => ({ status, count: Number(counts.find((row) => row._id === status)?.count || 0) })),
    recentShipments: shipments.map((shipment) => ({
      trackingNumber: shipment.trackingNumber,
      currentStatus: shipment.status,
      events: (shipment.history || []).map((event) => ({ status: event.status, occurredAt: event.occurredAt, city: event.city || '', country: event.country || '' })),
    })),
    note: 'The shipment list contains at most 20 most recently updated records. Counts cover all records within the viewer scope.',
  };
}
