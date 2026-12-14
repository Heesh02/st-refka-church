import { describe, expect, it } from 'vitest';
import { extractSubscriptionKeys, urlBase64ToUint8Array } from '../utils/push';

describe('urlBase64ToUint8Array', () => {
  it('decodes base64url strings into Uint8Array<ArrayBuffer>', () => {
    const raw = new Uint8Array([4, 15, 255, 128, 64, 1]);
    const b64 = Buffer.from(raw).toString('base64url');
    const decoded = urlBase64ToUint8Array(b64);

    expect(decoded).toBeInstanceOf(Uint8Array);
    expect(decoded.buffer).toBeInstanceOf(ArrayBuffer);
    expect(Array.from(decoded)).toEqual(Array.from(raw));
  });
});

describe('extractSubscriptionKeys', () => {
  it('extracts endpoint, p256dh, and auth when present', () => {
    const mockSub = {
      toJSON: () => ({
        endpoint: 'https://fcm.googleapis.com/fcm/send/xyz ',
        keys: {
          p256dh: ' BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8 ',
          auth: ' tBHItJI5svbpez7KI4CCXg ',
        },
      }),
    } as unknown as PushSubscription;

    expect(extractSubscriptionKeys(mockSub)).toEqual({
      endpoint: 'https://fcm.googleapis.com/fcm/send/xyz',
      p256dh: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8',
      auth: 'tBHItJI5svbpez7KI4CCXg',
    });
  });

  it('returns null if endpoint or keys are missing', () => {
    const incompleteSub = {
      toJSON: () => ({
        endpoint: 'https://fcm.googleapis.com/fcm/send/xyz',
        keys: { p256dh: 'abc' },
      }),
    } as unknown as PushSubscription;

    expect(extractSubscriptionKeys(incompleteSub)).toBeNull();
  });
});
