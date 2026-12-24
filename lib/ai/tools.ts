import { Type, type FunctionDeclaration } from '@google/genai';
import { executeSalesMetricsQuery } from '@/app/sales/lib/analytics';
import {
  type QuerySalesMetricsArgs,
  type SalesOption,
  DEFAULT_OPTION_COLOR,
  MAX_OPTION_NAME_LENGTH,
  OPTION_TYPES,
  OPTION_TYPE_LABELS,
  isOptionType,
  isValidOptionColor,
  type OptionType,
} from '@/app/sales/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AiToolResult } from './models';
import { isValidUuid } from './context';
import {
  groupOptionNames,
  loadUserSalesOptions,
  matchOptionName,
} from '@/app/sales/lib/options';

const OPTION_COLOR_NAMES = [
  'default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red',
] as const;

const USER_OPTION_NOTE =
  'Must match one of the user\'s own saved options (listed in the system prompt). Options are user-defined; never invent one.';

// ==============================================================================
// 1. Tool Declaration Definitions for Gemini Function Calling
// ==============================================================================

export const AI_TOOLS: FunctionDeclaration[] = [
  // --- Notes App Tools ---
  {
    name: 'ai_list_notes',
    description:
      'List up to 30 notes per page, pinned first. Use offset to fetch later pages. Returns note IDs, titles, whether they are pinned, and last updated dates. Use this whenever the user asks what notes they have, asks to see their notes, or to identify which note to read or edit.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        offset: { type: Type.INTEGER, description: 'Number of notes to skip, default 0.' },
      },
    },
  },
  {
    name: 'ai_read_note',
    description:
      'Read the full content and details of a specific note. Accepts either the note ID or a search keyword matching the note title.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        note_id: {
          type: Type.STRING,
          description: 'The UUID of the note to read if known.',
        },
        search: {
          type: Type.STRING,
          description: 'Keyword or title fragment to find and read the note.',
        },
      },
    },
  },
  {
    name: 'ai_create_note',
    description:
      'Create a brand new note in the user\'s Notes app. ALWAYS use this tool when the user asks to save something as a note, create a note, write a note, or record information/summaries for later.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Descriptive title for the note.',
        },
        content: {
          type: Type.STRING,
          description: 'Full markdown content of the note.',
        },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'ai_update_note',
    description:
      'Update the title and/or content of an existing note.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        note_id: {
          type: Type.STRING,
          description: 'The UUID of the note to update.',
        },
        title: {
          type: Type.STRING,
          description: 'Optional updated title.',
        },
        content: {
          type: Type.STRING,
          description: 'Optional updated markdown content.',
        },
      },
      required: ['note_id'],
    },
  },

  // --- Sales Dashboard Tools ---
  {
    name: 'ai_query_sales_metrics',
    description:
      'Execute deterministic aggregation queries directly against the PostgreSQL sales database. ALWAYS use this tool whenever the user asks for financial totals, revenue, profit, costs, order counts, averages, breakdowns by category/marketplace/customer/status, monthly/daily trends, rankings, or chart visualizations. NEVER guess numbers or calculate them mentally.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        metrics: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING,
            enum: ['revenue', 'cost', 'profit', 'units_sold', 'order_count', 'aov'],
          },
          description:
            'Target metrics to aggregate. Targets: revenue, cost, profit, units_sold, order_count, aov. Defaults to ["revenue"] if omitted.',
        },
        dimensions: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING,
            enum: [
              'category',
              'marketplace',
              'order_status',
              'payment_status',
              'customer',
              'item',
              'date',
              'month',
            ],
          },
          description:
            'Group by dimensions: category, marketplace, order_status, payment_status, customer, item, date (YYYY-MM-DD), month (YYYY-MM). Leave empty for overall summary totals.',
        },
        filters: {
          type: Type.OBJECT,
          properties: {
            start_date: {
              type: Type.STRING,
              description: 'Filter sales on or after this date (YYYY-MM-DD format)',
            },
            end_date: {
              type: Type.STRING,
              description: 'Filter sales on or before this date (YYYY-MM-DD format)',
            },
            category: {
              type: Type.STRING,
              description: 'Category filter. Use one of the user\'s saved Category options (case-insensitive).',
            },
            categories: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Multiple categories to filter or compare',
            },
            marketplace: {
              type: Type.STRING,
              description: 'Store filter. Use one of the user\'s saved Store options (case-insensitive).',
            },
            marketplaces: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Multiple marketplaces to compare',
            },
            order_status: {
              type: Type.STRING,
              description: 'Order status filter. Use one of the user\'s saved Order Status options (case-insensitive).',
            },
            payment_status: {
              type: Type.STRING,
              description: 'Payment status filter. Use one of the user\'s saved Payment Status options (case-insensitive).',
            },
            customer: {
              type: Type.STRING,
              description: 'Customer name filter (case-insensitive substring)',
            },
          },
          description: 'Predicate filters to constrain the query dataset',
        },
        order_by: {
          type: Type.STRING,
          enum: ['metric_desc', 'metric_asc', 'dimension_asc', 'dimension_desc'],
          description: 'Sorting rule. Default: metric_desc.',
        },
        limit: {
          type: Type.NUMBER,
          description: 'Maximum rows to return (default: 10 for rankings, 50 for trends)',
        },
        chart_title: {
          type: Type.STRING,
          description: 'Concise heading for the generated metrics table',
        },
      },
    },
  },
  {
    name: 'ai_search_sales',
    description:
      'Search individual sales order records by customer name, item name, marketplace, or order status. Returns the latest matching orders.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Keyword to search across customer name, item name, or notes.',
        },
        marketplace: {
          type: Type.STRING,
          description: 'Optional filter by store (one of the user\'s saved Store options).',
        },
        order_status: { type: Type.STRING, description: 'Exact saved order status.' },
        limit: {
          type: Type.NUMBER,
          description: 'Number of orders to retrieve (default: 10, max: 25).',
        },
      },
    },
  },
  {
    name: 'ai_create_sale',
    description:
      'Record a new sales order into the Sales Dashboard database. The option fields (category, marketplace, payment_method, order_status, payment_status) are optional and left blank when the user did not specify them. A value must be one of the user\'s saved options; if it is not, nothing is recorded and the tool reports the valid choices so you can ask the user to pick one or to create the new option (ai_create_sales_option).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        item: { type: Type.STRING, description: 'Name of the item sold.' },
        date: { type: Type.STRING, description: 'Order date YYYY-MM-DD, defaults to today.' },
        quantity: { type: Type.NUMBER, description: 'Quantity sold (default 1).' },
        subtotal: { type: Type.NUMBER, description: 'Total selling price.' },
        cost: { type: Type.NUMBER, description: 'Total item cost (default 0).' },
        customer: { type: Type.STRING, description: 'Customer name.' },
        marketplace: { type: Type.STRING, description: `Store. ${USER_OPTION_NOTE} Omit if not specified.` },
        category: { type: Type.STRING, description: `Category. ${USER_OPTION_NOTE} Omit if not specified.` },
        payment_method: { type: Type.STRING, description: `Payment method. ${USER_OPTION_NOTE} Omit if not specified.` },
        order_status: { type: Type.STRING, description: `Order status. ${USER_OPTION_NOTE} Omit if not specified.` },
        payment_status: { type: Type.STRING, description: `Payment status. ${USER_OPTION_NOTE} Omit if not specified.` },
        notes: { type: Type.STRING, description: 'Optional order notes.' },
      },
      required: ['item', 'subtotal'],
    },
  },
  {
    name: 'ai_create_sales_option',
    description:
      'Create a new option for one of the Sales Dashboard option columns (Category, Store, Order Status, Payment Status, Payment Method). Only call this when the user has explicitly asked for the option to be created or has confirmed they want it. Options are the user\'s own, so never create them speculatively.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          enum: [...OPTION_TYPES],
          description: 'Which option column: category, marketplace (Store), order_status, payment_status, or payment_method.',
        },
        name: {
          type: Type.STRING,
          description: `The option text (max ${MAX_OPTION_NAME_LENGTH} characters).`,
        },
        color: {
          type: Type.STRING,
          enum: [...OPTION_COLOR_NAMES],
          description: 'Optional color for the option tag. Omit to use the default color; the user can change it later.',
        },
      },
      required: ['type', 'name'],
    },
  },
];

