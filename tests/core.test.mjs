import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {makeIdentifier,normalizeIdentifier,makeActivationCode,normalizeCode,codeHash,encryptCode,decryptCode,validDestination,makeToken,verifyToken,noStoreHeaders} from '../src/lib/core.ts';
const key='test-only-hmac-key-not-for-production';
const encryptionKey=randomBytes(32).toString('base64');
const own='https://onetapgen.com';
test('new identifiers are URL-safe, 6 characters, and unique in a sample',()=>{
 const ids=Array.from({length:10000},makeIdentifier);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.every(x=>/^[A-HJ-NP-Z2-9]{6}$/.test(x)));
});
test('QR identifiers normalize and retain support for existing lengths',()=>{
 assert.equal(normalizeIdentifier(' abc234 '),'ABC234');
 assert.equal(normalizeIdentifier(' abcdef23 '),'ABCDEF23');
 assert.equal(normalizeIdentifier(' abcdef23456789ab '),'ABCDEF23456789AB');
 assert.equal(normalizeIdentifier('ABCD'),'');
 assert.equal(normalizeIdentifier(123),'');
});
test('activation codes are six-character values accepted by the normalizer',()=>{
 const values=Array.from({length:1000},makeActivationCode);
 assert.ok(values.every(x=>/^[A-HJ-NP-Z2-9]{6}$/.test(x)));
 assert.ok(values.every(x=>normalizeCode(x)===x));
});
test('activation code normalization and exact hashes',()=>{
 const c=makeActivationCode();
 assert.equal(normalizeCode(' '+c.toLowerCase()+' '),normalizeCode(c));
 assert.notEqual(codeHash(normalizeCode(c),key),codeHash(normalizeCode(makeActivationCode()),key));
 assert.equal(normalizeCode('ABCD'), '');
 assert.equal(normalizeCode(123), '');
});
test('AES-GCM protects and recovers activation codes',()=>{
 const original=makeActivationCode();
 const encrypted=encryptCode(original,encryptionKey);
 assert.notEqual(encrypted,original);
 assert.equal(decryptCode(encrypted,encryptionKey),original);
 const tampered=Buffer.from(encrypted,'base64');tampered[tampered.length-1]^=1;
 assert.throws(()=>decryptCode(tampered.toString('base64'),encryptionKey));
});
test('accepted HTTP and HTTPS destinations',()=>{
 assert.equal(validDestination('https://example.com/path?a=1#fragment',own),'https://example.com/path?a=1#fragment');
 assert.equal(validDestination('http://example.com',own),'http://example.com/');
});
test('unsafe URL schemes and credential-bearing links are blocked',()=>{
 for(const url of ['javascript:alert(1)','data:text/html,hello','file:///etc/passwd','ftp://example.com','https://alice:secret@example.com','https://localhost/test','http://127.0.0.1','http://192.168.0.1','http://[::1]/','https://onetapgen.com/r/ABCDEFGH12345678','https://onetapgen.com/activate'])
   assert.throws(()=>validDestination(url,own),url);
});
test('activation session tokens are signed, expiry enforced, and tampering rejected',()=>{
 const payload={id:'4f49c21a-34e3-41fb-979c-1dde4d783ff1',hash:'c'.repeat(64)};
 const token=makeToken(payload,key,60);
 assert.deepEqual(verifyToken(token,key),{...payload,purpose:'activate'});
 const updateToken=makeToken({...payload,purpose:'update'},key,60);
 assert.deepEqual(verifyToken(updateToken,key),{...payload,purpose:'update'});
 assert.equal(verifyToken(token+'tamper',key),null);
 assert.equal(verifyToken(token,key+'bad'),null);
 assert.equal(verifyToken(makeToken(payload,key,-1),key),null);
});
test('dynamic redirect response is explicitly non-cacheable',()=>{
 assert.match(noStoreHeaders['Cache-Control'],/no-store/);
});
