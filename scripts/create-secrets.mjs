import { randomBytes } from 'node:crypto';
console.log('ACTIVATION_HASH_KEY='+randomBytes(32).toString('hex'));
console.log('ACTIVATION_ENCRYPTION_KEY='+randomBytes(32).toString('base64'));
