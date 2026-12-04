// Sets a new password for an account, typed in privately. Only the bcrypt hash is saved.
//
//   npx tsx backend/scripts/set-password.ts <email>                 change an existing account's password
//   npx tsx backend/scripts/set-password.ts <email> --create-admin  create the admin account if it does not exist
//
// Uses MONGODB_URI from .env when it is set (that is the live database if it points there),
// otherwise the local db.json file. Stop the server first, so it cannot write old data over the change.
import 'dotenv/config';
import readline from 'readline';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectMongoDB, MongoPassword, MongoUser, readDb, writeDb } from '../models/db';

const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;

// Reads a line without showing what is typed
const askHidden = (question: string) => new Promise<string>(resolve => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let muted = false;
  (rl as any)._writeToOutput = (text: string) => {
    if (!muted || text.includes(question)) process.stdout.write(text);
  };
  rl.question(question, answer => {
    rl.close();
    process.stdout.write('\n');
    resolve(answer);
  });
  muted = true;
});

const ask = (question: string) => new Promise<string>(resolve => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question(question, answer => { rl.close(); resolve(answer.trim()); });
});

async function main() {
  const email = (process.argv[2] || '').toLowerCase().trim();
  const createAdmin = process.argv.includes('--create-admin');
  if (!email.includes('@')) {
    console.error('Usage: npx tsx backend/scripts/set-password.ts <email> [--create-admin]');
    process.exit(1);
  }

  const useMongo = await connectMongoDB();
  console.log(useMongo ? 'Using MongoDB from MONGODB_URI.' : 'Using the local db.json file.');

  const existing = useMongo
    ? await (MongoUser as any).findOne({ email }).lean()
    : readDb().users.find(u => u.email.toLowerCase() === email);

  if (!existing && !createAdmin) {
    console.error(`No account found for ${email}. Add --create-admin to create the admin account.`);
    process.exit(1);
  }

  const password = await askHidden('New password: ');
  if (!STRONG_PASSWORD.test(password)) {
    console.error('Use at least 8 characters with an uppercase letter, a lowercase letter, a number and one of @$!%*?&#^');
    process.exit(1);
  }
  if (password !== await askHidden('Type it again: ')) {
    console.error('The two passwords do not match. Nothing was changed.');
    process.exit(1);
  }
  const hash = bcrypt.hashSync(password, 10);

  let user = existing;
  if (!user) {
    const name = (await ask('Admin name (for example, Lab Owner): ')) || 'Lab Admin';
    const phone = await ask('Admin phone number: ');
    user = {
      id: 'u_' + Math.random().toString(36).substr(2, 9),
      name, email, role: 'admin', phone, address: '',
      createdAt: new Date().toISOString(),
    };
  }

  if (useMongo) {
    if (!existing) await (MongoUser as any).create(user);
    await (MongoPassword as any).updateOne({ userId: user.id }, { $set: { hash } }, { upsert: true });
    await mongoose.disconnect();
  } else {
    const db = readDb();
    if (!existing) db.users.push(user);
    db.passwords[user.id] = hash;
    writeDb(db);
  }

  console.log(`Password ${existing ? 'changed' : 'set'} for ${email} (${user.role}).`);
}

main().catch(err => {
  console.error('Failed:', err.message);
  process.exit(1);
});
