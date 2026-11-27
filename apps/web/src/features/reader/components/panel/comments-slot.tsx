import { createContext, use } from "react";

const CommentsSlotContext = createContext<React.ReactNode>(null);

export const CommentsSlotProvider = CommentsSlotContext.Provider;

export function useCommentsSlot(): React.ReactNode {
  return use(CommentsSlotContext);
}
