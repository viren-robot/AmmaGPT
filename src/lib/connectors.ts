/*
 * The connector library: MCP servers that learners can connect to Amma, each with their own sign-in.
 * Only connectors listed here appear in the app. Add one entry per approved MCP link.
 * (Shared by the server and the browser, so never put secrets here.)
 */
export type Connector = {
  /** Short, stable id: lowercase letters, digits and "-" (used in tool names and storage keys). */
  id: string;
  name: string;
  icon: string;
  /** One line shown to learners: what Amma can do once it's connected. */
  description: string;
  /** The MCP server's HTTP endpoint. */
  url: string;
  /**
   * Origins of the sign-in (OAuth) servers this connector may send learners to. Defaults to the MCP server's own
   * origin. Anything else the server suggests is refused, so a connector can't redirect sign-in somewhere unexpected.
   */
  authOrigins?: string[];
};

export const CONNECTORS: Connector[] = [
  // Example:
  // { id: "notion", name: "Notion", icon: "📓", description: "Read and add to your study notes in Notion.",
  //   url: "https://mcp.notion.com/mcp" },
];

export const connectorById = (id: string) => CONNECTORS.find((c) => c.id === id);

/** Tool names from a connector are prefixed with its id, e.g. "notion__search". */
export const TOOL_SEP = "__";
export const connectorOfTool = (toolName: string) => connectorById(toolName.split(TOOL_SEP)[0]);
