const personalPages = [
  "overview",
  "transactions",
  "budgets",
  "goals",
  "reports",
  "categories",
  "settings",
];
const adminPages = ["overview", "users", "content", "activity", "settings"];

export const homeFor = (role) =>
  role === "admin" ? "#/admin/overview" : "#/app/overview";

// Only the verified API account role determines which workspace is accessible.
export function workspaceRoute(role, hash = location.hash) {
  const [area, page, ...rest] = hash.replace(/^#\/?/, "").split("/");
  if (
    role === "admin" &&
    (area === "admin" || (area === "app" && page === "admin"))
  ) {
    const target =
      area === "admin" && adminPages.includes(page) && !rest.length
        ? page
        : "overview";
    return { mode: "admin", page: target, hash: "#/admin/" + target };
  }
  if (area === "app" && personalPages.includes(page) && !rest.length)
    return { mode: "personal", page, hash: "#/app/" + page };
  return {
    mode: role === "admin" ? "admin" : "personal",
    page: "overview",
    hash: homeFor(role),
  };
}
export const publicRoute = () => {
  const route = location.hash.slice(2);
  return route === "login" ||
    route === "register" ||
    /^(app|admin)(\/|$)/.test(route)
    ? "auth"
    : ["home", "features", "about"].includes(route)
      ? route
      : "home";
};
export const dashboardRoute = (role) => {
  const route = workspaceRoute(role);
  return route.mode === "personal" ? route.page : "overview";
};
