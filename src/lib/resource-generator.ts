import { normalizePath } from "./path-matcher";

export interface GeneratedEndpointDraft {
  method: string;
  path: string;
  statusCode: number;
  responseBody: string;
}

function inferFakerForField(field: string): unknown {
  const f = field.toLowerCase();
  if (f === "id" || f.endsWith("id")) return "{{uuid}}";
  if (f.includes("email")) return "{{faker.internet.email}}";
  if (f.includes("avatar") || f.includes("image") || f.includes("photo"))
    return "{{faker.image.avatar}}";
  if (f.includes("phone") || f.includes("tel")) return "{{faker.phone.number}}";
  if (f.includes("company") || f.includes("org")) return "{{faker.company.name}}";
  if (f.includes("city") || f.includes("cidade")) return "{{faker.location.city}}";
  if (f.includes("price") || f.includes("preco") || f.includes("amount") || f.includes("valor"))
    return "{{faker.commerce.price}}";
  if (f.includes("title") || f.includes("titulo") || f.includes("product"))
    return "{{faker.commerce.productName}}";
  if (f.includes("desc") || f.includes("bio") || f.includes("summary"))
    return "{{faker.lorem.sentence}}";
  if (f.includes("date") || f.includes("created") || f.includes("updated"))
    return "{{isoDate}}";
  if (f.includes("active") || f.includes("done") || f.includes("enabled") || f.includes("paid"))
    return true;
  if (f.includes("role") || f.includes("status")) return "active";
  if (f.includes("name") || f.includes("nome") || f.includes("user"))
    return "{{faker.person.fullName}}";
  return "{{faker.lorem.word}}";
}

export function generateFromDsl(dsl: string): GeneratedEndpointDraft[] {
  const cleaned = dsl.trim();
  if (!cleaned) return [];

  const [rawResource, rawFields] = cleaned.split(":");
  const resource = rawResource
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");

  if (!resource) return [];

  const fields = (rawFields || "name, email, status")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const itemTemplate: Record<string, unknown> = { id: "{{uuid}}" };
  for (const field of fields) {
    if (field.toLowerCase() !== "id") {
      itemTemplate[field] = inferFakerForField(field);
    }
  }
  itemTemplate.createdAt = "{{isoDate}}";

  const singleTemplate = { ...itemTemplate, id: "{{param.id}}" };
  const basePath = normalizePath(`/${resource}`);

  return [
    {
      method: "GET",
      path: basePath,
      statusCode: 200,
      responseBody: JSON.stringify(
        {
          data: {
            $repeat: 5,
            $item: itemTemplate,
          },
          total: 5,
        },
        null,
        2
      ),
    },
    {
      method: "GET",
      path: `${basePath}/:id`,
      statusCode: 200,
      responseBody: JSON.stringify(singleTemplate, null, 2),
    },
    {
      method: "POST",
      path: basePath,
      statusCode: 201,
      responseBody: JSON.stringify(
        { ...itemTemplate, status: "created" },
        null,
        2
      ),
    },
    {
      method: "PATCH",
      path: `${basePath}/:id`,
      statusCode: 200,
      responseBody: JSON.stringify(
        { ...singleTemplate, updatedAt: "{{isoDate}}" },
        null,
        2
      ),
    },
    {
      method: "DELETE",
      path: `${basePath}/:id`,
      statusCode: 200,
      responseBody: JSON.stringify(
        { deleted: true, id: "{{param.id}}" },
        null,
        2
      ),
    },
  ];
}

export const RESOURCE_PRESETS: Record<
  string,
  { label: string; description: string; endpoints: () => GeneratedEndpointDraft[] }
> = {
  auth: {
    label: "Auth (Login / Me / Refresh)",
    description: "Fluxo completo de autenticação JWT",
    endpoints: () => [
      {
        method: "POST",
        path: "/auth/login",
        statusCode: 200,
        responseBody: JSON.stringify(
          {
            accessToken: "mock_jwt_{{uuid}}",
            refreshToken: "mock_refresh_{{uuid}}",
            expiresIn: 3600,
            user: {
              id: "{{uuid}}",
              name: "{{faker.person.fullName}}",
              email: "{{faker.internet.email}}",
              role: "admin",
            },
          },
          null,
          2
        ),
      },
      {
        method: "GET",
        path: "/auth/me",
        statusCode: 200,
        responseBody: JSON.stringify(
          {
            id: "{{uuid}}",
            name: "{{faker.person.fullName}}",
            email: "{{faker.internet.email}}",
            avatar: "{{faker.image.avatar}}",
            role: "admin",
          },
          null,
          2
        ),
      },
      {
        method: "POST",
        path: "/auth/refresh",
        statusCode: 200,
        responseBody: JSON.stringify(
          {
            accessToken: "mock_jwt_{{uuid}}",
            expiresIn: 3600,
          },
          null,
          2
        ),
      },
    ],
  },
  users: {
    label: "Users CRUD",
    description: "5 rotas REST com nome, e-mail, cargo e avatar",
    endpoints: () => generateFromDsl("users: name, email, role, avatar, active"),
  },
  tasks: {
    label: "Tasks / Kanban",
    description: "5 rotas REST para tarefas e status",
    endpoints: () => generateFromDsl("tasks: title, description, status, done"),
  },
  orders: {
    label: "E-commerce Orders",
    description: "5 rotas REST para pedidos com valor e cliente",
    endpoints: () => generateFromDsl("orders: customerName, email, amount, status, paid"),
  },
  graphql: {
    label: "GraphQL (GetUsers / CreateOrder)",
    description: "Operações GraphQL em POST /graphql",
    endpoints: () => [
      {
        method: "POST",
        path: "/graphql/GetUsers",
        statusCode: 200,
        responseBody: JSON.stringify(
          {
            users: {
              $repeat: 4,
              $item: {
                id: "{{uuid}}",
                name: "{{faker.person.fullName}}",
                email: "{{faker.internet.email}}",
              },
            },
          },
          null,
          2
        ),
      },
      {
        method: "POST",
        path: "/graphql/CreateOrder",
        statusCode: 200,
        responseBody: JSON.stringify(
          {
            createOrder: {
              id: "{{uuid}}",
              status: "CONFIRMED",
              total: "{{faker.commerce.price}}",
              createdAt: "{{isoDate}}",
            },
          },
          null,
          2
        ),
      },
    ],
  },
};
