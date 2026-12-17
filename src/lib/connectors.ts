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
  /**
   * For apps that don't allow self-registration: the client is registered in the app's developer portal and its
   * ID/secret live in these server environment variables (names only here, never values). `issuer` is the app's
   * OAuth issuer, so the secret is only ever sent to that sign-in server.
   */
  preRegistered?: { idEnv: string; secretEnv: string; issuer: string };
  /** Scopes to ask for (space-separated); default: whatever the server advertises. */
  scopes?: string;
  /** Extra parameters for the sign-in page, e.g. Google's access_type=offline. */
  authParams?: Record<string, string>;
};

export const CONNECTORS: Connector[] = [
  {
    id: "canva",
    name: "Canva",
    icon: "🎨",
    description: "Find your Canva designs and get help making posters, slides and project work.",
    url: "https://api.canva.com/connect/v1/mcp",
    authOrigins: ["https://www.canva.com"],
    preRegistered: { idEnv: "CANVA_CLIENT_ID", secretEnv: "CANVA_CLIENT_SECRET", issuer: "https://www.canva.com" },
  },
  {
    id: "notion",
    name: "Notion",
    icon: "📓",
    description: "Find your Notion study notes and pages, and add summaries or revision plans to them.",
    url: "https://mcp.notion.com/mcp",
  },
  {
    id: "todoist",
    name: "Todoist",
    icon: "✅",
    description: "Plan homework and revision: Amma can see your tasks and add study tasks with due dates.",
    url: "https://ai.todoist.net/mcp",
    authOrigins: ["https://todoist.com"],
  },
  {
    id: "miro",
    name: "Miro",
    icon: "🧩",
    description: "Turn topics into mind maps and diagrams on your Miro boards.",
    url: "https://mcp.miro.com/",
  },
  {
    id: "airtable",
    name: "Airtable",
    icon: "🗂️",
    description: "Read and organise tables for school projects, like survey results or reading logs.",
    url: "https://mcp.airtable.com/mcp",
    authOrigins: ["https://airtable.com"],
  },
  {
    id: "lucid",
    name: "Lucid",
    icon: "📐",
    description: "Make flowcharts, mind maps and diagrams in Lucidchart and Lucidspark.",
    url: "https://mcp.lucid.app/mcp",
  },
  {
    id: "mermaid",
    name: "Mermaid Chart",
    icon: "🧜",
    description: "Turn topics into flowcharts, timelines and diagrams in Mermaid Chart.",
    url: "https://mcp.mermaidchart.com/mcp",
    authOrigins: ["https://ummcsnegloedxcrwlucz.supabase.co"],
  },
  {
    id: "coda",
    name: "Coda",
    icon: "📄",
    description: "Find your Coda docs and add study notes, tables and checklists to them.",
    url: "https://coda.io/apis/mcp",
    authOrigins: ["https://coda.io"],
  },
  {
    id: "jotform",
    name: "Jotform",
    icon: "📝",
    description: "Build surveys and forms for school projects, and read the answers.",
    url: "https://mcp.jotform.com/",
    authOrigins: ["https://oauth2.jotform.com"],
  },
  {
    id: "mem",
    name: "Mem",
    icon: "🧠",
    description: "Search and add to your notes in Mem.",
    url: "https://mcp.mem.ai/mcp",
    authOrigins: ["https://api.mem.ai"],
  },
  {
    id: "otter",
    name: "Otter.ai",
    icon: "🎙️",
    description: "Use transcripts of recorded lessons to make summaries and quizzes.",
    url: "https://mcp.otter.ai/mcp",
    authOrigins: ["https://otter.ai"],
  },
  {
    id: "whimsical",
    name: "Whimsical",
    icon: "🌀",
    description: "Make mind maps, flowcharts and study boards in Whimsical.",
    url: "https://mcp.whimsical.com/mcp",
  },
  {
    id: "eraser",
    name: "Eraser",
    icon: "✏️",
    description: "Draw clear diagrams and flowcharts for projects in Eraser.",
    url: "https://app.eraser.io/api/mcp",
  },
  {
    id: "ticktick",
    name: "TickTick",
    icon: "☑️",
    description: "Plan homework and revision: Amma can see your tasks and add study tasks.",
    url: "https://mcp.ticktick.com/",
    authOrigins: ["https://ticktick.com"],
  },
  {
    id: "consensus",
    name: "Consensus",
    icon: "🔬",
    description: "Find real research papers and evidence for essays, projects and MUN.",
    url: "https://mcp.consensus.app/mcp",
    authOrigins: ["https://consensus.app"],
  },
  {
    id: "scite",
    name: "Scite",
    icon: "📑",
    description: "Check what research papers say and find trustworthy sources to cite.",
    url: "https://api.scite.ai/mcp",
  },
  {
    id: "heptabase",
    name: "Heptabase",
    icon: "🗺️",
    description: "Use your Heptabase cards and whiteboards to study and connect ideas.",
    url: "https://api.heptabase.com/mcp",
  },
  {
    id: "capacities",
    name: "Capacities",
    icon: "💡",
    description: "Search and add to your notes in Capacities.",
    url: "https://api.capacities.io/mcp",
  },
  // Example:
  // { id: "notion", name: "Notion", icon: "📓", description: "Read and add to your study notes in Notion.",
  //   url: "https://mcp.notion.com/mcp" },
];

export const connectorById = (id: string) => CONNECTORS.find((c) => c.id === id);

/** Tool names from a connector are prefixed with its id, e.g. "notion__search". */
export const TOOL_SEP = "__";
export const connectorOfTool = (toolName: string) => connectorById(toolName.split(TOOL_SEP)[0]);
