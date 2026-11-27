import type { OpenInItem } from "@repo/core/modules/open-in/domain/open-in/open-in.types";

export interface ListOpenInResponseDto {
  items: OpenInItem[];
  detected: boolean;
}
