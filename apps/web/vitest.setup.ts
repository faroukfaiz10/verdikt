import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach } from "vitest";

const LONGER_THAN_ANY_TEST_TIMEOUT_MS = 60_000;

configure({ asyncUtilTimeout: LONGER_THAN_ANY_TEST_TIMEOUT_MS });

afterEach(() => {
  toast.dismiss();
  cleanup();
});
