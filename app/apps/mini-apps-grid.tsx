"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutGrid,
  ListTodo,
  MapPin,
  Mic,
  Paperclip,
  Pin,
  Plus,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useAuthModal } from "@/components/auth/AuthModalContext";

function AppLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { requireAuth } = useAuthModal();

  return (
    <Link
      href={href}
      className={className}
      onClick={(event) => {
        requireAuth(event, href);
      }}
    >
      {children}
    </Link>
  );
}

interface MiniAppItem {
  id: string;
  name: string;
  emoji?: string;
  icon?: (className?: string) => React.ReactNode;
  version: string;
  description: string;
  tags: string[];
  href: string;
}

const MINI_APPS: MiniAppItem[] = [
  {
    id: "sales",
    name: "Sales Dashboard",
    icon: (className) => (
      <BarChart3
        className={cn(
          "w-6 h-6 !text-sky-600 dark:!text-sky-400 !stroke-sky-600 dark:!stroke-sky-400 shrink-0",
          className
        )}
      />
    ),
    version: "v1.0.0",
    description: "Manage sales, track revenue, and organize orders across channels.",
    tags: ["Analytics", "Multi-view", "PDF Export"],
    href: "/sales",
  },
  {
    id: "notes",
    name: "Notes",
    icon: (className) => (
      <FileText
        className={cn(
          "w-6 h-6 !text-amber-600 dark:!text-amber-400 !stroke-amber-600 dark:!stroke-amber-400 shrink-0",
          className
        )}
      />
    ),
    version: "v1.0.0",
    description: "Note-taking app with markdown editing and clean organization.",
    tags: ["Notes", "Markdown", "Organization"],
    href: "/notes",
  },
  {
    id: "skye",
    name: "Skye",
    icon: (className) => (
      <Sparkles
        className={cn(
          "w-6 h-6 !text-purple-600 dark:!text-purple-400 !stroke-purple-600 dark:!stroke-purple-400 shrink-0",
          className
        )}
      />
    ),
    version: "v1.0.0",
    description: "AI assistant to chat, analyze, and assist across your mini apps.",
    tags: ["Assistant", "Workspace", "Reasoning"],
    href: "/skye",
  },
];

