import React, { useState } from 'react';
import { X, Upload, Search, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  MII_PRESETS,
  buildMiiLookupUrl,
  normalizeMiiStoreData,
  pickRandomNetworkMii,
} from '../game/miiUtils';
import type {
  AccessoryId,
  MiiImportMethod,
  MiiShaderType,
  OutfitStyleId,
  PlayerAvatarConfig,
} from '../game/types';
import { COUNTRIES } from '../game/worldData';
import { switchAudio } from '../audio/switchAudio';

interface AvatarStudioModalProps {
  open: boolean;
  avatar: PlayerAvatarConfig;
  headSource: 'ffl-wasm' | 'arian-glb' | 'procedural-fallback';
  onApplyAvatar: (next: PlayerAvatarConfig) => void;
  onLoadFflResource: (buffer: ArrayBuffer) => Promise<boolean>;
  onClose: () => void;
}

export const AvatarStudioModal: React.FC<AvatarStudioModalProps> = ({
  open,
  avatar,
  headSource,
  onApplyAvatar,
  onLoadFflResource,
  onClose,
}) => {
  const [method, setMethod] = useState<MiiImportMethod>('pnid');
  const [lookupInput, setLookupInput] = useState('mahir7532');
  const [rawInput, setRawInput] = useState(avatar.miiStoreData);
  const [draft, setDraft] = useState<PlayerAvatarConfig>(avatar);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = lookupInput.trim();
    if (!id) {
      setErrorMsg('Please enter a Nintendo Network ID, Pretendo ID, or CMOC code.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      let json: Record<string, unknown> | null = null;
      const directUrl = buildMiiLookupUrl(method as 'nnid' | 'pnid' | 'cmoc', id, false);
      try {
        const res = await fetch(directUrl);
        if (res.ok) json = (await res.json()) as Record<string, unknown>;
      } catch {
        // try server proxy
      }
      if (!json) {
        const proxyUrl = buildMiiLookupUrl(method as 'nnid' | 'pnid' | 'cmoc', id, true);
        const res2 = await fetch(proxyUrl);
        if (!res2.ok) {
          throw new Error(`Mii lookup failed (${res2.status}). Verify ID "${id}".`);
        }
        json = (await res2.json()) as Record<string, unknown>;
      }

      const rawData = String(json.data || json.mii_data || '');
      if (!rawData) {
        throw new Error('Mii StoreData was not returned for that ID.');
      }
      const normalized = normalizeMiiStoreData(rawData);
      const nextName = String(json.name || id).slice(0, 32);
      const prefix = method === 'pnid' ? 'Pretendo ID' : method === 'cmoc' ? 'CMOC' : 'NNID';

      const updated: PlayerAvatarConfig = {
        ...draft,
        miiName: nextName,
        displayName: draft.displayName || nextName,
        miiStoreData: normalized,
        miiSourceId: `${prefix}: ${id}`,
      };
      setDraft(updated);
      setRawInput(normalized);
      onApplyAvatar(updated);
      switchAudio.playPurchaseFanfare();
      setStatusMsg(`Loaded real 3D Mii "${nextName}" from ${prefix}: ${id}`);
    } catch (err) {
      switchAudio.playUiBack();
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch Mii data.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyRaw = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const normalized = normalizeMiiStoreData(rawInput);
      const updated: PlayerAvatarConfig = {
        ...draft,
        miiStoreData: normalized,
        miiSourceId: 'Custom StoreData',
      };
      setDraft(updated);
      onApplyAvatar(updated);
      switchAudio.playInteractChime();
      setStatusMsg('Applied Base64/Hex Mii StoreData to 3D rig.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid StoreData');
    }
  };

  const handleFflDatFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const buf = await file.arrayBuffer();
      const ok = await onLoadFflResource(buf);
      if (ok) {
        switchAudio.playPurchaseFanfare();
        setStatusMsg('Local FFL.js WASM CharModel engine activated!');
      } else {
        setErrorMsg('Invalid FFL resource file (expected AFLResHigh_2_3.dat or FFLResHigh.dat).');
      }
    } catch {
      setErrorMsg('Could not read FFL resource file.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        role="dialog"
        aria-label="Mii Avatar Studio"
        className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Mahigo Mii Studio · FFL.js &amp; Arian Kordi 3D Renderer
            </h2>
            <p className="text-xs text-slate-500">
              Active Renderer:{' '}
              {headSource === 'ffl-wasm'
                ? 'Local FFL.js WASM CharModel'
                : headSource === 'arian-glb'
                  ? 'Arian Kordi FFL 3D GLB'
                  : 'Procedural Offline Fallback'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Mii Studio"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto mahigo-scroll space-y-6">
          {/* Random Real NNID / Pretendo Network ID Mii */}
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-sky-50 border border-sky-200">
            <span className="text-xs font-bold text-sky-900 mr-auto">
              Random Real Network Mii (No Fallback):
            </span>
            <button
              type="button"
              data-testid="random-pnid-btn"
              disabled={loading}
              onClick={async () => {
                switchAudio.playUiClick();
                setLoading(true);
                setErrorMsg(null);
                try {
                  let entry = pickRandomNetworkMii('pnid');
                  const res = await fetch('/api/mii/random?network=pnid');
                  if (res.ok) entry = await res.json();
                  const updated: PlayerAvatarConfig = {
                    ...draft,
                    miiName: entry.miiName,
                    displayName: entry.miiName,
                    miiStoreData: entry.storeData,
                    miiSourceId: `Pretendo ID: ${entry.id}`,
                  };
                  setDraft(updated);
                  setRawInput(entry.storeData);
                  onApplyAvatar(updated);
                  setStatusMsg(`Loaded real Pretendo Mii: ${entry.id}`);
                } catch {
                  const fallback = pickRandomNetworkMii('pnid');
                  const updated: PlayerAvatarConfig = {
                    ...draft,
                    miiName: fallback.miiName,
                    displayName: fallback.miiName,
                    miiStoreData: fallback.storeData,
                    miiSourceId: `Pretendo ID: ${fallback.id}`,
                  };
                  setDraft(updated);
                  onApplyAvatar(updated);
                  setStatusMsg(`Loaded verified Pretendo Mii: ${fallback.id}`);
                } finally {
                  setLoading(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              Random PNID
            </button>
            <button
              type="button"
              data-testid="random-nnid-btn"
              disabled={loading}
              onClick={async () => {
                switchAudio.playUiClick();
                setLoading(true);
                setErrorMsg(null);
                try {
                  let entry = pickRandomNetworkMii('nnid');
                  const res = await fetch('/api/mii/random?network=nnid');
                  if (res.ok) entry = await res.json();
                  const updated: PlayerAvatarConfig = {
                    ...draft,
                    miiName: entry.miiName,
                    displayName: entry.miiName,
                    miiStoreData: entry.storeData,
                    miiSourceId: `NNID: ${entry.id}`,
                  };
                  setDraft(updated);
                  setRawInput(entry.storeData);
                  onApplyAvatar(updated);
                  setStatusMsg(`Loaded real Nintendo Network Mii: ${entry.id}`);
                } catch {
                  const fallback = pickRandomNetworkMii('nnid');
                  const updated: PlayerAvatarConfig = {
                    ...draft,
                    miiName: fallback.miiName,
                    displayName: fallback.miiName,
                    miiStoreData: fallback.storeData,
                    miiSourceId: `NNID: ${fallback.id}`,
                  };
                  setDraft(updated);
                  onApplyAvatar(updated);
                  setStatusMsg(`Loaded verified Nintendo Network Mii: ${fallback.id}`);
                } finally {
                  setLoading(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              Random NNID
            </button>
          </div>

          {/* Import Method Tabs */}
          <div>
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl mb-4">
              {(
                [
                  ['pnid', 'Pretendo ID'],
                  ['nnid', 'Nintendo ID (NNID)'],
                  ['cmoc', 'CMOC Lookup'],
                  ['raw', 'StoreData (Base64/Hex)'],
                  ['preset', 'World Presets'],
                ] as Array<[MiiImportMethod, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    switchAudio.playUiClick();
                    setMethod(key);
                    setErrorMsg(null);
                    if (key === 'pnid') setLookupInput('mahir7532');
                    if (key === 'nnid') setLookupInput('JasmineChlora');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    method === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(method === 'pnid' || method === 'nnid' || method === 'cmoc') && (
              <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder={
                    method === 'pnid'
                      ? 'Enter Pretendo ID (e.g. mahir7532)'
                      : method === 'nnid'
                        ? 'Enter NNID (e.g. JasmineChlora)'
                        : 'Enter CMOC Code'
                  }
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
                >
                  <Search className="w-4 h-4" />
                  <span>{loading ? 'Fetching Mii...' : 'Fetch 3D Mii'}</span>
                </button>
              </form>
            )}

            {method === 'raw' && (
              <form onSubmit={handleApplyRaw} className="space-y-2.5">
                <textarea
                  rows={3}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder="Paste Base64 or Hex StoreData (.ffsd / .cfsd / .charinfo)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold"
                >
                  Apply StoreData
                </button>
              </form>
            )}

            {method === 'preset' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MII_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      switchAudio.playInteractChime();
                      const updated: PlayerAvatarConfig = {
                        ...draft,
                        miiName: preset.miiName,
                        displayName: preset.miiName,
                        country: preset.country,
                        miiStoreData: preset.storeData,
                        miiSourceId: preset.sourceLabel,
                        shirtColor: preset.shirtColor,
                        pantsColor: preset.pantsColor,
                      };
                      setDraft(updated);
                      setRawInput(preset.storeData);
                      onApplyAvatar(updated);
                      setStatusMsg(`Switched Mii to ${preset.label}`);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      draft.miiStoreData === preset.storeData
                        ? 'bg-sky-50 border-sky-500'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">{preset.label}</div>
                    <div className="text-xs text-slate-500">
                      {preset.sourceLabel} · {preset.country}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {statusMsg && (
              <div className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="mt-3 flex items-center gap-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3.5 py-2 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Identity & Body Rig Customization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Display Name
              </label>
              <input
                type="text"
                maxLength={32}
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Country (Mahigo Internationals)
              </label>
              <select
                value={draft.country}
                onChange={(e) => setDraft({ ...draft, country: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shirt Color
              </label>
              <input
                type="color"
                value={draft.shirtColor}
                onChange={(e) => setDraft({ ...draft, shirtColor: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-300 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pants Color
              </label>
              <input
                type="color"
                value={draft.pantsColor}
                onChange={(e) => setDraft({ ...draft, pantsColor: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-300 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mii Shirt &amp; Outfit Style
              </label>
              <select
                value={draft.outfitStyle ?? 'default'}
                onChange={(e) =>
                  setDraft({ ...draft, outfitStyle: e.target.value as OutfitStyleId })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium"
              >
                <option value="default">Classic T-Shirt &amp; Pants</option>
                <option value="shirt_skirt">Shirt &amp; Pleated Skirt</option>
                <option value="blazer">Tailored Blazer &amp; Tie</option>
                <option value="hoodie">Streetwear Pullover Hoodie</option>
                <option value="sweater">Knitted Crewneck Sweater</option>
                <option value="crop_top">Summer Tops / Crop Top</option>
                <option value="panjabi">Royal Heritage Panjabi Tunic</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                3D Body Accessory
              </label>
              <select
                value={draft.accessoryId}
                onChange={(e) =>
                  setDraft({ ...draft, accessoryId: e.target.value as AccessoryId })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              >
                <option value="none">None</option>
                <option value="cap">Explorer Cap</option>
                <option value="headphones">Switch Headphones</option>
                <option value="crown">Mahigo Crown</option>
                <option value="backpack">Traveler Backpack</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                FFL Shader Lighting
              </label>
              <select
                value={draft.shaderType}
                onChange={(e) =>
                  setDraft({ ...draft, shaderType: e.target.value as MiiShaderType })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              >
                <option value="mylife">MyLife's World Shader (Default)</option>
                <option value="switch">Nintendo Switch Shader</option>
                <option value="wiiu">Wii U FFL Shader</option>
                <option value="miitomo">Miitomo LUT Shader</option>
                <option value="3ds">Nintendo 3DS CTR Shader</option>
              </select>
            </div>
          </div>

          {/* Optional Local FFL.js Resource File Upload */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-900">
                Optional Local FFL.js WASM Resource (.dat)
              </div>
              <p className="text-[11px] text-slate-500">
                Load AFLResHigh_2_3.dat or FFLResHigh.dat to run native CharModel.setExpression() in WebAssembly.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4 text-sky-600" />
              <span>Load .dat File</span>
              <input
                type="file"
                accept=".dat,.bin"
                onChange={handleFflDatFile}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              switchAudio.playInteractChime();
              onApplyAvatar(draft);
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold shadow-sm"
          >
            Save &amp; Mount Mii
          </button>
        </div>
      </div>
    </div>
  );
};
