export interface DeviceSignals {
  userAgent: string;
  userAgentDataMobile?: boolean;
  coarsePointer: boolean;
  anyHoverNone: boolean;
  maxTouchPoints: number;
}

const MOBILE_UA_PATTERN =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Silk|Kindle/i;

/**
 * Returns true ONLY for real mobile/tablet touch devices — never for PC desktop
 * browsers even when resized narrow or running on a touchscreen laptop with a mouse.
 */
export function isMobileTouchDeviceSignals(signals: DeviceSignals): boolean {
  if (signals.userAgentDataMobile === true) return true;
  if (MOBILE_UA_PATTERN.test(signals.userAgent)) return true;
  // iPadOS 13+ reports Macintosh UA while having a coarse primary pointer and touchpoints
  if (signals.coarsePointer && signals.anyHoverNone && signals.maxTouchPoints > 0) {
    return true;
  }
  return false;
}

export function detectMobileTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const anyHoverNone = Boolean(window.matchMedia?.('(any-hover: none)').matches);
  return isMobileTouchDeviceSignals({
    userAgent: nav.userAgent || '',
    userAgentDataMobile: nav.userAgentData?.mobile,
    coarsePointer,
    anyHoverNone,
    maxTouchPoints: typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0,
  });
}
