import { OrganisationTile } from "~/components/organisation-tile";
import { VerdiktLogo } from "~/components/verdikt-logo";

type LinkTilesProps = { organisation: string | null };

export function LinkTiles({ organisation }: LinkTilesProps) {
  return (
    <div className="mb-5 flex items-center gap-2">
      <VerdiktLogo size="lg" />
      {organisation !== null && (
        <>
          <span aria-hidden="true" className="text-intro-muted opacity-60">
            +
          </span>
          <OrganisationTile name={organisation} size="lg" />
        </>
      )}
    </div>
  );
}
