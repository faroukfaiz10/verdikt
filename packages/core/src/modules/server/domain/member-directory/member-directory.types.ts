export interface NamedMember {
  readonly id: string;
  readonly name: string;
}

export interface DirectoryEntry extends NamedMember {
  readonly listed: boolean;
}
