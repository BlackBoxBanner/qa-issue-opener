export type MessageParams = Record<string, string | number>;

export type MessageTree = { [key: string]: string | MessageTree };

function getByPath(tree: MessageTree, path: string): string | undefined {
  const parts = path.split(".");
  let cur: string | MessageTree | undefined = tree;
  for (const part of parts) {
    if (cur == null || typeof cur === "string") return undefined;
    cur = cur[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

export function translate(
  messages: MessageTree,
  key: string,
  params?: MessageParams,
): string {
  const template = getByPath(messages, key) ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params[name];
    return value == null ? `{${name}}` : String(value);
  });
}

export type TranslateFn = (key: string, params?: MessageParams) => string;
