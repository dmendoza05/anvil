/** Whether the sidebar is expanded, from the "sidebar_state" cookie the sidebar writes on each toggle. Defaults to open. */
export function sidebarOpenFromCookie(header: string | null): boolean {
  return header?.match(/(?:^|;\s*)sidebar_state=([^;]*)/)?.[1] !== "false"
}
