import mongoose from 'mongoose';
import { connectDatabase } from '../db.js';
import { CompanyModel } from '../models/Company.js';
import { UserModel } from '../models/User.js';
import { InviteModel } from '../models/Invite.js';
import { SessionModel } from '../models/Session.js';
import { ShipmentModel } from '../models/Shipment.js';
import { NotificationDeliveryModel } from '../models/NotificationDelivery.js';
import { InvoiceModel } from '../models/Invoice.js';

try {
  await connectDatabase();
  // createIndexes adds declared indexes; it does not drop indexes or rewrite documents.
  await Promise.all([CompanyModel.createIndexes(), UserModel.createIndexes(), InviteModel.createIndexes(), SessionModel.createIndexes(), ShipmentModel.createIndexes(), NotificationDeliveryModel.createIndexes(), InvoiceModel.createIndexes()]);
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is unavailable.');
  const collections = new Set((await database.listCollections({}, { nameOnly: true }).toArray()).map((collection) => collection.name));
  for (const name of ['zyraviq_v2_pod.files', 'zyraviq_v2_pod.chunks']) {
    if (!collections.has(name)) await database.createCollection(name);
  }
  await Promise.all([
    database.collection('zyraviq_v2_pod.files').createIndex({ filename: 1, uploadDate: 1 }),
    database.collection('zyraviq_v2_pod.chunks').createIndex({ files_id: 1, n: 1 }, { unique: true }),
  ]);
  console.info('Phase 1, 2, 3, and 4 indexes are ready. No documents were changed.');
} finally {
  await mongoose.disconnect();
}
