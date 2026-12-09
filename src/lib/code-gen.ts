function normalizeRepeatNodes(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(normalizeRepeatNodes);
  }
  if (node && typeof node === "object") {
    const rec = node as Record<string, unknown>;
    if (
      typeof rec.$repeat === "number" &&
      "$item" in rec &&
      Object.keys(rec).length <= 2
    ) {
      return [normalizeRepeatNodes(rec.$item)];
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec)) {
      out[k] = normalizeRepeatNodes(v);
    }
    return out;
  }
  return node;
}

function inferTsType(value: unknown, indent = 2): string {
  if (value === null) return "null";
  if (typeof value === "string") return "string";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  if (Array.isArray(value)) {
    if (value.length === 0) return "unknown[]";
    const inner = inferTsType(value[0], indent);
    return inner.includes("\n") ? `Array<${inner}>` : `${inner}[]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "Record<string, unknown>";
    const pad = " ".repeat(indent);
    const closePad = " ".repeat(indent - 2);
    const lines = entries.map(([k, v]) => {
      const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : `"${k}"`;
      return `${pad}${safeKey}: ${inferTsType(v, indent + 2)};`;
    });
    return `{\n${lines.join("\n")}\n${closePad}}`;
  }
  return "unknown";
}

function inferZodSchema(value: unknown, indent = 2): string {
  if (value === null) return "z.null()";
  if (typeof value === "string") {
    if (value.includes("{{uuid}}")) return "z.string().uuid()";
    if (value.includes("email")) return "z.string().email()";
    if (value.includes("{{isoDate}}")) return "z.string().datetime()";
    return "z.string()";
  }
  if (typeof value === "number") return "z.number()";
  if (typeof value === "boolean") return "z.boolean()";
  if (Array.isArray(value)) {
    if (value.length === 0) return "z.array(z.unknown())";
    return `z.array(${inferZodSchema(value[0], indent)})`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "z.record(z.string(), z.unknown())";
    const pad = " ".repeat(indent);
    const closePad = " ".repeat(indent - 2);
    const lines = entries.map(([k, v]) => {
      const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : `"${k}"`;
      return `${pad}${safeKey}: ${inferZodSchema(v, indent + 2)},`;
    });
    return `z.object({\n${lines.join("\n")}\n${closePad}})`;
  }
  return "z.unknown()";
}

function pathToTypeName(path: string): string {
  const seg = path
    .split("/")
    .filter((s) => s && !s.startsWith(":"))
    .pop();
  if (!seg) return "MockResponse";
  const pascal = seg
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return `${pascal}Response`;
}

export function generateTsAndZod(
  path: string,
  responseBody: string
): { ts: string; zod: string } {
  try {
    const parsed = normalizeRepeatNodes(JSON.parse(responseBody));
    const typeName = pathToTypeName(path);
    const schemaName =
      typeName.charAt(0).toLowerCase() + typeName.slice(1) + "Schema";

    const tsBody = inferTsType(parsed, 2);
    const ts = tsBody.startsWith("{")
      ? `export interface ${typeName} ${tsBody}`
      : `export type ${typeName} = ${tsBody};`;

    const zod = `import { z } from "zod";\n\nexport const ${schemaName} = ${inferZodSchema(
      parsed,
      2
    )};\n\nexport type ${typeName} = z.infer<typeof ${schemaName}>;`;

    return { ts, zod };
  } catch {
    return {
      ts: "// JSON inválido — corrija o Body JSON para gerar a interface TypeScript.",
      zod: "// JSON inválido — corrija o Body JSON para gerar o schema Zod.",
    };
  }
}
