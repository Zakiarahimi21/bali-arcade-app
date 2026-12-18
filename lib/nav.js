// Sidebar links per role. `icon` uses the same glyph style as the map sidebar.
export const NAV = {
  admin: {
    area: "Administration",
    links: [
      { href: "/admin", label: "Overview", icon: "⌂" },
      { href: "/admin/claims", label: "Shop claims", icon: "✓", badge: "pendingClaims" },
      { href: "/admin/users", label: "Users", icon: "☺" },
      { href: "/admin/stores", label: "Stores", icon: "▢" },
      { href: "/admin/reviews", label: "Reviews", icon: "★" },
      { href: "/admin/audit", label: "Audit log", icon: "☰" },
    ],
  },
  shopkeeper: {
    area: "Shop dashboard",
    links: [
      { href: "/dashboard", label: "Overview", icon: "⌂" },
      { href: "/dashboard/shop", label: "My shop", icon: "▢" },
      { href: "/dashboard/promotions", label: "Promotions", icon: "%" },
      { href: "/dashboard/reviews", label: "Reviews", icon: "★" },
    ],
  },
  visitor: { area: "My account", links: [] },
};
