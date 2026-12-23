export const publicRoute = () => {
  const route = location.hash.slice(2);
  return route === "login" || route === "register" || route.startsWith("app/")
    ? "auth"
    : ["home", "features", "about"].includes(route)
      ? route
      : "home";
};
export const dashboardRoute = (role) => {
  const route = location.hash.slice(2).split("/")[1];
  return [
    "overview",
    "transactions",
    "budgets",
    "goals",
    "reports",
    "categories",
    "settings",
    ...(role === "admin" ? ["admin"] : []),
  ].includes(route)
    ? route
    : "overview";
};
