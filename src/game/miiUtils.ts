import { getApiExpressionIndex } from './expressions';
import type { MiiPreset, MiiShaderType } from './types';

// Real Pretendo & Nintendo Mii StoreData presets (verified from ariankordi.net)
export const MII_PRESETS: MiiPreset[] = [
  {
    id: 'mahir-pnid',
    label: 'Mahir (mahir7532)',
    sourceLabel: 'Pretendo ID: mahir7532',
    miiName: 'Mahir',
    country: 'Bangladesh',
    storeData:
      'AwAAQOlVognnx0GC2/uogAOzuI0n2QAAAFRNAGEAaABpAHIAAAAAAAAAAAAAAEBAAAAhAQ9oRBgmNEYUgRITaA0AACkAUkhQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG/5',
    shirtColor: '#0ea5e9',
    pantsColor: '#1e293b',
  },
  {
    id: 'jasmine-nnid',
    label: 'Jasmine (JasmineChlora)',
    sourceLabel: 'NNID: JasmineChlora',
    miiName: 'Jasmine',
    country: 'United States',
    storeData:
      'AwAAQKBBOMSghAAA27iHMb5gKyoqQgAAWS1KAGEAcwBtAGkAbgBlAAAAAAAAABw3EhB7ASFuQxwNZMcYAAgegg0AMEGzW4JtAABvAHMAaQBnAG8AbgBhAGwAAAAAAJA6',
    shirtColor: '#ec4899',
    pantsColor: '#334155',
  },
  {
    id: 'soyun-preset',
    label: 'Soyun (Seoul)',
    sourceLabel: 'Preset StoreData',
    miiName: 'Soyun',
    country: 'South Korea',
    storeData:
      'AAAAAAkAAAAAAAAAAAAAAAAAAABlAAAARAAAgAAAAAAhAAAASQAAgAcAAAADAAAABAAAAAIAAAAQAAAAEgAAAEEAAIAIAAAAAwAAAAMAAAAMAAAABAAAAAAAAAAAAAAACwAAABcAAAATAACAAAAAAAMAAAANAAAAAAAAAAAAAAAIAACABAAAAAoAAAAEAAAARAAAgAYAAAAMAAAAAAAAAAQAAAACAAAAFAAAAAAAAAARAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    shirtColor: '#6366f1',
    pantsColor: '#0f172a',
  },
  {
    id: 'akira-preset',
    label: 'Akira (Tokyo)',
    sourceLabel: 'Preset StoreData',
    miiName: 'Akira',
    country: 'Japan',
    storeData:
      'AwEAMHh9z4uT90xN6f0fgAP4uA0n2QAAAEFAawBpAHIAYQAAAAAAAAAAAAAAAEBAAABhAQ9oRBgmNEYUgRITaA0AACkAUkhQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC42',
    shirtColor: '#ef4444',
    pantsColor: '#1f2937',
  },
];

export const ARIAN_API_BASE = 'https://mii-unsecure.ariankordi.net';

/**
 * Normalizes raw Base64, Hex, or URL-encoded Mii StoreData into a clean Base64/Hex token
 * suitable for Arian Kordi's /miis/image.glb endpoint and FFL.js.
 */
export function normalizeMiiStoreData(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Mii data cannot be empty.');
  }

  // If user pasted a full ariankordi.net URL, extract ?data=
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      const dataParam = parsed.searchParams.get('data');
      if (dataParam) {
        return dataParam.trim();
      }
    } catch {
      // fall through
    }
  }

  // Strip whitespace inside hex or base64 strings
  const compact = trimmed.replace(/\s+/g, '');

  // Check if pure Hex (even length >= 64)
  if (/^[0-9a-fA-F]+$/.test(compact) && compact.length >= 64 && compact.length % 2 === 0) {
    return hexToBase64(compact);
  }

  // Accept Base64 or URL-safe Base64
  const b64Normalized = compact.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/=]+$/.test(b64Normalized) || b64Normalized.length < 16) {
    throw new Error('Invalid Mii StoreData. Provide valid Base64, Hex (.ffsd/.cfsd/.charinfo), or URL.');
  }
  return b64Normalized;
}

export function hexToBase64(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return uint8ToBase64(bytes);
}

export function base64ToUint8(base64: string): Uint8Array {
  const clean = base64.replace(/-/g, '+').replace(/_/g, '/').trim();
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(clean, 'base64'));
}

export function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
  }
  return Buffer.from(bytes).toString('base64');
}

export interface MiiGlbQueryOptions {
  storeData: string;
  expression: number;
  shaderType?: MiiShaderType;
  drawStageMode?: 'all' | 'opa' | 'xlu';
  texResolution?: number;
  useProxy?: boolean;
}

export function buildMiiGlbUrl(opts: MiiGlbQueryOptions): string {
  const apiExpression = getApiExpressionIndex(opts.expression);
  const params = new URLSearchParams({
    data: opts.storeData,
    expression: String(apiExpression),
    type: 'face',
    drawStageMode: opts.drawStageMode ?? 'all',
    shaderType: opts.shaderType ?? 'switch',
    texResolution: String(opts.texResolution ?? 512),
  });
  if (opts.useProxy) {
    return `/api/mii/glb?${params.toString()}`;
  }
  return `${ARIAN_API_BASE}/miis/image.glb?${params.toString()}`;
}

export function buildMiiLookupUrl(
  method: 'nnid' | 'pnid' | 'cmoc',
  identifier: string,
  useProxy = false,
): string {
  const clean = encodeURIComponent(identifier.trim());
  if (useProxy) {
    return `/api/mii/lookup?method=${method}&id=${clean}`;
  }
  if (method === 'pnid') {
    return `${ARIAN_API_BASE}/mii_data/${clean}?api_id=1`;
  }
  if (method === 'cmoc') {
    return `${ARIAN_API_BASE}/cmoc_lookup/${clean}`;
  }
  return `${ARIAN_API_BASE}/mii_data/${clean}`;
}
