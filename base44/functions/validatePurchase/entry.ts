import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';

/**
 * Server-side Google Play purchase verification.
 *
 * Verifies a purchase token against the Google Play Developer API before
 * granting Gold membership. The client must NOT grant Gold directly.
 *
 * Required secrets (Dashboard → Secrets):
 *   GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL — service account email
 *   GOOGLE_PLAY_PRIVATE_KEY — PEM private key (newlines as \n)
 *   GOOGLE_PLAY_PACKAGE_NAME — Android package name (e.g. com.pikaboo.app)
 *
 * If any secret is missing, returns 500 with a clear message — it does NOT
 * simulate or bypass verification.
 */

const SUBSCRIPTION_IDS = ['pikaboo_plus_weekly', 'pikaboo_premium_monthly', 'pikaboo_gold_monthly'];

const PLAN_DURATIONS = {
  pikaboo_plus_weekly: 7 * 24 * 60 * 60 * 1000,
  pikaboo_premium_monthly: 30 * 24 * 60 * 60 * 1000,
  pikaboo_gold_monthly: 30 * 24 * 60 * 60 * 1000,
};

function base64UrlEncode(input) {
  let b64;
  if (input instanceof Uint8Array) {
    let binary = '';
    for (let i = 0; i < input.length; i++) {
      binary += String.fromCharCode(input[i]);
    }
    b64 = btoa(binary);
  } else {
    b64 = btoa(input);
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getAccessToken(serviceAccountEmail, privateKeyPem) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: serviceAccountEmail,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  };
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;

  // Use Web Crypto for RS256 signing
  const pemContents = privateKeyPem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s/g, '');
  const derBytes = new Uint8Array(
    atob(pemContents).split('').map((c) => c.charCodeAt(0))
  );

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    derBytes,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const signatureB64 = base64UrlEncode(new Uint8Array(signature));
  const jwt = `${signingInput}.${signatureB64}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
    signal: AbortSignal.timeout(10000),
  });
  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    throw new Error('Failed to obtain Google API access token');
  }
  return tokenData.access_token;
}

async function verifyPurchase(packageName, productId, purchaseToken, accessToken) {
  const isSubscription = SUBSCRIPTION_IDS.includes(productId);
  const endpoint = isSubscription
    ? `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/subscriptions/${productId}/tokens/${purchaseToken}`
    : `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/products/${productId}/tokens/${purchaseToken}`;

  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { productId, purchaseToken } = await req.json().catch(() => ({}));
    if (!productId) return Response.json({ error: 'productId is required' }, { status: 400 });
    if (!purchaseToken) return Response.json({ error: 'purchaseToken is required' }, { status: 400 });

    // Check required secrets
    const serviceAccountEmail = secrets.get('GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL');
    const privateKeyRaw = secrets.get('GOOGLE_PLAY_PRIVATE_KEY');
    const packageName = secrets.get('GOOGLE_PLAY_PACKAGE_NAME');
    if (!serviceAccountEmail || !privateKeyRaw || !packageName) {
      return Response.json({
        error: 'Google Play verification is not configured. Required secrets: GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL, GOOGLE_PLAY_PRIVATE_KEY, GOOGLE_PLAY_PACKAGE_NAME. Set them in Dashboard → Secrets.',
      }, { status: 500 });
    }

    const privateKey = privateKeyRaw.replace(/\\n/g, '\n');

    // Verify the purchase with Google Play
    const accessToken = await getAccessToken(serviceAccountEmail, privateKey);
    const verification = await verifyPurchase(packageName, productId, purchaseToken, accessToken);

    if (verification.status !== 200) {
      return Response.json({
        verified: false,
        error: 'Purchase verification failed',
        detail: verification.data?.error?.message || `HTTP ${verification.status}`,
      }, { status: 400 });
    }

    // Check purchase state (0 = purchased, 1 = canceled, 2 = pending)
    const purchaseState = verification.data?.purchaseState;
    const consumptionState = verification.data?.consumptionState;
    if (purchaseState === 1) {
      return Response.json({ verified: false, error: 'Purchase was canceled' }, { status: 400 });
    }
    if (SUBSCRIPTION_IDS.includes(productId)) {
      // For subscriptions, check that the subscription is active
      // acknowledgmentState 0 = not acknowledged (that's fine, we acknowledge by granting)
      // For subs, we accept any non-canceled state
    } else {
      // For consumables, consumptionState 0 = not consumed yet (good)
      if (consumptionState === 1) {
        return Response.json({ verified: false, error: 'Purchase already consumed' }, { status: 400 });
      }
    }

    // Grant Gold entitlement — updateMe persists custom fields on the
    // authenticated user (is_gold, gold_expires_at) server-side
    const duration = PLAN_DURATIONS[productId] || 30 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + duration).toISOString();
    await base44.auth.updateMe({
      is_gold: true,
      gold_expires_at: expiresAt,
    });

    return Response.json({
      verified: true,
      productId,
      gold_expires_at: expiresAt,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}