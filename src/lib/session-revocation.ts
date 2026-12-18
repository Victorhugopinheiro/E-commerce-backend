export function passwordChangedAfterToken(
  passwordChangedAt: Date | string | null | undefined,
  issuedAtSeconds: number | undefined
): boolean {
  if (passwordChangedAt == null || issuedAtSeconds === undefined) return false;

  const changedAtMs = new Date(passwordChangedAt).getTime();
  if (Number.isNaN(changedAtMs)) return false;

  // JWTs store iat in whole seconds. Compare at that resolution so a login
  // in the same second as the reset is not treated as already revoked.
  return issuedAtSeconds < Math.floor(changedAtMs / 1000);
}
