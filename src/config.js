// Integration configuration, filled in by the user from the manifest
// `config_schema`. Defaults MUST stay consistent with the manifest defaults.

export const DEFAULT_CONFIG = {
  // Bluetooth address of the scale; empty = the first Acaia scale found.
  address: '',
  // The battery_low trigger fires when the battery falls to this percentage.
  battery_low_threshold: 15,
};

export function normalizeConfig(raw = {}) {
  const threshold = Number(raw.battery_low_threshold ?? DEFAULT_CONFIG.battery_low_threshold);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    address: String(raw.address ?? DEFAULT_CONFIG.address).trim(),
    battery_low_threshold: Number.isFinite(threshold)
      ? threshold
      : DEFAULT_CONFIG.battery_low_threshold,
  };
}
