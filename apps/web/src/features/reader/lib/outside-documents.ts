import type { Document, DocumentList, DocumentOffer } from "@repo/sdk";

import { documentKindOf, fileName } from "~/features/reader/lib/file-path";

export type AddedPath = { path: string; at: string };

export type RemovedPath = { path: string; offer: DocumentOffer | null };

function addedDocumentOf(
  { path, at }: AddedPath,
  offer: DocumentOffer | null,
): Document {
  return {
    name: path,
    path,
    kind: documentKindOf(path) ?? "markdown",
    title: fileName(path),
    excerpt: "",
    modifiedAt: offer?.modifiedAt ?? at,
    addedAt: at,
    initialPrompt: false,
  };
}

export function isAdded(document: Document): boolean {
  return document.addedAt !== null;
}

function newestFirst(one: DocumentOffer, other: DocumentOffer): number {
  return Date.parse(other.modifiedAt) - Date.parse(one.modifiedAt);
}

export function withAdded(list: DocumentList, added: AddedPath): DocumentList {
  if (list.documents.some((document) => document.path === added.path)) {
    return list;
  }
  const offer = list.offers.find((one) => one.path === added.path) ?? null;
  const prompts = list.documents.filter((document) => document.initialPrompt);
  const others = list.documents.filter((document) => !document.initialPrompt);
  return {
    documents: [...prompts, addedDocumentOf(added, offer), ...others],
    offers: list.offers.filter((one) => one.path !== added.path),
  };
}

export function withoutOffer(list: DocumentList, path: string): DocumentList {
  if (!list.offers.some((offer) => offer.path === path)) return list;
  return {
    documents: list.documents,
    offers: list.offers.filter((offer) => offer.path !== path),
  };
}

export function withOffer(
  list: DocumentList,
  offer: DocumentOffer,
): DocumentList {
  if (list.offers.some((one) => one.path === offer.path)) return list;
  return {
    documents: list.documents,
    offers: [...list.offers, offer].toSorted(newestFirst),
  };
}

export function withoutAdded(
  list: DocumentList,
  { path, offer }: RemovedPath,
): DocumentList {
  const offers = list.offers.filter((one) => one.path !== path);
  return {
    documents: list.documents.filter(
      (document) => !isAdded(document) || document.path !== path,
    ),
    offers: offer === null ? offers : [...offers, offer].toSorted(newestFirst),
  };
}
