# Server documents

The content of the documents the members of the organization share, as its server keeps it: each content once, named by its fingerprint, in a **Blob store** (ADR-0101). `UploadDocumentCommand` takes the bytes of a document, checks their fingerprint and that they are text, and puts them in the store once; `ListTaskDocumentsQuery` lists the live documents of a task a member may see, and `ReadDocumentQuery` gives one of them back as plain text, its kind in a header (ADR-0100). The rows of the documents are written by the server sync through `document.save`, which `DocumentsService.hasBlob` lets through only when the content is stored. `StartupService` checks through `DocumentsService.ensureBlobStore` that the store can be written before the server becomes ready.

## Language

**Blob**:
The bytes of one document content, kept once per organization and fingerprint, whatever the documents that share it.
_Avoid_: file, attachment, object

**Blob store**:
Where the server keeps blobs.
_Avoid_: storage, bucket, file store

**Blob key**:
The name under which the blob store keeps a blob, so that no organization reads another's.
_Avoid_: path, blob id
