import { suite } from "../../kit/cases.js";
import { noTypeOnlyDiParam as rule } from "./no-type-only-di-param.js";

const file = "artefact.service.ts";
const service = (imports, params) =>
  `${imports}\n@Injectable()\nexport class ArtefactService {\n  constructor(${params}) {}\n}`;

suite(rule, {
  accepts: [
    {
      title: "The artefact service imports its store as a value",
      file,
      source: service(
        'import { ArtefactStore } from "./artefact.store";',
        "private readonly store: ArtefactStore",
      ),
    },
    {
      title:
        "The artefact service gets its store port through an injection token",
      file,
      source: service(
        'import type { ArtefactStorePort } from "./artefact-store.port";',
        "@Inject(ARTEFACT_STORE_PORT) private readonly store: ArtefactStorePort",
      ),
    },
    {
      title: "The artefact service receives a BullMQ queue by name",
      file,
      source: service(
        'import type { Queue } from "bullmq";',
        '@InjectQueue("artefacts") private readonly queue: Queue',
      ),
    },
    {
      title: "A plain artefact reader takes a store from a type import",
      file: "artefact-reader.ts",
      source:
        'import type { ArtefactStore } from "./artefact.store";\nexport class ArtefactReader {\n  constructor(private readonly store: ArtefactStore) {}\n}',
    },
    {
      title: "An injectable artefact holder only declares an optional field",
      file: "artefact-holder.ts",
      source:
        'import type { ArtefactStore } from "./artefact.store";\n@Injectable()\nexport class ArtefactHolder {\n  store?: ArtefactStore;\n}',
    },
    {
      title:
        "The artefact service takes a codec from a namespace imported as a value",
      file,
      source: service(
        'import * as Codecs from "./codecs";',
        "private readonly codec: Codecs.DiffCodec",
      ),
    },
    {
      title:
        "The artefact service takes a clock imported by default as a value",
      file,
      source: service(
        'import Clock from "./clock";',
        "private readonly clock: Clock",
      ),
    },
    {
      title: "The artefact service takes a string, a list and a union",
      file,
      source: service(
        'import type { ArtefactStore } from "./artefact.store";',
        "private readonly bucket: string, stores: ArtefactStore[], fallback: ArtefactStore | null",
      ),
    },
    {
      title:
        "An artefact holder built as a class expression and wrapped by Injectable",
      file: "artefact-expression.ts",
      source:
        'import type { ArtefactStore } from "./artefact.store";\nexport const Holder = Injectable()(class {\n  constructor(store: ArtefactStore) {}\n});',
    },
  ],
  rejects: [
    {
      title: "The artefact service keeps a store it only imported as a type",
      file,
      source: service(
        'import type { ArtefactStore } from "./artefact.store";',
        "private readonly store: ArtefactStore",
      ),
      problems: [{ says: /\bArtefactStore\b.*type-only/s }],
    },
    {
      title:
        "The artefact store is marked type inside an otherwise value import",
      file,
      source: service(
        'import { Inject, type ArtefactStore } from "./artefact.store";',
        "private readonly store: ArtefactStore",
      ),
      problems: [{ says: /turn ArtefactStore into a regular value import/ }],
    },
    {
      title: "The artefact service takes a type-only store without a modifier",
      file,
      source: service(
        'import type { ArtefactStore } from "./artefact.store";',
        "store: ArtefactStore",
      ),
      problems: 1,
    },
    {
      title: "The artefact service takes a clock from a default type import",
      file,
      source: service(
        'import type Clock from "./clock";',
        "private readonly clock: Clock",
      ),
      problems: [{ says: /turn Clock into a regular value import/ }],
    },
    {
      title:
        "The artefact service takes a codec from a namespace imported as a type",
      file,
      source: service(
        'import type * as Codecs from "./codecs";',
        "private readonly codec: Codecs.DiffCodec",
      ),
      problems: [
        { says: /Codecs\.DiffCodec.*turn Codecs into a regular value import/s },
      ],
    },
    {
      title: "The comment controller depends on two type-only collaborators",
      file: "comment.controller.ts",
      source: [
        'import type { CommentStore } from "./comment.store";',
        'import type { Notifier } from "./notifier";',
        '@Controller("comments")',
        "export class CommentController {",
        "  constructor(private readonly store: CommentStore, notifier: Notifier<Comment>) {}",
        "}",
      ].join("\n"),
      problems: 2,
    },
    {
      title: "The artefact service takes CoreSessionService from a type import",
      file,
      source: service(
        'import type { CoreSessionService } from "./session";',
        "private readonly sessions: CoreSessionService",
      ),
      problems: [{ says: /CoreSessionService/ }],
    },
  ],
});
