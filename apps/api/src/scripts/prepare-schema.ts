import mongoose from 'mongoose';
import { connectDatabase } from '../db.js';
import { CompanyModel } from '../models/Company.js';
import { UserModel } from '../models/User.js';
import { InviteModel } from '../models/Invite.js';
import { SessionModel } from '../models/Session.js';
import { ShipmentModel } from '../models/Shipment.js';

try {
  await connectDatabase();
  // createIndexes adds declared indexes; it does not drop indexes or rewrite documents.
  await Promise.all([CompanyModel.createIndexes(), UserModel.createIndexes(), InviteModel.createIndexes(), SessionModel.createIndexes(), ShipmentModel.createIndexes()]);
  console.info('Phase 1 and Phase 2 indexes are ready. No documents were changed.');
} finally {
  await mongoose.disconnect();
}
