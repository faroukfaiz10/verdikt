#!/usr/bin/env bash
# Refuses a Bash call that runs pnpx or pnpm dlx. Only the command word of each command counts
# (after ;, &&, |, ( or a new line), so a mention in an argument, in a quoted string such as a
# commit message, or in a heredoc body passes.
input=$(cat)
refuse() {
  echo "pnpx and pnpm dlx are not used in this repo: they fetch a tool at a version the repo does not pin. Run the tool with \`pnpm exec <bin>\` or through the script a package defines." >&2
  exit 2
}
if ! command -v jq >/dev/null 2>&1 || ! command=$(printf '%s' "$input" | jq -r '.tool_input.command // ""' 2>/dev/null); then
  # Without jq, check the raw input: it may refuse a mere mention, never miss a run.
  if printf '%s' "$input" | grep -Eq '(^|[^[:alnum:]_-])(pnpx|pnpm[[:space:]]+dlx)([^[:alnum:]_-]|$)'; then refuse; fi
  exit 0
fi
if printf '%s\n' "$command" | awk -v sq="'" '
  heredoc != "" {
    line = $0
    if (strip) sub(/^\t+/, "", line)
    if (line == heredoc) heredoc = ""
    next
  }
  {
    text = text $0 "\n"
    if (match($0, /<<-?[[:space:]]*["'"'"']?[A-Za-z_][A-Za-z0-9_]*/)) {
      tag = substr($0, RSTART, RLENGTH)
      strip = (tag ~ /^<<-/)
      sub(/^<<-?[[:space:]]*["'"'"']?/, "", tag)
      heredoc = tag
    }
  }
  END {
    out = ""; quote = ""
    for (i = 1; i <= length(text); i++) {
      c = substr(text, i, 1)
      if (quote != "") { if (c == quote) quote = ""; continue }
      if (c == "\"" || c == sq) { quote = c; out = out "Q"; continue }
      if (index(";&|(){}`", c) > 0) c = "\n"
      out = out c
    }
    count = split(out, commands, "\n")
    for (n = 1; n <= count; n++) {
      words = split(commands[n], word, /[[:space:]]+/)
      first = 1
      while (first <= words && (word[first] == "" || word[first] == "$" || word[first] ~ /^[A-Za-z_][A-Za-z0-9_]*=/ || word[first] ~ /^(exec|command|env|time|xargs)$/)) first++
      if (word[first] == "pnpx") exit 1
      if (word[first] != "pnpm") continue
      for (k = first + 1; k <= words; k++) {
        if (word[k] == "dlx") exit 1
        if (word[k] !~ /^-/) break
      }
    }
  }
'; then
  exit 0
fi
refuse
