import type { Skill } from "@repo/sdk";

export type SkillToken = { start: number; end: number; typed: string };

export type PromptEdit = { text: string; caret: number };

export type Segment =
  | { kind: "text"; text: string }
  | { kind: "skill"; text: string; name: string }
  | { kind: "token"; text: string; name: string | null };

export const SKILL_PREFIX = "/";

const TOKEN_BEFORE_CARET = new RegExp(`(?:^|\\s)${SKILL_PREFIX}(\\S*)$`, "u");
const WORD_AFTER_CARET = /^\S*/u;
const WORD = /\S+/gu;

export function tokenAt(text: string, caret: number): SkillToken | null {
  const before = TOKEN_BEFORE_CARET.exec(text.slice(0, caret));
  if (before === null) {
    return null;
  }
  const typed = before[1] ?? "";
  const after = WORD_AFTER_CARET.exec(text.slice(caret))?.[0] ?? "";
  return {
    start: caret - typed.length - SKILL_PREFIX.length,
    end: caret + after.length,
    typed,
  };
}

export function matching(skills: readonly Skill[], typed: string): Skill[] {
  const wanted = typed.toLowerCase();
  const at = (skill: Skill): number => skill.name.toLowerCase().indexOf(wanted);
  return [
    ...skills.filter((skill) => at(skill) === 0),
    ...skills.filter((skill) => at(skill) > 0),
  ];
}

function skillOf(word: string, names: ReadonlySet<string>): string | null {
  const name = word.slice(SKILL_PREFIX.length);
  return word.startsWith(SKILL_PREFIX) && names.has(name) ? name : null;
}

export function segmentsOf(
  text: string,
  { names, token }: { names: ReadonlySet<string>; token: SkillToken | null },
): Segment[] {
  const segments: Segment[] = [];
  let at = 0;
  for (const word of text.matchAll(WORD)) {
    const name = skillOf(word[0], names);
    let segment: Segment | null = null;
    if (token?.start === word.index) {
      segment = { kind: "token", text: word[0], name };
    } else if (name !== null) {
      segment = { kind: "skill", text: word[0], name };
    }
    if (segment === null) {
      continue;
    }
    if (word.index > at) {
      segments.push({ kind: "text", text: text.slice(at, word.index) });
    }
    segments.push(segment);
    at = word.index + word[0].length;
  }
  if (text.length > at) {
    segments.push({ kind: "text", text: text.slice(at) });
  }
  return segments;
}

export function withSkill(
  text: string,
  { token, name }: { token: SkillToken; name: string },
): PromptEdit {
  const inserted = `${SKILL_PREFIX}${name} `;
  const rest = text.slice(token.end);
  return {
    text: `${text.slice(0, token.start)}${inserted}${rest.startsWith(" ") ? rest.slice(1) : rest}`,
    caret: token.start + inserted.length,
  };
}