export function AllMiniAppsGrid() {
  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 flex flex-col justify-start">
      {/* Apps Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {MINI_APPS.map((app) => (
          <Link
            key={app.id}
            href={app.href}
            className="group block focus:outline-hidden h-full"
          >
            <Card className="h-full flex flex-col justify-between rounded-2xl border border-border/80 bg-card/60 hover:bg-card hover:border-foreground/20 hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer overflow-hidden p-6 sm:p-7">
              <div>
                {/* Top Bar inside Card: Icon & Version */}
                <div className="flex items-center justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-muted/70 dark:bg-neutral-800/80 border border-border/60 flex items-center justify-center text-2xl shadow-2xs group-hover:scale-105 transition-transform duration-200 select-none">
                    {app.icon ? app.icon("w-6 h-6") : app.emoji}
                  </div>
                  <Badge variant="outline" className="font-mono text-xs text-muted-foreground font-normal">
                    {app.version}
                  </Badge>
                </div>

                {/* App Title */}
                <div className="mt-5 space-y-1">
                  <h2 className="text-xl font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                    <span>{app.name}</span>
                    <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all text-muted-foreground" />
                  </h2>
                </div>

                {/* Description */}
                <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                  {app.description}
                </p>

                {/* Feature Tags */}
                <div className="flex flex-wrap gap-1.5 mt-5">
                  {app.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted/80 text-muted-foreground border border-border/40"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}

function ProductGallery({
  label,
  slides,
}: {
  label: string;
  slides: { title: string; description: string; content: ReactNode }[];
}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const slide = slides[activeSlide];

  const showSlide = (index: number) => {
    setActiveSlide((index + slides.length) % slides.length);
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="h-80 shrink-0">
        {slide.content}
      </div>
      <div className="flex items-end justify-between gap-4">
        <div aria-live="polite" className="min-h-[3.75rem] max-w-[70%]">
          <p className="text-sm font-semibold">{slide.title}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{slide.description}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1" aria-label={`${label} gallery controls`}>
          <Button
            variant="outline"
            size="icon"
            type="button"
            aria-label={`Previous ${label} display`}
            onClick={() => showSlide(activeSlide - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            type="button"
            aria-label={`Next ${label} display`}
            onClick={() => showSlide(activeSlide + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="flex gap-1.5" role="tablist" aria-label={`${label} displays`}>
        {slides.map((item, index) => (
          <button
            key={item.title}
            type="button"
            role="tab"
            aria-selected={activeSlide === index}
            aria-label={`Show ${item.title}`}
            onClick={() => showSlide(index)}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              activeSlide === index ? "bg-foreground" : "bg-foreground/15 hover:bg-foreground/30"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function ProductPreview({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div
      className={`mx-auto h-full w-full max-w-md overflow-hidden rounded-2xl shadow-xl ${
        dark ? "border border-white/10 bg-black/25 text-white" : "border border-border bg-background"
      }`}
    >
      {children}
    </div>
  );
}

function SalesPreviewHeader({
  activeView,
  dark = false,
}: {
  activeView: "Table" | "Board" | "Chart" | "Timeline" | "Map";
  dark?: boolean;
}) {
  const views = ["Table", "Board", "Chart", "Timeline", "Map"];

  return (
    <div
      className={`grid h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-4 text-xs ${
        dark ? "border-white/10 bg-[#111111] text-white" : "border-border bg-background text-foreground"
      }`}
    >
      <div className={`flex min-w-0 items-center gap-3 overflow-hidden whitespace-nowrap ${dark ? "text-white/60" : "text-muted-foreground"}`}>
        {views.map((view) => (
          <span key={view} className={view === activeView ? (dark ? "font-semibold text-white" : "font-semibold text-foreground") : undefined}>
            {view}
          </span>
        ))}
      </div>
      <span className="shrink-0 rounded-md bg-blue-600 px-2.5 py-1.5 font-medium text-white">+ New order</span>
    </div>
  );
}

function SalesPreviewContent({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`h-[calc(100%-3rem)] overflow-hidden p-3 ${className}`}>
      {children}
    </div>
  );
}

function SalesTablePreview() {
  return (
    <ProductPreview>
      <SalesPreviewHeader activeView="Table" />
      <SalesPreviewContent><div className="mb-3 flex items-center justify-between"><p className="text-xs font-semibold">Orders</p><span className="text-[10px] text-muted-foreground">Sort by date</span></div><div className="grid grid-cols-[1.4fr_.8fr_.8fr_.7fr] gap-2 border-y border-border py-2 text-[10px] text-muted-foreground"><span>📦 Order</span><span>🏪 Store</span><span>👤 Customer</span><span className="text-right">💰 Sales</span></div>{[["Work desk", "Online", "Maya", "RM 320"], ["Planner set", "Retail", "Noah", "RM 188"], ["Notebook", "Online", "Ava", "RM 64"]].map(([item, store, customer, sales]) => <div key={item} className="grid grid-cols-[1.4fr_.8fr_.8fr_.7fr] gap-2 border-b border-border/70 py-3 text-xs"><span className="truncate font-medium">{item}</span><span className="truncate"><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-blue-500" />{store}</span><span className="truncate text-muted-foreground">{customer}</span><span className="text-right font-medium">{sales}</span></div>)}</SalesPreviewContent>
    </ProductPreview>
  );
}

function SalesBoardPreview() {
  return (
    <ProductPreview>
      <SalesPreviewHeader activeView="Board" />
      <SalesPreviewContent className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-muted/70 p-2.5"><div className="flex items-center justify-between text-xs font-semibold"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-500" />Online</span><span className="text-muted-foreground">2</span></div><div className="mt-3 space-y-2"><div className="rounded-lg border border-border bg-card p-2 text-xs"><p className="font-medium">Work desk</p><p className="mt-1 text-[10px] text-muted-foreground">Maya · Mar 20</p><span className="mt-2 inline-block rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] text-blue-700">Shipped</span></div><div className="rounded-lg border border-border bg-card p-2 text-xs"><p className="font-medium">Notebook</p><p className="mt-1 text-[10px] text-muted-foreground">Ava · Mar 19</p></div></div></div><div className="rounded-xl bg-muted/70 p-2.5"><div className="flex items-center justify-between text-xs font-semibold"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-violet-500" />Retail</span><span className="text-muted-foreground">1</span></div><div className="mt-3 rounded-lg border border-border bg-card p-2 text-xs"><p className="font-medium">Planner set</p><p className="mt-1 text-[10px] text-muted-foreground">Noah · Mar 20</p><span className="mt-2 inline-block rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-700">Pending</span></div></div></SalesPreviewContent>
    </ProductPreview>
  );
}

function SalesChartPreview() {
  return (
    <ProductPreview>
      <SalesPreviewHeader activeView="Chart" />
      <SalesPreviewContent><p className="text-xs font-semibold">Sales by category</p><p className="mt-1 text-[10px] text-muted-foreground">Current filtered orders</p><div className="mt-4 flex items-center gap-4"><div className="h-28 w-28 shrink-0 rounded-full bg-[conic-gradient(#3b82f6_0deg_190deg,#8b5cf6_190deg_290deg,#f59e0b_290deg_360deg)] p-5"><div className="h-full w-full rounded-full bg-background" /></div><div className="space-y-3 text-xs"><p><i className="mr-2 inline-block h-2 w-2 rounded-full bg-blue-500" />Stationery <b className="ml-2">53%</b></p><p><i className="mr-2 inline-block h-2 w-2 rounded-full bg-violet-500" />Digital <b className="ml-2">28%</b></p><p><i className="mr-2 inline-block h-2 w-2 rounded-full bg-amber-500" />Other <b className="ml-2">19%</b></p></div></div><div className="mt-4 rounded-lg bg-muted p-3 text-xs"><span className="text-muted-foreground">Net sales</span><span className="float-right font-semibold">RM 572.00</span></div></SalesPreviewContent>
    </ProductPreview>
  );
}

function SalesTimelinePreview() {
  const days = ["Su 16", "Mo 17", "Tu 18", "We 19", "Th 20", "Fr 21", "Sa 22"];

  return (
    <ProductPreview>
      <SalesPreviewHeader activeView="Timeline" />
      <SalesPreviewContent>
        <div className="flex items-center justify-between text-[10px] text-muted-foreground"><span className="rounded-md border border-border px-2 py-1"><Calendar className="mr-1 inline h-3 w-3" />March 2026</span><span className="rounded-md border border-border px-2 py-1">‹ Recent ›</span></div>
        <div className="mt-4 overflow-hidden rounded-lg border border-border"><div className="grid grid-cols-7 border-b border-border bg-muted/50">{days.map((day, index) => <div key={day} className={`px-1 py-2 text-center text-[9px] ${index === 4 ? "bg-blue-500/10 font-semibold text-blue-700 dark:text-blue-300" : "text-muted-foreground"}`}>{day}</div>)}</div><div className="relative h-40 bg-background"><div className="absolute inset-0 grid grid-cols-7">{days.map((day, index) => <div key={day} className={`border-r border-border/60 ${index === 6 ? "border-r-0" : ""}`} />)}</div><div className="absolute left-[13%] top-4 rounded-md bg-blue-500/15 px-1.5 py-1 text-[9px] font-medium text-blue-700">Work desk</div><div className="absolute left-[43%] top-14 rounded-md bg-violet-500/15 px-1.5 py-1 text-[9px] font-medium text-violet-700">Planner set</div><div className="absolute left-[58%] top-24 rounded-md bg-amber-500/15 px-1.5 py-1 text-[9px] font-medium text-amber-700">Notebook</div></div></div>
      </SalesPreviewContent>
    </ProductPreview>
  );
}

function SalesMapPreview() {
  return (
    <ProductPreview>
      <SalesPreviewHeader activeView="Map" />
      <div className="h-[calc(100%-3rem)] bg-background p-3">
        <div className="relative h-full overflow-hidden rounded-xl border-2 border-border">
        <svg viewBox="0 0 400 272" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
          <rect width="400" height="272" fill="#eef0ea" />
          <path d="M0 5 L73 0 L110 39 L87 96 L19 102 Z M304 0 L400 0 L400 106 L349 100 L328 48 Z M0 170 L56 162 L96 205 L68 272 L0 272 Z M277 152 L400 144 L400 272 L337 272 L306 220 Z" fill="#cfe4c1" />
          <path d="M10 115 L71 105 L108 136 L76 166 L16 151 Z M188 18 L242 8 L278 39 L260 75 L212 70 Z M219 178 L270 162 L302 194 L285 232 L232 226 Z" fill="#d7e8cf" />
          <g fill="#e1e2dc" stroke="#c7cac3" strokeWidth="0.7">
            <path d="M98 19 L132 10 L158 31 L149 58 L108 62 L88 42 Z" /><path d="M163 19 L194 12 L215 42 L199 69 L167 62 Z" /><path d="M278 21 L314 12 L337 42 L321 74 L286 64 Z" /><path d="M342 111 L383 102 L400 129 L378 153 L347 143 Z" /><path d="M99 83 L130 72 L157 98 L145 123 L110 119 Z" /><path d="M161 85 L197 78 L218 104 L207 133 L171 126 Z" /><path d="M225 89 L258 79 L283 105 L270 135 L237 128 Z" /><path d="M291 92 L327 82 L343 113 L325 137 L295 125 Z" /><path d="M91 174 L126 156 L153 183 L139 218 L104 213 Z" /><path d="M153 155 L192 146 L215 175 L201 204 L163 195 Z" /><path d="M217 148 L252 141 L280 169 L265 199 L230 190 Z" /><path d="M288 155 L328 147 L347 178 L329 207 L297 195 Z" /><path d="M110 226 L151 218 L172 245 L156 272 L116 272 Z" /><path d="M173 219 L210 210 L234 239 L220 272 L184 272 Z" />
          </g>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M-12 239 C39 223 64 188 112 170 S190 142 226 104 S302 68 412 46" stroke="#d79b75" strokeWidth="9" /><path d="M-12 239 C39 223 64 188 112 170 S190 142 226 104 S302 68 412 46" stroke="#f8d08b" strokeWidth="5.5" />
            <path d="M51 -8 C64 38 92 63 120 88 S161 143 145 189 S157 237 181 280" stroke="#c88d78" strokeWidth="7" /><path d="M51 -8 C64 38 92 63 120 88 S161 143 145 189 S157 237 181 280" stroke="#f3c879" strokeWidth="4" />
            <path d="M217 -8 C209 32 226 62 255 86 S304 129 315 166 S302 226 330 280" stroke="#c88d78" strokeWidth="7" /><path d="M217 -8 C209 32 226 62 255 86 S304 129 315 166 S302 226 330 280" stroke="#f3c879" strokeWidth="4" />
            <path d="M-8 77 C46 94 81 104 122 96 S178 76 218 89 S292 127 343 115 S380 100 412 109" stroke="#ffffff" strokeWidth="5" /><path d="M-8 77 C46 94 81 104 122 96 S178 76 218 89 S292 127 343 115 S380 100 412 109" stroke="#d7d8d2" strokeWidth="1" />
            <path d="M-5 145 C41 132 78 146 118 136 S178 115 217 132 S283 161 325 151 S370 132 407 145" stroke="#ffffff" strokeWidth="4" /><path d="M0 191 C47 179 82 192 130 181 S195 169 237 185 S311 215 350 205 S379 192 405 201" stroke="#ffffff" strokeWidth="3" />
            <path d="M84 0 L97 272 M184 0 L175 272 M281 0 L268 272 M364 0 L351 272 M0 50 L400 66 M0 121 L400 132 M0 211 L400 222" stroke="#ffffff" strokeWidth="2" opacity=".88" />
          </g>
          <g fill="#75806f" fontSize="8" fontFamily="Arial, sans-serif"><text x="143" y="104">Kuala Lumpur</text><text x="52" y="143">Bangsar</text><text x="253" y="155">Bukit Bintang</text><text x="318" y="73">Ampang</text><text x="187" y="216">Merdeka</text></g>
          <g fill="#9baa92"><circle cx="70" cy="118" r="3" /><circle cx="104" cy="44" r="2.5" /><circle cx="273" cy="56" r="3" /><circle cx="349" cy="183" r="2.5" /><circle cx="246" cy="208" r="3" /></g>
        </svg>
        <span className="absolute left-[29%] top-[30%] flex h-7 w-7 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg"><MapPin className="h-4 w-4" /></span>
        <span className="absolute right-[23%] top-[48%] flex h-7 w-7 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg"><MapPin className="h-4 w-4" /></span>
        <div className="absolute left-[21%] top-[43%] w-44 rounded-lg border border-border bg-background p-2.5 shadow-lg before:absolute before:-top-2 before:left-[38px] before:border-x-8 before:border-x-transparent before:border-b-8 before:border-b-background"><p className="text-xs font-semibold">Work desk</p><div className="mt-2 space-y-1 text-[9px] text-muted-foreground"><p className="flex justify-between"><span>Customer</span><b className="text-foreground">Maya</b></p><p className="flex justify-between"><span>Net sales</span><b className="text-emerald-600">RM 320.00</b></p><p className="border-t border-border pt-1">Kuala Lumpur, Malaysia</p></div></div>
        </div>
      </div>
    </ProductPreview>
  );
}

function MiniAppPreviewSidebar({
  title,
  dark = false,
  children,
}: {
  title: string;
  dark?: boolean;
  children: ReactNode;
}) {
  return (
    <aside
      className={`w-[28%] shrink-0 border-r p-2.5 text-[10px] ${
        dark
          ? "border-white/10 bg-black/20 text-violet-100/65"
          : "border-border bg-muted/40 text-muted-foreground"
      }`}
    >
      <div className="flex items-center justify-between px-1">
        <span className={dark ? "font-medium text-violet-100/80" : "font-medium text-foreground"}>{title}</span>
        <Plus className={dark ? "h-3.5 w-3.5 text-violet-100/80" : "h-3.5 w-3.5 text-muted-foreground"} />
      </div>
      <div className="mt-4">{children}</div>
    </aside>
  );
}

function EmptyPreviewSidebarMessage({ dark, children }: { dark?: boolean; children: ReactNode }) {
  return (
    <p
      className={`rounded-md px-1 py-1.5 text-[10px] leading-4 ${
        dark ? "text-violet-100/45" : "text-muted-foreground"
      }`}
    >
      {children}
    </p>
  );
}

function NotesPreviewSidebar({ empty = false }: { empty?: boolean }) {
  return (
    <MiniAppPreviewSidebar title="Notes">
      {empty ? (
        <EmptyPreviewSidebarMessage>Your notes will show up here.</EmptyPreviewSidebarMessage>
      ) : (
        <div className="space-y-1">
          <p className="px-1 text-[9px] text-muted-foreground/70">Recent</p>
          <p className="rounded bg-background px-1.5 py-1.5 text-foreground shadow-2xs"><Pin className="mr-1 inline h-2.5 w-2.5 text-muted-foreground" />Product planning</p>
          <p className="px-1.5 py-1.5">Meeting notes</p>
          <p className="px-1.5 py-1.5">Weekly review</p>
        </div>
      )}
    </MiniAppPreviewSidebar>
  );
}

function NotesEditorPreview() {
  return (
    <ProductPreview>
      <div className="flex h-full"><NotesPreviewSidebar /><div className="min-w-0 flex-1"><div className="flex h-10 items-center border-b border-border px-3 text-[10px] text-muted-foreground">☰ <span className="mx-2 text-border">|</span> Product planning</div><div className="p-4"><h4 className="text-lg font-semibold">Product planning</h4><p className="mt-4 text-xs leading-5 text-muted-foreground">Make the everyday workflow feel simpler, faster, and easier to return to.</p><p className="mt-3 border-l-2 border-amber-400 pl-2 text-xs leading-5">Start with the work people do most often.</p></div></div></div>
    </ProductPreview>
  );
}

function NotesListPreview() {
  return (
    <ProductPreview>
      <div className="flex h-full"><NotesPreviewSidebar empty /><div className="flex flex-1 flex-col items-center justify-center p-5 text-center"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted"><FileText className="h-5 w-5 text-muted-foreground" /></div><p className="mt-3 text-sm font-semibold">No notes yet</p><p className="mt-1 max-w-40 text-[10px] leading-4 text-muted-foreground">Create your first note to start writing.</p><span className="mt-4 rounded-md bg-foreground px-2.5 py-1.5 text-[10px] font-medium text-background">New note</span></div></div>
    </ProductPreview>
  );
}

function NotesRichTextPreview() {
  return (
    <ProductPreview>
      <div className="flex h-full"><NotesPreviewSidebar /><div className="min-w-0 flex-1"><div className="flex h-10 items-center border-b border-border px-3 text-[10px] text-muted-foreground">☰ <span className="mx-2 text-border">|</span> Release checklist</div><div className="p-4"><h4 className="text-xl font-semibold">Release checklist</h4><div className="mt-5 space-y-3 text-xs text-muted-foreground"><p><b className="text-foreground">Planning</b> is complete. Next steps:</p><p className="flex gap-2"><span className="text-amber-600">✓</span>Confirm the scope</p><p className="flex gap-2"><span className="text-amber-600">✓</span>Share release notes</p><p className="flex gap-2"><span className="mt-0.5 h-3 w-3 rounded border border-muted-foreground/50" />Schedule the review</p></div></div></div></div>
    </ProductPreview>
  );
}

function SkyePreviewSidebar({
  activeChat,
  empty = false,
}: {
  activeChat?: string;
  empty?: boolean;
}) {
  return (
    <MiniAppPreviewSidebar title="Chats">
      {empty ? (
        <EmptyPreviewSidebarMessage>Your chats will show up here.</EmptyPreviewSidebarMessage>
      ) : (
        <div className="space-y-1">
          <p className="px-1 text-[9px] text-muted-foreground">Recent</p>
          <p className={`rounded px-1.5 py-1.5 ${activeChat === "Product planning" ? "bg-muted text-foreground" : ""}`}>Product planning</p>
          <p className={`rounded px-1.5 py-1.5 ${activeChat === "Sales analysis" ? "bg-muted text-foreground" : ""}`}>Sales analysis</p>
          {activeChat === "Release planning" && <p className="rounded bg-muted px-1.5 py-1.5 text-foreground">Release planning</p>}
        </div>
      )}
    </MiniAppPreviewSidebar>
  );
}

function SkyeChatPreview() {
  return (
    <ProductPreview>
      <div className="flex h-full"><SkyePreviewSidebar activeChat="Product planning" /><div className="flex flex-1 flex-col"><div className="h-10 border-b border-border px-3 py-3 text-[10px] text-muted-foreground">☰ <span className="mx-2 text-border">|</span> New chat</div><div className="flex flex-1 flex-col items-center justify-center px-4"><Sparkles className="h-5 w-5 text-violet-600 dark:text-violet-400" /><p className="mt-3 text-sm font-medium">Ready when you are.</p><p className="mt-1 text-[10px] text-muted-foreground">Ask about your notes or sales.</p></div><div className="m-3 rounded-xl border border-border bg-muted/50 p-2 text-[10px] text-muted-foreground"><div>Ask anything...</div><div className="mt-2 flex items-center justify-between gap-2"><div className="flex min-w-0 flex-1 items-center gap-1.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"><Paperclip className="h-3.5 w-3.5" /></span><span className="min-w-0 truncate rounded-md bg-muted px-2 py-1 text-[9px] text-muted-foreground">Gemini 4 Hydrogen · High</span></div><div className="flex shrink-0 items-center gap-1.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-foreground" title="Dictate"><Mic className="h-3.5 w-3.5" /></span><span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500 text-sm font-semibold leading-none text-white">↑</span></div></div></div></div></div>
    </ProductPreview>
  );
}

function SkyeWorkspacePreview() {
  return (
    <ProductPreview>
      <div className="flex h-full"><SkyePreviewSidebar activeChat="Release planning" /><div className="flex min-w-0 flex-1 flex-col"><div className="h-10 border-b border-border px-3 py-3 text-[10px] text-muted-foreground">☰ <span className="mx-2 text-border">|</span> Release planning</div><div className="flex-1 p-3"><div className="ml-auto max-w-[80%] rounded-xl rounded-br-sm bg-violet-500 text-white px-3 py-2 text-[10px]">Create a note for this release.</div><div className="mt-3 max-w-[90%] text-xs leading-5 text-foreground">I created a note with the release tasks.</div><div className="mt-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-2.5 text-[10px]"><div className="flex items-center justify-between font-semibold text-emerald-700 dark:text-emerald-300"><span>● Note created</span><span>View in Notes ↗</span></div><p className="mt-1 text-muted-foreground">Created in your Notes app. You can edit it any time.</p></div></div></div></div>
    </ProductPreview>
  );
}

function SkyeAttachmentPreview() {
  return (
    <ProductPreview>
      <div className="flex h-full"><SkyePreviewSidebar empty /><div className="flex flex-1 flex-col p-3"><div className="text-[10px] text-muted-foreground">☰ <span className="mx-2 text-border">|</span> New chat</div><div className="flex flex-1 items-center justify-center text-center"><div><Paperclip className="mx-auto h-5 w-5 text-violet-600 dark:text-violet-400" /><p className="mt-2 text-xs font-medium">Bring your files along.</p><p className="mt-1 text-[10px] text-muted-foreground">Attach images or documents to your chat.</p></div></div><div className="rounded-xl border border-border bg-muted/50 p-2 text-[10px]"><div className="mb-2 flex items-center gap-2 rounded-md bg-muted/50 p-1.5"><FileText className="h-3.5 w-3.5" /><span className="text-muted-foreground">brief.pdf</span><span className="ml-auto text-muted-foreground">PDF · 1.2 MB</span></div><div className="text-muted-foreground">Ask anything...</div><div className="mt-2 flex items-center justify-between gap-2"><div className="flex min-w-0 flex-1 items-center gap-1.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"><Paperclip className="h-3.5 w-3.5" /></span><span className="min-w-0 truncate rounded-md bg-muted px-2 py-1 text-[9px] text-muted-foreground">Gemini 4 Hydrogen · High</span></div><div className="flex shrink-0 items-center gap-1.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-foreground" title="Dictate"><Mic className="h-3.5 w-3.5" /></span><span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500 text-sm font-semibold leading-none text-white">↑</span></div></div></div></div></div>
    </ProductPreview>
  );
}

export function MiniAppsLanding() {
  return (
    <main className="overflow-hidden">
      <section className="relative flex min-h-[calc(100svh-76px)] flex-col px-4 pt-12 pb-6 text-center sm:px-6 sm:pt-16 lg:min-h-[calc(100svh-60px)]">
        <div className="flex flex-1 flex-col justify-center">
        <div className="mx-auto max-w-4xl">
          <Badge variant="outline">
            <LayoutGrid className="h-4 w-4" />
            Mini Apps
          </Badge>
          <h1 className="mx-auto mt-5 max-w-4xl text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Home of everything elements
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-7 text-muted-foreground">
            Explore AI-powered mini apps to improve your productivity.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild variant="secondary">
              <AppLink href="/apps">
                Get started <ArrowRight className="h-4 w-4" />
              </AppLink>
            </Button>
          </div>
        </div>

        <div className="mx-auto mt-10 grid max-w-5xl grid-cols-1 gap-3 sm:grid-cols-3">
          <Card className="gap-0 p-5 text-left">
            <BarChart3 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <p className="mt-4 font-semibold">Know the numbers.</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Track sales without losing the bigger picture.</p>
          </Card>
          <Card className="gap-0 p-5 text-left">
            <FileText className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <p className="mt-4 font-semibold">Keep every thought.</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Write, organise, and return to what matters.</p>
          </Card>
          <Card className="gap-0 p-5 text-left">
            <Sparkles className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            <p className="mt-4 font-semibold">Move work forward.</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Ask Skye for help whenever you need it.</p>
          </Card>
        </div>
        </div>
        <div className="mt-8 flex justify-center">
          <Button asChild variant="ghost" className="h-auto min-h-11 flex-col gap-1 px-4 py-2 text-muted-foreground">
            <a
              href="#explore"
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                const target = document.getElementById("explore");
                if (!target) return;

                event.preventDefault();
                window.history.pushState(null, "", "#explore");
                target.focus({ preventScroll: true });
                target.scrollIntoView({
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "instant"
                    : "smooth",
                  block: "start",
                });
              }}
            >
              <span className="text-xs">View more</span>
              <ChevronDown aria-hidden="true" className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </section>

      <section id="explore" tabIndex={-1} aria-labelledby="explore-heading" className="scroll-mt-24 border-y border-border bg-muted/30 px-4 py-12 focus:outline-none sm:px-6 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-12 lg:space-y-16">
          <div className="mx-auto max-w-4xl text-center">
            <h2 id="explore-heading" className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">The tools behind your everyday work.</h2>
            <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-7 text-muted-foreground">Manage orders in Sales Dashboard, capture ideas in Notes, and work through questions with Skye.</p>
          </div>

          <article className="grid overflow-hidden rounded-[2rem] border border-border bg-card shadow-sm lg:grid-cols-2">
            <div className="flex flex-col justify-center px-7 py-10 sm:px-12 sm:py-14">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-700 dark:text-sky-300">
                  <BarChart3 className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-sky-700 dark:text-sky-300">Sales Dashboard</p>
              </div>
              <h3 className="mt-6 text-balance text-2xl font-semibold tracking-tight sm:text-3xl">Your business, at a glance.</h3>
              <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">See revenue, orders, and channel performance in flexible views designed for the way you run your business.</p>
              <ul className="mt-7 space-y-3 text-sm text-muted-foreground">
                <li className="flex items-center gap-3"><Check className="h-4 w-4 text-sky-600" />Sales and revenue tracking</li>
                <li className="flex items-center gap-3"><Check className="h-4 w-4 text-sky-600" />Table, board, chart, timeline, and map views</li>
                <li className="flex items-center gap-3"><Check className="h-4 w-4 text-sky-600" />Export-ready reporting</li>
              </ul>
              <Button asChild variant="link" className="mt-7 w-fit px-0 text-sm hover:no-underline text-sky-700 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200">
                <AppLink href="/sales">Explore <ArrowRight className="h-4 w-4" /></AppLink>
              </Button>
            </div>
            <div className="hidden bg-sky-100/80 p-8 dark:bg-sky-950/25 lg:block">
              <ProductGallery
                label="Sales Dashboard"
                slides={[
                  {
                    title: "Table view",
                    description: "Edit orders directly in a detailed, spreadsheet-like table.",
                    content: <SalesTablePreview />,
                  },
                  {
                    title: "Board view",
                    description: "Group orders by store and move them where they belong.",
                    content: <SalesBoardPreview />,
                  },
                  {
                    title: "Chart view",
                    description: "Explore your filtered orders through visual breakdowns.",
                    content: <SalesChartPreview />,
                  },
                  {
                    title: "Timeline view",
                    description: "Follow orders across a horizontal, date-based timeline.",
                    content: <SalesTimelinePreview />,
                  },
                  {
                    title: "Map view",
                    description: "Find orders with saved locations and open their details.",
                    content: <SalesMapPreview />,
                  },
                ]}
              />
            </div>
          </article>

          <article className="grid overflow-hidden rounded-[2rem] border border-border bg-card shadow-sm lg:grid-cols-2">
            <div className="order-2 hidden bg-amber-100/80 p-8 dark:bg-amber-950/25 lg:order-1 lg:block">
              <ProductGallery
                label="Notes"
                slides={[
                  {
                    title: "Notes and editor",
                    description: "Select a note from the sidebar and edit it in place.",
                    content: <NotesEditorPreview />,
                  },
                  {
                    title: "A familiar empty state",
                    description: "Start a new note when your list is ready for one.",
                    content: <NotesListPreview />,
                  },
                  {
                    title: "Rich-text writing",
                    description: "Use the editor to structure plans, lists, and longer thoughts.",
                    content: <NotesRichTextPreview />,
                  },
                ]}
              />
            </div>
            <div className="order-1 flex flex-col justify-center px-7 py-10 sm:px-12 sm:py-14 lg:order-2">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-300"><FileText className="h-6 w-6" /></div>
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">Notes</p>
              </div>
              <h3 className="mt-6 text-balance text-2xl font-semibold tracking-tight sm:text-3xl">A home for every idea.</h3>
              <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">Capture a thought quickly, shape it with Markdown, and keep your work organised without the clutter.</p>
              <ul className="mt-7 space-y-3 text-sm text-muted-foreground"><li className="flex items-center gap-3"><Check className="h-4 w-4 text-amber-600" />Rich Markdown editing</li><li className="flex items-center gap-3"><Check className="h-4 w-4 text-amber-600" />Clean, searchable organisation</li><li className="flex items-center gap-3"><Check className="h-4 w-4 text-amber-600" />A distraction-free writing space</li></ul>
              <Button asChild variant="link" className="mt-7 w-fit px-0 text-sm hover:no-underline text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200"><AppLink href="/notes">Explore <ArrowRight className="h-4 w-4" /></AppLink></Button>
            </div>
          </article>

          <article className="grid overflow-hidden rounded-[2rem] border border-border bg-card text-foreground shadow-sm lg:grid-cols-2">
            <div className="flex flex-col justify-center px-7 py-10 sm:px-12 sm:py-14">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-400/15 text-violet-700 dark:text-violet-300"><Sparkles className="h-6 w-6" /></div>
                <p className="text-sm font-semibold text-violet-700 dark:text-violet-300">Skye</p>
              </div>
              <h3 className="mt-6 text-balance text-2xl font-semibold tracking-tight sm:text-3xl">Ask. Think. Keep moving.</h3>
              <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">Skye is your AI assistant for thinking through work, answering questions, and helping you take the next step.</p>
              <ul className="mt-7 space-y-3 text-sm text-muted-foreground"><li className="flex items-center gap-3"><Check className="h-4 w-4 text-violet-700 dark:text-violet-300" />Chat history and configurable model thinking</li><li className="flex items-center gap-3"><Check className="h-4 w-4 text-violet-700 dark:text-violet-300" />Read and create Notes or sales records</li><li className="flex items-center gap-3"><Check className="h-4 w-4 text-violet-700 dark:text-violet-300" />Attach files and use voice input</li></ul>
              <Button asChild variant="link" className="mt-7 w-fit px-0 text-sm hover:no-underline text-violet-700 hover:text-violet-800 dark:text-violet-300 dark:hover:text-violet-200"><AppLink href="/skye">Explore <ArrowRight className="h-4 w-4" /></AppLink></Button>
            </div>
            <div className="hidden bg-violet-100/80 p-8 dark:bg-violet-950/25 lg:block">
              <ProductGallery
                label="Skye"
                slides={[
                  {
                    title: "Start a conversation",
                    description: "Begin in a focused chat with model and thinking controls.",
                    content: <SkyeChatPreview />,
                  },
                  {
                    title: "Work across Mini Apps",
                    description: "Skye can create and link to Notes as part of a conversation.",
                    content: <SkyeWorkspacePreview />,
                  },
                  {
                    title: "Bring your files",
                    description: "Attach supported images and documents before you ask.",
                    content: <SkyeAttachmentPreview />,
                  },
                ]}
              />
            </div>
          </article>
        </div>
      </section>

      <section className="px-4 py-12 text-center sm:px-6 sm:py-16">
        <ListTodo className="mx-auto h-7 w-7 text-primary" />
        <h2 className="mx-auto mt-5 max-w-4xl text-balance text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">The next task is ready when you are.</h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground">Start with one app. Your workspace is waiting.</p>
        <Button asChild variant="secondary" className="mt-8"><AppLink href="/apps">Get started <ArrowRight className="h-4 w-4" /></AppLink></Button>
      </section>
    </main>
  );
}
