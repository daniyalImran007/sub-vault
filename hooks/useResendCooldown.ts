import { useCallback, useEffect, useState } from "react";
import { RESEND_COOLDOWN_SECONDS } from "@/lib/auth";

/** Counts down after a code is sent so users can't spam "resend". */
export function useResendCooldown(seconds = RESEND_COOLDOWN_SECONDS) {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [remaining]);

  const start = useCallback(() => setRemaining(seconds), [seconds]);

  return { remaining, canResend: remaining <= 0, start };
}
