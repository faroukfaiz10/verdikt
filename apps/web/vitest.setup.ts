import "@testing-library/jest-dom/vitest";
import { cleanup, configure, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, vi } from "vitest";

const LONGER_THAN_ANY_TEST_TIMEOUT_MS = 60_000;
const TOAST = "[data-sonner-toast]";

configure({ asyncUtilTimeout: LONGER_THAN_ANY_TEST_TIMEOUT_MS });

afterEach(async () => {
  if (!vi.isFakeTimers() && document.querySelector(TOAST) !== null) {
    toast.dismiss();
    await waitFor(() => {
      if (document.querySelector(TOAST) !== null) {
        throw new Error("a toast is still leaving");
      }
    });
  }
  cleanup();
});