// ==============================================================================
// 2. Deterministic Tool Execution Engine
// ==============================================================================

function getNoteContentForAi(content: unknown): string {
  if (typeof content !== 'string') return '';

  try {
    const parsed = JSON.parse(content) as {
      root?: { type?: string; children?: unknown[] };
    };
    if (parsed?.root?.type !== 'root' || !Array.isArray(parsed.root.children)) {
      return content;
    }

    const readNode = (node: unknown): string => {
      if (!node || typeof node !== 'object') return '';
      const value = node as { text?: unknown; type?: string; children?: unknown[] };
      if (typeof value.text === 'string') return value.text;
      if (!Array.isArray(value.children)) return '';

      const separator = value.type === 'root' ? '\n\n' : '';
      return value.children.map(readNode).filter(Boolean).join(separator);
    };

    return readNode(parsed.root);
  } catch {
    return content;
  }
}

export async function executeAiTool(
  toolName: string,
  args: Record<string, unknown>,
  supabase: SupabaseClient,
  userId: string,
  today: string,
  salesOptions: SalesOption[],
): Promise<AiToolResult> {
  try {
    switch (toolName) {
      // --- Notes Handlers ---
      case 'ai_list_notes': {
        const offset = typeof args.offset === 'number' && Number.isSafeInteger(args.offset)
          ? Math.max(0, args.offset) : 0;
        const { data, error, count } = await supabase
          .from('notes')
          .select('id, title, is_pinned, created_at, updated_at', { count: 'exact' })
          .eq('user_id', userId)
          .order('is_pinned', { ascending: false })
          .order('updated_at', { ascending: false })
          .order('id')
          .range(offset, offset + 29);

        if (error) {
          return { toolName, output: { error: `Database error: ${error.message}` } };
        }

        const notes = data ?? [];
        return {
          toolName,
          output: {
            total_notes: count ?? notes.length,
            next_offset: count && offset + notes.length < count ? offset + notes.length : null,
            notes: notes.map((n) => ({
              id: n.id,
              title: n.title || 'Untitled',
              is_pinned: n.is_pinned,
              updated_at: n.updated_at,
            })),
          },
          card: {
            type: 'notes_list',
            title: `Your Notes (${count ?? notes.length})`,
            data: notes,
          },
        };
      }

      case 'ai_read_note': {
        const noteId = typeof args.note_id === 'string' ? args.note_id.trim() : '';
        const search = typeof args.search === 'string' ? args.search.trim().slice(0, 100) : '';

        let query = supabase.from('notes').select('id, title, content, updated_at').eq('user_id', userId);

        if (noteId) {
          if (!isValidUuid(noteId)) {
            return { toolName, output: { error: 'Invalid note ID format.' } };
          }
          query = query.eq('id', noteId);
        } else if (search) {
          const literal = search.replace(/[\\%_]/g, '\\$&');
          query = query.ilike('title', `%${literal}%`);
        } else {
          return { toolName, output: { error: 'Please provide either note_id or search query.' } };
        }

        const { data: matches, error } = await query.order('updated_at', { ascending: false }).limit(6);
        if (matches && matches.length > 1) {
          return {
            toolName,
            output: {
              error: 'Multiple notes match. Ask which one the user means before editing.',
              matches: matches.map(({ id, title, updated_at }) => ({ id, title, updated_at })),
            },
          };
        }
        const data = matches?.[0];

        if (error) {
          return { toolName, output: { error: error.message } };
        }
        if (!data) {
          return { toolName, output: { message: 'No matching note found.' } };
        }

        return {
          toolName,
          output: {
            id: data.id,
            title: data.title,
            content: getNoteContentForAi(data.content),
            updated_at: data.updated_at,
          },
        };
      }

      case 'ai_create_note': {
        if (typeof args.content !== 'string' || args.content.length > 50000) {
          return { toolName, output: { error: 'Provide note content up to 50,000 characters.' } };
        }
        const title = typeof args.title === 'string' && args.title.trim()
          ? args.title.trim().slice(0, 255)
          : 'Untitled';
        const content = args.content;

        const { data, error } = await supabase
          .from('notes')
          .insert({
            user_id: userId,
            title,
            content,
          })
          .select()
          .single();

        if (error) {
          return { toolName, output: { error: `Failed to create note: ${error.message}` } };
        }

        return {
          toolName,
          output: {
            success: true,
            id: data.id,
            title: data.title,
            message: `Note "${data.title}" was created successfully in your Notes app.`,
          },
          card: {
            type: 'note_created',
            title: `Note Created: ${data.title}`,
            data,
          },
        };
      }

      case 'ai_update_note': {
        const noteId = typeof args.note_id === 'string' ? args.note_id.trim() : '';
        if (!noteId || !isValidUuid(noteId)) {
          return { toolName, output: { error: 'A valid note_id is required' } };
        }

        const updates: Record<string, unknown> = {
          updated_at: new Date().toISOString(),
        };
        if (typeof args.title === 'string' && args.title.trim()) {
          updates.title = args.title.trim().slice(0, 255);
        }
        if (typeof args.content === 'string') {
          if (args.content.length > 50000) {
            return { toolName, output: { error: 'Content exceeds 50,000 characters. No changes made.' } };
          }
          updates.content = args.content;
        }
        if (!('title' in updates) && !('content' in updates)) {
          return { toolName, output: { error: 'No title or content change supplied.' } };
        }

        const { data, error } = await supabase
          .from('notes')
          .update(updates)
          .eq('id', noteId)
          .eq('user_id', userId)
          .select()
          .single();

        if (error) {
          return { toolName, output: { error: `Failed to update note: ${error.message}` } };
        }

        return {
          toolName,
          output: {
            success: true,
            note: data,
            message: `Note "${data.title}" was updated successfully.`,
          },
        };
      }

      // --- Sales Handlers ---
      case 'ai_query_sales_metrics': {
        const metricsArgs = args as unknown as QuerySalesMetricsArgs;
        const result = await executeSalesMetricsQuery(metricsArgs, supabase, salesOptions);
        const heading = result.chartSpec?.title || 'Sales Analytics Report';

        return {
          toolName,
          output: {
            heading,
            rows_count: result.data.length,
            data: result.data,
            source: result.source,
          },
        };
      }

      case 'ai_search_sales': {
        const rawQuery = typeof args.query === 'string' ? args.query : '';
        const rawMarketplace = typeof args.marketplace === 'string' ? args.marketplace : '';
        const limitNum = typeof args.limit === 'number' ? Math.min(Math.max(1, Math.round(args.limit)), 25) : 10;

        // Sanitize search inputs to strip PostgREST filter delimiter characters [(),"%\\;] to prevent filter injection
        const sanitizedQuery = rawQuery.replace(/[(),"%\\;]/g, ' ').trim().slice(0, 100);
        const sanitizedMarketplace = rawMarketplace.replace(/[(),"%\\;]/g, ' ').trim().slice(0, 100);

        let query = supabase
          .from('sales')
          .select('id, item, quantity, subtotal, cost, sales, customer, marketplace, category, payment_method, order_status, payment_status, date')
          .eq('user_id', userId)
          .order('date', { ascending: false })
          .limit(limitNum);

        if (sanitizedQuery) {
          query = query.or(`customer.ilike.%${sanitizedQuery}%,item.ilike.%${sanitizedQuery}%,notes.ilike.%${sanitizedQuery}%`);
        }
        if (sanitizedMarketplace) {
          query = query.ilike('marketplace', `%${sanitizedMarketplace}%`);
        }

        if (typeof args.order_status === 'string' && args.order_status.trim()) {
          query = query.eq('order_status', args.order_status.trim());
        }

        const { data, error } = await query;
        if (error) {
          return { toolName, output: { error: `Failed to search orders: ${error.message}` } };
        }

        const orders = data ?? [];
        return {
          toolName,
          output: {
            count: orders.length,
            orders,
          },
        };
      }

      case 'ai_create_sale': {
        const item = typeof args.item === 'string' ? args.item.trim() : '';
        const { quantity = 1, subtotal, cost = 0, date = today } = args;
        if (!item || item.length > 200 ||
            typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000000 ||
            typeof subtotal !== 'number' || !Number.isFinite(subtotal) || subtotal < 0 || subtotal > 10000000 ||
            typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0 || cost > 10000000) {
          return { toolName, output: { error: 'Invalid item, quantity, subtotal or cost. No sale recorded.' } };
        }
        if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
          return { toolName, output: { error: 'Invalid order date. Use YYYY-MM-DD. No sale recorded.' } };
        }
        const customer = String(args.customer || '').trim().slice(0, 200);
        const notes = String(args.notes || '').trim().slice(0, 2000);

        // Option columns are user-defined: unspecified stays blank, and anything specified must
        // match one of the user's saved options (spelling is normalized to the saved option).
        const userOptions = await loadUserSalesOptions(supabase, userId);
        const grouped = groupOptionNames(userOptions);
        const resolved: Record<OptionType, string> = {
          category: '',
          marketplace: '',
          order_status: '',
          payment_status: '',
          payment_method: '',
        };
        const unknownValues: Array<{ field: OptionType; label: string; value: string; valid_options: string[] }> = [];

        for (const type of OPTION_TYPES) {
          const rawValue = typeof args[type] === 'string' ? (args[type] as string).trim().slice(0, MAX_OPTION_NAME_LENGTH) : '';
          if (!rawValue) continue;
          const matched = matchOptionName(userOptions, type, rawValue);
          if (matched) {
            resolved[type] = matched;
          } else {
            unknownValues.push({
              field: type,
              label: OPTION_TYPE_LABELS[type],
              value: rawValue,
              valid_options: grouped[type],
            });
          }
        }

        if (unknownValues.length > 0) {
          return {
            toolName,
            output: {
              success: false,
              recorded: false,
              error: 'Some values are not saved options, so no sale was recorded.',
              unknown_values: unknownValues,
              next_step:
                'Ask the user whether to use one of the valid options or create the new option (ai_create_sales_option), then retry. If valid_options is empty, the user has not created any options for that field yet.',
            },
          };
        }

        const { category, marketplace, payment_method, order_status, payment_status } = resolved;

        const { data, error } = await supabase
          .from('sales')
          .insert({
            user_id: userId,
            item,
            quantity,
            subtotal,
            cost,
            customer,
            marketplace,
            category,
            payment_method,
            order_status,
            payment_status,
            notes,
            date,
          })
          .select()
          .single();

        if (error) {
          return { toolName, output: { error: `Failed to record sale: ${error.message}` } };
        }

        return {
          toolName,
          output: {
            success: true,
            id: data.id,
            message: `Recorded sale for "${item}" (RM ${subtotal.toFixed(2)})${marketplace ? ` on ${marketplace}` : ''}.`,
          },
          card: {
            type: 'sale_created',
            title: `Sale Recorded: ${item}`,
            data,
          },
        };
      }

      case 'ai_create_sales_option': {
        const type = args.type;
        if (!isOptionType(type)) {
          return { toolName, output: { error: `Invalid type. Use one of: ${OPTION_TYPES.join(', ')}.` } };
        }
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        if (!name || name.length > MAX_OPTION_NAME_LENGTH) {
          return { toolName, output: { error: `Name must be 1-${MAX_OPTION_NAME_LENGTH} characters.` } };
        }
        const colorClass = typeof args.color === 'string' ? `tag-${args.color.trim().toLowerCase()}` : DEFAULT_OPTION_COLOR;
        const color = isValidOptionColor(colorClass) ? colorClass : DEFAULT_OPTION_COLOR;

        const existing = await loadUserSalesOptions(supabase, userId);
        const already = matchOptionName(existing, type, name);
        if (already) {
          return {
            toolName,
            output: {
              success: true,
              already_exists: true,
              message: `"${already}" already exists as a ${OPTION_TYPE_LABELS[type]} option.`,
              name: already,
            },
          };
        }

        const { error } = await supabase
          .from('sales_options')
          .insert({ user_id: userId, type, name, color });

        if (error) {
          // 23505 = unique_violation (created concurrently, e.g. from another device)
          if (error.code === '23505') {
            return {
              toolName,
              output: { success: true, already_exists: true, message: `"${name}" already exists.`, name },
            };
          }
          return { toolName, output: { error: `Failed to create option: ${error.message}` } };
        }

        return {
          toolName,
          output: {
            success: true,
            message: `Created ${OPTION_TYPE_LABELS[type]} option "${name}". The user can change its color in the Sales Dashboard.`,
            name,
          },
        };
      }

      default:
        return { toolName, output: { error: `Unrecognized AI tool: ${toolName}` } };
    }
  } catch (err) {
    console.error(`[AI Tools] Error executing ${toolName}:`, err);
    return { toolName, output: { error: err instanceof Error && err.message ? err.message : 'Tool execution encountered an unexpected error.' } };
  }
}
