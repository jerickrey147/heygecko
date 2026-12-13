/** Device capability checks used to scale down the heavy visuals (WebGL backdrop, 3D card) on phones and weak GPUs. */
export function isLowPower(): boolean {
  if (typeof window === "undefined") return false;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return matchMedia("(pointer: coarse), (hover: none)").matches || innerWidth < 820 || (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4 || n.connection?.saveData === true;
}
