import { FormEvent, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Head } from '@inertiajs/react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Search, Trash2, X } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';

interface ProductOption {
    id: number;
    name: string;
    price: number | string | null;
}

interface SaleItem {
    id: number;
    product_id: number | null;
    product_name?: string | null;
    product?: { name: string } | null;
    quantity: number;
    unit_price: number | string;
    line_total: number | string;
}

interface Sale {
    id: number;
    order_number: string;
    order_type: string;
    status: string;
    total: number | string;
    notes?: string | null;
    created_at: string;
    cashier?: { name: string } | null;
    payment?: { payment_method: string } | null;
    items: SaleItem[];
}

interface SalesMeta {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

interface SaleItemDraft {
    key: number;
    product: ProductOption | null;
    quantity: string;
    unit_price: string;
}

const emptyMeta: SalesMeta = { current_page: 1, last_page: 1, per_page: 10, total: 0, from: null, to: null };
const money = (value: number | string) => `Rs. ${Number(value || 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`;

function localToday() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

function getErrorMessage(error: unknown) {
    if (axios.isAxiosError(error)) {
        const errors = error.response?.data?.errors;
        if (errors && typeof errors === 'object') {
            const firstError = Object.values(errors).flat()[0];
            if (typeof firstError === 'string') return firstError;
        }
        return error.response?.data?.message ?? 'Unable to complete the request.';
    }

    return 'Unable to complete the request.';
}

export default function Sales() {
    const [rows, setRows] = useState<Sale[]>([]);
    const [meta, setMeta] = useState<SalesMeta>(emptyMeta);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [search, setSearch] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            setLoading(true);
            setLoadError('');
            axios.get('/api/admin/sales', {
                params: {
                    page,
                    per_page: perPage,
                    search: search.trim() || undefined,
                    from: from || undefined,
                    to: to || undefined,
                    payment_method: paymentMethod || undefined,
                },
                signal: controller.signal,
            }).then(response => {
                setRows(response.data.data ?? []);
                setMeta({
                    current_page: response.data.current_page ?? 1,
                    last_page: response.data.last_page ?? 1,
                    per_page: response.data.per_page ?? perPage,
                    total: response.data.total ?? 0,
                    from: response.data.from ?? null,
                    to: response.data.to ?? null,
                });
            }).catch(error => {
                if (!axios.isCancel(error)) setLoadError(getErrorMessage(error));
            }).finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        }, search.trim() ? 250 : 0);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [page, perPage, search, from, to, paymentMethod, refreshKey]);

    function updateFilter(update: () => void) {
        setPage(1);
        update();
    }

    return (
        <>
            <Head title="Sales" />
            <AppShell>
                <div className="min-h-full">
                    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 lg:px-8">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d97745]">Admin workspace</p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Sales</h1>
                            <p className="mt-1 text-sm text-slate-500">Completed sales, including manually entered historical sales.</p>
                        </div>
                        <button type="button" onClick={() => { setNotice(''); setFormOpen(true); }} className="flex items-center gap-2 rounded-xl bg-[#102b2b] px-4 py-3 text-sm font-semibold text-white hover:bg-[#193d3d]">
                            <Plus size={17} /> Add sale
                        </button>
                    </header>

                    <div className="space-y-5 p-5 lg:p-8">
                        {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
                        {loadError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p>}

                        <section className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 sm:grid-cols-2 xl:grid-cols-4">
                            <label className="relative block">
                                <span className="mb-1.5 block text-xs font-semibold text-slate-500">Order number</span>
                                <Search className="absolute left-3 top-[2.4rem] text-slate-400" size={17} />
                                <input value={search} onChange={event => updateFilter(() => setSearch(event.target.value))} placeholder="Search order number..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#d97745]" />
                            </label>
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-slate-500">From date</span>
                                <span className="relative block">
                                    <CalendarDays className="absolute left-3 top-3 text-slate-400" size={16} />
                                    <input type="date" value={from} max={to || localToday()} onChange={event => updateFilter(() => setFrom(event.target.value))} className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#d97745]" />
                                </span>
                            </label>
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-slate-500">To date</span>
                                <span className="relative block">
                                    <CalendarDays className="absolute left-3 top-3 text-slate-400" size={16} />
                                    <input type="date" value={to} min={from || undefined} max={localToday()} onChange={event => updateFilter(() => setTo(event.target.value))} className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#d97745]" />
                                </span>
                            </label>
                            <label>
                                <span className="mb-1.5 block text-xs font-semibold text-slate-500">Payment method</span>
                                <select value={paymentMethod} onChange={event => updateFilter(() => setPaymentMethod(event.target.value))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#d97745]">
                                    <option value="">All methods</option>
                                    <option value="CASH">Cash</option>
                                    <option value="CARD">Card</option>
                                    <option value="LANKAQR">LankaQR</option>
                                    <option value="UNRECORDED">Not recorded</option>
                                </select>
                            </label>
                        </section>

                        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[760px] text-left text-sm">
                                    <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                                        <tr>
                                            <th className="px-5 py-4">Order number</th>
                                            <th className="px-5 py-4">Date</th>
                                            <th className="px-5 py-4">Items</th>
                                            <th className="px-5 py-4">Payment</th>
                                            <th className="px-5 py-4">Recorded by</th>
                                            <th className="px-5 py-4 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.map(sale => (
                                            <tr key={sale.id} className="hover:bg-slate-50">
                                                <td className="px-5 py-4">
                                                    <button type="button" onClick={() => setSelectedSale(sale)} className="font-semibold text-[#bd6036] hover:underline">{sale.order_number}</button>
                                                </td>
                                                <td className="px-5 py-4 text-slate-600">{new Date(sale.created_at).toLocaleDateString()}</td>
                                                <td className="px-5 py-4 text-slate-600">{sale.items?.length ? `${sale.items.length} item${sale.items.length === 1 ? '' : 's'}` : 'Details not recorded'}</td>
                                                <td className="px-5 py-4 text-slate-600">{sale.payment?.payment_method ?? 'Not recorded'}</td>
                                                <td className="px-5 py-4 text-slate-600">{sale.cashier?.name ?? '—'}</td>
                                                <td className="px-5 py-4 text-right font-semibold text-slate-800">{money(sale.total)}</td>
                                            </tr>
                                        ))}
                                        {!loading && rows.length === 0 && (
                                            <tr><td colSpan={6} className="px-5 py-14 text-center text-slate-400">No completed sales match these filters.</td></tr>
                                        )}
                                        {loading && (
                                            <tr><td colSpan={6} className="px-5 py-14 text-center text-slate-400">Loading sales…</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-slate-500">Showing {meta.from ?? 0}–{meta.to ?? 0} of {meta.total} sales</p>
                            <div className="flex flex-wrap items-center gap-2">
                                <label className="flex items-center gap-2 text-sm text-slate-500">
                                    Per page
                                    <select value={perPage} onChange={event => { setPerPage(Number(event.target.value)); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700">
                                        {[10, 20, 50].map(count => <option key={count} value={count}>{count}</option>)}
                                    </select>
                                </label>
                                <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(current => Math.max(1, current - 1))} className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 disabled:opacity-40">
                                    <ChevronLeft size={16} /> Previous
                                </button>
                                <span className="px-1 text-sm text-slate-500">Page {meta.current_page} of {meta.last_page}</span>
                                <button type="button" disabled={page >= meta.last_page || loading} onClick={() => setPage(current => current + 1)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 disabled:opacity-40">
                                    Next <ChevronRight size={16} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </AppShell>

            {formOpen && <ManualSaleModal onClose={() => setFormOpen(false)} onCreated={orderNumber => {
                setFormOpen(false);
                setNotice(`Manual sale ${orderNumber} added.`);
                setPage(1);
                setRefreshKey(value => value + 1);
            }} />}
            {selectedSale && <SaleDetail sale={selectedSale} onClose={() => setSelectedSale(null)} />}
        </>
    );
}

function ManualSaleModal({ onClose, onCreated }: { onClose: () => void; onCreated: (orderNumber: string) => void }) {
    const [saleDate, setSaleDate] = useState(localToday());
    const [total, setTotal] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('');
    const [notes, setNotes] = useState('');
    const [items, setItems] = useState<SaleItemDraft[]>([]);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const nextKey = useRef(0);

    function addItem() {
        setItems(current => [...current, { key: nextKey.current++, product: null, quantity: '1', unit_price: '' }]);
    }

    function updateItem(key: number, patch: Partial<SaleItemDraft>) {
        setItems(current => current.map(item => item.key === key ? { ...item, ...patch } : item));
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError('');
        setSaving(true);
        try {
            const response = await axios.post('/api/admin/sales', {
                sale_date: saleDate,
                total: Number(total),
                payment_method: paymentMethod || null,
                notes: notes.trim() || null,
                items: items.filter(item => item.product).map(item => ({
                    product_id: item.product!.id,
                    quantity: Number(item.quantity),
                    unit_price: Number(item.unit_price),
                })),
            });
            onCreated(response.data.order_number);
        } catch (requestError) {
            setError(getErrorMessage(requestError));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#102b2b]/50 p-3 sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget && !saving) onClose(); }}>
            <form onSubmit={submit} className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d97745]">Historical entry</p>
                        <h2 className="mt-1 text-xl font-semibold text-slate-900">Add manual sale</h2>
                        <p className="mt-1 text-sm text-slate-500">This sale is included in reports and will not change inventory.</p>
                    </div>
                    <button type="button" disabled={saving} onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-40" aria-label="Close"><X size={20} /></button>
                </div>

                {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                        Sale date
                        <input required type="date" value={saleDate} max={localToday()} onChange={event => setSaleDate(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-[#d97745]" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                        Sale total (Rs.)
                        <input required type="number" min="0.01" max="9999999999.99" step="0.01" value={total} onChange={event => setTotal(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-[#d97745]" />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                        Payment method
                        <select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-[#d97745]">
                            <option value="">Not recorded</option>
                            <option value="CASH">Cash</option>
                            <option value="CARD">Card</option>
                            <option value="LANKAQR">LankaQR</option>
                        </select>
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                        Original reference or note
                        <input value={notes} onChange={event => setNotes(event.target.value)} maxLength={1000} placeholder="Optional" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-[#d97745]" />
                    </label>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="font-semibold text-slate-800">Order item details <span className="font-normal text-slate-400">(optional)</span></h3>
                            <p className="mt-1 text-xs text-slate-500">Add items you know, or leave them out. The sale total is entered separately.</p>
                        </div>
                        <button type="button" disabled={items.length >= 100} onClick={addItem} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:border-[#d97745] hover:text-[#bd6036] disabled:opacity-40">
                            <Plus size={16} /> Add item
                        </button>
                    </div>

                    {items.length > 0 && (
                        <div className="mt-4 space-y-3">
                            {items.map(item => (
                                <div key={item.key} className="grid gap-3 rounded-xl border border-slate-100 p-3 sm:grid-cols-[minmax(0,1fr)_100px_140px_40px]">
                                    <ProductPicker value={item.product} onChange={product => updateItem(item.key, {
                                        product,
                                        unit_price: product?.price == null ? '' : String(product.price),
                                    })} />
                                    <label className="text-xs font-semibold text-slate-500">
                                        Quantity
                                        <input required={!!item.product} type="number" min="1" max="100000" step="1" disabled={!item.product} value={item.quantity} onChange={event => updateItem(item.key, { quantity: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-normal text-slate-800 disabled:bg-slate-50" />
                                    </label>
                                    <label className="text-xs font-semibold text-slate-500">
                                        Unit price
                                        <input required={!!item.product} type="number" min="0" max="9999999999.99" step="0.01" disabled={!item.product} value={item.unit_price} onChange={event => updateItem(item.key, { unit_price: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-normal text-slate-800 disabled:bg-slate-50" />
                                    </label>
                                    <button type="button" onClick={() => setItems(current => current.filter(entry => entry.key !== item.key))} className="mt-5 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Skip this item"><Trash2 size={17} /></button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-5">
                    <button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-40">Cancel</button>
                    <button type="submit" disabled={saving} className="rounded-xl bg-[#102b2b] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save sale'}</button>
                </div>
            </form>
        </div>
    );
}

function ProductPicker({ value, onChange }: { value: ProductOption | null; onChange: (product: ProductOption | null) => void }) {
    const [query, setQuery] = useState(value?.name ?? '');
    const [options, setOptions] = useState<ProductOption[]>([]);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (value) setQuery(value.name);
    }, [value?.id]);

    useEffect(() => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            setError('');
            axios.get('/api/products', {
                params: { page: 1, per_page: 20, search: query.trim() || undefined },
                signal: controller.signal,
            }).then(response => {
                setOptions(response.data.data ?? []);
            }).catch(requestError => {
                if (!axios.isCancel(requestError)) setError(getErrorMessage(requestError));
            });
        }, query.trim() ? 200 : 0);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    return (
        <label className="relative text-xs font-semibold text-slate-500">
            Product detail
            <input
                value={query}
                onFocus={() => setOpen(true)}
                onChange={event => {
                    setQuery(event.target.value);
                    setOpen(true);
                    if (value) onChange(null);
                }}
                placeholder="Search products..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-normal text-slate-800 outline-none focus:border-[#d97745]"
            />
            {open && (
                <div className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                    {options.length > 0 ? options.map(product => (
                        <button key={product.id} type="button" onMouseDown={event => event.preventDefault()} onClick={() => { onChange(product); setOpen(false); }} className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                            <span className="block">{product.name}</span>
                            {product.price != null && <span className="mt-0.5 block text-xs text-slate-400">{money(product.price)}</span>}
                        </button>
                    )) : <p className="px-3 py-2 text-xs text-slate-400">{error || (query ? 'No matching products.' : 'No products found.')}</p>}
                </div>
            )}
        </label>
    );
}

function SaleDetail({ sale, onClose }: { sale: Sale; onClose: () => void }) {
    return (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102b2b]/50 p-3 sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
            <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="sale-detail-title">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d97745]">Completed sale</p>
                        <h2 id="sale-detail-title" className="mt-1 text-xl font-semibold">{sale.order_number}</h2>
                        <p className="mt-1 text-sm text-slate-500">{new Date(sale.created_at).toLocaleString()}</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Close"><X size={20} /></button>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm">
                    <div><p className="text-xs text-slate-400">Total</p><p className="mt-1 font-semibold">{money(sale.total)}</p></div>
                    <div><p className="text-xs text-slate-400">Payment</p><p className="mt-1 font-medium">{sale.payment?.payment_method ?? 'Not recorded'}</p></div>
                    <div><p className="text-xs text-slate-400">Recorded by</p><p className="mt-1 font-medium">{sale.cashier?.name ?? '—'}</p></div>
                    <div><p className="text-xs text-slate-400">Status</p><p className="mt-1 font-medium">{sale.status}</p></div>
                </div>

                <div className="mt-5">
                    <h3 className="font-semibold text-slate-800">Item details</h3>
                    {sale.items?.length ? (
                        <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100">
                            {sale.items.map(item => (
                                <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                                    <span className="text-slate-600">{item.quantity} × {item.product_name ?? item.product?.name ?? 'Item'}</span>
                                    <span className="shrink-0 font-medium text-slate-800">{money(item.line_total)}</span>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="mt-2 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">No item details were recorded for this sale.</p>}
                </div>

                {sale.notes && <div className="mt-4"><h3 className="text-sm font-semibold text-slate-700">Reference / note</h3><p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">{sale.notes}</p></div>}
                <div className="mt-6 flex justify-end"><button type="button" onClick={onClose} className="rounded-xl bg-[#102b2b] px-5 py-2.5 text-sm font-semibold text-white">Close</button></div>
            </div>
        </div>
    );
}
