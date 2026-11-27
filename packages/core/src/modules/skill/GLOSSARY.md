# Skill

A skill is a named set of instructions of Claude Code that a prompt calls with `/` and its name. `ListSkillsQuery` lists the skills offered for a repo: `SkillService` reads the project skills under the repo's root and the personal skills under the user's Claude Code folder through `SkillDiskPort`, which only reads files, and `SkillCatalogDomainService` holds the rules: which name a skill takes, which ones are left out, and which one wins when two share a name (ADR-0047).

## Language

**Skill**:
A named set of instructions of Claude Code that a prompt calls by typing `/` and its name.
_Avoid_: command, slash command, prompt template

**Project skill**:
A skill that belongs to one repo and is shared with everyone who works on it.
_Avoid_: repo skill, local skill

**Personal skill**:
A skill that belongs to the user, offered in every repo.
_Avoid_: user skill, global skill
