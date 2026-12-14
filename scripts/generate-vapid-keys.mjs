import { generateKeyPairSync } from 'node:crypto';

const { publicKey, privateKey } = generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
});

const pubJwk = publicKey.export({ format: 'jwk' });
const privJwk = privateKey.export({ format: 'jwk' });

if (!pubJwk.x || !pubJwk.y || !privJwk.d) {
  throw new Error('Failed to export EC P-256 JWK parameters');
}

const x = Buffer.from(pubJwk.x, 'base64url');
const y = Buffer.from(pubJwk.y, 'base64url');
const vapidPublicKey = Buffer.concat([Buffer.from([0x04]), x, y]).toString('base64url');
const vapidPrivateKey = Buffer.from(privJwk.d, 'base64url').toString('base64url');

console.log('Add to .env / Vercel Environment Variables:');
console.log(`VITE_VAPID_PUBLIC_KEY=${vapidPublicKey}\n`);

console.log('Set in Supabase Edge Function Secrets (never commit the private key):');
console.log(
  `supabase secrets set VAPID_PUBLIC_KEY="${vapidPublicKey}" VAPID_PRIVATE_KEY="${vapidPrivateKey}" VAPID_SUBJECT="mailto:admin@st-refka.church"`
);
