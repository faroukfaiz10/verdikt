#!/usr/bin/env bash
input=$(cat)
if command -v jq >/dev/null 2>&1 && command=$(printf '%s' "$input" | jq -r '.tool_input.command // ""' 2>/dev/null); then
  # Quoted text, such as a commit message, may name the commands without running them.
  unquoted=$(printf '%s' "$command" | sed -e "s/\"[^\"]*\"//g" -e "s/'[^']*'//g")
else
  # Without jq, check the raw input: it may refuse a quoted mention, never miss a run.
  unquoted=$input
fi
if printf '%s' "$unquoted" | grep -Eq '(^|[;&|(`"[:space:]])(pnpx|pnpm[[:space:]]+dlx)([[:space:]"]|$)'; then
  echo "pnpx and pnpm dlx are not used in this repo: they fetch a tool at a version the repo does not pin. Run the tool with \`pnpm exec <bin>\` or through the script a package defines." >&2
  exit 2
fi
exit 0
