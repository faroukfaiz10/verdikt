import type { DocumentOffer } from "@repo/sdk";

import {
  useDocumentListReadAt,
  useDocumentOffers,
} from "~/api/document.queries";
import { GroupTitle } from "~/features/reader/components/files/file-groups";
import { OfferCard } from "~/features/reader/components/files/offer-card";
import { formatAge } from "~/lib/age";

const TITLE = "Written outside the task folder";

const NO_OFFERS: readonly DocumentOffer[] = [];

export type OfferActions = {
  add: (path: string) => void;
  dismiss: (path: string) => void;
};

type OfferGroupProps = {
  taskId: string;
  ready: boolean;
  onAdd: (path: string) => void;
  onDismiss: (path: string) => void;
  onOpened: () => void;
  onWarm: () => void;
};

export function OfferGroup({
  taskId,
  ready,
  onAdd,
  onDismiss,
  onOpened,
  onWarm,
}: OfferGroupProps) {
  const offers = useDocumentOffers(taskId, ready).data ?? NO_OFFERS;
  const readAt = useDocumentListReadAt(taskId, offers);
  if (offers.length === 0) return null;
  return (
    <>
      <GroupTitle title={TITLE} count={offers.length} />
      <div role="list" aria-label={TITLE} className="flex flex-col gap-1.5">
        {offers.map((offer) => (
          <OfferCard
            key={offer.path}
            path={offer.path}
            age={formatAge(new Date(offer.modifiedAt), readAt)}
            onAdd={() => {
              onAdd(offer.path);
            }}
            onDismiss={() => {
              onDismiss(offer.path);
            }}
            onOpened={onOpened}
            onWarm={onWarm}
          />
        ))}
      </div>
    </>
  );
}
