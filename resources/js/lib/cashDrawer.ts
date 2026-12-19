import axios from 'axios';

function paymentMethod(order: { payment?: { payment_method?: string } | null; payment_method?: string } | null | undefined): string | null {
    if (!order) {
        return null;
    }

    return order.payment?.payment_method ?? order.payment_method ?? null;
}

export function isCashPayment(order: { payment?: { payment_method?: string } | null; payment_method?: string } | null | undefined): boolean {
    return paymentMethod(order) === 'CASH';
}

const LOCAL_AGENT_URL = (import.meta.env.VITE_TILL_AGENT_URL as string | undefined) || 'http://127.0.0.1:9101';

/** Ask the till agent on this PC (tools/till-agent) to open the drawer. */
async function kickViaLocalAgent(): Promise<boolean> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    try {
        const response = await fetch(`${LOCAL_AGENT_URL}/kick`, { method: 'POST', signal: controller.signal });
        return response.ok;
    } catch {
        return false;
    } finally {
        window.clearTimeout(timer);
    }
}

async function kickDrawer(): Promise<void> {
    if (await kickViaLocalAgent()) {
        return;
    }

    try {
        await axios.post('/api/cash-drawer/kick', { payment_method: 'CASH' });
    } catch {
        // Drawer is optional when the printer is unavailable or not configured.
    }
}

export async function kickCashDrawerForOrder(
    order: { payment?: { payment_method?: string } | null; payment_method?: string } | null | undefined,
): Promise<void> {
    const method = paymentMethod(order);
    if (method !== 'CASH') {
        return;
    }

    await kickDrawer();
}

export async function kickCashDrawerIfCash(method: 'CASH' | 'CARD' | 'LANKAQR'): Promise<void> {
    if (method !== 'CASH') {
        return;
    }

    await kickDrawer();
}