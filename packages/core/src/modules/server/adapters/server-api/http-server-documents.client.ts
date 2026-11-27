import type {
  HttpOutcome,
  HttpSessionKey,
  ServerHttpClient,
} from "@repo/core/modules/server/adapters/server-api/server-http.client";
import type {
  DocumentContent,
  TaskDocuments,
} from "@repo/server-contract/documents.contract";
import { z } from "zod";

export interface HttpDocumentUpload {
  hash: string;
  bytes: Uint8Array;
}

export interface HttpDocumentContent {
  kind: DocumentContent["headers"]["x-verdikt-document-type"];
  bytes: Uint8Array;
}

const doneSchema = z
  .object({})
  .loose()
  .transform(() => null);

export class HttpServerDocumentsClient {
  public constructor(private readonly http: ServerHttpClient) {}

  public put(
    key: HttpSessionKey,
    upload: HttpDocumentUpload,
  ): Promise<HttpOutcome<null>> {
    const body = new File([Buffer.from(upload.bytes)], "document.txt", {
      type: "text/plain;charset=utf-8",
    });
    return this.http.call({
      key,
      send: (client, options) =>
        client.documents.upload(
          { query: { hash: upload.hash }, body },
          options,
        ),
      schemaOf: () => doneSchema,
    });
  }

  public list(
    key: HttpSessionKey,
    taskId: string,
  ): Promise<HttpOutcome<TaskDocuments>> {
    return this.http.call({
      key,
      send: (client, options) => client.documents.list({ taskId }, options),
      schemaOf: (loaded) => loaded.documents.taskDocumentsSchema,
    });
  }

  public async read(
    key: HttpSessionKey,
    id: string,
  ): Promise<HttpOutcome<HttpDocumentContent>> {
    const outcome = await this.http.call({
      key,
      send: (client, options) => client.documents.read({ id }, options),
      schemaOf: (loaded) => loaded.documents.documentContentSchema,
    });
    if (outcome.kind !== "answered") {
      return outcome;
    }
    const { headers, body } = outcome.value;
    return {
      kind: "answered",
      value: {
        kind: headers["x-verdikt-document-type"],
        bytes: new Uint8Array(await body.arrayBuffer()),
      },
    };
  }
}
