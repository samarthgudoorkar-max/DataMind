import {
  ArrowRight,
  BarChart3,
  Bot,
  BrainCircuit,
  Database,
  FileSpreadsheet,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { DataMindMark } from '../components/brand/DataMindMark';
import { Button } from '../components/ui/Button';
import { useThemeSync } from '../hooks/useTheme';
import { useAuthStore } from '../stores/useAuthStore';
import { useUiStore } from '../stores/useUiStore';

const CAPABILITIES = [
  {
    code: '01',
    icon: Database,
    title: 'Data ingestion',
    description:
      'Ingest CSV, Excel, and JSON files with content-level validation, delimiter and encoding detection, and immutable revision tracking.',
  },
  {
    code: '02',
    icon: ShieldCheck,
    title: 'Data intelligence and cleaning',
    description:
      'Quantify missingness, duplicate rows, and statistical distributions while preserving original source snapshots across transformations.',
  },
  {
    code: '03',
    icon: Bot,
    title: 'AI data analyst',
    description:
      'Interrogate datasets in plain language with structured analytical plans executed directly through verified Python calculations.',
  },
  {
    code: '04',
    icon: BrainCircuit,
    title: 'Predictive analytics',
    description:
      'Train and benchmark regression, classification, and time-aware forecasting models with out-of-sample evaluation.',
  },
  {
    code: '05',
    icon: BarChart3,
    title: 'Visualization studio',
    description:
      'Compose restrained, legible charts across categorical comparisons, distributions, scatter relationships, and correlation matrices.',
  },
  {
    code: '06',
    icon: FileSpreadsheet,
    title: 'Automated reporting',
    description:
      'Assemble reproducible executive PDFs and structured Excel workbooks from persisted tables, model results, and figures.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload your data',
    detail: 'Select a CSV, Excel workbook, or JSON dataset. Schema types and completeness are profiled automatically.',
  },
  {
    step: '02',
    title: 'Inspect quality & structure',
    detail: 'Audit row counts, missingness ratios, unique cardinality, and summary statistics in a clean data grid.',
  },
  {
    step: '03',
    title: 'Ask analytical questions',
    detail: 'Query top segments, correlations, and outliers without writing boilerplate SQL or scripting.',
  },
  {
    step: '04',
    title: 'Predict and visualize',
    detail: 'Compare holdout model metrics and produce clear charts directly from aggregated figures.',
  },
  {
    step: '05',
    title: 'Export verified reports',
    detail: 'Deliver formatted PDF and Excel artifacts grounded strictly in computed dataset evidence.',
  },
];

const EXAMPLE_TRACE = [
  {
    stage: 'Ingest',
    artifact: 'regional_margins_q4.csv',
    note: '14,280 rows · 11 columns · UTF-8 detected · SHA-256 archived',
  },
  {
    stage: 'Profile',
    artifact: 'Completeness 96.8%',
    note: 'Flagged 457 missing values in discount_pct and 18 duplicate transaction IDs',
  },
  {
    stage: 'Analyze',
    artifact: 'Segment aggregation',
    note: 'Identified Enterprise Direct contributing 41.6% of net margin across 4 regions',
  },
  {
    stage: 'Predict',
    artifact: 'Gradient boosted regressor',
    note: 'Evaluated on chronological 80/20 holdout split (RMSE $184.20, R² 0.89)',
  },
  {
    stage: 'Report',
    artifact: 'q4_margin_brief.pdf',
    note: 'Exported 9-section PDF briefing + audited Excel summary table',
  },
];

const USE_CASES = [
  {
    audience: 'Data analysts',
    headline: 'Faster exploratory cycles',
    body: 'Move from raw CSV exports to verified distributions, grouped comparisons, and clean visual briefs without rewriting setup scripts.',
  },
  {
    audience: 'Researchers',
    headline: 'Reproducible data lineage',
    body: 'Preserve immutable original snapshots alongside versioned cleaning revisions and transparent column-level diagnostics.',
  },
  {
    audience: 'Students',
    headline: 'Rigorous quantitative intuition',
    body: 'Inspect real summary statistics, missingness impact, and holdout model metrics without opaque black-box abstractions.',
  },
  {
    audience: 'Business teams',
    headline: 'Decision-ready deliverables',
    body: 'Translate operational exports into clear metrics, forecasts, and structured PDF/Excel summaries ready for leadership review.',
  },
];

const ILLUSTRATIVE_COLUMNS = [
  { name: 'region', type: 'categorical', missing: '0.0%', unique: '4', summary: 'North, South, East, West' },
  { name: 'net_revenue', type: 'float', missing: '0.0%', unique: '9,412', summary: 'mean $1,428.40' },
  { name: 'discount_pct', type: 'float', missing: '3.2%', unique: '18', summary: 'median 7.5%' },
  { name: 'order_date', type: 'datetime', missing: '0.0%', unique: '365', summary: '2025-01-01 – 2025-12-31' },
];

const ILLUSTRATIVE_BARS = [
  { label: 'North', value: 412, display: '$412k' },
  { label: 'West', value: 338, display: '$338k' },
  { label: 'East', value: 289, display: '$289k' },
  { label: 'South', value: 196, display: '$196k' },
];

export function LandingPage() {
  useThemeSync();
  const { theme, toggleTheme } = useUiStore();
  const { token, user } = useAuthStore();
  const isSignedIn = Boolean(token && user);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <DataMindMark size={24} />
            <span className="text-[15px] font-semibold tracking-tight">DataMind</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 text-[13px] text-[var(--text-secondary)] md:flex"
          >
            <a href="#capabilities" className="hover:text-[var(--text-primary)] transition-colors">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-[var(--text-primary)] transition-colors">
              How it works
            </a>
            <a href="#use-cases" className="hover:text-[var(--text-primary)] transition-colors">
              Use cases
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
            </button>

            {isSignedIn ? (
              <Link to="/app">
                <Button variant="primary" size="sm">
                  Open workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="primary" size="sm">
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Editorial Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-8 sm:pt-24">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="max-w-3xl"
          >
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)]">
              DATA INTELLIGENCE PLATFORM
            </p>
            <h1 className="font-editorial mt-4 text-4xl leading-[1.08] tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[56px]">
              Turn raw data into meaningful decisions.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-[17px]">
              Explore your datasets, discover patterns, build predictive models and generate
              actionable insights in one analytical workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={isSignedIn ? '/app' : '/signup'}>
                <Button variant="primary" className="px-5 py-2.5 text-[13px]">
                  {isSignedIn ? 'Open workspace' : 'Start analyzing'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#capabilities">
                <Button variant="secondary" className="px-5 py-2.5 text-[13px]">
                  Explore the platform
                </Button>
              </a>
            </div>
          </motion.div>

          {/* 1. Product Interface Preview (Explicitly illustrative sample) */}
          <div className="mt-14 border border-[var(--border)] bg-[var(--bg-surface)] rounded-md overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-secondary)] px-5 py-2.5">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-medium text-[var(--text-primary)]">
                  regional_margins_q4.csv
                </span>
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  14,280 rows × 11 columns
                </span>
              </div>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                Illustrative interface preview · Sample ledger
              </span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[var(--border)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left Schema Table Preview */}
              <div className="p-5 lg:col-span-7">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Column Profile Summary
                  </span>
                  <span className="font-mono text-[11px] text-[var(--accent)]">
                    Completeness 96.8%
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[11px] text-[var(--text-secondary)]">
                        <th className="py-2 pr-4 font-medium">Column</th>
                        <th className="py-2 pr-4 font-medium">Type</th>
                        <th className="py-2 pr-4 font-medium">Missing</th>
                        <th className="py-2 pr-4 font-medium">Unique</th>
                        <th className="py-2 font-medium">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {ILLUSTRATIVE_COLUMNS.map((col) => (
                        <tr key={col.name}>
                          <td className="py-2.5 pr-4 font-mono text-[var(--text-primary)]">
                            {col.name}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[var(--accent)]">
                            {col.type}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[var(--text-secondary)]">
                            {col.missing}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-[var(--text-secondary)]">
                            {col.unique}
                          </td>
                          <td className="py-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                            {col.summary}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Restrained Visualization Preview */}
              <div className="p-5 lg:col-span-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Net Revenue by Region
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    USD · Sample
                  </span>
                </div>
                <div className="space-y-3 border-l border-b border-[var(--border)] pb-3 pl-3">
                  {ILLUSTRATIVE_BARS.map((bar) => (
                    <div key={bar.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-2 font-mono text-[11px] text-[var(--text-secondary)]">
                        {bar.label}
                      </span>
                      <div className="col-span-8 h-4 bg-[var(--bg-secondary)]">
                        <div
                          className="h-4 bg-[var(--accent)]"
                          style={{ width: `${Math.round((bar.value / 450) * 100)}%` }}
                        />
                      </div>
                      <span className="col-span-2 text-right font-mono text-[11px] text-[var(--text-primary)]">
                        {bar.display}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  Every summary metric and axis value in your workspace is computed directly from
                  your uploaded data.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Six Product Capabilities */}
        <section
          id="capabilities"
          className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                Capabilities
              </p>
              <h2 className="font-editorial mt-2 text-3xl tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Six integrated stages of quantitative analysis.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 border-l border-t border-[var(--border)] md:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.code}
                    className="border-b border-r border-[var(--border)] p-7"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {cap.code}
                      </span>
                      <Icon
                        className="h-4 w-4 text-[var(--text-secondary)]"
                        strokeWidth={1.6}
                      />
                    </div>
                    <h3 className="mt-5 text-base font-semibold capitalize text-[var(--text-primary)]">
                      {cap.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {cap.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. How DataMind Works */}
        <section id="workflow" className="border-t border-[var(--border)] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                How it works
              </p>
              <h2 className="font-editorial mt-2 text-3xl tracking-tight text-[var(--text-primary)] sm:text-4xl">
                From raw file to verified output.
              </h2>
            </div>

            <div className="mt-12 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="grid grid-cols-1 gap-4 py-6 md:grid-cols-12 md:items-baseline"
                >
                  <span className="font-mono text-xs text-[var(--accent)] md:col-span-2">
                    Step {item.step}
                  </span>
                  <h3 className="text-base font-semibold text-[var(--text-primary)] md:col-span-4">
                    {item.title}
                  </h3>
                  <p className="text-[13px] leading-relaxed text-[var(--text-secondary)] md:col-span-6">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Example Analytical Workflow */}
        <section className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                  Example analytical workflow
                </p>
                <h2 className="font-editorial mt-2 text-3xl tracking-tight text-[var(--text-primary)]">
                  Audit a quarterly ledger in minutes, with full lineage.
                </h2>
                <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  Every intermediate step creates an auditable record—so teams know which file
                  version, imputation rule, and evaluation split produced each conclusion.
                </p>
              </div>

              <div className="border border-[var(--border)] bg-[var(--bg-canvas)] rounded-md divide-y divide-[var(--border)] lg:col-span-7">
                {EXAMPLE_TRACE.map((row) => (
                  <div
                    key={row.stage}
                    className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-12 sm:items-center"
                  >
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent)] sm:col-span-2">
                      {row.stage}
                    </span>
                    <span className="font-mono text-xs font-medium text-[var(--text-primary)] sm:col-span-4">
                      {row.artifact}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)] sm:col-span-6">
                      {row.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Audience and Use Cases */}
        <section id="use-cases" className="border-t border-[var(--border)] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                Audience &amp; use cases
              </p>
              <h2 className="font-editorial mt-2 text-3xl tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Designed for disciplined analytical work.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {USE_CASES.map((item) => (
                <div
                  key={item.audience}
                  className="border-t border-[var(--border-strong)] pt-5"
                >
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    {item.audience}
                  </p>
                  <h3 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                    {item.headline}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-16 flex flex-col items-start justify-between gap-6 border border-[var(--border)] bg-[var(--bg-surface)] p-8 rounded-md sm:flex-row sm:items-center">
              <div>
                <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
                  Begin with a real dataset.
                </h3>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Create a workspace account and upload CSV, Excel, or JSON files immediately.
                </p>
              </div>
              <Link to={isSignedIn ? '/app' : '/signup'}>
                <Button variant="primary" className="px-5 py-2.5">
                  {isSignedIn ? 'Open workspace' : 'Start analyzing'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-10">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-2.5">
            <DataMindMark size={20} />
            <span className="text-sm font-semibold tracking-tight">DataMind</span>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-[var(--text-secondary)]">
            <a href="#workflow" className="hover:text-[var(--text-primary)]">
              Product
            </a>
            <a href="#capabilities" className="hover:text-[var(--text-primary)]">
              Capabilities
            </a>
            <a href="#use-cases" className="hover:text-[var(--text-primary)]">
              Use cases
            </a>
            <a href="#workflow" className="hover:text-[var(--text-primary)]">
              Documentation
            </a>
            <Link to="/login" className="hover:text-[var(--text-primary)]">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
