// Pointer lock with OS mouse acceleration turned off where the browser allows it.

/** Only Chromium is known to honour unadjustedMovement. Others may silently ignore it. */
const honoursRaw = () => navigator.userAgentData?.brands.some((b) => b.brand === 'Chromium') ?? false;

/** Returns { locked, raw }. locked is false when the browser refused; the user can try again. */
export async function lockPointer(element) {
  if (!element.requestPointerLock) return { locked: false, raw: false };
  try {
    const request = element.requestPointerLock({ unadjustedMovement: true });
    if (request) {
      await request;
      return { locked: true, raw: honoursRaw() };
    }
    return { locked: true, raw: false };
  } catch (error) {
    if (error?.name !== 'NotSupportedError') return { locked: false, raw: false };
  }
  try {
    await element.requestPointerLock();
    return { locked: true, raw: false };
  } catch {
    return { locked: false, raw: false };
  }
}
