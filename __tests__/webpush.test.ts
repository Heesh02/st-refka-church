// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  base64UrlDecode,
  base64UrlEncode,
  buildVapidAuthHeader,
  encryptWebPushPayload,
  sendWebPush,
} from '../supabase/functions/send-video-push/webpush';

const concatBytes = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const buffer = new ArrayBuffer(total);
  const out = new Uint8Array(buffer);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

const hmacSha256 = async (
  key: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>
): Promise<Uint8Array<ArrayBuffer>> => {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, data));
};

const createVapidPair = async () => {
  const kp = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  return {
    publicKey: base64UrlEncode(rawPub),
    privateKey: jwk.d!,
    verifyKey: kp.publicKey,
  };
};

describe('Web Push crypto and protocol helpers', () => {
  it('round-trips base64UrlEncode and base64UrlDecode', () => {
    const sample = new Uint8Array([0, 1, 2, 253, 254, 255, 128, 63]);
    const encoded = base64UrlEncode(sample);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(Array.from(base64UrlDecode(encoded))).toEqual(Array.from(sample));
  });

  it('builds and cryptographically verifies VAPID ES256 Authorization header', async () => {
    const vapid = await createVapidPair();
    const header = await buildVapidAuthHeader({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
      publicKey: vapid.publicKey,
      privateKey: vapid.privateKey,
      subject: 'mailto:admin@st-refka.church',
      expirationSeconds: 3600,
    });

    const match = header.match(/^vapid t=([^,]+), k=([^\s]+)$/);
    expect(match).not.toBeNull();
    const [, jwt, keyParam] = match!;
    expect(keyParam).toBe(vapid.publicKey);

    const [headerB64, payloadB64, sigB64] = jwt.split('.');
    const jwtHeader = JSON.parse(new TextDecoder().decode(base64UrlDecode(headerB64)));
    const jwtPayload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64)));

    expect(jwtHeader).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(jwtPayload.aud).toBe('https://fcm.googleapis.com');
    expect(jwtPayload.sub).toBe('mailto:admin@st-refka.church');
    expect(typeof jwtPayload.exp).toBe('number');

    const verified = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      vapid.verifyKey,
      base64UrlDecode(sigB64),
      new TextEncoder().encode(`${headerB64}.${payloadB64}`)
    );
    expect(verified).toBe(true);
  });

  it('encrypts bilingual UTF-8 payload using RFC 8291 aes128gcm so subscriber can decrypt it', async () => {
    const subscriberKeys = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    );
    const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', subscriberKeys.publicKey));
    const authSecret = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));

    const payloadObj = {
      title: 'تمت إضافة فيديو جديد',
      body: 'Sunday Sermon — عظة الأحد has been added',
      url: '/video/123e4567-e89b-12d3-a456-426614174000',
    };
    const plaintext = JSON.stringify(payloadObj);

    const encrypted = await encryptWebPushPayload(
      new TextEncoder().encode(plaintext),
      base64UrlEncode(uaPublic),
      base64UrlEncode(authSecret)
    );

    const salt = concatBytes(encrypted.subarray(0, 16));
    const rs = new DataView(encrypted.buffer, encrypted.byteOffset, encrypted.byteLength).getUint32(
      16,
      false
    );
    const idLen = encrypted[20];
    expect(rs).toBe(4096);
    expect(idLen).toBe(65);

    const asPublic = concatBytes(encrypted.subarray(21, 21 + idLen));
    const ciphertext = concatBytes(encrypted.subarray(21 + idLen));

    const asPublicKey = await crypto.subtle.importKey(
      'raw',
      asPublic,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );
    const ecdhSecret = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'ECDH', public: asPublicKey },
        subscriberKeys.privateKey,
        256
      )
    );

    const encoder = new TextEncoder();
    const prkKey = await hmacSha256(authSecret, ecdhSecret);
    const keyInfo = concatBytes(encoder.encode('WebPush: info\0'), uaPublic, asPublic);
    const ikm = await hmacSha256(prkKey, concatBytes(keyInfo, new Uint8Array([0x01])));
    const prk = await hmacSha256(salt, ikm);
    const cek = concatBytes(
      (
        await hmacSha256(
          prk,
          concatBytes(encoder.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([0x01]))
        )
      ).subarray(0, 16)
    );
    const nonce = concatBytes(
      (
        await hmacSha256(
          prk,
          concatBytes(encoder.encode('Content-Encoding: nonce\0'), new Uint8Array([0x01]))
        )
      ).subarray(0, 12)
    );

    const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['decrypt']);
    const decryptedPadded = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, aesKey, ciphertext)
    );

    expect(decryptedPadded[decryptedPadded.length - 1]).toBe(0x02);
    const decryptedText = new TextDecoder().decode(
      decryptedPadded.subarray(0, decryptedPadded.length - 1)
    );
    expect(JSON.parse(decryptedText)).toEqual(payloadObj);
  });

  it('handles 201 success, 410 gone, and 500 failure in sendWebPush', async () => {
    const vapid = await createVapidPair();
    const subscriberKeys = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    );
    const p256dh = base64UrlEncode(
      new Uint8Array(await crypto.subtle.exportKey('raw', subscriberKeys.publicKey))
    );
    const auth = base64UrlEncode(crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16))));
    const subscription = {
      endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/sample',
      p256dh,
      auth,
    };

    const fetchSuccess = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    const okResult = await sendWebPush(
      subscription,
      { title: 'Test', body: 'Hello' },
      { publicKey: vapid.publicKey, privateKey: vapid.privateKey, subject: 'mailto:test@example.com' },
      fetchSuccess as unknown as typeof fetch
    );
    expect(okResult).toEqual({ ok: true, status: 201, gone: false });
    expect(fetchSuccess).toHaveBeenCalledTimes(1);
    const [, init] = fetchSuccess.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Encoding']).toBe('aes128gcm');
    expect(init.headers.Authorization).toMatch(/^vapid t=.+, k=.+$/);

    const fetchGone = vi.fn().mockResolvedValue(new Response('Expired', { status: 410 }));
    const goneResult = await sendWebPush(
      subscription,
      { title: 'Test' },
      { publicKey: vapid.publicKey, privateKey: vapid.privateKey, subject: 'mailto:test@example.com' },
      fetchGone as unknown as typeof fetch
    );
    expect(goneResult).toEqual({ ok: false, status: 410, gone: true, error: 'Expired' });

    const fetchErr = vi.fn().mockResolvedValue(new Response('Server error', { status: 500 }));
    const errResult = await sendWebPush(
      subscription,
      { title: 'Test' },
      { publicKey: vapid.publicKey, privateKey: vapid.privateKey, subject: 'mailto:test@example.com' },
      fetchErr as unknown as typeof fetch
    );
    expect(errResult).toEqual({ ok: false, status: 500, gone: false, error: 'Server error' });
  });
});
