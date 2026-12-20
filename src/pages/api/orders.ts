import type {APIRoute} from "astro";
import {products} from "../../data/products";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {join} from "node:path";

export const prerender = false;

type OrderItem = {
    id: string;
    qty: number;
    variant?: string;
};

function badRequest(message: string) {
    return new Response(
        JSON.stringify({ ok: false, error: message }),
        {
            status: 400,
            headers: { "Content-Type": "application/json" },
        }
    );
}

export const POST: APIRoute = async ({ request }) => {
    let body: {
        items?: OrderItem[];
        customer?: {
            name?: string;
            email?: string;
            address?: string;
            city?: string;
            zip?: string;
        };
    };

    try {
        body = await request.json();
    } catch {
        return badRequest("INvalid JSON body.");
    }

    if (!body.items || body.items.length === 0) {
        return badRequest("Cart is empty.");
    }

    const customer = body.customer;
    if (
        !customer ||
        !customer.name ||
        !customer.email ||
        !customer.address ||
        !customer.city ||
        !customer.zip
    ) {
        return badRequest("Missing customer details.");
    }

    if (!customer.email.includes("@")) {
        return badRequest("Invalid email address.");
    }

    const lines = [];

    for (const item of body.items) {
        const product = products.find(
            (p) => p.slug === item.id
        );

        if (!product) {
            return badRequest("unknown product: " + item.id);
        }

        const qty = Math.floor(item.qty);

        if (!qty || qty < 1 || qty > 99) {
            return badRequest("Bad quantity for " + item.id);
        }

        lines.push({
            id: product.slug,
            name: product.name,
            price: product.price,
            qty: qty,
            variant: item.variant || "",
            lineTotal: product.price * qty,
        });
    }

    const subtotal = lines. reduce(
        (sum, line) => sum + line.lineTotal,
        0
    );

    const order = {
        id: "DC-" + Date.now().toString(36).toUpperCase(),
        createdAt: new Date().toISOString(),
        customer,
        lines,
        subtotal,
    };

    const dataDir = join(process.cwd(), "data");
    await mkdir(dataDir, { recursive: true });
    const file = join(dataDir, "orders.json");

    let orders: unknown[] = [];
    try{
        orders = JSON.parse(await readfile(file, "utf8"));
    } catch {
        orders = [];
    }

    orders.push(order);
    await writeFile(
        file,
        JSON.stringify(orders, null, 2)
    );

    return new Response(
        JSON.stringify({
        ok: true,
        orderId: order.id,
        lines,
        subtotal,
    }),
    {
        headers: { "Content-Type": "application/json" },
    }
    );
};
