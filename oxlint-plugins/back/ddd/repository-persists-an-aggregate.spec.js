import { suite } from "../../kit/cases.js";
import { repositoryPersistsAnAggregate as rule } from "./repository-persists-an-aggregate.js";

const database = "/w/modules/artefacts/database";

suite(rule, {
  accepts: [
    {
      title: "a repository port imports the artefact aggregate type",
      file: `${database}/artefact.repository.port.ts`,
      source:
        "import type { ArtefactAggregate } from '../domain/artefact/artefact.aggregate';\nexport interface ArtefactRepositoryPort { save(a: ArtefactAggregate): Promise<void> }",
    },
    {
      title: "a repository imports a value object and a types module",
      file: `${database}/artefact.repository.ts`,
      source:
        "import { ChecksumVO } from '../domain/artefact/checksum.vo';\nimport type { ArtefactProps } from '../domain/artefact/artefact.types';\nexport class ArtefactRepository {}",
    },
    {
      title: "an entity source with an explicit extension is accepted",
      file: `${database}/artefact.repository.ts`,
      source:
        "import { RevisionEntity } from '../domain/artefact/revision/revision.entity.ts';\nexport class ArtefactRepository {}",
    },
    {
      title: "a mapper may import an entity",
      file: `${database}/artefact.mapper.ts`,
      source:
        "import { RevisionEntity } from '../domain/artefact/revision/revision.entity';\nexport class ArtefactMapper {}",
    },
    {
      title: "a repository outside modules is ignored",
      file: "/w/libs/store/row.repository.ts",
      source:
        "import { RowEntity } from './row.entity';\nexport class RowRepository {}",
    },
    {
      title: "a re-export of an entity is not inspected",
      file: `${database}/artefact.repository.ts`,
      source:
        "export { RevisionEntity } from '../domain/artefact/revision/revision.entity';",
    },
  ],
  rejects: [
    {
      title: "a repository port imports a worktree entity",
      file: `${database}/worktree.repository.port.ts`,
      source:
        "import type { WorktreeEntity } from '../domain/worktree/worktree.entity';\nexport interface WorktreeRepositoryPort { find(): Promise<WorktreeEntity> }",
      problems: [
        {
          says: /Worktree.*worktree\.entity\.ts.*worktree\.aggregate\.ts.*stays under a root/s,
        },
      ],
    },
    {
      title: "a repository imports a deeply nested multi-word entity",
      file: `${database}/artefact.repository.ts`,
      source:
        "import { PreviewImageEntity } from '../domain/artefact/revision/preview-image/preview-image.entity';\nimport { ArtefactAggregate } from '../domain/artefact/artefact.aggregate';\nexport class ArtefactRepository {}",
      problems: [{ says: /PreviewImageEntity.*PreviewImageAggregate/ }],
    },
    {
      title: "a repository imports an entity twice, once for side effects",
      file: `${database}/artefact.repository.ts`,
      source:
        "import '../domain/artefact/blob/blob.entity';\nimport { BlobEntity } from '../domain/artefact/blob/blob.entity';\nexport class ArtefactRepository {}",
      problems: 2,
    },
  ],
});
