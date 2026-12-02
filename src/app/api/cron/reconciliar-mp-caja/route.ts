import { NextRequest, NextResponse } from "next/server";
import { connectMongoDB } from "@/lib/mongodb";
import { Pedido } from "@/models/Pedido";
import { CajaMovement } from "@/models/CajaMovement";
import { CajaSession } from "@/models/CajaSession";

export const dynamic = "force-dynamic";

const CRON_SECRET = process.env.CRON_SECRET;

// Red de seguridad: si por algun motivo el webhook de Mercado Pago nunca llego
// a crear el movimiento de caja (caida de red, error puntual), esto lo detecta
// y lo crea igual (con sesionId null, pendiente de la proxima caja que se abra).
export async function GET(req: NextRequest) {
    const auth = req.headers.get("authorization");
    if (CRON_SECRET && auth !== `Bearer ${CRON_SECRET}`) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await connectMongoDB();

    const aprobados = await Pedido.find({
        metodoPago: "mercadopago",
        mpEstadoPago: "aprobado",
        omitirConciliacionCaja: { $ne: true },
    }).lean();

    const sesionAbierta = await CajaSession.findOne({ estado: "abierta" });

    let creados = 0;
    for (const pedido of aprobados as any[]) {
        // Cualquier movimiento ligado a este pedido cuenta como "ya registrado",
        // aunque haya quedado con otro metodoPago (ej. cargado manualmente).
        const yaExiste = await CajaMovement.findOne({ pedidoId: pedido._id });
        if (yaExiste) continue;

        const numero = pedido.numeroDia ? ` #${pedido.numeroDia}` : "";
        await CajaMovement.create({
            sesionId:   sesionAbierta?._id ?? null,
            tipo:       "ingreso",
            concepto:   `Pago Mercado Pago - Delivery${numero}`,
            monto:      pedido.montoPagado ?? pedido.total ?? 0,
            metodoPago: "mercadopago",
            pedidoId:   pedido._id,
            userId:     pedido.userId,
            items: (pedido.items || []).map((it: any) => ({
                nombre:   it.menuItemId?.nombre ?? "Ítem",
                cantidad: it.cantidad,
                precio:   it.menuItemId?.precio ?? 0,
            })),
        });
        creados++;
    }

    return NextResponse.json({ ok: true, revisados: aprobados.length, creados });
}
