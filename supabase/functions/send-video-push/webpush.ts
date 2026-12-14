const textEncoder = new TextEncoder();

export interface WebPushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface SendWebPushResult {
  ok: boolean;
  status: number;
  gone: boolean;
  error?: string;
}

export const base64UrlEncode = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const base64UrlDecode = (input: string): Uint8Array<ArrayBuffer> => {
  const normalized = input.trim().replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(paddingLength);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const concatBytes = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const buffer = new ArrayBuffer(totalLength);
  const result = new Uint8Array(buffer);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
};

const hmacSha256 = async (
  keyBytes: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>
): Promise<Uint8Array<ArrayBuffer>> => {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, data);
  return new Uint8Array(signature);
};

export const buildVapidAuthHeader = async ({
  endpoint,
  publicKey,
  privateKey,
  subject,
  expirationSeconds = 12 * 60 * 60,
}: {
  endpoint: string;
  publicKey: string;
  privateKey: string;
  subject: string;
  expirationSeconds?: number;
}): Promise<string> => {
  const pubBytes = base64UrlDecode(publicKey);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('Invalid VAPID public key: expected 65-byte uncompressed P-256 key');
  }

  const privBytes = base64UrlDecode(privateKey);
  if (privBytes.length !== 32) {
    throw new Error('Invalid VAPID private key: expected 32-byte P-256 scalar');
  }

  const x = base64UrlEncode(pubBytes.subarray(1, 33));
  const y = base64UrlEncode(pubBytes.subarray(33, 65));
  const d = base64UrlEncode(privBytes);

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x, y, d, ext: true },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const headerSegment = base64UrlEncode(textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + expirationSeconds;
  const aud = new URL(endpoint).origin;
  const payloadSegment = base64UrlEncode(
    textEncoder.encode(JSON.stringify({ aud, exp, sub: subject }))
  );

  const unsignedToken = `${headerSegment}.${payloadSegment}`;
  const unsignedBytes = textEncoder.encode(unsignedToken);
  const rawSignature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    unsignedBytes
  );
  const signatureSegment = base64UrlEncode(new Uint8Array(rawSignature));

  return `vapid t=${unsignedToken}.${signatureSegment}, k=${base64UrlEncode(pubBytes)}`;
};

export const encryptWebPushPayload = async (
  payload: Uint8Array,
  p256dh: string,
  auth: string
): Promise<Uint8Array<ArrayBuffer>> => {
  const uaPublic = base64UrlDecode(p256dh);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid subscription p256dh key');
  }

  const authSecret = base64UrlDecode(auth);
  if (authSecret.length !== 16) {
    throw new Error('Invalid subscription auth secret');
  }

  const localKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', localKeyPair.publicKey));
  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      localKeyPair.privateKey,
      256
    )
  );

  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));

  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(textEncoder.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hmacSha256(prkKey, concatBytes(keyInfo, new Uint8Array([0x01])));

  const prk = await hmacSha256(salt, ikm);

  const cekInfo = concatBytes(
    textEncoder.encode('Content-Encoding: aes128gcm\0'),
    new Uint8Array([0x01])
  );
  const cekFull = await hmacSha256(prk, cekInfo);
  const cek = concatBytes(cekFull.subarray(0, 16));

  const nonceInfo = concatBytes(
    textEncoder.encode('Content-Encoding: nonce\0'),
    new Uint8Array([0x01])
  );
  const nonceFull = await hmacSha256(prk, nonceInfo);
  const nonce = concatBytes(nonceFull.subarray(0, 12));

  const paddedPayload = concatBytes(payload, new Uint8Array([0x02]));
  const aesKey = await crypto.subtle.importKey(
    'raw',
    cek,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, paddedPayload)
  );

  const headerBuffer = new ArrayBuffer(21);
  const header = new Uint8Array(headerBuffer);
  header.set(salt, 0);
  const view = new DataView(headerBuffer);
  view.setUint32(16, 4096, false);
  header[20] = asPublic.length;

  return concatBytes(header, asPublic, ciphertext);
};

export const sendWebPush = async (
  subscription: WebPushSubscription,
  payload: unknown,
  vapid: VapidConfig,
  fetchImpl: typeof fetch = fetch
): Promise<SendWebPushResult> => {
  try {
    const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const body = await encryptWebPushPayload(
      textEncoder.encode(serialized),
      subscription.p256dh,
      subscription.auth
    );
    const authorization = await buildVapidAuthHeader({
      endpoint: subscription.endpoint,
      publicKey: vapid.publicKey,
      privateKey: vapid.privateKey,
      subject: vapid.subject,
    });

    const response = await fetchImpl(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: authorization,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'normal',
      },
      body,
    });

    if (response.ok) {
      return { ok: true, status: response.status, gone: false };
    }

    const gone = response.status === 404 || response.status === 410;
    const errorText = await response.text().catch(() => '');
    return {
      ok: false,
      status: response.status,
      gone,
      error: errorText || `HTTP ${response.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      gone: false,
      error: err instanceof Error ? err.message : 'Failed to send web push',
    };
  }
};
