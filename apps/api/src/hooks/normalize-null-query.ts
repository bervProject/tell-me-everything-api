import { Hook } from "@feathersjs/feathers";

/**
 * REST query strings such as `?openedAt=null` arrive as the string "null".
 * Map that value to a real `null` for the given fields so Sequelize
 * generates `IS NULL`. Socket.io clients already send a real `null`.
 */
export default function normalizeNullQuery(...fields: string[]): Hook {
  return (context) => {
    const query = context.params?.query;
    if (!query) return context;
    for (const field of fields) {
      if (query[field] === "null") {
        query[field] = null;
      }
    }
    return context;
  };
}
