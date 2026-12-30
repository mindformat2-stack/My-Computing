import {
  CheckCircle2,
  HardDrive,
  Mail,
  Plus,
  Printer,
  Trash2,
  Wrench,
} from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  ItTicketPriority,
  ItTicketStatus,
  LabAssetCategory,
  LabAssetCondition,
  LabAssetItem,
} from '../../types/afl';
import {
  buildPrintableItSupportSheetHtml,
  createDefaultLabAssetInventory,
} from '../../utils/finalEightFeaturesEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { PrismSelect } from '../shared/PrismSelect';

const ASSET_CATEGORIES: LabAssetCategory[] = [
  'Lab PC',
  'Headset',
  'micro:bit',
  'Tablet / iPad',
  'Projector / Board',
  'Network / Wi-Fi',
];

const QUICK_ISSUE_PRESETS = [
  'Broken Headphones',
  'No Mouse / Trackpad',
  'Monitor Flicker / Blank',
  'Keyboard Fault',
  'Slow / Cannot Log In',
  'Wi-Fi Disconnecting',
  'micro:bit USB Cable Fault',
];

interface ItHelpdeskAndAssetsPanelProps {
  actorName?: string;
}

export function ItHelpdeskAndAssetsPanel({
  actorName = 'Computing Specialist',
}: ItHelpdeskAndAssetsPanelProps) {
  const db = useAfLDatabase();
  const tickets = db.settings.schedule.itHelpdeskTickets ?? [];
  const assets = db.settings.schedule.labAssetInventory ?? [];
  const schoolName =
    db.settings.teacherProfile?.schoolName || 'Newton International School West Bay';

  const [tab, setTab] = useState<'tickets' | 'assets'>('tickets');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'resolved'>('active');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // New Ticket Form
  const [category, setCategory] = useState<LabAssetCategory>('Lab PC');
  const [pcNumber, setPcNumber] = useState<string>('1');
  const [assetTag, setAssetTag] = useState('PC-01');
  const [issue, setIssue] = useState('');
  const [priority, setPriority] = useState<ItTicketPriority>('medium');
  const [notes, setNotes] = useState('');

  // New Asset Form
  const [newAssetTag, setNewAssetTag] = useState('');
  const [newAssetName, setNewAssetName] = useState('');
  const [newAssetCat, setNewAssetCat] = useState<LabAssetCategory>('micro:bit');
  const [newAssetQty, setNewAssetQty] = useState(1);
  const [newAssetLocation, setNewAssetLocation] = useState('Computing Lab');

  const flash = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((prev) => (prev === msg ? null : prev)), 3200);
  };

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status !== 'resolved').length,
    [tickets]
  );

  const visibleTickets = useMemo(() => {
    if (statusFilter === 'active') return tickets.filter((t) => t.status !== 'resolved');
    if (statusFilter === 'resolved') return tickets.filter((t) => t.status === 'resolved');
    return tickets;
  }, [tickets, statusFilter]);

  const handleCreateTicket = (e: FormEvent) => {
    e.preventDefault();
    if (!issue.trim()) return;
    const parsedPc = category === 'Lab PC' ? Number(pcNumber) : undefined;
    const tag =
      category === 'Lab PC' && parsedPc
        ? `PC-${String(parsedPc).padStart(2, '0')}`
        : assetTag.trim() || 'LAB-ASSET';
    dataService.createItHelpdeskTicket({
      assetTag: tag,
      pcNumber: parsedPc,
      category,
      issue: issue.trim(),
      priority,
      reportedBy: actorName,
      notes: notes.trim() || undefined,
    });
    setIssue('');
    setNotes('');
    flash(`Logged IT ticket for ${tag} (automatically synced to 25-PC Lab Map).`);
  };

  const handleSeedAssets = () => {
    const defaults = createDefaultLabAssetInventory();
    dataService.saveLabAssetInventory(defaults);
    flash(`Seeded ${defaults.length} Computing Lab assets (PC 01–25 + peripherals).`);
  };

  const handleAddAsset = (e: FormEvent) => {
    e.preventDefault();
    if (!newAssetTag.trim() || !newAssetName.trim()) return;
    const item: LabAssetItem = {
      id: `asset_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      assetTag: newAssetTag.trim().toUpperCase(),
      name: newAssetName.trim(),
      category: newAssetCat,
      quantity: Math.max(1, Number(newAssetQty) || 1),
      location: newAssetLocation.trim() || 'Computing Lab',
      condition: 'operational',
      lastCheckedAt: new Date().toISOString().slice(0, 10),
    };
    dataService.saveLabAssetInventory([item, ...assets]);
    setNewAssetTag('');
    setNewAssetName('');
    setNewAssetQty(1);
    flash(`Added asset ${item.assetTag} to the Lab Register.`);
  };

  const handleUpdateAssetCondition = (id: string, condition: LabAssetCondition) => {
    const next = assets.map((a) =>
      a.id === id
        ? { ...a, condition, lastCheckedAt: new Date().toISOString().slice(0, 10) }
        : a
    );
    dataService.saveLabAssetInventory(next);
  };

  const handleDeleteAsset = (id: string) => {
    dataService.saveLabAssetInventory(assets.filter((a) => a.id !== id));
  };

  const handlePrintSupportSheet = () => {
    printHtmlDocument({
      title: 'Computing Lab IT Support Request Sheet',
      subtitle: `${schoolName} · ${openTicketsCount} active tickets`,
      documentType: 'IT Support Request',
      bodyHtml: buildPrintableItSupportSheetHtml(schoolName, tickets, assets),
      landscape: false,
    });
  };

  const mailtoHref = useMemo(() => {
    const active = tickets.filter((t) => t.status !== 'resolved');
    const subject = `Computing Lab IT Support (${active.length} active ticket${active.length === 1 ? '' : 's'})`;
    const body = [
      'Dear School IT Team,',
      '',
      `Please review the following active hardware/software tickets in the KS2 Computing Lab (${schoolName}):`,
      '',
      ...active.map(
        (t) =>
          `- [${t.priority.toUpperCase()} / ${t.status}] ${t.assetTag} (${t.category}): ${t.issue}${t.notes ? ` — ${t.notes}` : ''}`
      ),
      '',
      `Thank you,\n${actorName}`,
    ].join('\n');
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [tickets, schoolName, actorName]);

  const operationalAssetPct = useMemo(() => {
    if (assets.length === 0) return 100;
    const ok = assets.filter((a) => a.condition === 'operational').length;
    return Math.round((ok / assets.length) * 100);
  }, [assets]);

  return (
    <div className="space-y-4">
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-strand-systems">
              <Wrench className="h-4 w-4" />
              <span>Lab Hardware Operations · {operationalAssetPct}% Ready</span>
            </div>
            <h3 className="font-display text-lg font-extrabold text-ink-primary">
              IT Helpdesk Tickets &amp; Lab Asset Inventory
            </h3>
            <p className="text-xs text-ink-secondary">
              Track PCs 01–25, headsets, micro:bits, tablets, and AV equipment from fault report to resolution. PC tickets automatically sync with the 25-PC Seating Plan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintSupportSheet}
              className="studio-btn-secondary h-9 px-3 text-xs whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5 text-strand-systems" />
              Print IT Sheet
            </button>
            <a
              href={mailtoHref}
              className="studio-btn-primary h-9 px-3 text-xs whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Mail className="h-3.5 w-3.5" />
              Email IT ({openTicketsCount})
            </a>
          </div>
        </div>

        {/* Sub-Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-canvas p-1">
            <button
              type="button"
              onClick={() => setTab('tickets')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                tab === 'tickets'
                  ? 'bg-strand-systems text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              IT Helpdesk ({openTicketsCount} open)
            </button>
            <button
              type="button"
              onClick={() => setTab('assets')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                tab === 'assets'
                  ? 'bg-strand-systems text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" />
              Lab Asset Register ({assets.length})
            </button>
          </div>

          {tab === 'tickets' && (
            <div className="flex items-center gap-1.5">
              {(['active', 'all', 'resolved'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold capitalize ${
                    statusFilter === f
                      ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{statusMsg}</span>
          </div>
        )}

        {tab === 'tickets' ? (
          <div className="space-y-4">
            {/* Log Ticket Form */}
            <form
              onSubmit={handleCreateTicket}
              className="rounded-xl border border-slate-200 bg-canvas/80 p-4 space-y-3"
            >
              <div className="text-xs font-extrabold text-ink-primary">Log New IT Support Ticket</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <PrismSelect
                  value={category}
                  onChange={(e) => setCategory(e.target.value as LabAssetCategory)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-ink-primary"
                >
                  {ASSET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </PrismSelect>

                {category === 'Lab PC' ? (
                  <PrismSelect
                    value={pcNumber}
                    onChange={(e) => {
                      setPcNumber(e.target.value);
                      setAssetTag(`PC-${String(Number(e.target.value)).padStart(2, '0')}`);
                    }}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-ink-primary"
                  >
                    {Array.from({ length: 25 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={String(n)}>
                        PC {String(n).padStart(2, '0')}
                      </option>
                    ))}
                  </PrismSelect>
                ) : (
                  <input aria-label="Asset Tag (e.g. MB-KIT-15)"
                    type="text"
                    value={assetTag}
                    onChange={(e) => setAssetTag(e.target.value)}
                    placeholder="Asset Tag (e.g. MB-KIT-15)"
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-mono text-ink-primary"
                  />
                )}

                <PrismSelect
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ItTicketPriority)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-ink-primary"
                >
                  <option value="low">Priority: Low</option>
                  <option value="medium">Priority: Medium</option>
                  <option value="urgent">Priority: Urgent</option>
                </PrismSelect>

                <button type="submit" className="studio-btn-primary h-9 px-3 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Create Ticket
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_ISSUE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setIssue(preset)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 hover:border-strand-systems hover:text-strand-systems"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input aria-label="Describe the hardware or software issue"
                  type="text"
                  required
                  value={issue}
                  onChange={(e) => setIssue(e.target.value)}
                  placeholder="Describe the hardware or software issue..."
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-ink-primary"
                />
                <input aria-label="Optional location or reproduction note"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional location or reproduction note..."
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-ink-primary"
                />
              </div>
            </form>

            {/* Ticket Table */}
            {visibleTickets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-canvas p-8 text-center text-xs text-slate-500">
                No {statusFilter === 'active' ? 'open' : statusFilter} IT tickets right now. All monitored lab workstations are ready for teaching.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas font-mono text-xs uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Asset</th>
                      <th className="px-3 py-2.5">Issue</th>
                      <th className="px-3 py-2.5">Priority</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Workflow</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {visibleTickets.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-mono font-extrabold text-strand-systems">{t.assetTag}</div>
                          <div className="text-xs text-slate-500">{t.category}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-ink-primary">{t.issue}</div>
                          <div className="text-xs text-slate-500">
                            Logged {t.reportedAt.slice(0, 10)} by {t.reportedBy}
                            {t.notes ? ` · ${t.notes}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-xs font-extrabold uppercase">
                          <span
                            className={`rounded px-2 py-0.5 ${
                              t.priority === 'urgent'
                                ? 'bg-red-100 text-red-800'
                                : t.priority === 'medium'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {t.priority}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-xs font-extrabold uppercase">
                          <span
                            className={`rounded px-2 py-0.5 ${
                              t.status === 'resolved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : t.status === 'in-progress'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <PrismSelect
                              aria-label={`Update status for ${t.assetTag}`}
                              value={t.status}
                              onChange={(e) =>
                                dataService.updateItHelpdeskTicketStatus(
                                  t.id,
                                  e.target.value as ItTicketStatus
                                )
                              }
                              className="h-7 rounded-lg border border-slate-200 bg-canvas px-2 text-xs font-bold text-ink-primary"
                            >
                              <option value="open">Open</option>
                              <option value="in-progress">In Progress</option>
                              <option value="resolved">Resolved</option>
                            </PrismSelect>
                            <button
                              type="button"
                              onClick={() => dataService.deleteItHelpdeskTicket(t.id)}
                              title="Delete ticket"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-300 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {assets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-canvas p-8 text-center space-y-3">
                <HardDrive className="mx-auto h-8 w-8 text-slate-400" />
                <p className="font-display text-sm font-bold text-ink-primary">
                  Computing Lab Asset Register is empty
                </p>
                <p className="mx-auto max-w-md text-xs text-slate-500">
                  Pre-load the standard 25-PC Computing Lab register (PC 01–PC 25, Class Headsets, BBC micro:bit v2 Kit, Tablets, Interactive Whiteboard, and Lab Wi-Fi AP) in one click.
                </p>
                <button
                  type="button"
                  onClick={handleSeedAssets}
                  className="studio-btn-primary h-9 px-4 text-xs"
                >
                  Seed Standard 25-PC Lab Inventory
                </button>
              </div>
            ) : (
              <>
                <form
                  onSubmit={handleAddAsset}
                  className="grid grid-cols-1 sm:grid-cols-6 gap-2 rounded-xl border border-slate-200 bg-canvas p-3"
                >
                  <input aria-label="Tag (e.g. ROB-01)"
                    type="text"
                    required
                    value={newAssetTag}
                    onChange={(e) => setNewAssetTag(e.target.value)}
                    placeholder="Tag (e.g. ROB-01)"
                    className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs"
                  />
                  <input aria-label="Equipment name"
                    type="text"
                    required
                    value={newAssetName}
                    onChange={(e) => setNewAssetName(e.target.value)}
                    placeholder="Equipment name..."
                    className="h-9 sm:col-span-2 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <PrismSelect
                    value={newAssetCat}
                    onChange={(e) => setNewAssetCat(e.target.value as LabAssetCategory)}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold"
                  >
                    {ASSET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </PrismSelect>
                  <input aria-label="number input"
                    type="number"
                    min={1}
                    max={100}
                    value={newAssetQty}
                    onChange={(e) => setNewAssetQty(Number(e.target.value))}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs"
                  />
                  <button type="submit" className="studio-btn-primary h-9 px-3 text-xs">
                    <Plus className="h-3.5 w-3.5" />
                    Add Asset
                  </button>
                </form>

                <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-[380px]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-canvas font-mono text-xs uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Asset Tag</th>
                        <th className="px-3 py-2">Equipment</th>
                        <th className="px-3 py-2">Qty</th>
                        <th className="px-3 py-2">Location</th>
                        <th className="px-3 py-2">Condition</th>
                        <th className="px-3 py-2 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {assets.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/75">
                          <td className="px-3 py-2 font-mono font-bold text-strand-systems">
                            {item.assetTag}
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-bold text-ink-primary">{item.name}</div>
                            <div className="text-xs text-slate-500">
                              {item.category} · Checked {item.lastCheckedAt}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono tabular-nums font-bold">
                            {item.quantity}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{item.location}</td>
                          <td className="px-3 py-2">
                            <PrismSelect
                              aria-label={`Condition for ${item.assetTag}`}
                              value={item.condition}
                              onChange={(e) =>
                                handleUpdateAssetCondition(
                                  item.id,
                                  e.target.value as LabAssetCondition
                                )
                              }
                              className={`h-7 rounded-lg border px-2 text-xs font-bold ${
                                item.condition === 'operational'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                  : item.condition === 'faulty'
                                    ? 'border-red-300 bg-red-50 text-red-900'
                                    : 'border-amber-300 bg-amber-50 text-amber-900'
                              }`}
                            >
                              <option value="operational">Operational</option>
                              <option value="faulty">Faulty</option>
                              <option value="in-repair">In Repair</option>
                              <option value="retired">Retired</option>
                            </PrismSelect>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteAsset(item.id)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-300 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
