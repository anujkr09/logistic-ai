import { createHash } from 'node:crypto';
import type { Types } from 'mongoose';
import { config } from '../config.js';
import { NotificationDeliveryModel } from '../models/NotificationDelivery.js';
import type { Shipment } from '../models/Shipment.js';

type Channel = 'sms' | 'email';
type DeliveryState = 'sent' | 'failed' | 'pending_configuration';
type Contact = { kind: 'sender' | 'recipient'; phone: string; email: string };

function recipientHash(value: string) {
  return createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

async function deliver(channel: Channel, destination: string, trackingNumber: string, status: string, occurredAt: Date) {
  const trackingUrl = new URL('/track', config.WEB_ORIGIN);
  trackingUrl.searchParams.set('trackingNumber', trackingNumber);
  const message = `ZYRAVIQ update: shipment ${trackingNumber} is ${status}. Event time: ${occurredAt.toISOString()}. Track: ${trackingUrl}`;
  if (channel === 'email') {
    if (!config.RESEND_API_KEY || !config.EMAIL_FROM) return { state: 'pending_configuration' as const, failureCode: 'provider_not_configured', providerReference: '' };
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `Bearer ${config.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: config.EMAIL_FROM, to: [destination], subject: `ZYRAVIQ shipment update: ${status}`, text: message, html: `<p>ZYRAVIQ update: shipment ${trackingNumber} is ${status}.</p><p>Event time: ${occurredAt.toISOString()}.</p><p><a href="${escapeHtml(trackingUrl.toString())}">Track shipment</a></p>` }),
      });
      const result = await response.json().catch(() => ({})) as { id?: string };
      return response.ok
        ? { state: 'sent' as const, failureCode: '', providerReference: String(result.id || '').slice(0, 120) }
        : { state: 'failed' as const, failureCode: 'provider_rejected', providerReference: '' };
    } catch {
      return { state: 'failed' as const, failureCode: 'provider_unavailable', providerReference: '' };
    }
  }
  if (!config.SMS_WEBHOOK_URL) return { state: 'pending_configuration' as const, failureCode: 'provider_not_configured', providerReference: '' };
  try {
    const response = await fetch(config.SMS_WEBHOOK_URL, {
      method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/json', ...(config.SMS_WEBHOOK_TOKEN ? { Authorization: `Bearer ${config.SMS_WEBHOOK_TOKEN}` } : {}) },
      body: JSON.stringify({ to: destination, message, trackingNumber, status }),
    });
    return response.ok
      ? { state: 'sent' as const, failureCode: '', providerReference: '' }
      : { state: 'failed' as const, failureCode: 'provider_rejected', providerReference: '' };
  } catch {
    return { state: 'failed' as const, failureCode: 'provider_unavailable', providerReference: '' };
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

export async function dispatchShipmentAlerts(shipment: Shipment & { _id: Types.ObjectId }, status: string, occurredAt: Date) {
  if (!shipment.alertsEnabled) return { requested: false, outcomes: [] as Array<{ channel: Channel; state: DeliveryState }> };
  const contacts: Contact[] = [
    { kind: 'sender', phone: shipment.sender.phone, email: shipment.sender.email || '' },
    { kind: 'recipient', phone: shipment.recipient.phone, email: shipment.recipient.email || '' },
  ];
  const jobs: Array<{ contact: Contact; channel: Channel; destination: string }> = [];
  const seen = new Set<string>();
  for (const contact of contacts) {
    for (const channel of ['sms', 'email'] as const) {
      const destination = channel === 'sms' ? contact.phone : contact.email;
      if (!destination) continue;
      const key = `${channel}:${recipientHash(destination)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      jobs.push({ contact, channel, destination });
    }
  }
  const outcomes = await Promise.all(jobs.map(async ({ contact, channel, destination }) => {
      const alert = await deliver(channel, destination, shipment.trackingNumber, status, occurredAt);
      try {
        await NotificationDeliveryModel.create({
          companyId: shipment.companyId,
          shipmentId: shipment._id,
          eventStatus: status,
          eventAt: occurredAt,
          channel,
          contactType: contact.kind,
          recipientHash: recipientHash(destination),
          state: alert.state,
          providerReference: alert.providerReference,
          failureCode: alert.failureCode,
        });
      } catch {
        console.error('Shipment alert delivery could not be recorded.');
      }
      return { channel, state: alert.state };
  }));
  return { requested: true, outcomes };
}
